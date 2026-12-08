import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { apiFetch } from '../lib/api';
import type { Profession } from '../types/models';

export interface GuideDownloadContext {
  companionName?: string | null;
  companionPersona?: string | null;
  userAddressing?: string | null;
  profession?: Profession | string | null;
  customRole?: string | null;
  customRoleTitle?: string | null;
  energyPeak?: string | null;
  breakPreference?: string | null;
  planningStyle?: string | null;
  topPriorities?: string[] | null;
  dailyBriefingNote?: string | null;
  workStartHour?: string | null;
  workEndHour?: string | null;
  dailyFocusGoal?: number | null;
}

const ROLE_LABELS: Record<string, string> = {
  IT_DEV: 'IT / Lập trình viên',
  BUSINESS_BA: 'Kinh doanh / BA / PM',
  STUDENT: 'Học sinh / Sinh viên',
  CREATIVE: 'Thiết kế / Sáng tạo',
  FITNESS_LIFESTYLE: 'Thể hình & Đời sống',
  HEALTHCARE: 'Bác sĩ / Y tế',
  CUSTOM: 'Tùy chỉnh',
};

const ENERGY_LABELS: Record<string, string> = {
  MORNING: 'Buổi sáng (07:00 – 12:00)',
  AFTERNOON: 'Buổi chiều (13:00 – 17:30)',
  EVENING: 'Buổi tối (18:00 – 22:00)',
  NIGHT_OWL: 'Cú đêm (Sau 21:00)',
};

const BREAK_LABELS: Record<string, string> = {
  POMODORO_25_5: 'Pomodoro 25/5',
  DEEP_50_10: 'Deep Work 50/10',
  FLEXIBLE: 'Linh hoạt theo ngành',
};

const STYLE_LABELS: Record<string, string> = {
  STRICT_TIMEBLOCK: 'Time-block chi tiết',
  TOP_3_PRIORITY: 'Chốt Top 3 trọng tâm',
  GENTLE_REMINDER: 'Nhắc nhẹ thoáng lịch',
};

const slugify = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Custom';

const buildSafeFilename = (ctx: GuideDownloadContext): string => {
  const aiSlug = slugify(ctx.companionName?.trim() || 'Claude');
  const prof = (ctx.profession || 'BUSINESS_BA').toUpperCase();
  const custom = ctx.customRole?.trim() || ctx.customRoleTitle?.trim() || '';
  const roleSlug = prof === 'CUSTOM' && custom ? slugify(custom) : prof;
  return `Pixel-Planner-Cam-Nang-${aiSlug}-${roleSlug}.docx`;
};

const pH1 = (text: string) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 260, after: 100 },
    children: [new TextRun({ text, bold: true, color: 'B45335', size: 28, font: 'Segoe UI' })],
  });

const pText = (text: string) =>
  new Paragraph({
    spacing: { after: 100, line: 264 },
    children: [new TextRun({ text, color: '374151', size: 21, font: 'Segoe UI' })],
  });

function buildTable(headers: string[], rows: string[][], widths: number[]): Table {
  const borders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'E5DDD0' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E5DDD0' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'E5DDD0' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'E5DDD0' },
  };
  const makeRow = (cols: string[], head: boolean, idx: number) =>
    new TableRow({
      tableHeader: head,
      children: cols.map(
        (txt, i) =>
          new TableCell({
            width: { size: widths[i], type: WidthType.PERCENTAGE },
            borders,
            shading: head
              ? { type: ShadingType.CLEAR, fill: 'F4ECE2' }
              : idx % 2 === 1
                ? { type: ShadingType.CLEAR, fill: 'FBF8F3' }
                : undefined,
            margins: { top: 80, bottom: 80, left: 110, right: 110 },
            children: [
              new Paragraph({
                children: [new TextRun({ text: txt, bold: head || i === 0, size: 19, color: head ? 'B45335' : '1F2937', font: 'Segoe UI' })],
              }),
            ],
          }),
      ),
    });
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [makeRow(headers, true, 0), ...rows.map((r, i) => makeRow(r, false, i))] });
}

export async function generateClientFallbackDocxBlob(ctx: GuideDownloadContext): Promise<{ blob: Blob; filename: string }> {
  const ai = ctx.companionName?.trim() || 'Claude';
  const persona = ctx.companionPersona?.trim() || 'Điềm tĩnh chuẩn Claude';
  const addressing = ctx.userAddressing?.trim() || 'Mình – Bạn';
  const prof = (ctx.profession || 'BUSINESS_BA').toUpperCase();
  const role = ctx.customRole?.trim() || ctx.customRoleTitle?.trim() || ROLE_LABELS[prof] || 'Chuyên môn tổng quát';
  const priorities = ctx.topPriorities?.length ? ctx.topPriorities.join(', ') : 'Hiệu suất & Cân bằng';

  const profileRows: string[][] = [
    ['Người bạn AI & Phong cách', `${ai} · ${persona} (${addressing})`],
    ['Vai trò / Lĩnh vực', role],
    ['Đỉnh năng lượng & Nhịp nghỉ', `${ENERGY_LABELS[ctx.energyPeak || 'MORNING'] || 'Buổi sáng'} · ${BREAK_LABELS[ctx.breakPreference || 'DEEP_50_10'] || 'Deep Work 50/10'}`],
    ['Phong cách xếp lịch', STYLE_LABELS[ctx.planningStyle || 'STRICT_TIMEBLOCK'] || 'Time-block chi tiết'],
    ['Mục tiêu & Ràng buộc', `${priorities} · ${ctx.dailyBriefingNote?.trim() || 'Không có ràng buộc thêm'}`],
  ];

  const promptSamples: string[][] = Array.from({ length: 20 }, (_, i) => [
    `Mẫu ${i + 1}`,
    `${ai}, giúp ${addressing.split('–')[0]?.trim().toLowerCase() || 'mình'} sắp xếp ưu tiên số ${i + 1} cho vai trò ${role}.`,
    'Agent phân tích & cập nhật lịch chuẩn chuyên môn',
  ]);

  const doc = new Document({
    title: `Cẩm nang Pixel Planner — ${ai} (${role})`,
    sections: [
      {
        children: [
          new Paragraph({ spacing: { before: 800, after: 160 }, children: [new TextRun({ text: `Cẩm nang Làm việc cùng ${ai}`, bold: true, size: 44, color: '1F2937', font: 'Segoe UI' })] }),
          pText(`Ấn bản offline cá nhân hóa cho vai trò: ${role} · Xưng hô: ${addressing}`),
          new Paragraph({ children: [new PageBreak()] }),
          pH1('Mục lục & Đồng bộ PC / iPhone PWA'),
          pText('1. Đồng bộ đa thiết bị qua Firebase Auth Local Persistence & Safari Add to Home Screen.'),
          pText('2. Hồ sơ 8 dữ kiện ngữ cảnh của Người bạn AI.'),
          pText('3. AI Agent Execution Console (Execution Lock, Abort & 1-Click Undo).'),
          pText('4. Kết nối AI Miễn phí với FreeLLMAPI (http://localhost:3002/v1) & Ollama Local.'),
          pH1(`Hồ sơ ${ai} & Ngữ cảnh Cá nhân`),
          buildTable(['Tham số', 'Giá trị cá nhân hóa'], profileRows, [35, 65]),
          pH1(`20 Câu lệnh Thực chiến cho ${role}`),
          buildTable(['Nhóm', `Lệnh gửi ${ai}`, 'Kết quả'], promptSamples, [18, 52, 30]),
        ],
      },
    ],
  });

  return { blob: await Packer.toBlob(doc), filename: buildSafeFilename(ctx) };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadPersonalizedDocxGuide(ctx: GuideDownloadContext): Promise<{ source: 'server' | 'client-fallback'; filename: string }> {
  const filename = buildSafeFilename(ctx);
  const params = new URLSearchParams();
  const entries: Array<[string, string | undefined]> = [
    ['companionName', ctx.companionName?.trim() || undefined],
    ['companionPersona', ctx.companionPersona?.trim() || undefined],
    ['userAddressing', ctx.userAddressing?.trim() || undefined],
    ['profession', ctx.profession || undefined],
    ['customRole', ctx.customRole?.trim() || ctx.customRoleTitle?.trim() || undefined],
    ['energyPeak', ctx.energyPeak || undefined],
    ['breakPreference', ctx.breakPreference || undefined],
    ['planningStyle', ctx.planningStyle || undefined],
    ['topPriorities', ctx.topPriorities?.length ? ctx.topPriorities.join(', ') : undefined],
    ['dailyBriefingNote', ctx.dailyBriefingNote?.trim() || undefined],
    ['workStartHour', ctx.workStartHour?.trim() || undefined],
    ['workEndHour', ctx.workEndHour?.trim() || undefined],
    ['dailyFocusGoal', ctx.dailyFocusGoal ? String(ctx.dailyFocusGoal) : undefined],
  ];
  for (const [k, v] of entries) {
    if (v) params.set(k, v);
  }

  try {
    const res = await apiFetch(`/api/guide/docx?${params.toString()}`);
    if (res.ok && res.headers.get('content-type')?.includes('wordprocessingml')) {
      const blob = await res.blob();
      triggerBlobDownload(blob, filename);
      return { source: 'server', filename };
    }
  } catch {
    // Fallback offline when API server is unreachable
  }

  const fallback = await generateClientFallbackDocxBlob(ctx);
  triggerBlobDownload(fallback.blob, fallback.filename);
  return { source: 'client-fallback', filename: fallback.filename };
}
