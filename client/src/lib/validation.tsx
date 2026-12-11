/** Client-side input validation helpers (Vietnamese hints). */

/** 6-digit TOTP, or a backup code (non-numeric / longer, at least 8 chars). */
export function isValidTwoFactorInput(raw: string): boolean {
  const code = raw.trim();
  if (/^\d+$/.test(code)) return code.length === 6;
  return code.length >= 8;
}

export function twoFactorHint(raw: string): string | null {
  const code = raw.trim();
  if (isValidTwoFactorInput(code)) return null;
  if (!code) return 'Vui lòng nhập đủ 6 chữ số từ ứng dụng Authenticator (hoặc mã dự phòng).';
  if (/^\d+$/.test(code)) return `Mã cần đủ 6 chữ số (đã nhập ${code.length}/6).`;
  return 'Mã dự phòng cần có ít nhất 8 ký tự.';
}

export const E2EE_MIN_LENGTH = 6;

export function e2eeHint(passphrase: string): string | null {
  const len = passphrase.trim().length;
  return len >= E2EE_MIN_LENGTH ? null : `Mật khẩu khóa cần tối thiểu ${E2EE_MIN_LENGTH} ký tự (đã nhập ${len}/${E2EE_MIN_LENGTH}).`;
}

export function HintLine({ text, id }: { text: string | null; id?: string }) {
  return text ? (
    <p id={id} data-testid="validation-hint" role="status" className="text-[11px] font-medium text-amber-600">
      {text}
    </p>
  ) : null;
}
