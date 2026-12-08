import {
  AlignmentType,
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
import {
  buildProfessionPrompts,
  resolveGuideProfile,
  type GuideProfileInput,
  type ResolvedGuideProfile,
} from './docxPromptLibrary';

const INK = '1F2937';
const MUTED = '4B5563';
const ACCENT = 'B45335';
const HEADER_FILL = 'F4ECE2';
const ALT_FILL = 'FBF8F3';
const BORDER_COLOR = 'E5DDD0';

const pHeading = (text: string, level: typeof HeadingLevel.HEADING_1 | typeof HeadingLevel.HEADING_2) =>
  new Paragraph({
    heading: level,
    spacing: { before: level === HeadingLevel.HEADING_1 ? 280 : 180, after: 100 },
    children: [
      new TextRun({
        text,
        bold: true,
        color: level === HeadingLevel.HEADING_1 ? ACCENT : INK,
        size: level === HeadingLevel.HEADING_1 ? 30 : 24,
        font: 'Segoe UI',
      }),
    ],
  });

const pBody = (text: string, boldPrefix?: string) =>
  new Paragraph({
    spacing: { after: 110, line: 276 },
    children: [
      ...(boldPrefix
        ? [new TextRun({ text: boldPrefix, bold: true, color: INK, size: 21, font: 'Segoe UI' })]
        : []),
      new TextRun({ text, color: MUTED, size: 21, font: 'Segoe UI' }),
    ],
  });

const pBullet = (title: string, detail: string) =>
  new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 80, line: 264 },
    children: [
      new TextRun({ text: `${title}: `, bold: true, color: INK, size: 21, font: 'Segoe UI' }),
      new TextRun({ text: detail, color: MUTED, size: 21, font: 'Segoe UI' }),
    ],
  });

function makeTable(headers: string[], rows: string[][], widths: number[]): Table {
  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  };

  const makeRow = (cells: string[], isHeader: boolean, rowIdx: number) =>
    new TableRow({
      tableHeader: isHeader,
      children: cells.map(
        (text, i) =>
          new TableCell({
            width: { size: widths[i], type: WidthType.PERCENTAGE },
            borders: cellBorders,
            shading: isHeader
              ? { type: ShadingType.CLEAR, fill: HEADER_FILL }
              : rowIdx % 2 === 1
                ? { type: ShadingType.CLEAR, fill: ALT_FILL }
                : undefined,
            margins: { top: 100, bottom: 100, left: 130, right: 130 },
            children: [
              new Paragraph({
                spacing: { after: 0, line: 250 },
                children: [
                  new TextRun({
                    text,
                    bold: isHeader || i === 0,
                    color: isHeader ? ACCENT : i === 0 ? INK : MUTED,
                    size: isHeader ? 20 : 19,
                    font: 'Segoe UI',
                  }),
                ],
              }),
            ],
          }),
      ),
    });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [makeRow(headers, true, 0), ...rows.map((r, idx) => makeRow(r, false, idx))],
  });
}

function buildCoverSection(profile: ResolvedGuideProfile): Paragraph[] {
  const createdAt = new Date().toLocaleDateString('vi-VN');
  return [
    new Paragraph({ spacing: { before: 1200, after: 160 }, children: [new TextRun({ text: 'PIXEL PLANNER · AI COMPANION HANDBOOK', bold: true, color: ACCENT, size: 22, font: 'Segoe UI' })] }),
    new Paragraph({
      spacing: { after: 200 },
      children: [new TextRun({ text: `Cẩm nang Làm việc cùng ${profile.companionName}`, bold: true, color: INK, size: 48, font: 'Segoe UI' })],
    }),
    new Paragraph({
      spacing: { after: 320 },
      children: [new TextRun({ text: `Ấn bản cá nhân hóa dành cho vai trò: ${profile.roleTitle}`, italics: true, color: MUTED, size: 28, font: 'Segoe UI' })],
    }),
    pBody(profile.companionPersona, 'Phong cách đồng hành: '),
    pBody(profile.userAddressing, 'Cách xưng hô: '),
    pBody(`${profile.workStartHour} – ${profile.workEndHour} (${profile.dailyFocusGoal} phiên tập trung/ngày)`, 'Nhịp ngày tiêu chuẩn: '),
    pBody(createdAt, 'Ngày xuất bản cá nhân hóa: '),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

export function buildPersonalizedGuideDocument(input: GuideProfileInput): {
  doc: Document;
  profile: ResolvedGuideProfile;
} {
  const profile = resolveGuideProfile(input);
  const prompts = buildProfessionPrompts(profile);

  const profileRows: string[][] = [
    ['1. Tên Người bạn AI', profile.companionName],
    ['2. Tính cách & Giọng điệu', profile.companionPersona],
    ['3. Cách xưng hô', profile.userAddressing],
    ['4. Lĩnh vực / Vai trò', profile.roleTitle],
    ['5. Đỉnh năng lượng sinh học', profile.energyLabel],
    ['6. Nhịp nghỉ phục hồi', profile.breakLabel],
    ['7. Phong cách xếp lịch', profile.planningLabel],
    ['8. Trọng tâm & Ràng buộc', `${profile.topPriorities.join(', ')} · Lưu ý: ${profile.dailyBriefingNote}`],
  ];

  const promptRows = prompts.map((item, idx) => [`${idx + 1}. ${item.group}`, item.command, item.outcome]);

  const doc = new Document({
    creator: `Pixel Planner (${profile.companionName})`,
    title: `Cẩm nang Pixel Planner — ${profile.companionName} (${profile.roleTitle})`,
    description: `Tài liệu hướng dẫn cá nhân hóa cho ${profile.roleTitle}`,
    sections: [
      {
        children: [
          ...buildCoverSection(profile),
          pHeading('Mục lục Nhanh', HeadingLevel.HEADING_1),
          pBullet('Phần 1', 'Đồng bộ đa thiết bị PC & iPhone Safari PWA mượt mà'),
          pBullet('Phần 2', `Hồ sơ Người bạn AI "${profile.companionName}" & 8 Dữ kiện Ngữ cảnh`),
          pBullet('Phần 3', 'Làm chủ AI Agent Execution Console (Lock, Abort & Undo)'),
          pBullet('Phần 4', 'Kết nối AI Miễn phí 0đ với FreeLLMAPI & Ollama Local'),
          pBullet('Phần 5', `Kho 21 Câu lệnh Thực chiến cho vai trò ${profile.roleTitle}`),

          pHeading('1. Hướng dẫn Đồng bộ PC & iPhone PWA', HeadingLevel.HEADING_1),
          pBody('Pixel Planner lưu phiên bền vững qua Firebase Auth Local Persistence giúp bạn giữ đăng nhập xuyên suốt trên PC lẫn điện thoại.'),
          pBullet('Bước 1 (Trên PC)', 'Đăng nhập bằng Google hoặc Email trên trình duyệt Chrome/Edge để kích hoạt đồng bộ Firestore thời gian thực.'),
          pBullet('Bước 2 (Cài lên iPhone)', 'Mở link Pixel Planner bằng Safari -> nhấn nút Chia sẻ (Share) -> chọn "Thêm vào MH chính" (Add to Home Screen).'),
          pBullet('Bước 3 (Kiểm tra trạng thái)', 'Mọi tác vụ, lịch Focus và hồ sơ Người bạn AI sẽ đồng bộ hai chiều dưới 1 giây mà không cần tải lại trang.'),

          pHeading(`2. Hồ sơ "${profile.companionName}" & 8 Dữ kiện Ngữ cảnh`, HeadingLevel.HEADING_1),
          pBody(`Toàn bộ câu trả lời và lịch trình do ${profile.companionName} đề xuất đều tuân thủ nghiêm ngặt 8 tham số chuyên môn dưới đây:`),
          makeTable(['Tham số Ngữ cảnh', 'Thiết lập Cá nhân hóa của Bạn'], profileRows, [34, 66]),

          pHeading('3. Điều khiển AI Agent Execution Console', HeadingLevel.HEADING_1),
          pBullet('Execution Lock', 'Ngay khi bạn gửi lệnh, khung nhập tự khóa an toàn để tránh chồng lệnh gây xáo trộn khung giờ.'),
          pBullet('Stepper & Dừng tức thì (Abort)', 'Thanh 3 bước hiển thị rõ quá trình Phân tích -> Thực thi công cụ -> Đồng bộ. Bạn có thể bấm "Dừng (Abort)" bất kỳ lúc nào.'),
          pBullet('Action Receipt & 1-Click Undo', 'Mỗi lượt thao tác xong đều có thẻ biên lai liệt kê task vừa tạo/dời giờ kèm nút "Hoàn tác (Undo)" 1 chạm.'),

          pHeading('4. Kết nối AI Miễn phí với FreeLLMAPI & Ollama Local', HeadingLevel.HEADING_1),
          pBody('Bạn có thể chạy AI miễn phí hoàn toàn không tốn phí token trả trước bằng 1 trong 2 cấu hình trong phần Cài đặt -> Kết nối AI:'),
          pBullet('FreeLLMAPI (Khuyên dùng)', 'Endpoint: http://localhost:3002/v1 · Model: auto · Tự động xoay vòng provider (Google AI Studio, Groq, OpenRouter, GitHub Models) khi gặp giới hạn 429/503.'),
          pBullet('Ollama Local Offline', 'Endpoint: http://localhost:11434/v1 · Hoạt động 100% ngoại tuyến ngay trên máy cá nhân, bảo mật tuyệt đối dữ liệu chuyên ngành.'),

          pHeading(`5. Kho 21 Câu lệnh Thực chiến (${profile.roleTitle})`, HeadingLevel.HEADING_1),
          pBody(`Hãy sao chép trực tiếp các câu lệnh dưới đây vào khung chat để ${profile.companionName} thao tác lịch giúp bạn:`),
          makeTable(['Tình huống', 'Câu lệnh gợi ý cho ' + profile.companionName, 'Kết quả Agent thực thi'], promptRows, [20, 48, 32]),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 320 },
            children: [new TextRun({ text: `Chúc bạn có những ngày làm việc bình tĩnh & hiệu quả cùng ${profile.companionName} — Pixel Planner.`, italics: true, color: ACCENT, size: 20, font: 'Segoe UI' })],
          }),
        ],
      },
    ],
  });

  return { doc, profile };
}

export async function generatePersonalizedDocxBuffer(input: GuideProfileInput): Promise<{
  buffer: Buffer;
  filename: string;
  profile: ResolvedGuideProfile;
}> {
  const { doc, profile } = buildPersonalizedGuideDocument(input);
  const buffer = await Packer.toBuffer(doc);
  return { buffer, filename: profile.safeFilename, profile };
}
