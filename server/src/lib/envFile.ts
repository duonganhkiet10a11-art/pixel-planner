import fs from 'fs';
import path from 'path';

export function upsertEnvKeys(updates: Record<string, string>): void {
  const envPath = path.resolve(process.cwd(), '.env');
  const content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const lines = content ? content.split(/\r?\n/) : [];

  for (const [key, value] of Object.entries(updates)) {
    if (!/^[A-Z0-9_]+$/.test(key) || /[\r\n\0]/.test(value)) {
      throw new Error('ENV_INJECTION_BLOCKED: Giá trị biến môi trường chứa ký tự không hợp lệ.');
    }
    const escaped = value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const formatted = `${key}="${escaped}"`;
    const idx = lines.findIndex((line) => line.startsWith(`${key}=`));
    if (idx >= 0) {
      lines[idx] = formatted;
    } else {
      lines.push(formatted);
    }
  }

  const nextContent = `${lines
    .filter((l, i, arr) => i < arr.length - 1 || l !== '')
    .join('\n')}\n`;
  fs.writeFileSync(envPath, nextContent, 'utf8');
}

export function maskSecret(secret?: string): string | null {
  const trimmed = secret?.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
