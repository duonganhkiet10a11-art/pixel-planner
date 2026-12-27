import type { RetentionCopy } from '../i18n/retentionCopy';
import type { WeeklyRecapData } from '../types/models';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function renderWeeklyRecapPng(
  data: WeeklyRecapData,
  copy: RetentionCopy['weeklyRecap'],
  isDark = false
): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  const bg = isDark ? '#14110F' : '#FAF8F5';
  const surface = isDark ? '#1F1B18' : '#FFFFFF';
  const border = isDark ? '#342E29' : '#EAE4DC';
  const textPrimary = isDark ? '#FAF8F5' : '#1F1B18';
  const textMuted = isDark ? '#A79F97' : '#736B63';
  const accent = '#D96B38';
  const accentSoft = isDark ? 'rgba(217,107,56,0.18)' : 'rgba(217,107,56,0.10)';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative glow circle top-right
  const grad = ctx.createRadialGradient(W - 140, 140, 20, W - 140, 140, 380);
  grad.addColorStop(0, isDark ? 'rgba(217,107,56,0.22)' : 'rgba(217,107,56,0.12)');
  grad.addColorStop(1, 'rgba(217,107,56,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Header brand pill
  drawRoundRect(ctx, 72, 76, 390, 56, 28);
  ctx.fillStyle = accentSoft;
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.fillText(copy.brandTagline, 102, 113);

  // Title & date range
  ctx.fillStyle = textPrimary;
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText(copy.title, 72, 224);

  ctx.fillStyle = textMuted;
  ctx.font = '500 28px Inter, system-ui, sans-serif';
  ctx.fillText(`${data.rangeStart}  ·  ${data.rangeEnd}`, 72, 276);

  // Main KPI cards 2x2
  const hours = Math.floor(data.totalDeepWorkMinutes / 60);
  const mins = data.totalDeepWorkMinutes % 60;
  const deepWorkLabel = hours > 0 ? `${hours} ${copy.hoursUnit} ${mins} ${copy.minutesUnit}` : `${mins} ${copy.minutesUnit}`;

  const cards = [
    { label: copy.totalDeepWork, value: deepWorkLabel },
    { label: copy.completedTasks, value: `${data.completedTasksCount} / ${data.totalTasksCount}` },
    { label: copy.peakHour, value: data.peakProductivityHour || copy.noPeakYet },
    { label: copy.focusStreak, value: `${data.focusStreak} ${copy.daysUnit}` },
  ];

  const cardW = 456;
  const cardH = 196;
  const gap = 24;
  cards.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 72 + col * (cardW + gap);
    const y = 336 + row * (cardH + gap);

    drawRoundRect(ctx, x, y, cardW, cardH, 32);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = textMuted;
    ctx.font = '600 24px Inter, system-ui, sans-serif';
    ctx.fillText(c.label.toUpperCase(), x + 36, y + 66);

    ctx.fillStyle = idx === 0 || idx === 3 ? accent : textPrimary;
    ctx.font = '700 46px Inter, system-ui, sans-serif';
    ctx.fillText(c.value, x + 36, y + 140);
  });

  // 7-day bar chart panel
  const panelY = 796;
  const panelH = 390;
  drawRoundRect(ctx, 72, panelY, 936, panelH, 36);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = textPrimary;
  ctx.font = '700 30px Inter, system-ui, sans-serif';
  ctx.fillText(copy.dailyChartTitle, 112, panelY + 66);

  ctx.fillStyle = accent;
  ctx.font = '600 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${copy.completionRate}: ${data.completionRatePct}%`, 968, panelY + 66);
  ctx.textAlign = 'left';

  const maxMin = Math.max(60, ...data.dailyBreakdown.map((d) => d.minutes));
  const chartBaseY = panelY + 312;
  const maxBarH = 190;
  const barW = 78;
  const slotStep = 120;

  data.dailyBreakdown.forEach((d, idx) => {
    const x = 122 + idx * slotStep;
    const h = Math.max(12, Math.round((d.minutes / maxMin) * maxBarH));
    drawRoundRect(ctx, x, chartBaseY - h, barW, h, 18);
    ctx.fillStyle = d.completed > 0 ? accent : border;
    ctx.fill();

    ctx.fillStyle = textMuted;
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, x + barW / 2, chartBaseY + 42);

    if (d.completed > 0) {
      ctx.fillStyle = textPrimary;
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.fillText(`${d.minutes}m`, x + barW / 2, chartBaseY - h - 12);
    }
    ctx.textAlign = 'left';
  });

  // Footer signature
  ctx.fillStyle = textMuted;
  ctx.font = '500 24px Inter, system-ui, sans-serif';
  ctx.fillText('pixel-planner-153.web.app', 72, 1272);
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.fillText('Minimal Luxury Studio', 1008, 1272);
  ctx.textAlign = 'left';

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.96));
}
