import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

export function TotpCodeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  const setDigit = (idx: number, char: string) => {
    const clean = char.replace(/\D/g, '');
    const arr = [...digits];
    arr[idx] = clean.slice(-1);
    const next = arr.join('');
    onChange(next);
    if (clean && idx < 5) refs.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    refs.current[Math.min(5, pasted.length)]?.focus();
  };

  return (
    <div className="flex items-center gap-2" data-attr="2fa-enable-code-boxes">
      {digits.map((d, idx) => (
        <input
          key={idx}
          ref={(el) => { refs.current[idx] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          aria-label={`Chữ số OTP thứ ${idx + 1}`}
          value={d}
          onChange={(e) => setDigit(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className="font-mono-num h-11 w-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-center text-base font-bold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none sm:w-11"
        />
      ))}
    </div>
  );
}
