export interface IcsTaskInput {
  id: string;
  title: string;
  description?: string | null;
  dueDate: string;
  dueTime?: string | null;
  isCompleted?: boolean;
  priority?: string;
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function foldIcsLine(line: string): string {
  if (line.length <= 72) return line;
  const parts: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const chunkLen = cursor === 0 ? 72 : 71;
    parts.push(cursor === 0 ? line.slice(cursor, cursor + chunkLen) : ` ${line.slice(cursor, cursor + chunkLen)}`);
    cursor += chunkLen;
  }
  return parts.join('\r\n');
}

function extractDurationMinutes(description?: string | null): number {
  const m = description?.match(/\[(\d{2,3})p\]/);
  if (m) {
    const parsed = Number(m[1]);
    if (parsed >= 15 && parsed <= 360) return parsed;
  }
  return 45;
}

function toIcsLocalDateTime(date: string, time: string, addMinutes = 0): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, hh || 9, (mm || 0) + addMinutes, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00`;
}

/** Generates RFC 5545 iCalendar payload in Asia/Ho_Chi_Minh timezone. */
export function buildIcsCalendar(tasks: IcsTaskInput[], calendarName = 'Pixel Planner'): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pixel Planner//Calendar Sync RFC5545//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Asia/Ho_Chi_Minh',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Ho_Chi_Minh',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0700',
    'TZOFFSETTO:+0700',
    'TZNAME:+07',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  for (const t of tasks) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${t.id}@pixelplanner.app`);
    lines.push(`DTSTAMP:${stamp}`);
    if (t.dueTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime)) {
      const dur = extractDurationMinutes(t.description);
      lines.push(`DTSTART;TZID=Asia/Ho_Chi_Minh:${toIcsLocalDateTime(t.dueDate, t.dueTime, 0)}`);
      lines.push(`DTEND;TZID=Asia/Ho_Chi_Minh:${toIcsLocalDateTime(t.dueDate, t.dueTime, dur)}`);
    } else {
      const ymd = t.dueDate.replace(/-/g, '');
      lines.push(`DTSTART;VALUE=DATE:${ymd}`);
      lines.push(`DTEND;VALUE=DATE:${ymd}`);
    }
    lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(t.title)}`));
    if (t.description) {
      lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(t.description)}`));
    }
    lines.push(`STATUS:${t.isCompleted ? 'COMPLETED' : 'CONFIRMED'}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
