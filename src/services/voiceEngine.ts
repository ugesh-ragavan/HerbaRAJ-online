import type { HerbaState } from '../types';

export interface VoiceCallbacks {
  onStateChange: (state: HerbaState, detail?: string) => void;
  onUserTranscript: (text: string) => void;
  onAssistantTranscript: (text: string, isFinal: boolean) => void;
  onLiveToolCall: (
    calls: Array<{ id?: string; name: string; args?: Record<string, unknown> }>
  ) => Promise<Array<{ id?: string; name: string; response: Record<string, unknown> }>>;
  onFallbackUserUtterance: (text: string) => void;
  onError: (message: string) => void;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const buf = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function pcm16Base64ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const bin = atob(base64);
  const len = bin.length / 2;
  const out = new Float32Array(new ArrayBuffer(len * 4));
  for (let i = 0; i < len; i++) {
    const lo = bin.charCodeAt(i * 2);
    const hi = bin.charCodeAt(i * 2 + 1);
    let val = (hi << 8) | lo;
    if (val >= 0x8000) val -= 0x10000;
    out[i] = val / 0x8000;
  }
  return out;
}

export class HerbaVoiceEngine {
  public readonly audioLevelRef: { current: number } = { current: 0 };

  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private ttsCtx: AudioContext | null = null;
  private outputAnalyser: AnalyserNode | null = null;
  private inputAnalyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private nextStartTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private activeTtsAudio: HTMLAudioElement | null = null;
  private synthEnvelopeTimer: number | null = null;
  private analyserRaf: number | null = null;
  private recognition: unknown = null;
  private recognitionPausedForTts = false;
  private isMuted = false;
  private isLiveConnected = false;
  private liveModeActive = false;
  private outputTranscriptBuffer = '';
  private speakToken = 0;
  private synthKeepAliveTimer: number | null = null;
  private callbacks: VoiceCallbacks;

  // Target ~25–30s per audio segment (~460 chars), seamlessly continuing across consecutive
  // sentence-complete segments (60s+ if needed) until every bit of information is shared.
  private static readonly SPEECH_CHUNK_CHARS = 460;
  private static readonly MAX_SPEECH_CHUNKS = 12;

  constructor(callbacks: VoiceCallbacks) {
    this.callbacks = callbacks;
  }

  /** Unlock and resume shared Web Audio context synchronously inside a user gesture */
  public unlockAudio(): void {
    try {
      if (!this.ttsCtx || this.ttsCtx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ttsCtx = new AudioCtx();
        }
      }
      if (this.ttsCtx && this.ttsCtx.state === 'suspended') {
        void this.ttsCtx.resume();
      }
      if (this.outputCtx && this.outputCtx.state === 'suspended') {
        void this.outputCtx.resume();
      }
    } catch {
      // ignore unlock errors on restricted environments
    }
  }

  public isVoiceRunning(): boolean {
    return this.liveModeActive || this.recognition !== null;
  }

  public isLiveActive(): boolean {
    return this.liveModeActive && this.isLiveConnected;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.audioLevelRef.current = 0;
      this.callbacks.onStateChange('muted');
    } else if (this.isVoiceRunning()) {
      this.callbacks.onStateChange('listening');
    } else {
      this.callbacks.onStateChange('idle');
    }
  }

  private startAnalyserLoop(): void {
    if (this.analyserRaf !== null) return;
    const dataBuf = new Uint8Array(256);

    const tick = () => {
      let level = 0;
      if (this.outputAnalyser && this.activeSources.length > 0) {
        this.outputAnalyser.getByteTimeDomainData(dataBuf);
        let sumSq = 0;
        for (let i = 0; i < dataBuf.length; i++) {
          const v = (dataBuf[i] - 128) / 128;
          sumSq += v * v;
        }
        level = Math.min(1, Math.sqrt(sumSq / dataBuf.length) * 3.8);
      } else if (!this.isMuted && this.inputAnalyser && this.liveModeActive) {
        this.inputAnalyser.getByteTimeDomainData(dataBuf);
        let sumSq = 0;
        for (let i = 0; i < dataBuf.length; i++) {
          const v = (dataBuf[i] - 128) / 128;
          sumSq += v * v;
        }
        level = Math.min(1, Math.sqrt(sumSq / dataBuf.length) * 3.2);
      }
      if (this.synthEnvelopeTimer === null) {
        this.audioLevelRef.current = level;
      }
      this.analyserRaf = requestAnimationFrame(tick);
    };
    this.analyserRaf = requestAnimationFrame(tick);
  }

  private stopAnalyserLoop(): void {
    if (this.analyserRaf !== null) {
      cancelAnimationFrame(this.analyserRaf);
      this.analyserRaf = null;
    }
    this.audioLevelRef.current = 0;
  }

  /** Start Gemini Live real-time voice with automatic Web Speech API fallback */
  public async startVoice(options: {
    preferLive: boolean;
    systemInstruction: string;
    voiceName: string;
    speechLanguage?: string;
    isCustomerIntroMode: boolean;
  }): Promise<'live' | 'webspeech'> {
    this.stopAll();
    this.isMuted = false;

    if (options.preferLive) {
      try {
        await this.startGeminiLive(options);
        return 'live';
      } catch (err) {
        console.warn('[HerbaVoice] Gemini Live unavailable, falling back to Web Speech:', err);
        this.stopLiveResources();
      }
    }

    this.startWebSpeechRecognition(options.speechLanguage);
    return 'webspeech';
  }

  private async startGeminiLive(options: {
    systemInstruction: string;
    voiceName: string;
    isCustomerIntroMode: boolean;
  }): Promise<void> {
    this.callbacks.onStateChange('working', 'Connecting Live');
    this.unlockAudio();

    const inputCtx = new AudioContext({ sampleRate: 16000 });
    const outputCtx = new AudioContext({ sampleRate: 24000 });
    void inputCtx.resume();
    void outputCtx.resume();
    this.inputCtx = inputCtx;
    this.outputCtx = outputCtx;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    this.micStream = stream;

    const outAnalyser = outputCtx.createAnalyser();
    outAnalyser.fftSize = 256;
    outAnalyser.connect(outputCtx.destination);
    this.outputAnalyser = outAnalyser;

    const inAnalyser = inputCtx.createAnalyser();
    inAnalyser.fftSize = 256;
    this.inputAnalyser = inAnalyser;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/live`);
    this.ws = ws;

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Live connection timeout')), 9000);

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'init',
            systemInstruction: options.systemInstruction,
            voiceName: options.voiceName || 'Zephyr',
            isCustomerIntroMode: options.isCustomerIntroMode,
          })
        );
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Live WebSocket error'));
      };

      ws.onmessage = async (event) => {
        const msg = JSON.parse(event.data) as {
          type: string;
          data?: string;
          text?: string;
          message?: string;
          functionCalls?: Array<{ id?: string; name: string; args?: Record<string, unknown> }>;
        };

        if (msg.type === 'ready') {
          clearTimeout(timeout);
          this.isLiveConnected = true;
          this.liveModeActive = true;
          this.startMicCapture();
          this.startAnalyserLoop();
          this.callbacks.onStateChange('listening', 'Gemini Live');
          resolve();
          return;
        }

        if (msg.type === 'error') {
          clearTimeout(timeout);
          if (!this.isLiveConnected) {
            reject(new Error(msg.message || 'Live session error'));
          } else {
            this.callbacks.onError(msg.message || 'Gemini Live error');
          }
          return;
        }

        if (msg.type === 'audio' && msg.data) {
          this.callbacks.onStateChange('speaking');
          this.playPcmChunk(msg.data);
          return;
        }

        if (msg.type === 'input_transcript' && msg.text) {
          this.callbacks.onUserTranscript(msg.text);
          return;
        }

        if (msg.type === 'output_transcript' && msg.text) {
          this.outputTranscriptBuffer += msg.text;
          this.callbacks.onAssistantTranscript(this.outputTranscriptBuffer, false);
          return;
        }

        if (msg.type === 'turn_complete') {
          if (this.outputTranscriptBuffer.trim()) {
            this.callbacks.onAssistantTranscript(this.outputTranscriptBuffer.trim(), true);
            this.outputTranscriptBuffer = '';
          }
          if (this.activeSources.length === 0) {
            this.callbacks.onStateChange(this.isMuted ? 'muted' : 'listening');
          }
          return;
        }

        if (msg.type === 'interrupted') {
          this.clearAudioQueue();
          this.outputTranscriptBuffer = '';
          this.callbacks.onStateChange(this.isMuted ? 'muted' : 'listening');
          return;
        }

        if (msg.type === 'tool_call' && msg.functionCalls?.length) {
          this.callbacks.onStateChange('working', 'Running action');
          const responses = await this.callbacks.onLiveToolCall(msg.functionCalls);
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'tool_response', functionResponses: responses }));
          }
          return;
        }

        if (msg.type === 'closed') {
          this.stopLiveResources();
          this.callbacks.onStateChange('idle');
        }
      };
    });
  }

  private startMicCapture(): void {
    if (!this.inputCtx || !this.micStream || !this.inputAnalyser) return;
    const source = this.inputCtx.createMediaStreamSource(this.micStream);
    const processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
    this.processor = processor;

    // Route processor through a zero-gain node so it stays active WITHOUT feeding mic audio back out the speakers
    const silentSink = this.inputCtx.createGain();
    silentSink.gain.value = 0;

    source.connect(this.inputAnalyser);
    source.connect(processor);
    processor.connect(silentSink);
    silentSink.connect(this.inputCtx.destination);

    processor.onaudioprocess = (e) => {
      if (this.isMuted || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const float32 = e.inputBuffer.getChannelData(0);

      // While Herba is speaking, suppress mild speaker-echo bleed so Gemini Live doesn't self-interrupt mid-sentence
      if (this.activeSources.length > 0) {
        let sumSq = 0;
        for (let i = 0; i < float32.length; i++) {
          sumSq += float32[i] * float32[i];
        }
        const rms = Math.sqrt(sumSq / float32.length);
        if (rms < 0.055) return;
      }

      const base64 = float32ToPcm16Base64(float32);
      this.ws.send(JSON.stringify({ type: 'audio', audio: base64 }));
    };
  }

  private playPcmChunk(base64: string): void {
    if (!this.outputCtx || !this.outputAnalyser) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }
    const floats = pcm16Base64ToFloat32(base64);
    const audioBuf = this.outputCtx.createBuffer(1, floats.length, 24000);
    audioBuf.copyToChannel(floats, 0);

    const src = this.outputCtx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(this.outputAnalyser);

    const now = this.outputCtx.currentTime;
    if (this.nextStartTime < now) this.nextStartTime = now + 0.04;
    src.start(this.nextStartTime);
    this.nextStartTime += audioBuf.duration;

    this.activeSources.push(src);
    src.onended = () => {
      this.activeSources = this.activeSources.filter((s) => s !== src);
      if (this.activeSources.length === 0 && this.liveModeActive) {
        this.callbacks.onStateChange(this.isMuted ? 'muted' : 'listening');
      }
    };
  }

  private clearAudioQueue(): void {
    for (const s of this.activeSources) {
      try {
        s.stop();
      } catch {
        // ignore already stopped
      }
    }
    this.activeSources = [];
    this.nextStartTime = 0;
  }

  private startWebSpeechRecognition(speechLanguage = 'auto'): void {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: ((e: { error: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: ((e: { error: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      this.callbacks.onError('Speech recognition is not supported in this browser. Type your message below.');
      this.callbacks.onStateChange('idle');
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = speechLanguage && speechLanguage !== 'auto' ? speechLanguage : 'en-IN';
    rec.onresult = (event) => {
      if (this.isMuted) return;
      const last = event.results[event.results.length - 1];
      if (last && last.isFinal) {
        const transcript = last[0]?.transcript?.trim();
        if (transcript) {
          this.callbacks.onFallbackUserUtterance(transcript);
        }
      }
    };
    rec.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') {
        this.callbacks.onError(`Voice recognition error: ${e.error}`);
      }
    };
    rec.onend = () => {
      if (this.recognition === rec && !this.isMuted && !this.recognitionPausedForTts) {
        try {
          rec.start();
        } catch {
          // ignore restart collision
        }
      }
    };
    this.recognition = rec;
    try {
      rec.start();
      this.callbacks.onStateChange('listening', 'Web Speech');
    } catch {
      this.callbacks.onError('Could not start microphone listening.');
      this.callbacks.onStateChange('idle');
    }
  }

  /** Split text strictly on complete sentence/clause boundaries so Herba never cuts off mid-sentence */
  private splitIntoSpeechChunks(text: string, maxChunkChars = HerbaVoiceEngine.SPEECH_CHUNK_CHARS): string[] {
    const normalized = text.trim();
    if (!normalized) return [];
    if (normalized.length <= maxChunkChars) return [normalized];

    // Match full sentences ending in ., !, ?, Tamil/Indic danda, or newline
    const rawSentences = normalized.match(/[^.!?\n\u0964]+(?:[.!?\n\u0964]+|$)/g) || [normalized];
    const chunks: string[] = [];
    let current = '';

    const pushLongSentence = (sentence: string) => {
      // Split overly long run-on sentences at comma/semicolon/word boundary rather than slicing mid-word
      let remaining = sentence.trim();
      while (remaining.length > maxChunkChars) {
        const slice = remaining.slice(0, maxChunkChars);
        const breakIdx = Math.max(
          slice.lastIndexOf('; '),
          slice.lastIndexOf(', '),
          slice.lastIndexOf(' — '),
          slice.lastIndexOf(' ')
        );
        const cut = breakIdx > Math.floor(maxChunkChars * 0.45) ? breakIdx + 1 : maxChunkChars;
        chunks.push(remaining.slice(0, cut).trim());
        remaining = remaining.slice(cut).trim();
      }
      if (remaining) current = remaining;
    };

    for (const sentence of rawSentences) {
      const s = sentence.trim();
      if (!s) continue;
      if (!current) {
        if (s.length <= maxChunkChars) {
          current = s;
        } else {
          pushLongSentence(s);
        }
      } else if (current.length + 1 + s.length <= maxChunkChars) {
        current = `${current} ${s}`;
      } else {
        chunks.push(current);
        current = '';
        if (s.length <= maxChunkChars) {
          current = s;
        } else {
          pushLongSentence(s);
        }
      }
    }
    if (current) chunks.push(current);

    return chunks.slice(0, HerbaVoiceEngine.MAX_SPEECH_CHUNKS);
  }

  private async fetchNeuralTtsAudio(
    chunkText: string,
    voiceName: string,
    language: string
  ): Promise<string | null> {
    try {
      const res = await fetch('/api/herba/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: chunkText, voiceName, language }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { audioBase64?: string };
      return data.audioBase64 || null;
    } catch (err) {
      console.warn('[HerbaVoice] Neural TTS chunk error:', err);
      return null;
    }
  }

  /**
   * Speak text seamlessly using pipelined Gemini 3.8 Neural TTS (/api/herba/tts):
   * - Short replies finish naturally within ~30 seconds.
   * - Longer explanations finish every sentence cleanly and prefetch the next audio segment
   *   so Herba continues talking smoothly (1 min+ as needed) until all information is shared.
   */
  public async speakText(text: string, voiceName = 'Zephyr', language = 'auto'): Promise<void> {
    const cleanSpeech = text
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/[*_~`#]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanSpeech || this.isMuted) return;
    this.stopPlaybackOnly();
    const token = ++this.speakToken;

    // Pause browser speech recognition while Herba speaks so the mic doesn't echo Herba's own voice
    const hadRec = this.recognition as { stop?: () => void; start?: () => void } | null;
    if (hadRec) {
      this.recognitionPausedForTts = true;
      try {
        hadRec.stop?.();
      } catch {
        // ignore
      }
    }

    const resumeRecognitionIfNeeded = () => {
      if (this.recognitionPausedForTts) {
        this.recognitionPausedForTts = false;
        const activeRec = this.recognition as { start?: () => void } | null;
        if (activeRec && !this.isMuted) {
          try {
            activeRec.start?.();
          } catch {
            // ignore restart collision
          }
        }
      }
    };

    try {
      const chunks = this.splitIntoSpeechChunks(cleanSpeech);
      if (chunks.length === 0) return;

      let usedNeuralTts = false;
      // Pipeline prefetch: start synthesizing chunk 0 immediately, then prefetch chunk i+1 while chunk i plays
      let nextAudioPromise: Promise<string | null> | null = this.fetchNeuralTtsAudio(
        chunks[0],
        voiceName,
        language
      );

      for (let i = 0; i < chunks.length; i++) {
        if (this.speakToken !== token || this.isMuted) return;
        this.callbacks.onStateChange('speaking');

        const audioBase64 = nextAudioPromise ? await nextAudioPromise : null;
        if (this.speakToken !== token || this.isMuted) return;

        // Immediately begin synthesizing the next audio segment while this one plays
        nextAudioPromise =
          i + 1 < chunks.length
            ? this.fetchNeuralTtsAudio(chunks[i + 1], voiceName, language)
            : null;

        if (audioBase64) {
          usedNeuralTts = true;
          const hasMoreChunks = i + 1 < chunks.length;
          await this.playWavWithAnalyser(audioBase64, !hasMoreChunks);
        } else if (!usedNeuralTts) {
          // Neural TTS unavailable on first chunk -> gracefully speak entire message via browser synthesis
          break;
        } else {
          // If a later chunk failed Neural TTS, finish the remaining sentences via browser synthesis without stopping abruptly
          const remainingText = chunks.slice(i).join(' ');
          await this.speakWithBrowserSynthesis(remainingText, language, token);
          return;
        }
      }

      if (usedNeuralTts) {
        if (this.speakToken === token) {
          this.callbacks.onStateChange(
            this.isVoiceRunning() ? (this.isMuted ? 'muted' : 'listening') : 'idle'
          );
        }
        return;
      }

      if (this.speakToken !== token || this.isMuted) return;
      // Seamless sentence-by-sentence browser synthesis fallback
      await this.speakWithBrowserSynthesis(cleanSpeech, language, token);
    } finally {
      resumeRecognitionIfNeeded();
    }
  }

  private async playWavWithAnalyser(base64Wav: string, resetStateOnEnd = true): Promise<void> {
    const bin = atob(base64Wav);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

    this.unlockAudio();
    const ctx = this.ttsCtx;

    if (ctx) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
      } catch {
        // ignore
      }
    }

    if (ctx && ctx.state === 'running') {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const buffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(analyser);
      analyser.connect(ctx.destination);

      this.activeSources.push(src);
      const dataBuf = new Uint8Array(256);
      let stopped = false;

      const loop = () => {
        if (stopped) return;
        analyser.getByteTimeDomainData(dataBuf);
        let sumSq = 0;
        for (let i = 0; i < dataBuf.length; i++) {
          const v = (dataBuf[i] - 128) / 128;
          sumSq += v * v;
        }
        this.audioLevelRef.current = Math.min(1, Math.sqrt(sumSq / dataBuf.length) * 4.2);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);

      await new Promise<void>((resolve) => {
        src.onended = () => {
          stopped = true;
          this.activeSources = this.activeSources.filter((s) => s !== src);
          this.audioLevelRef.current = 0;
          if (resetStateOnEnd) {
            this.callbacks.onStateChange(
              this.isVoiceRunning() ? (this.isMuted ? 'muted' : 'listening') : 'idle'
            );
          }
          resolve();
        };
        src.start(0);
      });
      return;
    }

    // Fallback: HTMLAudioElement playback with animated lip-sync envelope if Web AudioContext remained suspended
    await new Promise<void>((resolve, reject) => {
      const blob = new Blob([bytes], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      this.activeTtsAudio = audio;

      const startTime = performance.now();
      this.synthEnvelopeTimer = window.setInterval(() => {
        const t = (performance.now() - startTime) / 1000;
        const env =
          0.32 +
          0.34 * Math.abs(Math.sin(t * 7.8)) +
          0.22 * Math.abs(Math.sin(t * 13.4 + 0.9));
        this.audioLevelRef.current = Math.min(1, env);
      }, 33);

      const cleanup = () => {
        if (this.synthEnvelopeTimer !== null) {
          clearInterval(this.synthEnvelopeTimer);
          this.synthEnvelopeTimer = null;
        }
        this.audioLevelRef.current = 0;
        if (this.activeTtsAudio === audio) this.activeTtsAudio = null;
        URL.revokeObjectURL(url);
        if (resetStateOnEnd) {
          this.callbacks.onStateChange(
            this.isVoiceRunning() ? (this.isMuted ? 'muted' : 'listening') : 'idle'
          );
        }
      };

      audio.onended = () => {
        cleanup();
        resolve();
      };
      audio.onerror = () => {
        cleanup();
        reject(new Error('HTMLAudioElement playback failed'));
      };
      audio.play().catch((err) => {
        cleanup();
        reject(err);
      });
    });
  }

  private async speakWithBrowserSynthesis(
    text: string,
    language = 'auto',
    token = this.speakToken
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.callbacks.onStateChange('idle');
      return;
    }

    window.speechSynthesis.cancel();
    const chunks = this.splitIntoSpeechChunks(text, 260);
    const isTamil = /[\u0B80-\u0BFF]/.test(text) || language === 'ta-IN';
    const targetLang = isTamil ? 'ta-IN' : language !== 'auto' ? language : 'en-IN';
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0].toLowerCase()));

    const startTime = performance.now();
    this.synthEnvelopeTimer = window.setInterval(() => {
      const t = (performance.now() - startTime) / 1000;
      const env =
        0.32 +
        0.34 * Math.abs(Math.sin(t * 7.8)) +
        0.22 * Math.abs(Math.sin(t * 13.4 + 0.9));
      this.audioLevelRef.current = Math.min(1, env);
    }, 33);

    this.synthKeepAliveTimer = window.setInterval(() => {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10_000);

    try {
      this.callbacks.onStateChange('speaking');
      for (const chunk of chunks) {
        if (this.speakToken !== token || this.isMuted) break;
        await new Promise<void>((resolve) => {
          const utter = new SpeechSynthesisUtterance(chunk);
          utter.lang = targetLang;
          if (matchedVoice) utter.voice = matchedVoice;
          utter.rate = isTamil ? 0.96 : 1.02;
          utter.pitch = 1.0;
          utter.onend = () => resolve();
          utter.onerror = () => resolve();
          window.speechSynthesis.speak(utter);
        });
      }
    } finally {
      if (this.synthEnvelopeTimer !== null) {
        clearInterval(this.synthEnvelopeTimer);
        this.synthEnvelopeTimer = null;
      }
      if (this.synthKeepAliveTimer !== null) {
        clearInterval(this.synthKeepAliveTimer);
        this.synthKeepAliveTimer = null;
      }
      this.audioLevelRef.current = 0;
      if (this.speakToken === token) {
        this.callbacks.onStateChange(
          this.isVoiceRunning() ? (this.isMuted ? 'muted' : 'listening') : 'idle'
        );
      }
    }
  }

  public stopPlaybackOnly(): void {
    this.speakToken++;
    this.clearAudioQueue();
    if (this.activeTtsAudio) {
      this.activeTtsAudio.pause();
      this.activeTtsAudio = null;
    }
    if (this.synthEnvelopeTimer !== null) {
      clearInterval(this.synthEnvelopeTimer);
      this.synthEnvelopeTimer = null;
    }
    if (this.synthKeepAliveTimer !== null) {
      clearInterval(this.synthKeepAliveTimer);
      this.synthKeepAliveTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.audioLevelRef.current = 0;
  }

  public interrupt(): void {
    this.stopPlaybackOnly();
    this.outputTranscriptBuffer = '';
    if (this.isVoiceRunning()) {
      this.callbacks.onStateChange(this.isMuted ? 'muted' : 'listening');
    } else {
      this.callbacks.onStateChange('listening');
    }
  }

  private stopLiveResources(): void {
    this.isLiveConnected = false;
    this.liveModeActive = false;
    this.stopAnalyserLoop();
    this.clearAudioQueue();
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close();
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close();
      this.outputCtx = null;
    }
    if (this.ws) {
      try {
        this.ws.send(JSON.stringify({ type: 'close' }));
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  public stopAll(): void {
    this.stopPlaybackOnly();
    this.stopLiveResources();
    if (this.recognition) {
      try {
        (this.recognition as { stop: () => void }).stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    this.callbacks.onStateChange('idle');
  }
}
