import React, { useRef } from 'react';
import { normalizeActivationKey } from '../services/activationService';

interface ActivationPinInputProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  size?: 'sm' | 'md';
}

const SLOTS = [0, 1, 2, 3, 4, 5];

/**
 * 6-character alphanumeric Activation Key PIN box input.
 * Supports single-char typing with auto-advance, backspace navigation, and full-key paste.
 */
export const ActivationPinInput: React.FC<ActivationPinInputProps> = ({
  value,
  onChange,
  disabled = false,
  autoFocus = false,
  size = 'md',
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const normalized = normalizeActivationKey(value);
  const chars = SLOTS.map((i) => normalized[i] || '');

  const focusSlot = (idx: number) => {
    const clamped = Math.max(0, Math.min(5, idx));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const handleChange = (idx: number, raw: string) => {
    const cleaned = normalizeActivationKey(raw);
    if (!cleaned) {
      const nextChars = [...chars];
      nextChars[idx] = '';
      onChange(nextChars.join(''));
      return;
    }

    // Handle multi-char paste or autofill into any slot
    if (cleaned.length > 1) {
      const nextChars = [...chars];
      if (cleaned.length === 6) {
        onChange(cleaned);
        focusSlot(5);
        return;
      }
      for (let offset = 0; offset < cleaned.length && idx + offset < 6; offset += 1) {
        nextChars[idx + offset] = cleaned[offset];
      }
      onChange(nextChars.join(''));
      focusSlot(Math.min(5, idx + cleaned.length));
      return;
    }

    const nextChars = [...chars];
    nextChars[idx] = cleaned[0];
    onChange(nextChars.join(''));
    if (idx < 5) {
      focusSlot(idx + 1);
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (chars[idx]) {
        const nextChars = [...chars];
        nextChars[idx] = '';
        onChange(nextChars.join(''));
      } else if (idx > 0) {
        const nextChars = [...chars];
        nextChars[idx - 1] = '';
        onChange(nextChars.join(''));
        focusSlot(idx - 1);
      }
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      focusSlot(idx - 1);
      return;
    }
    if (e.key === 'ArrowRight' && idx < 5) {
      e.preventDefault();
      focusSlot(idx + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = normalizeActivationKey(e.clipboardData.getData('text'));
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusSlot(Math.min(5, pasted.length));
  };

  const boxClass =
    size === 'sm'
      ? 'h-10 w-full text-sm'
      : 'h-12 w-full text-lg';

  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label="6-character activation key">
      {SLOTS.map((idx) => {
        const ch = chars[idx];
        return (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={6}
            disabled={disabled}
            autoFocus={autoFocus && idx === 0}
            aria-label={`Activation key character ${idx + 1} of 6`}
            value={ch}
            placeholder="•"
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.currentTarget.select()}
            className={`${boxClass} rounded-xl border text-center font-mono font-extrabold uppercase transition-all focus:outline-none ${
              ch
                ? 'border-rich-moss bg-white text-deep-forest shadow-xs'
                : 'border-sage-pine/70 bg-white/90 text-deep-forest placeholder:text-muted-text/35'
            } focus:border-deep-forest focus:ring-2 focus:ring-rich-moss/20 disabled:opacity-55`}
          />
        );
      })}
    </div>
  );
};
