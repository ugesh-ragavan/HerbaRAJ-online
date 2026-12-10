import React, { useEffect, useRef, useState } from 'react';
import type { AvatarEmotion, AvatarStyle, HerbaState } from '../types';

const PALETTE = {
  AQUA_TEAL: '#E3EED4',
  CERULEAN_BLUE: '#AEC3B0',
  SLATE_COBALT: '#6B9071',
  INDIGO_VIOLET: '#375534',
  DEEP_PLUM: '#0F2A1D',
  DARK_SHELL: '#0F2A1D',
  ATTN_CORAL: '#D97757',
};

const STATE_META: Record<
  HerbaState,
  { label: string; pri: string; acc: string; avState: 'LISTENING' | 'THINKING' | 'PROCESSING' | 'SPEAKING' }
> = {
  idle: { label: 'READY', pri: PALETTE.CERULEAN_BLUE, acc: PALETTE.AQUA_TEAL, avState: 'LISTENING' },
  listening: { label: 'LISTENING', pri: PALETTE.AQUA_TEAL, acc: PALETTE.CERULEAN_BLUE, avState: 'LISTENING' },
  muted: { label: 'MIC MUTED', pri: PALETTE.ATTN_CORAL, acc: PALETTE.INDIGO_VIOLET, avState: 'LISTENING' },
  thinking: { label: 'THINKING', pri: PALETTE.CERULEAN_BLUE, acc: PALETTE.INDIGO_VIOLET, avState: 'THINKING' },
  working: { label: 'WORKING', pri: PALETTE.AQUA_TEAL, acc: PALETTE.SLATE_COBALT, avState: 'PROCESSING' },
  speaking: { label: 'SPEAKING', pri: PALETTE.AQUA_TEAL, acc: PALETTE.CERULEAN_BLUE, avState: 'SPEAKING' },
  waiting_confirmation: { label: 'CONFIRM', pri: PALETTE.ATTN_CORAL, acc: PALETTE.AQUA_TEAL, avState: 'THINKING' },
  completed: { label: 'COMPLETE', pri: PALETTE.AQUA_TEAL, acc: PALETTE.CERULEAN_BLUE, avState: 'LISTENING' },
  error: { label: 'ATTENTION', pri: PALETTE.ATTN_CORAL, acc: PALETTE.DEEP_PLUM, avState: 'LISTENING' },
};

const CUSTOMER_SENSITIVE_RE =
  /\b(customer|client|weight|kg|lb|bmi|body\s*fat|visceral|muscle|struggl|overweight|obese|diet|check-?in|follow-?up)\b/i;

/** Detect direct voice or text commands requesting a specific avatar emotion (English + Tamil/Tanglish) */
export function detectDirectEmotionCommand(
  userText: string,
  allowLaugh = true
): AvatarEmotion | null {
  const t = (userText || '').trim().toLowerCase();
  if (!t) return null;

  if (/\b(fireworks?|pattasu|patasu)\b|பட்டாசு|ஃபயர்வொர்க்ஸ்|பயர்வொர்க்ஸ்/.test(t)) {
    return 'fireworks';
  }
  if (/\b(thumbs?\s*up|thumb\s*up)\b|தம்ஸ்\s*அப்/.test(t)) {
    return 'thumbs_up';
  }
  if (/\b(dance|dance\s*step|quick\s*dance|boogie|groove|vibe)\b|டான்ஸ்|ஆடு|நடனம்/.test(t)) {
    return 'dance';
  }
  if (/\b(cheer|cheer\s*up|cheer\s*for|hurray|hooray|woohoo)\b|சியர்|வாழ்த்து/.test(t)) {
    return 'cheer';
  }
  if (
    /\b(laugh|laughing|haha+|hehe+|lmao|lol|tell\s+(?:me\s+)?a\s+joke|that'?s\s+(?:so\s+)?funny|hilarious|cracked\s+me\s+up|good\s+joke)\b|😂|🤣|சிரி|ஜோக்/.test(
      t
    )
  ) {
    if (allowLaugh && !CUSTOMER_SENSITIVE_RE.test(t)) {
      return 'laugh';
    }
    return 'smile';
  }
  if (/\b(give\s+(?:me\s+)?a\s+smile|smile\s*(?:for\s*me|please|herba)?|be\s+smiling|show\s+smile)\b|புன்னகை|ஸ்மைல்/.test(t)) {
    return 'smile';
  }
  if (/\b(be\s+happy|look\s+happy|show\s+happy|feel\s+happy)\b|சந்தோஷம்|மகிழ்ச்சி/.test(t)) {
    return 'happy';
  }
  if (/\b(give\s+(?:me\s+)?a\s+heart|send\s+love)\b|ஹார்ட்|அன்பு/.test(t)) {
    return 'caring';
  }
  return null;
}

export function inferEmotion(
  text: string,
  opts?: { userText?: string; allowLaugh?: boolean }
): AvatarEmotion {
  const allowLaugh = opts?.allowLaugh ?? true;
  if (opts?.userText) {
    const direct = detectDirectEmotionCommand(opts.userText, allowLaugh);
    if (direct) return direct;
  }

  const t = (text || '').toLowerCase();
  if (!t) return 'neutral';

  if (
    /\b(fireworks?|goal\s+reached|reached\s+(?:their|your|his|her)\s+goal|hit\s+(?:their|your|his|her)\s+goal|achieved\s+(?:their|your)\s+goal|major\s+milestone|grand\s+celebration)\b|🎆|🎇|பட்டாசு/.test(
      t
    )
  ) {
    return 'fireworks';
  }
  if (/\b(dance|dancing|dance\s*step|boogie|groove|party\s+time)\b|💃|🕺|டான்ஸ்|ஆட்டம்/.test(t)) {
    return 'dance';
  }
  if (
    /\b(cheer|cheering|woohoo|hurray|hooray|yay|congrats|congratulations|best\s+progress|bravo|celebrate|amazing\s+progress|proud\s+of)\b|🎉|🎊|வாழ்த்து/.test(
      t
    )
  ) {
    return 'cheer';
  }
  if (
    /\b(thumbs?\s*up|well\s+done|nailed\s+it|great\s+job|awesome\s+job|spot\s+on|you\s+got\s+this|solid\s+work|nicely\s+done|superb)\b|👍|சூப்பர்|அருமை/.test(
      t
    )
  ) {
    return 'thumbs_up';
  }
  if (
    allowLaugh &&
    !CUSTOMER_SENSITIVE_RE.test(t) &&
    !CUSTOMER_SENSITIVE_RE.test(opts?.userText || '') &&
    /\b(haha+|hehe+|lol|hilarious|good\s+one|that'?s\s+(?:a\s+)?(?:good|funny)|so\s+funny|made\s+me\s+laugh|chuckle|cracked\s+me\s+up|classic\s+joke)\b|😂|🤣|😆|சிரிப்பு|செம\s*ஜோக்/.test(
      t
    )
  ) {
    return 'laugh';
  }
  if (/\b(rest|sleep|tired|stressed|sorry|take\s+care|hydrate|water|breathe|gentle|heart|sending\s+love)\b|♥|❤️|💖|அன்பு/.test(t)) {
    return 'caring';
  }
  if (/\b(happy|glad|delighted|wonderful|fantastic|thrilled|awesome|love\s+it|great\s+news)\b|😊|😄|சந்தோஷம்|மகிழ்ச்சி/.test(t)) {
    return 'happy';
  }
  if (/\b(smile|smiling|welcome|good\s+morning|good\s+afternoon|good\s+evening|pleasure|happy\s+to\s+help|here\s+for\s+you|warm)\b|🙂|புன்னகை|வணக்கம்/.test(t)) {
    return 'smile';
  }
  if (/\b(wow|whoa|amazing|incredible|boom)\b/.test(t)) {
    return 'excited';
  }
  return 'neutral';
}

function hexToRgba(hex: string, alpha01: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = Math.max(0, Math.min(1, alpha01));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

function rate(dt: number, tau: number): number {
  return 1 - Math.exp(-Math.max(0, dt) / Math.max(1e-4, tau));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw Qt-style arc mapped onto HTML5 Canvas (Qt angles: 0=3o'clock, CCW positive; Canvas: 0=3o'clock, CW positive) */
function strokeQtArc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  startDeg: number,
  spanDeg: number
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = Math.max(0.5, w / 2);
  const ry = Math.max(0.5, h / 2);
  const startRad = (-startDeg * Math.PI) / 180;
  const endRad = (-(startDeg + spanDeg) * Math.PI) / 180;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startRad, endRad, spanDeg > 0);
  ctx.stroke();
  ctx.restore();
}

function fillStrokeQtChord(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  startDeg: number,
  spanDeg: number,
  fill: boolean,
  stroke: boolean
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = Math.max(0.5, w / 2);
  const ry = Math.max(0.5, h / 2);
  const startRad = (-startDeg * Math.PI) / 180;
  const endRad = (-(startDeg + spanDeg) * Math.PI) / 180;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startRad, endRad, spanDeg > 0);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

export const HerbaBrandMark: React.FC<{ size?: number; className?: string }> = ({
  size = 34,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="herbaBrandGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E3EED4" />
        <stop offset="55%" stopColor="#AEC3B0" />
        <stop offset="100%" stopColor="#6B9071" />
      </linearGradient>
    </defs>
    <path
      d="M30.5 11.2 A14 14 0 1 0 28.2 26.8"
      stroke="url(#herbaBrandGrad)"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <path
      d="M13 23.8 Q10 11.5 25.5 10.5 Q23.8 24.4 13 23.8 Z"
      fill="url(#herbaBrandGrad)"
    />
    <path
      d="M14.4 22.3 L22 14.8"
      stroke="#0F2A1D"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

export interface HerbaAvatarProps {
  state: HerbaState;
  statusDetail?: string;
  style?: AvatarStyle;
  emotion?: AvatarEmotion;
  emotionNonce?: number;
  micMuted?: boolean;
  voiceMuted?: boolean;
  audioLevelRef?: React.MutableRefObject<number>;
  size?: number;
  responsive?: boolean;
  className?: string;
}

interface SimState {
  t: number;
  bobPhase: number;
  glow: number;
  mouth: number;
  wide: number;
  blink: number;
  blinkCd: number;
  gazeX: number;
  gazeY: number;
  bob: number;
  danceX: number;
  danceY: number;
  tilt: number;
  danceMix: number;
  earCover: number;
  emoStartT: number;
  lastEmoKey: string;
}

export const HerbaAvatar: React.FC<HerbaAvatarProps> = ({
  state,
  statusDetail = '',
  style = 'minimal_boy',
  emotion = 'neutral',
  emotionNonce = 0,
  micMuted = false,
  voiceMuted = false,
  audioLevelRef,
  size = 300,
  responsive = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initialSize = responsive ? Math.min(size, 180) : size;
  const [fittedSize, setFittedSize] = useState<number>(initialSize);
  const renderSizeRef = useRef<number>(initialSize);
  const propsRef = useRef({ state, statusDetail, style, emotion, emotionNonce, micMuted, voiceMuted });
  propsRef.current = { state, statusDetail, style, emotion, emotionNonce, micMuted, voiceMuted };

  useEffect(() => {
    if (!responsive) {
      renderSizeRef.current = size;
      setFittedSize(size);
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const compute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const badgeBand = 32;
      const next = Math.max(
        112,
        Math.min(size, Math.floor(Math.min(rect.width, rect.height - badgeBand)))
      );
      if (next !== renderSizeRef.current) {
        renderSizeRef.current = next;
        setFittedSize(next);
      }
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [responsive, size]);

  const simRef = useRef<SimState>({
    t: 0,
    bobPhase: 0,
    glow: 0.1,
    mouth: 0,
    wide: 0,
    blink: 0,
    blinkCd: 3.1,
    gazeX: 0,
    gazeY: 0,
    bob: 0,
    danceX: 0,
    danceY: 0,
    tilt: 0,
    danceMix: 0,
    earCover: 0,
    emoStartT: 0,
    lastEmoKey: 'neutral:0',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();

    const drawCheekBlush = (
      c: CanvasRenderingContext2D,
      cx: number,
      hy: number,
      r: number,
      alpha: number,
      yOffset = 0.2
    ) => {
      if (alpha <= 0.01) return;
      c.save();
      for (const side of [-1, 1]) {
        const bx = cx + side * r * 0.28;
        const by = hy + r * yOffset;
        const grad = c.createRadialGradient(bx, by, 0, bx, by, r * 0.11);
        grad.addColorStop(0, `rgba(244, 132, 128, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(244, 132, 128, 0)');
        c.fillStyle = grad;
        c.beginPath();
        c.ellipse(bx, by, r * 0.11, r * 0.07, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    };

    const drawThumbsUpGesture = (
      c: CanvasRenderingContext2D,
      cx: number,
      hy: number,
      r: number,
      priHex: string,
      elapsed: number,
      t: number
    ) => {
      const enter = Math.min(1, Math.max(0, elapsed / 0.32));
      const ease = 1 - Math.pow(1 - enter, 3);
      const floatY = Math.sin(t * 2.1) * r * 0.015;
      const hx = cx + r * 0.72;
      const hyHand = hy + r * (0.48 - 0.16 * ease) + floatY;
      const s = r * 0.29 * (0.85 + 0.15 * ease);

      c.save();
      c.globalAlpha = ease;
      c.translate(hx, hyHand);
      c.rotate((-0.08 + Math.sin(t * 2.1) * 0.035));

      const ink = '#0E1218';
      const sw = Math.max(1.8, r * 0.022);

      // Soft botanical glow disc behind hand
      const glow = c.createRadialGradient(0, -s * 0.1, 0, 0, -s * 0.1, s * 1.45);
      glow.addColorStop(0, hexToRgba(priHex, 0.28));
      glow.addColorStop(1, hexToRgba(priHex, 0));
      c.fillStyle = glow;
      c.beginPath();
      c.arc(0, -s * 0.1, s * 1.45, 0, Math.PI * 2);
      c.fill();

      // Wrist cuff
      drawRoundedRectPath(c, -s * 0.92, -s * 0.34, s * 0.42, s * 0.78, s * 0.14);
      c.fillStyle = '#1E3A2A';
      c.fill();
      c.strokeStyle = hexToRgba(priHex, 0.85);
      c.lineWidth = sw * 0.9;
      c.stroke();

      // Thumb pointing up
      c.beginPath();
      c.moveTo(-s * 0.45, -s * 0.25);
      c.quadraticCurveTo(-s * 0.25, -s * 0.55, -s * 0.12, -s * 0.98);
      c.quadraticCurveTo(-s * 0.05, -s * 1.15, s * 0.14, -s * 1.08);
      c.quadraticCurveTo(s * 0.28, -s * 1.0, s * 0.2, -s * 0.65);
      c.lineTo(s * 0.14, -s * 0.32);
      c.closePath();
      c.fillStyle = '#F2F7F0';
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = sw;
      c.stroke();

      // Main palm + curled fingers block
      drawRoundedRectPath(c, -s * 0.52, -s * 0.34, s * 1.06, s * 0.84, s * 0.26);
      c.fillStyle = '#EEF4F8';
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = sw;
      c.stroke();

      // Finger fold lines
      c.strokeStyle = 'rgba(14, 18, 24, 0.45)';
      c.lineWidth = sw * 0.65;
      c.lineCap = 'round';
      for (const fy of [-0.08, 0.14, 0.34]) {
        c.beginPath();
        c.moveTo(s * 0.08, s * fy);
        c.lineTo(s * 0.46, s * fy);
        c.stroke();
      }

      // Subtle celebration gleam ticks above thumb tip
      const gleamA = 0.55 + 0.45 * Math.sin(t * 3.0);
      c.strokeStyle = hexToRgba('#F9D67A', gleamA);
      c.lineWidth = sw * 0.78;
      const ticks: Array<[number, number, number, number]> = [
        [0.06, -1.24, 0.06, -1.44],
        [-0.22, -1.16, -0.36, -1.32],
        [0.34, -1.14, 0.5, -1.28],
      ];
      ticks.forEach(([x1, y1, x2, y2]) => {
        c.beginPath();
        c.moveTo(s * x1, s * y1);
        c.lineTo(s * x2, s * y2);
        c.stroke();
      });

      c.restore();
    };

    const drawFireworksOverlay = (
      c: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      elapsed: number
    ) => {
      const bursts: Array<{ ox: number; oy: number; delay: number; color: string; rays: number; scale: number }> = [
        { ox: -0.86, oy: -0.58, delay: 0.0, color: '#F9D67A', rays: 12, scale: 0.34 },
        { ox: 0.84, oy: -0.6, delay: 0.45, color: '#7DE2A8', rays: 12, scale: 0.36 },
        { ox: 0.05, oy: -0.96, delay: 0.9, color: '#FF9E7D', rays: 10, scale: 0.3 },
        { ox: -0.92, oy: 0.12, delay: 1.25, color: '#8BE0FF', rays: 10, scale: 0.28 },
        { ox: 0.9, oy: 0.1, delay: 1.65, color: '#E3EED4', rays: 12, scale: 0.3 },
      ];

      const cycle = 2.2;
      c.save();
      c.lineCap = 'round';
      bursts.forEach((b) => {
        const localT = elapsed - b.delay;
        if (localT < 0) return;
        const p = (localT % cycle) / cycle;
        const bx = cx + r * b.ox;
        const by = cy + r * b.oy;

        if (p < 0.2) {
          // Smooth rising rocket spark
          const rp = p / 0.2;
          const ry = by + r * 0.26 * (1 - rp);
          c.strokeStyle = hexToRgba(b.color, 0.75 * (1 - rp * 0.3));
          c.lineWidth = Math.max(1.5, r * 0.015);
          c.beginPath();
          c.moveTo(bx, ry + r * 0.06);
          c.lineTo(bx, ry);
          c.stroke();
        } else {
          // Blooming radial star burst
          const bp = (p - 0.2) / 0.8;
          const easeOut = 1 - Math.pow(1 - bp, 2.6);
          const alpha = bp < 0.65 ? 1 : Math.max(0, 1 - (bp - 0.65) / 0.35);
          const maxDist = r * b.scale;
          const gravity = bp * bp * r * 0.08;

          // Center flash
          if (bp < 0.3) {
            const flashA = (1 - bp / 0.3) * 0.7;
            c.fillStyle = hexToRgba('#FFFFFF', flashA);
            c.beginPath();
            c.arc(bx, by, r * 0.045 * (1 + bp), 0, Math.PI * 2);
            c.fill();
          }

          for (let i = 0; i < b.rays; i++) {
            const ang = (i / b.rays) * Math.PI * 2 + b.delay;
            const lenScale = i % 2 === 0 ? 1 : 0.72;
            const dist = maxDist * easeOut * lenScale;
            const tailDist = dist * 0.52;
            const x1 = bx + Math.cos(ang) * tailDist;
            const y1 = by + Math.sin(ang) * tailDist + gravity * 0.5;
            const x2 = bx + Math.cos(ang) * dist;
            const y2 = by + Math.sin(ang) * dist + gravity;

            c.strokeStyle = hexToRgba(b.color, alpha * 0.88);
            c.lineWidth = Math.max(1.4, r * 0.015 * (1 - bp * 0.45));
            c.beginPath();
            c.moveTo(x1, y1);
            c.lineTo(x2, y2);
            c.stroke();

            c.fillStyle = hexToRgba('#FFFFFF', alpha * 0.9);
            c.beginPath();
            c.arc(x2, y2, Math.max(1.3, r * 0.014 * (1 - bp * 0.3)), 0, Math.PI * 2);
            c.fill();
          }
        }
      });
      c.restore();
    };

    const drawCheerConfetti = (
      c: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      t: number
    ) => {
      const colors = ['#F9D67A', '#E3EED4', '#7DE2A8', '#FF9E7D', '#8BE0FF'];
      const pieces: Array<[number, number, number, number]> = [
        [-0.88, -0.52, 0.0, 0],
        [-0.74, -0.78, 0.8, 1],
        [-0.45, -0.95, 1.4, 2],
        [0.42, -0.94, 0.4, 3],
        [0.74, -0.76, 1.1, 4],
        [0.88, -0.46, 1.9, 0],
        [-0.95, -0.05, 0.6, 2],
        [0.95, -0.08, 1.5, 1],
        [-0.84, 0.34, 2.2, 3],
        [0.84, 0.32, 0.3, 4],
      ];

      c.save();
      pieces.forEach(([ox, oy, phase, ci]) => {
        const px = cx + r * ox + Math.sin(t * 1.8 + phase) * r * 0.03;
        const py = cy + r * oy + Math.cos(t * 1.6 + phase) * r * 0.035;
        const rot = t * 1.4 + phase * 2.1;
        c.save();
        c.translate(px, py);
        c.rotate(rot);
        c.fillStyle = hexToRgba(colors[ci], 0.9);
        drawRoundedRectPath(c, -r * 0.038, -r * 0.018, r * 0.076, r * 0.036, r * 0.012);
        c.fill();
        c.restore();
      });

      // Celebratory arched cheer rays on left & right sides
      c.strokeStyle = hexToRgba('#F9D67A', 0.65 + 0.25 * Math.sin(t * 2.8));
      c.lineWidth = Math.max(1.8, r * 0.02);
      c.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (const [ay, len] of [
          [-0.24, 0.13],
          [-0.08, 0.16],
          [0.08, 0.12],
        ]) {
          const sx = cx + side * r * 0.72;
          const sy = cy + r * ay;
          c.beginPath();
          c.moveTo(sx, sy);
          c.lineTo(sx + side * r * len, sy - r * 0.06);
          c.stroke();
        }
      }
      c.restore();
    };

    const drawLaughAccents = (
      c: CanvasRenderingContext2D,
      cx: number,
      hy: number,
      r: number,
      priHex: string,
      t: number
    ) => {
      c.save();
      // Delicate joyful tear-of-joy glints at outer corners of eyes
      const shimmer = 0.65 + 0.35 * Math.sin(t * 3.0);
      for (const side of [-1, 1]) {
        const tx = cx + side * r * 0.34;
        const ty = hy + r * 0.1 + Math.sin(t * 2.6 + side) * r * 0.012;
        c.beginPath();
        c.moveTo(tx, ty - r * 0.04);
        c.quadraticCurveTo(tx + side * r * 0.055, ty + r * 0.02, tx + side * r * 0.035, ty + r * 0.05);
        c.quadraticCurveTo(tx, ty + r * 0.06, tx - side * r * 0.015, ty + r * 0.02);
        c.closePath();
        c.fillStyle = `rgba(145, 232, 255, ${(0.78 * shimmer).toFixed(3)})`;
        c.fill();
      }

      // Soft upbeat chuckle arcs floating gently near cheeks
      c.strokeStyle = hexToRgba(priHex, 0.62 * shimmer);
      c.lineWidth = Math.max(1.6, r * 0.018);
      c.lineCap = 'round';
      for (const side of [-1, 1]) {
        const ax = cx + side * r * 0.66;
        const ay = hy - r * 0.08 + Math.sin(t * 2.8) * r * 0.015;
        strokeQtArc(
          c,
          ax - r * 0.06,
          ay - r * 0.08,
          r * 0.12,
          r * 0.16,
          side > 0 ? -45 : 135,
          90
        );
      }
      c.restore();
    };

    const drawDanceHands = (
      c: CanvasRenderingContext2D,
      cx: number,
      hy: number,
      r: number,
      phase: number,
      danceMix: number,
      skinHex: string,
      cuffHex: string,
      rimHex: string,
      inkHex: string
    ) => {
      if (danceMix <= 0.02) return;
      const sw = Math.max(1.8, r * 0.024);
      const s = r * 0.165;

      c.save();
      c.globalAlpha = Math.min(1, danceMix * 1.15);

      for (const side of [-1, 1]) {
        // Alternating upbeat groove pump: one hand lifts as the other dips, plus playful sway
        const wave = Math.sin(phase + (side < 0 ? 0 : Math.PI));
        const doubleBeat = Math.cos(phase * 2) * 0.35;
        const lift = (wave * 0.16 + doubleBeat * 0.04) * danceMix;
        const swayX = Math.cos(phase) * 0.055 * danceMix;

        const hx = cx + side * r * (0.64 + 0.05 * wave) + swayX * r;
        const hyHand = hy + r * (0.66 - 0.12 * danceMix - lift);
        const rot = side * (-0.32 - wave * 0.28);

        c.save();
        c.translate(hx, hyHand);
        c.rotate(rot);

        // Sleeve cuff accent
        drawRoundedRectPath(c, -s * 0.52, s * 0.26, s * 1.04, s * 0.62, s * 0.26);
        c.fillStyle = cuffHex;
        c.fill();
        c.strokeStyle = rimHex;
        c.lineWidth = sw * 0.8;
        c.stroke();

        // Rounded grooving fist / open jazz-hand silhouette
        drawRoundedRectPath(c, -s * 0.62, -s * 0.56, s * 1.24, s * 0.96, s * 0.42);
        c.fillStyle = skinHex;
        c.fill();
        c.strokeStyle = inkHex;
        c.lineWidth = sw;
        c.stroke();

        // Little thumb bump on the inner side
        c.beginPath();
        c.ellipse(-side * s * 0.56, -s * 0.06, s * 0.28, s * 0.2, side * 0.35, 0, Math.PI * 2);
        c.fillStyle = skinHex;
        c.fill();
        c.strokeStyle = inkHex;
        c.lineWidth = sw * 0.85;
        c.stroke();

        // Subtle knuckle groove lines
        c.strokeStyle = 'rgba(14, 18, 24, 0.38)';
        c.lineWidth = sw * 0.6;
        c.lineCap = 'round';
        for (const kx of [-0.22, 0.06, 0.32]) {
          c.beginPath();
          c.moveTo(s * kx, -s * 0.42);
          c.lineTo(s * kx, -s * 0.12);
          c.stroke();
        }

        // Rhythmic motion swoosh arcs above the lifted hand
        if (wave > 0.2) {
          c.strokeStyle = hexToRgba('#F9D67A', Math.min(0.85, (wave - 0.15) * 0.95));
          c.lineWidth = sw * 0.72;
          strokeQtArc(c, -s * 0.78, -s * 1.08, s * 1.56, s * 0.78, 35, 110);
        }

        c.restore();
      }
      c.restore();
    };

    const drawEmotionAccents = (
      c: CanvasRenderingContext2D,
      cx: number,
      hy: number,
      r: number,
      priHex: string,
      amp: number,
      emo: AvatarEmotion,
      t: number,
      emoElapsed: number,
      bobPhase = 0
    ) => {
      if (emo === 'fireworks') {
        drawFireworksOverlay(c, cx, hy + r * 0.08, r, emoElapsed);
        return;
      }
      if (emo === 'cheer') {
        drawCheerConfetti(c, cx, hy + r * 0.08, r, t);
        return;
      }
      if (emo === 'thumbs_up') {
        drawThumbsUpGesture(c, cx, hy, r, priHex, emoElapsed, t);
        return;
      }
      if (emo === 'laugh') {
        drawLaughAccents(c, cx, hy, r, priHex, t);
        return;
      }
      if (emo === 'dance') {
        const beat = Math.abs(Math.sin(bobPhase));
        const palette = ['#F9D67A', '#7DE2A8', '#8BE0FF', '#FF9E7D', '#E3EED4'];

        // Rhythmic beat-swoosh motion lines flanking the groove
        c.save();
        c.lineCap = 'round';
        const swLine = Math.max(1.8, r * 0.02);
        for (const side of [-1, 1]) {
          const pulseA = 0.42 + 0.48 * Math.max(0, Math.sin(bobPhase * (side < 0 ? 1 : -1) + 0.4));
          c.strokeStyle = hexToRgba(side < 0 ? '#F9D67A' : '#7DE2A8', pulseA);
          c.lineWidth = swLine;
          const arcX = cx + side * r * 0.78;
          const arcY = hy - r * 0.06;
          strokeQtArc(
            c,
            arcX - r * 0.14,
            arcY - r * 0.24,
            r * 0.28,
            r * 0.48,
            side > 0 ? -42 : 138,
            84
          );
          c.strokeStyle = hexToRgba('#8BE0FF', pulseA * 0.72);
          c.lineWidth = swLine * 0.75;
          strokeQtArc(
            c,
            arcX + side * r * 0.08 - r * 0.14,
            arcY - r * 0.18,
            r * 0.28,
            r * 0.36,
            side > 0 ? -36 : 144,
            72
          );
        }

        // Bouncing multi-color musical notes & disco sparkles dancing on the beat
        const items: Array<[number, number, string, number, number]> = [
          [-0.84, -0.44, '♪', 0.21, 0],
          [0.82, -0.5, '♫', 0.22, 1],
          [-0.92, 0.04, '♬', 0.18, 2],
          [0.9, 0.08, '♪', 0.19, 3],
          [-0.58, -0.84, '✦', 0.16, 4],
          [0.58, -0.82, '★', 0.15, 0],
        ];
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        items.forEach(([ox, oy, ch, sz, ci], idx) => {
          const hop = Math.sin(bobPhase * 2 + idx * 1.15);
          const sway = Math.cos(bobPhase + idx * 0.9) * r * 0.045;
          const dy = -Math.abs(hop) * r * 0.085;
          const scale = 0.9 + 0.22 * beat;
          const nx = cx + r * ox + sway;
          const ny = hy + r * oy + dy;
          c.save();
          c.translate(nx, ny);
          c.rotate(Math.sin(bobPhase + idx) * 0.22);
          c.scale(scale, scale);
          c.font = `800 ${Math.max(12, Math.round(r * sz))}px "Plus Jakarta Sans", sans-serif`;
          c.fillStyle = hexToRgba(palette[ci], Math.min(1, 0.8 + 0.2 * amp));
          c.fillText(ch, 0, 0);
          c.restore();
        });
        c.restore();
      } else if (emo === 'happy' || emo === 'smile') {
        const sparkles: Array<[number, number, number]> =
          emo === 'happy'
            ? [
                [-0.72, -0.28, 0.105],
                [0.72, -0.38, 0.115],
                [0.66, 0.26, 0.08],
                [-0.64, 0.24, 0.075],
              ]
            : [
                [-0.68, -0.22, 0.085],
                [0.68, -0.32, 0.095],
              ];
        sparkles.forEach(([sx, sy, sr], idx) => {
          const tw = 0.6 + 0.4 * Math.sin(t * 2.0 + idx * 1.9);
          const scx = cx + r * sx;
          const scy = hy + r * sy;
          const ss = r * sr * (0.9 + 0.2 * tw);
          c.beginPath();
          c.moveTo(scx, scy - ss);
          c.lineTo(scx + ss * 0.28, scy - ss * 0.28);
          c.lineTo(scx + ss, scy);
          c.lineTo(scx + ss * 0.28, scy + ss * 0.28);
          c.lineTo(scx, scy + ss);
          c.lineTo(scx - ss * 0.28, scy + ss * 0.28);
          c.lineTo(scx - ss, scy);
          c.lineTo(scx - ss * 0.28, scy - ss * 0.28);
          c.closePath();
          c.fillStyle = hexToRgba(emo === 'happy' && idx === 1 ? '#F9D67A' : priHex, (150 + 100 * tw) / 255);
          c.fill();
        });
      } else if (emo === 'caring') {
        c.font = `700 ${Math.max(12, Math.round(r * 0.17))}px "Plus Jakarta Sans", sans-serif`;
        c.textAlign = 'center';
        const pulse = 0.6 + 0.4 * Math.sin(t * 2.6);
        c.fillStyle = `rgba(255, 115, 155, ${(185 + 65 * pulse) / 255})`;
        c.fillText('♥', cx + r * 0.66, hy - r * 0.36);
      } else {
        const sparkles: Array<[number, number, number]> = [
          [-0.68, -0.18, 0.09],
          [0.68, -0.34, 0.1],
          [0.62, 0.3, 0.065],
        ];
        sparkles.forEach(([sx, sy, sr], idx) => {
          const tw = 0.55 + 0.45 * Math.sin(t * (emo === 'thinking' ? 3.2 : 1.8) + idx * 2.1);
          const scx = cx + r * sx;
          const scy = hy + r * sy;
          const ss = r * sr * (0.85 + 0.25 * amp);
          c.beginPath();
          c.moveTo(scx, scy - ss);
          c.lineTo(scx + ss * 0.28, scy - ss * 0.28);
          c.lineTo(scx + ss, scy);
          c.lineTo(scx + ss * 0.28, scy + ss * 0.28);
          c.lineTo(scx, scy + ss);
          c.lineTo(scx - ss * 0.28, scy + ss * 0.28);
          c.lineTo(scx - ss, scy);
          c.lineTo(scx - ss * 0.28, scy - ss * 0.28);
          c.closePath();
          c.fillStyle = hexToRgba(priHex, (130 + 120 * tw) / 255);
          c.fill();
        });
      }
    };

    const drawClosedEarsHeadphones = (
      c: CanvasRenderingContext2D,
      cx: number,
      hy: number,
      r: number,
      sw: number,
      cover: number,
      earOffsetX = 0.48,
      earY = 0.06,
      bandTopY = -0.78
    ) => {
      if (cover <= 0.02) return;
      c.save();
      c.globalAlpha = Math.min(1, cover * 1.15);
      const slide = (1 - cover) * r * 0.16;

      // Over-head curved headband
      c.beginPath();
      c.moveTo(cx - r * earOffsetX - slide, hy + r * earY);
      c.quadraticCurveTo(cx - r * (earOffsetX + 0.08), hy + r * bandTopY, cx, hy + r * bandTopY);
      c.quadraticCurveTo(cx + r * (earOffsetX + 0.08), hy + r * bandTopY, cx + r * earOffsetX + slide, hy + r * earY);
      c.strokeStyle = '#0E1218';
      c.lineWidth = sw * 2.3;
      c.lineCap = 'round';
      c.stroke();
      c.strokeStyle = PALETTE.ATTN_CORAL;
      c.lineWidth = sw * 0.85;
      c.stroke();

      // Padded over-ear cups closing both ears
      for (const side of [-1, 1]) {
        const cupCx = cx + side * (r * earOffsetX + slide);
        const cupCy = hy + r * earY;
        const cupW = r * 0.2;
        const cupH = r * 0.34;

        // Soft inner ear cushion pressed tight against ear
        drawRoundedRectPath(
          c,
          cupCx - side * r * 0.04 - cupW * 0.45,
          cupCy - cupH * 0.46,
          cupW * 0.9,
          cupH * 0.92,
          r * 0.08
        );
        c.fillStyle = '#1E2733';
        c.fill();

        // Outer earcup shell
        drawRoundedRectPath(c, cupCx - cupW * 0.5, cupCy - cupH * 0.5, cupW, cupH, r * 0.09);
        c.fillStyle = '#0E1218';
        c.fill();
        c.strokeStyle = PALETTE.ATTN_CORAL;
        c.lineWidth = sw * 0.85;
        c.stroke();

        // Crisp muted-ear slash / X icon on each cup
        const mx = cupCx;
        const my = cupCy;
        const ms = r * 0.042;
        c.strokeStyle = PALETTE.ATTN_CORAL;
        c.lineWidth = sw * 0.72;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(mx - ms, my - ms);
        c.lineTo(mx + ms, my + ms);
        c.moveTo(mx + ms, my - ms);
        c.lineTo(mx - ms, my + ms);
        c.stroke();
      }
      c.restore();
    };

    const paintMinimalBoy = (
      c: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      priHex: string,
      accHex: string,
      sim: SimState,
      emo: AvatarEmotion,
      speaking: boolean,
      earCover: number,
      voiceMuted: boolean
    ) => {
      const amp = sim.glow;
      const thinking = emo === 'thinking';
      const hy = cy - r * 0.1 + sim.bob * r;

      // Subtle inner audio ring
      const ringR = r * (1.06 + 0.045 * amp);
      c.beginPath();
      c.arc(cx, hy + r * 0.12, ringR, 0, Math.PI * 2);
      c.strokeStyle = hexToRgba(priHex, (55 + 95 * amp) / 255);
      c.lineWidth = 1.6;
      c.stroke();

      const ink = '#0E1218';
      const hairCol = '#12161E';
      const skin = '#EEF4F8';
      const skinShadow = '#CEDCE8';
      const rim = hexToRgba(priHex, (185 + 65 * amp) / 255);
      const sw = Math.max(2.0, r * 0.032);

      // Hoodie shoulders
      const neckY = hy + r * 0.56;
      const shY = hy + r * 0.86;
      const botY = hy + r * 1.24;
      c.beginPath();
      c.moveTo(cx - r * 0.78, botY);
      c.quadraticCurveTo(cx - r * 0.76, shY, cx - r * 0.34, neckY + r * 0.06);
      c.lineTo(cx + r * 0.34, neckY + r * 0.06);
      c.quadraticCurveTo(cx + r * 0.76, shY, cx + r * 0.78, botY);
      c.closePath();
      c.fillStyle = '#161C26';
      c.fill();
      c.strokeStyle = rim;
      c.lineWidth = sw * 0.9;
      c.stroke();

      // Neck
      drawRoundedRectPath(c, cx - r * 0.15, hy + r * 0.38, r * 0.3, r * 0.3, r * 0.08);
      c.fillStyle = skinShadow;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = sw * 0.85;
      c.stroke();

      // Neck-resting headphones (fade out as Herba puts them over his ears when mic is muted)
      if (earCover < 0.85) {
        c.save();
        c.globalAlpha = Math.max(0, 1 - earCover * 1.35);
        c.lineCap = 'round';
        c.strokeStyle = ink;
        c.lineWidth = sw * 2.1;
        strokeQtArc(c, cx - r * 0.34, neckY + r * 0.02, r * 0.68, r * 0.36, 195, 150);
        c.strokeStyle = rim;
        c.lineWidth = sw * 0.7;
        strokeQtArc(c, cx - r * 0.34, neckY + r * 0.02, r * 0.68, r * 0.36, 195, 150);

        for (const side of [-1, 1]) {
          const cupCx = cx + side * r * 0.3;
          const cupCy = neckY + r * 0.24;
          drawRoundedRectPath(c, cupCx - r * 0.1, cupCy - r * 0.14, r * 0.2, r * 0.28, r * 0.08);
          c.fillStyle = ink;
          c.fill();
          c.strokeStyle = rim;
          c.lineWidth = sw * 0.75;
          c.stroke();

          const ledHex = speaking ? accHex : priHex;
          c.beginPath();
          c.moveTo(cupCx, cupCy - r * 0.07);
          c.lineTo(cupCx, cupCy + r * 0.07);
          c.strokeStyle = hexToRgba(ledHex, (160 + 95 * amp) / 255);
          c.lineWidth = sw * 0.65;
          c.stroke();
        }
        c.restore();
      }

      // Ears
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(cx + side * r * 0.45, hy + r * 0.07, r * 0.085, r * 0.125, 0, 0, Math.PI * 2);
        c.fillStyle = skin;
        c.fill();
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.9;
        c.stroke();
      }

      // Smooth rounded face
      c.beginPath();
      c.moveTo(cx - r * 0.44, hy - r * 0.06);
      c.quadraticCurveTo(cx - r * 0.45, hy - r * 0.56, cx, hy - r * 0.56);
      c.quadraticCurveTo(cx + r * 0.45, hy - r * 0.56, cx + r * 0.44, hy - r * 0.06);
      c.quadraticCurveTo(cx + r * 0.42, hy + r * 0.46, cx, hy + r * 0.52);
      c.quadraticCurveTo(cx - r * 0.42, hy + r * 0.46, cx - r * 0.44, hy - r * 0.06);
      c.closePath();
      c.fillStyle = skin;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = sw;
      c.stroke();

      // Spiky dark hair
      c.beginPath();
      c.moveTo(cx - r * 0.46, hy - r * 0.04);
      c.lineTo(cx - r * 0.54, hy - r * 0.24);
      c.lineTo(cx - r * 0.45, hy - r * 0.34);
      c.lineTo(cx - r * 0.52, hy - r * 0.5);
      c.lineTo(cx - r * 0.3, hy - r * 0.54);
      c.lineTo(cx - r * 0.22, hy - r * 0.72);
      c.lineTo(cx - r * 0.02, hy - r * 0.62);
      c.lineTo(cx + r * 0.14, hy - r * 0.74);
      c.lineTo(cx + r * 0.28, hy - r * 0.58);
      c.lineTo(cx + r * 0.5, hy - r * 0.54);
      c.lineTo(cx + r * 0.44, hy - r * 0.35);
      c.lineTo(cx + r * 0.54, hy - r * 0.24);
      c.lineTo(cx + r * 0.45, hy - r * 0.04);
      c.quadraticCurveTo(cx + r * 0.32, hy - r * 0.24, cx + r * 0.18, hy - r * 0.14);
      c.quadraticCurveTo(cx + r * 0.08, hy - r * 0.28, cx, hy - r * 0.12);
      c.quadraticCurveTo(cx - r * 0.12, hy - r * 0.28, cx - r * 0.24, hy - r * 0.14);
      c.quadraticCurveTo(cx - r * 0.36, hy - r * 0.24, cx - r * 0.46, hy - r * 0.04);
      c.closePath();
      c.fillStyle = hairCol;
      c.fill();
      c.strokeStyle = rim;
      c.lineWidth = sw * 0.7;
      c.stroke();

      // Hair specular highlight arcs
      c.strokeStyle = 'rgba(230, 245, 255, 0.74)';
      c.lineWidth = sw * 0.55;
      strokeQtArc(c, cx - r * 0.26, hy - r * 0.5, r * 0.18, r * 0.1, 20, 120);
      strokeQtArc(c, cx + r * 0.08, hy - r * 0.5, r * 0.18, r * 0.1, 40, 120);

      // Expressive eyebrows (bob playfully on the beat during dance)
      const danceBrow = sim.danceMix * Math.sin(sim.bobPhase * 2) * -r * 0.028;
      const browL = (thinking ? -r * 0.03 : 0) + danceBrow;
      const browR = (thinking ? -r * 0.06 : speaking ? -r * 0.02 : 0) + danceBrow;
      c.strokeStyle = ink;
      c.lineWidth = sw * 1.45;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx - r * 0.28, hy - r * 0.08 + browL);
      c.lineTo(cx - r * 0.1, hy - r * 0.09 + browL);
      c.moveTo(cx + r * 0.1, hy - r * 0.09 + browR);
      c.lineTo(cx + r * 0.28, hy - r * 0.07 + browR);
      c.stroke();

      // Eyes
      const eyeY = hy + r * 0.05;
      const eyeVis = Math.max(0.05, 1.0 - sim.blink);
      const emoElapsed = Math.max(0, sim.t - sim.emoStartT);
      const isJoyEyes = emo === 'happy' || emo === 'dance' || emo === 'cheer';
      const isLaughEyes = emo === 'laugh';
      const isThumbsWink = emo === 'thumbs_up' && emoElapsed < 0.7;

      // Soft rosy cheeks for warm/joyful emotions
      if (emo === 'laugh') drawCheekBlush(c, cx, hy, r, 0.42);
      else if (emo === 'happy' || emo === 'cheer' || emo === 'fireworks' || emo === 'dance')
        drawCheekBlush(c, cx, hy, r, 0.28);
      else if (emo === 'smile' || emo === 'thumbs_up' || emo === 'caring')
        drawCheekBlush(c, cx, hy, r, 0.18);

      for (const side of [-1, 1]) {
        const ex = cx + side * r * 0.185;
        if (isLaughEyes) {
          // Crinkled joyful laughing eyes (> < curves)
          c.strokeStyle = ink;
          c.lineWidth = sw * 1.2;
          c.lineCap = 'round';
          c.beginPath();
          if (side < 0) {
            c.moveTo(ex - r * 0.075, eyeY - r * 0.045);
            c.quadraticCurveTo(ex + r * 0.055, eyeY, ex - r * 0.075, eyeY + r * 0.045);
          } else {
            c.moveTo(ex + r * 0.075, eyeY - r * 0.045);
            c.quadraticCurveTo(ex - r * 0.055, eyeY, ex + r * 0.075, eyeY + r * 0.045);
          }
          c.stroke();
        } else if (isJoyEyes || (isThumbsWink && side > 0)) {
          c.strokeStyle = ink;
          c.lineWidth = sw * 1.15;
          strokeQtArc(c, ex - r * 0.085, eyeY - r * 0.04, r * 0.17, r * 0.12, 20, 140);
        } else if (eyeVis < 0.22) {
          c.strokeStyle = ink;
          c.lineWidth = sw * 1.15;
          strokeQtArc(c, ex - r * 0.09, eyeY - r * 0.04, r * 0.18, r * 0.1, 195, 150);
        } else {
          const gx = ex + sim.gazeX * r * 0.035;
          const gy = eyeY + sim.gazeY * r * 0.025;
          const er = r * (emo === 'excited' || emo === 'fireworks' ? 0.086 : 0.075);
          c.beginPath();
          c.ellipse(gx, gy, er, er * 1.12 * eyeVis, 0, 0, Math.PI * 2);
          c.fillStyle = ink;
          c.fill();
          c.beginPath();
          c.ellipse(gx - er * 0.3, gy - er * 0.32 * eyeVis, er * 0.28, er * 0.28 * eyeVis, 0, 0, Math.PI * 2);
          c.fillStyle = '#FFFFFF';
          c.fill();
          if (emo === 'fireworks' || emo === 'smile' || emo === 'thumbs_up') {
            c.beginPath();
            c.ellipse(gx + er * 0.28, gy + er * 0.24 * eyeVis, er * 0.16, er * 0.16 * eyeVis, 0, 0, Math.PI * 2);
            c.fillStyle = emo === 'fireworks' ? '#F9D67A' : '#FFFFFF';
            c.fill();
          }
        }
      }

      // Round tinted glasses
      const lensR = r * 0.145;
      c.fillStyle = 'rgba(180, 240, 255, 0.08)';
      c.strokeStyle = ink;
      c.lineWidth = sw * 0.88;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(cx + side * r * 0.19, eyeY, lensR, lensR * 0.94, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.beginPath();
      c.moveTo(cx - r * 0.045, eyeY - r * 0.01);
      c.lineTo(cx + r * 0.045, eyeY - r * 0.01);
      c.moveTo(cx - r * 0.335, eyeY - r * 0.02);
      c.lineTo(cx - r * 0.43, eyeY - r * 0.03);
      c.moveTo(cx + r * 0.335, eyeY - r * 0.02);
      c.lineTo(cx + r * 0.43, eyeY - r * 0.03);
      c.stroke();

      // Nose
      c.beginPath();
      c.moveTo(cx, hy + r * 0.17);
      c.lineTo(cx - r * 0.02, hy + r * 0.23);
      c.strokeStyle = ink;
      c.lineWidth = sw * 0.78;
      c.stroke();

      // Mouth / Lip-Sync (X on mouth strictly when Herba voice replies are Off)
      const my = hy + r * 0.34;
      if (voiceMuted) {
        c.strokeStyle = PALETTE.INDIGO_VIOLET;
        c.lineWidth = sw * 0.95;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cx - r * 0.055, my - r * 0.032);
        c.lineTo(cx + r * 0.055, my + r * 0.032);
        c.moveTo(cx + r * 0.055, my - r * 0.032);
        c.lineTo(cx - r * 0.055, my + r * 0.032);
        c.stroke();
      } else if (sim.mouth > 0.06) {
        const mw = r * (0.11 + 0.07 * Math.max(0, sim.wide));
        const mh = r * (0.04 + 0.11 * sim.mouth);
        drawRoundedRectPath(c, cx - mw, my - mh * 0.5, mw * 2, mh, mh * 0.45);
        c.fillStyle = '#2A161E';
        c.fill();
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.85;
        c.stroke();
      } else if (emo === 'laugh') {
        const chuckle = 0.88 + 0.18 * Math.sin(sim.t * 7.5);
        c.fillStyle = '#2A161E';
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.85;
        fillStrokeQtChord(c, cx - r * 0.145, my - r * 0.065, r * 0.29, r * 0.18 * chuckle, 180, 180, true, true);
        // Subtle smiling upper teeth line
        c.beginPath();
        c.moveTo(cx - r * 0.1, my - r * 0.005);
        c.lineTo(cx + r * 0.1, my - r * 0.005);
        c.strokeStyle = '#F5FAFF';
        c.lineWidth = sw * 0.8;
        c.stroke();
      } else if (
        emo === 'happy' ||
        emo === 'dance' ||
        emo === 'excited' ||
        emo === 'cheer' ||
        emo === 'fireworks' ||
        emo === 'thumbs_up'
      ) {
        c.fillStyle = '#F5FAFF';
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.85;
        fillStrokeQtChord(c, cx - r * 0.13, my - r * 0.055, r * 0.26, r * 0.14, 180, 180, true, true);
      } else if (emo === 'smile') {
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.95;
        c.lineCap = 'round';
        strokeQtArc(c, cx - r * 0.13, my - r * 0.075, r * 0.26, r * 0.13, 195, 150);
      } else if (thinking) {
        c.beginPath();
        c.moveTo(cx - r * 0.07, my + r * 0.01);
        c.lineTo(cx + r * 0.07, my - r * 0.015);
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.9;
        c.stroke();
      } else {
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.9;
        strokeQtArc(c, cx - r * 0.1, my - r * 0.06, r * 0.2, r * 0.1, 200, 140);
      }

      // Energetic rhythmic grooving hands during dance
      drawDanceHands(c, cx, hy, r, sim.bobPhase, sim.danceMix, skin, '#161C26', rim, ink);

      // Close ears with headphones when mic is muted
      drawClosedEarsHeadphones(c, cx, hy, r, sw, earCover, 0.49, 0.06, -0.82);

      drawEmotionAccents(c, cx, hy, r, priHex, amp, emo, sim.t, emoElapsed, sim.bobPhase);
    };

    const paintHandsomeBoy = (
      c: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      priHex: string,
      _accHex: string,
      sim: SimState,
      emo: AvatarEmotion,
      speaking: boolean,
      earCover: number,
      voiceMuted: boolean
    ) => {
      const amp = sim.glow;
      const thinking = emo === 'thinking';
      const hy = cy - r * 0.08 + sim.bob * r;
      const ink = '#121012';
      const hairCol = '#181618';
      const skin = '#9C5C3C';
      const skinSh = '#7C442A';
      const skinHi = '#B4724E';
      const tee = '#121418';
      const sw = Math.max(2.2, r * 0.032);

      // Shoulders
      const neckY = hy + r * 0.52;
      const shY = hy + r * 0.84;
      const botY = hy + r * 1.24;
      c.beginPath();
      c.moveTo(cx - r * 0.82, botY);
      c.quadraticCurveTo(cx - r * 0.78, shY, cx - r * 0.28, neckY + r * 0.08);
      c.lineTo(cx + r * 0.28, neckY + r * 0.08);
      c.quadraticCurveTo(cx + r * 0.78, shY, cx + r * 0.82, botY);
      c.closePath();
      c.fillStyle = tee;
      c.fill();
      c.strokeStyle = hexToRgba(priHex, (150 + 70 * amp) / 255);
      c.lineWidth = sw * 0.85;
      c.stroke();

      // Neck & chin shadow
      drawRoundedRectPath(c, cx - r * 0.15, hy + r * 0.36, r * 0.3, r * 0.3, r * 0.08);
      c.fillStyle = skin;
      c.fill();
      c.strokeStyle = ink;
      c.stroke();
      c.beginPath();
      c.ellipse(cx, hy + r * 0.48, r * 0.15, r * 0.07, 0, 0, Math.PI * 2);
      c.fillStyle = skinSh;
      c.fill();

      // Silver chain necklace
      c.strokeStyle = '#D7E1EB';
      c.lineWidth = Math.max(1.8, r * 0.024);
      c.lineCap = 'round';
      strokeQtArc(c, cx - r * 0.22, neckY + r * 0.02, r * 0.44, r * 0.42, 195, 150);

      // Ears
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(cx + side * r * 0.44, hy + r * 0.08, r * 0.09, r * 0.13, 0, 0, Math.PI * 2);
        c.fillStyle = side < 0 ? skin : skinHi;
        c.fill();
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.9;
        c.stroke();
      }

      // Face
      c.beginPath();
      c.moveTo(cx - r * 0.43, hy - r * 0.06);
      c.quadraticCurveTo(cx - r * 0.44, hy - r * 0.54, cx, hy - r * 0.54);
      c.quadraticCurveTo(cx + r * 0.44, hy - r * 0.54, cx + r * 0.43, hy - r * 0.06);
      c.quadraticCurveTo(cx + r * 0.4, hy + r * 0.46, cx, hy + r * 0.51);
      c.quadraticCurveTo(cx - r * 0.4, hy + r * 0.46, cx - r * 0.43, hy - r * 0.06);
      c.closePath();
      c.fillStyle = skin;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = sw;
      c.stroke();

      // Fluffy wavy hair
      c.beginPath();
      c.moveTo(cx - r * 0.44, hy - r * 0.02);
      c.quadraticCurveTo(cx - r * 0.56, hy - r * 0.18, cx - r * 0.5, hy - r * 0.34);
      c.quadraticCurveTo(cx - r * 0.58, hy - r * 0.48, cx - r * 0.36, hy - r * 0.54);
      c.quadraticCurveTo(cx - r * 0.32, hy - r * 0.72, cx - r * 0.08, hy - r * 0.66);
      c.quadraticCurveTo(cx + r * 0.06, hy - r * 0.8, cx + r * 0.22, hy - r * 0.66);
      c.quadraticCurveTo(cx + r * 0.46, hy - r * 0.7, cx + r * 0.48, hy - r * 0.46);
      c.quadraticCurveTo(cx + r * 0.6, hy - r * 0.34, cx + r * 0.48, hy - r * 0.18);
      c.quadraticCurveTo(cx + r * 0.5, hy - r * 0.04, cx + r * 0.42, hy - r * 0.02);
      c.quadraticCurveTo(cx + r * 0.3, hy - r * 0.24, cx + r * 0.14, hy - r * 0.12);
      c.quadraticCurveTo(cx + r * 0.02, hy - r * 0.26, cx - r * 0.1, hy - r * 0.1);
      c.quadraticCurveTo(cx - r * 0.26, hy - r * 0.28, cx - r * 0.44, hy - r * 0.02);
      c.closePath();
      c.fillStyle = hairCol;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = sw * 0.85;
      c.stroke();

      // Thick brows (playful beat bounce during dance)
      const danceBrow = sim.danceMix * Math.sin(sim.bobPhase * 2) * -r * 0.028;
      const bL = (thinking ? -r * 0.03 : 0) + danceBrow;
      const bR = (thinking ? -r * 0.06 : speaking ? -r * 0.02 : 0) + danceBrow;
      c.strokeStyle = ink;
      c.lineWidth = sw * 1.9;
      c.beginPath();
      c.moveTo(cx - r * 0.28, hy - r * 0.09 + bL);
      c.lineTo(cx - r * 0.1, hy - r * 0.11 + bL);
      c.moveTo(cx + r * 0.1, hy - r * 0.11 + bR);
      c.lineTo(cx + r * 0.28, hy - r * 0.08 + bR);
      c.stroke();

      // Eyes
      const eyeY = hy + r * 0.05;
      const eyeVis = Math.max(0.06, 1 - sim.blink);
      const emoElapsed = Math.max(0, sim.t - sim.emoStartT);
      const isJoyEyes = emo === 'happy' || emo === 'dance' || emo === 'cheer';
      const isLaughEyes = emo === 'laugh';
      const isThumbsWink = emo === 'thumbs_up' && emoElapsed < 0.7;

      if (emo === 'laugh') drawCheekBlush(c, cx, hy, r, 0.34, 0.19);
      else if (emo === 'happy' || emo === 'cheer' || emo === 'fireworks' || emo === 'dance')
        drawCheekBlush(c, cx, hy, r, 0.22, 0.19);
      else if (emo === 'smile' || emo === 'thumbs_up')
        drawCheekBlush(c, cx, hy, r, 0.14, 0.19);

      for (const side of [-1, 1]) {
        const ex = cx + side * r * 0.185;
        if (isLaughEyes) {
          c.strokeStyle = ink;
          c.lineWidth = sw * 1.25;
          c.lineCap = 'round';
          c.beginPath();
          if (side < 0) {
            c.moveTo(ex - r * 0.075, eyeY - r * 0.045);
            c.quadraticCurveTo(ex + r * 0.055, eyeY, ex - r * 0.075, eyeY + r * 0.045);
          } else {
            c.moveTo(ex + r * 0.075, eyeY - r * 0.045);
            c.quadraticCurveTo(ex - r * 0.055, eyeY, ex + r * 0.075, eyeY + r * 0.045);
          }
          c.stroke();
        } else if (isJoyEyes || (isThumbsWink && side > 0)) {
          c.strokeStyle = ink;
          c.lineWidth = sw * 1.25;
          strokeQtArc(c, ex - r * 0.09, eyeY - r * 0.04, r * 0.18, r * 0.12, 20, 140);
        } else if (eyeVis < 0.24) {
          c.strokeStyle = ink;
          c.lineWidth = sw * 1.15;
          strokeQtArc(c, ex - r * 0.09, eyeY - r * 0.04, r * 0.18, r * 0.1, 195, 150);
        } else {
          const ew = r * 0.09;
          const eh = r * 0.08 * eyeVis;
          c.beginPath();
          c.ellipse(ex, eyeY, ew, eh, 0, 0, Math.PI * 2);
          c.fillStyle = '#F7F3EF';
          c.fill();
          const gx = ex + sim.gazeX * r * 0.035;
          const gy = eyeY + sim.gazeY * r * 0.02;
          c.beginPath();
          c.ellipse(gx, gy, r * 0.058, r * 0.065 * eyeVis, 0, 0, Math.PI * 2);
          c.fillStyle = ink;
          c.fill();
          if (emo === 'fireworks') {
            c.beginPath();
            c.arc(gx - r * 0.02, gy - r * 0.02, r * 0.018, 0, Math.PI * 2);
            c.fillStyle = '#F9D67A';
            c.fill();
          }
          c.beginPath();
          c.moveTo(ex - ew, eyeY - eh * 0.85);
          c.lineTo(ex + ew, eyeY - eh * 0.85);
          c.strokeStyle = ink;
          c.lineWidth = sw * 1.2;
          c.stroke();
        }
      }

      // Nose & Mouth
      c.strokeStyle = ink;
      c.lineWidth = sw * 0.8;
      strokeQtArc(c, cx - r * 0.02, hy + r * 0.14, r * 0.06, r * 0.08, -70, 150);
      const my = hy + r * 0.32;
      if (voiceMuted) {
        c.strokeStyle = '#F5F9EF';
        c.lineWidth = sw * 0.95;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cx - r * 0.055, my - r * 0.032);
        c.lineTo(cx + r * 0.055, my + r * 0.032);
        c.moveTo(cx + r * 0.055, my - r * 0.032);
        c.lineTo(cx - r * 0.055, my + r * 0.032);
        c.stroke();
      } else if (sim.mouth > 0.06) {
        const mw = r * (0.11 + 0.07 * Math.max(0, sim.wide));
        const mh = r * (0.04 + 0.11 * sim.mouth);
        drawRoundedRectPath(c, cx - mw, my - mh * 0.5, mw * 2, mh, mh * 0.45);
        c.fillStyle = '#361818';
        c.fill();
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.85;
        c.stroke();
      } else if (emo === 'laugh') {
        const chuckle = 0.88 + 0.18 * Math.sin(sim.t * 7.5);
        c.fillStyle = '#361818';
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.85;
        fillStrokeQtChord(c, cx - r * 0.145, my - r * 0.06, r * 0.29, r * 0.175 * chuckle, 180, 180, true, true);
        c.beginPath();
        c.moveTo(cx - r * 0.1, my - r * 0.005);
        c.lineTo(cx + r * 0.1, my - r * 0.005);
        c.strokeStyle = '#F6F2EC';
        c.lineWidth = sw * 0.8;
        c.stroke();
      } else if (
        emo === 'happy' ||
        emo === 'dance' ||
        emo === 'excited' ||
        emo === 'cheer' ||
        emo === 'fireworks' ||
        emo === 'thumbs_up'
      ) {
        c.fillStyle = '#F6F2EC';
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.85;
        fillStrokeQtChord(c, cx - r * 0.13, my - r * 0.055, r * 0.26, r * 0.14, 180, 180, true, true);
      } else if (emo === 'smile') {
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.95;
        c.lineCap = 'round';
        strokeQtArc(c, cx - r * 0.135, my - r * 0.075, r * 0.27, r * 0.13, 195, 150);
      } else {
        c.strokeStyle = ink;
        c.lineWidth = sw * 0.9;
        strokeQtArc(c, cx - r * 0.11, my - r * 0.06, r * 0.22, r * 0.11, 200, 140);
      }

      // Energetic rhythmic grooving hands during dance
      drawDanceHands(
        c,
        cx,
        hy,
        r,
        sim.bobPhase,
        sim.danceMix,
        skin,
        tee,
        hexToRgba(priHex, (165 + 70 * amp) / 255),
        ink
      );

      // Close ears with headphones when mic is muted
      drawClosedEarsHeadphones(c, cx, hy, r, sw, earCover, 0.49, 0.07, -0.84);

      drawEmotionAccents(c, cx, hy, r, priHex, amp, emo, sim.t, emoElapsed, sim.bobPhase);
    };

    const paintCuteRobot = (
      c: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      priHex: string,
      _accHex: string,
      sim: SimState,
      emo: AvatarEmotion,
      speaking: boolean,
      earCover: number,
      voiceMuted: boolean
    ) => {
      const amp = sim.glow;
      const dancing = emo === 'dance' || emo === 'happy' || emo === 'excited';
      const hy = cy - r * 0.14 + sim.bob * r * 1.4;
      const shellHi = '#8EB2C6';
      const shellLo = '#48667A';
      const shellRim = '#324A5A';
      const glowCyan = emo === 'caring' ? '#FFA5C8' : '#91F2FF';

      // Ground shadow
      c.beginPath();
      c.ellipse(cx, hy + r * 1.18, r * 0.42, r * 0.08, 0, 0, Math.PI * 2);
      c.fillStyle = hexToRgba(priHex, (32 + 20 * amp) / 255);
      c.fill();

      // Paddle arms (extra-energetic disco pump when dancing!)
      const isGrooveDance = emo === 'dance';
      const armSpd = isGrooveDance ? 11.2 : dancing ? 8.5 : speaking ? 4.5 : 1.6;
      const armAmp = r * (isGrooveDance ? 0.28 : dancing ? 0.2 : speaking ? 0.09 : 0.03);
      for (const side of [-1, 1]) {
        const armWave = Math.sin(sim.t * armSpd + (side > 0 ? 0 : Math.PI));
        const ax = cx + side * r * (isGrooveDance ? 0.46 + 0.05 * armWave : 0.42);
        const ay = hy + r * (isGrooveDance ? 0.56 : 0.68) + armWave * armAmp;
        const armDeg = isGrooveDance
          ? side * (-42 - armWave * 28)
          : side * (dancing || speaking ? -26 : 12);
        c.save();
        c.translate(ax, ay);
        c.rotate((armDeg * Math.PI) / 180);
        const ag = c.createLinearGradient(-r * 0.1, -r * 0.18, r * 0.1, r * 0.18);
        ag.addColorStop(0, shellHi);
        ag.addColorStop(1, shellLo);
        c.beginPath();
        c.ellipse(0, 0, r * 0.11, r * 0.22, 0, 0, Math.PI * 2);
        c.fillStyle = ag;
        c.fill();
        c.strokeStyle = shellRim;
        c.lineWidth = 1.3;
        c.stroke();
        c.restore();
      }

      // Teardrop torso
      const tg = c.createLinearGradient(cx - r * 0.34, hy + r * 0.4, cx + r * 0.34, hy + r * 1.02);
      tg.addColorStop(0, shellHi);
      tg.addColorStop(1, shellLo);
      c.beginPath();
      c.moveTo(cx - r * 0.34, hy + r * 0.42);
      c.quadraticCurveTo(cx, hy + r * 0.36, cx + r * 0.34, hy + r * 0.42);
      c.quadraticCurveTo(cx + r * 0.36, hy + r * 0.98, cx, hy + r * 1.04);
      c.quadraticCurveTo(cx - r * 0.36, hy + r * 0.98, cx - r * 0.34, hy + r * 0.42);
      c.closePath();
      c.fillStyle = tg;
      c.fill();
      c.strokeStyle = shellRim;
      c.lineWidth = 1.5;
      c.stroke();

      // Antenna
      const antBaseY = hy - r * 0.56;
      const antTopY = hy - r * 0.86;
      drawRoundedRectPath(c, cx - r * 0.13, antBaseY - r * 0.04, r * 0.26, r * 0.08, 4);
      c.fillStyle = shellLo;
      c.fill();
      c.strokeStyle = shellRim;
      c.lineWidth = 1.2;
      c.stroke();
      c.beginPath();
      c.moveTo(cx, antBaseY - r * 0.04);
      c.lineTo(cx, antTopY);
      c.strokeStyle = shellHi;
      c.lineWidth = Math.max(3, r * 0.05);
      c.stroke();
      c.beginPath();
      c.arc(cx, antTopY, r * (emo === 'dance' ? 0.095 + 0.018 * Math.abs(Math.sin(sim.bobPhase * 2)) : 0.085), 0, Math.PI * 2);
      c.fillStyle =
        emo === 'dance'
          ? Math.sin(sim.bobPhase * 2) > 0
            ? '#F9D67A'
            : glowCyan
          : speaking || dancing
          ? glowCyan
          : shellHi;
      c.fill();
      c.strokeStyle = shellRim;
      c.lineWidth = 1.2;
      c.stroke();

      // Dome head
      const hg = c.createLinearGradient(cx - r * 0.62, hy - r * 0.56, cx + r * 0.62, hy + r * 0.38);
      hg.addColorStop(0, shellHi);
      hg.addColorStop(1, shellLo);
      drawRoundedRectPath(c, cx - r * 0.62, hy - r * 0.56, r * 1.24, r * 0.94, r * 0.44);
      c.fillStyle = hg;
      c.fill();
      c.strokeStyle = shellRim;
      c.lineWidth = 1.6;
      c.stroke();

      // Glossy dark visor
      const vg = c.createLinearGradient(cx - r * 0.46, hy - r * 0.34, cx + r * 0.46, hy + r * 0.24);
      vg.addColorStop(0, '#0C121C');
      vg.addColorStop(1, '#05080E');
      drawRoundedRectPath(c, cx - r * 0.46, hy - r * 0.34, r * 0.92, r * 0.58, r * 0.22);
      c.fillStyle = vg;
      c.fill();
      c.strokeStyle = 'rgba(180, 225, 245, 0.38)';
      c.lineWidth = 1.4;
      c.stroke();

      // Glowing visor eyes
      const eyeY = hy - r * 0.1;
      const eyeVis = Math.max(0.1, 1 - sim.blink);
      const emoElapsed = Math.max(0, sim.t - sim.emoStartT);
      const isLaughEyes = emo === 'laugh';
      const isJoyEyes = emo === 'happy' || emo === 'cheer' || emo === 'dance';
      const isThumbsWink = emo === 'thumbs_up' && emoElapsed < 0.7;

      for (const side of [-1, 1]) {
        const ex = cx + side * r * 0.19 + sim.gazeX * r * 0.04;
        const ey = eyeY + sim.gazeY * r * 0.03;
        if (isLaughEyes) {
          c.strokeStyle = glowCyan;
          c.lineWidth = Math.max(2.6, r * 0.038);
          c.lineCap = 'round';
          c.beginPath();
          if (side < 0) {
            c.moveTo(ex - r * 0.08, ey - r * 0.05);
            c.quadraticCurveTo(ex + r * 0.06, ey, ex - r * 0.08, ey + r * 0.05);
          } else {
            c.moveTo(ex + r * 0.08, ey - r * 0.05);
            c.quadraticCurveTo(ex - r * 0.06, ey, ex + r * 0.08, ey + r * 0.05);
          }
          c.stroke();
        } else if (isJoyEyes || (isThumbsWink && side > 0)) {
          c.strokeStyle = glowCyan;
          c.lineWidth = Math.max(2.8, r * 0.04);
          strokeQtArc(c, ex - r * 0.1, ey - r * 0.04, r * 0.2, r * 0.13, 20, 140);
        } else if (eyeVis < 0.24) {
          c.strokeStyle = glowCyan;
          c.lineWidth = Math.max(2.6, r * 0.038);
          strokeQtArc(c, ex - r * 0.1, ey - r * 0.04, r * 0.2, r * 0.12, 195, 150);
        } else {
          const ew = r * 0.125;
          const eh = r * 0.115 * eyeVis;
          const bloom = c.createRadialGradient(ex, ey, 0, ex, ey, ew * 1.7);
          bloom.addColorStop(0, hexToRgba(glowCyan, (160 + 80 * amp) / 255));
          bloom.addColorStop(1, hexToRgba(glowCyan, 0));
          c.fillStyle = bloom;
          c.beginPath();
          c.ellipse(ex, ey, ew * 1.5, eh * 1.5, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = emo === 'fireworks' ? '#F9D67A' : glowCyan;
          fillStrokeQtChord(c, ex - ew, ey - eh, ew * 2, eh * 2, 0, 180, true, false);
        }
      }

      // Visor mouth (X strictly when Herba voice replies are Off)
      const my = hy + r * 0.06;
      if (voiceMuted) {
        c.strokeStyle = PALETTE.ATTN_CORAL;
        c.lineWidth = Math.max(2.6, r * 0.035);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cx - r * 0.065, my - r * 0.04);
        c.lineTo(cx + r * 0.065, my + r * 0.04);
        c.moveTo(cx + r * 0.065, my - r * 0.04);
        c.lineTo(cx - r * 0.065, my + r * 0.04);
        c.stroke();
      } else if (speaking && sim.mouth > 0.08) {
        c.fillStyle = glowCyan;
        const mw = r * (0.11 + 0.05 * Math.max(0, sim.wide));
        const mh = r * (0.05 + 0.09 * sim.mouth);
        drawRoundedRectPath(c, cx - mw, my - mh * 0.3, mw * 2, mh, mh * 0.45);
        c.fill();
      } else if (emo === 'laugh') {
        const chuckle = 0.88 + 0.18 * Math.sin(sim.t * 7.5);
        c.fillStyle = glowCyan;
        fillStrokeQtChord(c, cx - r * 0.14, my - r * 0.05, r * 0.28, r * 0.18 * chuckle, 180, 180, true, false);
      } else if (emo === 'smile') {
        c.strokeStyle = glowCyan;
        c.lineWidth = Math.max(2.6, r * 0.036);
        c.lineCap = 'round';
        strokeQtArc(c, cx - r * 0.13, my - r * 0.06, r * 0.26, r * 0.14, 195, 150);
      } else {
        c.fillStyle = glowCyan;
        fillStrokeQtChord(c, cx - r * 0.11, my - r * 0.04, r * 0.22, r * 0.14, 180, 180, true, false);
      }

      // Close robot ear-pods when mic is muted
      if (earCover > 0.02) {
        const sw = Math.max(2.0, r * 0.032);
        drawClosedEarsHeadphones(c, cx, hy, r, sw, earCover, 0.65, -0.06, -0.7);
      }

      drawEmotionAccents(c, cx, hy, r, priHex, amp, emo, sim.t, emoElapsed, sim.bobPhase);
    };

    const paintHoloBlob = (
      c: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      priHex: string,
      _accHex: string,
      sim: SimState,
      emo: AvatarEmotion,
      earCover: number,
      voiceMuted: boolean
    ) => {
      const amp = sim.glow;
      const dancing = emo === 'dance' || emo === 'happy' || emo === 'excited';
      const st = Math.floor(sim.t * 12) / 12;
      const hy = cy - r * 0.08 + sim.bob * r * 1.2;
      const cyan = '#00F0FF';
      const magenta = '#FF1E6E';
      const coreW = '#E4FCFF';

      // Pedestal rings
      const baseY = hy + r * 1.12;
      for (const [rw, alpha] of [
        [0.56, 70],
        [0.34, 150],
      ]) {
        c.beginPath();
        c.ellipse(cx, baseY, r * rw, r * rw * 0.22, 0, 0, Math.PI * 2);
        c.fillStyle = hexToRgba(cyan, (alpha * 0.35) / 255);
        c.fill();
        c.strokeStyle = hexToRgba(cyan, (alpha + 50 * amp) / 255);
        c.lineWidth = 1.6;
        c.stroke();
      }

      // Organic contour points
      const nPts = 36;
      const isGrooveDance = emo === 'dance';
      const wobble = 0.085 + 0.055 * amp + (isGrooveDance ? 0.075 : dancing ? 0.04 : 0);
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < nPts; i++) {
        const ang = (i / nPts) * Math.PI * 2;
        const rad =
          r *
          (0.76 +
            wobble *
              (0.55 * Math.sin(ang * 3 + st * (isGrooveDance ? 5.2 : 2.8)) +
                0.35 * Math.cos(ang * 5 - st * (isGrooveDance ? 6.2 : 3.6)) +
                0.25 * Math.sin(ang * 2 + st * (isGrooveDance ? 3.2 : 1.7))));
        pts.push([cx + Math.cos(ang) * rad * 0.96, hy + Math.sin(ang) * rad * 1.04]);
      }

      const traceBlob = (dx = 0, dy = 0) => {
        const shifted = pts.map(([px, py]) => [px + dx, py + dy] as [number, number]);
        const last = shifted[shifted.length - 1];
        const first = shifted[0];
        c.beginPath();
        c.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
        for (let i = 0; i < nPts; i++) {
          const cur = shifted[i];
          const nxt = shifted[(i + 1) % nPts];
          c.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) * 0.5, (cur[1] + nxt[1]) * 0.5);
        }
        c.closePath();
      };

      const split = 2.6 + 3.0 * amp;
      traceBlob(-split, 0.8);
      c.strokeStyle = hexToRgba(magenta, (155 + 80 * amp) / 255);
      c.lineWidth = 2.4;
      c.stroke();
      traceBlob(split, -0.8);
      c.strokeStyle = hexToRgba(cyan, (165 + 80 * amp) / 255);
      c.stroke();

      const bgGrad = c.createRadialGradient(cx - r * 0.18, hy - r * 0.22, 0, cx, hy, r * 1.05);
      bgGrad.addColorStop(0, 'rgba(28, 44, 72, 0.85)');
      bgGrad.addColorStop(0.7, 'rgba(12, 18, 34, 0.92)');
      bgGrad.addColorStop(1, 'rgba(6, 8, 16, 0.96)');
      traceBlob(0, 0);
      c.fillStyle = bgGrad;
      c.fill();
      c.strokeStyle = hexToRgba(coreW, 0.86);
      c.lineWidth = 2.2;
      c.stroke();

      // Orbiting droplets
      const drops: Array<[number, number, number]> = [
        [0.5, 0.96, 0.08],
        [2.4, 0.98, 0.065],
        [4.1, 0.94, 0.075],
        [5.5, 1.02, 0.055],
      ];
      drops.forEach(([ang0, distF, drF], di) => {
        const orbitSpd = emo === 'dance' ? 1.55 : 0.45;
        const a = ang0 + st * (di % 2 === 0 ? orbitSpd : -orbitSpd * 0.8);
        c.beginPath();
        c.ellipse(cx + Math.cos(a) * r * distF, hy + Math.sin(a) * r * distF, r * drF, r * drF * 1.35, 0, 0, Math.PI * 2);
        c.fillStyle = hexToRgba(magenta, 0.36);
        c.fill();
        c.strokeStyle = hexToRgba(cyan, 0.75);
        c.lineWidth = 1.3;
        c.stroke();
      });

      // Glowing eyes & mouth
      const eyeY = hy - r * 0.04;
      const eyeVis = Math.max(0.08, 1 - sim.blink);
      const emoElapsed = Math.max(0, sim.t - sim.emoStartT);
      const isLaughEyes = emo === 'laugh';
      const isJoyEyes = emo === 'happy' || emo === 'cheer' || emo === 'dance';
      const isThumbsWink = emo === 'thumbs_up' && emoElapsed < 0.7;

      for (const side of [-1, 1]) {
        const ex = cx + side * r * 0.2 + sim.gazeX * r * 0.04;
        if (isLaughEyes) {
          c.strokeStyle = coreW;
          c.lineWidth = 2.6;
          c.lineCap = 'round';
          c.beginPath();
          if (side < 0) {
            c.moveTo(ex - r * 0.08, eyeY - r * 0.05);
            c.quadraticCurveTo(ex + r * 0.06, eyeY, ex - r * 0.08, eyeY + r * 0.05);
          } else {
            c.moveTo(ex + r * 0.08, eyeY - r * 0.05);
            c.quadraticCurveTo(ex - r * 0.06, eyeY, ex + r * 0.08, eyeY + r * 0.05);
          }
          c.stroke();
        } else if (isJoyEyes || (isThumbsWink && side > 0)) {
          c.strokeStyle = coreW;
          c.lineWidth = 2.6;
          strokeQtArc(c, ex - r * 0.1, eyeY - r * 0.04, r * 0.2, r * 0.13, 20, 140);
        } else {
          const ew = r * 0.12;
          const eh = r * 0.095 * eyeVis;
          drawRoundedRectPath(c, ex - ew, eyeY - eh, ew * 2, eh * 2, eh * 0.7);
          c.fillStyle = coreW;
          c.fill();
          c.strokeStyle = emo === 'fireworks' ? '#F9D67A' : cyan;
          c.lineWidth = 1.8;
          c.stroke();
          c.beginPath();
          c.ellipse(ex + sim.gazeX * r * 0.03, eyeY, r * 0.055, r * 0.065 * eyeVis, 0, 0, Math.PI * 2);
          c.fillStyle = '#12203C';
          c.fill();
        }
      }

      const my = hy + r * 0.24;
      if (voiceMuted) {
        c.strokeStyle = magenta;
        c.lineWidth = 2.8;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cx - r * 0.065, my - r * 0.042);
        c.lineTo(cx + r * 0.065, my + r * 0.042);
        c.moveTo(cx + r * 0.065, my - r * 0.042);
        c.lineTo(cx - r * 0.065, my + r * 0.042);
        c.stroke();
      } else if (sim.mouth > 0.06) {
        const mw = r * (0.16 + 0.06 * Math.max(0, sim.wide));
        const mh = r * (0.06 + 0.13 * sim.mouth);
        drawRoundedRectPath(c, cx - mw, my - mh * 0.45, mw * 2, mh, mh * 0.48);
        c.fillStyle = hexToRgba(cyan, 0.45);
        c.fill();
        c.strokeStyle = coreW;
        c.lineWidth = 2.2;
        c.stroke();
      } else if (emo === 'laugh') {
        const chuckle = 0.88 + 0.18 * Math.sin(sim.t * 7.5);
        c.fillStyle = hexToRgba(cyan, 0.48);
        c.strokeStyle = coreW;
        c.lineWidth = 2.2;
        fillStrokeQtChord(c, cx - r * 0.19, my - r * 0.07, r * 0.38, r * 0.22 * chuckle, 180, 180, true, true);
      } else if (emo === 'smile') {
        c.strokeStyle = coreW;
        c.lineWidth = 2.4;
        c.lineCap = 'round';
        strokeQtArc(c, cx - r * 0.17, my - r * 0.07, r * 0.34, r * 0.16, 195, 150);
      } else {
        c.fillStyle = hexToRgba(cyan, 0.35);
        c.strokeStyle = coreW;
        c.lineWidth = 2.2;
        fillStrokeQtChord(c, cx - r * 0.18, my - r * 0.06, r * 0.36, r * 0.18, 180, 180, true, true);
      }

      if (earCover > 0.02) {
        const sw = Math.max(2.0, r * 0.032);
        drawClosedEarsHeadphones(c, cx, hy, r, sw, earCover, 0.78, -0.02, -0.96);
      }

      drawEmotionAccents(c, cx, hy, r, priHex, amp, emo, sim.t, emoElapsed, sim.bobPhase);
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const {
        state: st,
        statusDetail: detail,
        style: avStyle,
        emotion: baseEmo,
        emotionNonce: emoNonce,
        micMuted: isMicMutedProp,
        voiceMuted: isVoiceMutedProp,
      } = propsRef.current;
      const meta = STATE_META[st] || STATE_META.idle;
      const sim = simRef.current;
      const effectiveMicMuted = Boolean(isMicMutedProp || st === 'muted');
      const effectiveVoiceMuted = Boolean(isVoiceMutedProp);
      const speaking = st === 'speaking' && !effectiveVoiceMuted;
      const rawLevel =
        effectiveMicMuted && !speaking
          ? 0
          : speaking || st === 'listening'
          ? Math.max(0, Math.min(1, audioLevelRef?.current ?? (speaking ? 0.45 : 0.18)))
          : 0.1;

      const activeEmo: AvatarEmotion =
        st === 'thinking' || st === 'working' || st === 'waiting_confirmation'
          ? 'thinking'
          : st === 'completed'
          ? 'happy'
          : baseEmo;

      // Step dt-smoothed physics
      if (!prefersReduced) {
        sim.t += dt;
      }

      const emoKey = `${activeEmo}:${emoNonce}`;
      if (sim.lastEmoKey !== emoKey) {
        sim.lastEmoKey = emoKey;
        sim.emoStartT = sim.t;
      }

      sim.glow += (rawLevel - sim.glow) * rate(dt, 0.14);
      sim.earCover += ((effectiveMicMuted ? 1 : 0) - sim.earCover) * rate(dt, 0.075);

      if (speaking) {
        const targetOpen = Math.max(0.06, Math.min(1.0, rawLevel * 1.15));
        const targetWide = Math.sin(sim.t * 11.5) * 0.45 * rawLevel;
        const tau = targetOpen > sim.mouth ? 0.018 : 0.014;
        sim.mouth += (targetOpen - sim.mouth) * rate(dt, tau);
        sim.wide += (targetWide - sim.wide) * rate(dt, 0.03);
      } else {
        sim.mouth += (0 - sim.mouth) * rate(dt, 0.055);
        sim.wide += (0 - sim.wide) * rate(dt, 0.06);
      }

      // Natural blinking every 2.6 - 5.2s
      sim.blinkCd -= dt;
      if (sim.blinkCd <= 0) {
        sim.blinkCd = 2.6 + Math.random() * 2.6;
        sim.blink = 1.0;
      }
      sim.blink += (0 - sim.blink) * rate(dt, 0.055);

      // Smooth eye-gaze tracking
      let gtx = 0;
      let gty = 0;
      if (activeEmo === 'thinking') {
        gtx = 0.48;
        gty = -0.42;
      } else if (speaking) {
        gtx = Math.sin(sim.t * 0.85) * 0.1;
        gty = Math.cos(sim.t * 0.65) * 0.05;
      }
      const gRate = rate(dt, 0.11);
      sim.gazeX += (gtx - sim.gazeX) * gRate;
      sim.gazeY += (gty - sim.gazeY) * gRate;

      // Calm, phase-continuous breathing & speaking sway; energetic, fun rhythmic groove for dance
      const phaseSpeed =
        activeEmo === 'dance'
          ? 5.4
          : activeEmo === 'cheer' || activeEmo === 'laugh'
          ? 2.2
          : speaking
          ? 1.55
          : 1.15;
      if (!prefersReduced) {
        sim.bobPhase += dt * phaseSpeed;
      }

      let targetBob = Math.sin(sim.bobPhase) * (speaking ? 0.01 : 0.0065);
      let targetDanceX = 0;
      let targetDanceY = 0;
      let targetTilt = 0;

      if (activeEmo === 'dance') {
        // Energetic two-step groove: lively side-to-side shimmy, rhythmic beat hop & playful tilt
        const sideStep = Math.sin(sim.bobPhase);
        const beatHop = Math.abs(Math.sin(sim.bobPhase));
        targetDanceX = sideStep * 0.095;
        targetDanceY = -beatHop * 0.068 + Math.cos(sim.bobPhase * 2) * 0.016;
        targetTilt = sideStep * 0.145 + Math.sin(sim.bobPhase * 2) * 0.028;
        targetBob = 0;
      } else if (activeEmo === 'cheer') {
        targetDanceX = Math.sin(sim.bobPhase * 0.8) * 0.014;
        targetDanceY = Math.sin(sim.bobPhase * 1.5) * 0.011;
        targetTilt = Math.sin(sim.bobPhase * 0.8) * 0.032;
        targetBob = 0;
      } else if (activeEmo === 'laugh') {
        targetDanceX = 0;
        targetDanceY = Math.sin(sim.bobPhase * 2.2) * 0.009;
        targetTilt = Math.sin(sim.bobPhase * 0.9) * 0.026;
        targetBob = 0;
      } else if (activeEmo === 'thumbs_up') {
        targetDanceX = -0.012;
        targetDanceY = Math.sin(sim.bobPhase) * 0.007;
        targetTilt = -0.025;
        targetBob = 0;
      } else if (activeEmo === 'happy' || activeEmo === 'excited' || activeEmo === 'fireworks') {
        targetDanceX = Math.sin(sim.bobPhase * 0.75) * 0.008;
        targetDanceY = Math.sin(sim.bobPhase) * 0.009;
        targetBob = 0;
      }

      const motionEase = rate(dt, activeEmo === 'dance' ? 0.095 : 0.22);
      sim.bob += (targetBob - sim.bob) * motionEase;
      sim.danceX += (targetDanceX - sim.danceX) * motionEase;
      sim.danceY += (targetDanceY - sim.danceY) * motionEase;
      sim.tilt += (targetTilt - sim.tilt) * motionEase;
      sim.danceMix += ((activeEmo === 'dance' ? 1 : 0) - sim.danceMix) * rate(dt, 0.14);

      // High-DPI canvas sizing (tracks responsive container size seamlessly)
      const activeSize = renderSizeRef.current;
      const badgeBand = 32;
      const dpr = window.devicePixelRatio || 1;
      const cssW = activeSize;
      const cssH = activeSize + badgeBand;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      const r = Math.min(cssW, cssH - badgeBand) * 0.37;
      const cx = cssW / 2;
      const cy = (cssH - badgeBand) / 2;

      // 1. Radial green-cream aura halo expanding with audio & rhythmic dance beat
      const danceBeat = Math.abs(Math.sin(sim.bobPhase));
      const haloR = r * (1.45 + 0.14 * sim.glow + sim.danceMix * 0.12 * danceBeat);
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
      const innerA =
        (st === 'listening' || st === 'speaking' ? 0.22 + sim.glow * 0.16 : 0.12) +
        sim.danceMix * 0.12 * danceBeat;
      halo.addColorStop(
        0,
        sim.danceMix > 0.15
          ? `rgba(249, 214, 122, ${(innerA * 0.85).toFixed(3)})`
          : `rgba(227, 238, 212, ${innerA.toFixed(3)})`
      );
      halo.addColorStop(0.5, 'rgba(107, 144, 113, 0.22)');
      halo.addColorStop(1, 'rgba(15, 42, 29, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Rhythmic expanding beat ring during dance
      if (sim.danceMix > 0.04) {
        const beatWave = (sim.bobPhase / Math.PI) % 1;
        const beatRingR = r * (1.02 + beatWave * 0.34);
        ctx.beginPath();
        ctx.arc(cx, cy, beatRingR, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba('#F9D67A', (1 - beatWave) * 0.42 * sim.danceMix);
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // 2. Gradient rings & rotating arcs
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(174, 195, 176, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const outerR = r * (1.24 + sim.danceMix * 0.03 * danceBeat);
      ctx.beginPath();
      ctx.setLineDash([5, 5]);
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(107, 144, 113, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);

      const spinSpeed = sim.danceMix > 0.2 ? 56 : st === 'thinking' || st === 'working' ? 38 : 16;
      const startDeg = (sim.t * spinSpeed) % 360;
      const ringGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      ringGrad.addColorStop(0, sim.danceMix > 0.2 ? '#F9D67A' : PALETTE.AQUA_TEAL);
      ringGrad.addColorStop(0.5, PALETTE.CERULEAN_BLUE);
      ringGrad.addColorStop(1, PALETTE.SLATE_COBALT);
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      strokeQtArc(ctx, cx - outerR, cy - outerR, outerR * 2, outerR * 2, startDeg, 82);
      strokeQtArc(ctx, cx - outerR, cy - outerR, outerR * 2, outerR * 2, startDeg + 180, 48);

      if (st !== 'idle') {
        const ang = (-startDeg * Math.PI) / 180;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.AQUA_TEAL;
        ctx.fill();
      }

      // Floating botanical leaf & droplet accents on upper corners
      const lx = cx + r * 1.14;
      const ly = cy - r * 0.56 + Math.cos(sim.t * 1.2) * 2.5;
      ctx.beginPath();
      ctx.moveTo(lx - 5, ly + 5);
      ctx.quadraticCurveTo(lx - 6, ly - 5, lx + 6, ly - 5);
      ctx.quadraticCurveTo(lx + 5, ly + 6, lx - 5, ly + 5);
      ctx.closePath();
      ctx.fillStyle = 'rgba(227, 238, 212, 0.15)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(227, 238, 212, 0.6)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const dx = cx - r * 1.14;
      const dy = cy - r * 0.54 + Math.sin(sim.t * 1.3) * 2.5;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 6);
      ctx.quadraticCurveTo(dx + 5, dy + 2, dx, dy + 5);
      ctx.quadraticCurveTo(dx - 5, dy + 2, dx, dy - 6);
      ctx.closePath();
      ctx.fillStyle = 'rgba(174, 195, 176, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(174, 195, 176, 0.62)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // 3. Selected Stylized Buddy Avatar (with rhythmic tilt & playful squash-and-stretch on dance beat)
      const dcx = cx + sim.danceX * r;
      const dcy = cy + sim.danceY * r;
      ctx.save();
      if (Math.abs(sim.tilt) > 0.0005 || sim.danceMix > 0.01) {
        const stretch = (danceBeat - 0.45) * 0.085 * sim.danceMix;
        const scaleX = 1 - stretch * 0.75;
        const scaleY = 1 + stretch;
        ctx.translate(dcx, dcy + r * 0.35);
        ctx.rotate(sim.tilt);
        ctx.scale(scaleX, scaleY);
        ctx.translate(-dcx, -(dcy + r * 0.35));
      }
      if (avStyle === 'handsome_boy') {
        paintHandsomeBoy(
          ctx,
          dcx,
          dcy,
          r,
          meta.pri,
          meta.acc,
          sim,
          activeEmo,
          speaking,
          sim.earCover,
          effectiveVoiceMuted
        );
      } else if (avStyle === 'cute_robot') {
        paintCuteRobot(
          ctx,
          dcx,
          dcy,
          r,
          meta.pri,
          meta.acc,
          sim,
          activeEmo,
          speaking,
          sim.earCover,
          effectiveVoiceMuted
        );
      } else if (avStyle === 'holo_blob') {
        paintHoloBlob(
          ctx,
          dcx,
          dcy,
          r,
          meta.pri,
          meta.acc,
          sim,
          activeEmo,
          sim.earCover,
          effectiveVoiceMuted
        );
      } else {
        paintMinimalBoy(
          ctx,
          dcx,
          dcy,
          r,
          meta.pri,
          meta.acc,
          sim,
          activeEmo,
          speaking,
          sim.earCover,
          effectiveVoiceMuted
        );
      }
      ctx.restore();

      // 4. Status badge pill centered below avatar
      const badgeText =
        effectiveMicMuted && effectiveVoiceMuted
          ? 'MIC & VOICE OFF'
          : effectiveVoiceMuted && !detail && st === 'idle'
          ? 'VOICE OFF'
          : detail
          ? `${meta.label} · ${detail.slice(0, 26)}`
          : meta.label;
      const badgeFontSize = activeSize < 175 ? 10 : 11;
      ctx.font = `700 ${badgeFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const tw = ctx.measureText(badgeText).width;
      const pw = Math.min(cssW - 6, tw + 28);
      const ph = 22;
      const px = cx - pw / 2;
      const py = cssH - 26;
      drawRoundedRectPath(ctx, px, py, pw, ph, 11);
      ctx.fillStyle = PALETTE.DARK_SHELL;
      ctx.fill();
      ctx.strokeStyle = hexToRgba(meta.pri, 0.78);
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = meta.pri;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, cx, py + ph / 2 + 0.5);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [audioLevelRef]);

  if (responsive) {
    return (
      <div
        ref={containerRef}
        className={`w-full h-full min-h-0 min-w-0 flex items-center justify-center overflow-hidden ${className}`}
      >
        <canvas
          ref={canvasRef}
          style={{ width: fittedSize, height: fittedSize + 32 }}
          className="block select-none shrink-0"
          aria-label={`Herba assistant avatar, status ${state}`}
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size + 32 }}
      className={`block select-none ${className}`}
      aria-label={`Herba assistant avatar, status ${state}`}
    />
  );
};
