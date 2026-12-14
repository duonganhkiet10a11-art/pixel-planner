import { escapeHtml, type EmailLanguage } from './emailTemplates';

export interface PlanUpgradeEmailParams {
  email: string;
  orderCode: string;
  planLabel: string;
  cycleLabel: string;
  amountVnd: number;
  expiresAtIso: string;
  unlockedFeatures: string[];
  language?: EmailLanguage;
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)}đ`;
}

export function buildPlanUpgradeEmailText(p: PlanUpgradeEmailParams): string {
  const dateStr = p.expiresAtIso.slice(0, 10);
  return [
    `Pixel Planner — Xác nhận nâng cấp gói ${p.planLabel}`,
    '',
    `Mã giao dịch: ${p.orderCode}`,
    `Gói kích hoạt: ${p.planLabel} (${p.cycleLabel})`,
    `Số tiền: ${formatVnd(p.amountVnd)}`,
    `Hiệu lực đến: ${dateStr}`,
    '',
    'Quyền lợi đã mở khóa:',
    ...p.unlockedFeatures.map((f) => `- ${f}`),
  ].join('\n');
}

/** Minimal Luxury / GitHub-inspired receipt email upon plan upgrade confirmation. */
export function buildPlanUpgradeEmailHtml(p: PlanUpgradeEmailParams): string {
  const lang = p.language ?? 'vi';
  const safeOrder = escapeHtml(p.orderCode);
  const safePlan = escapeHtml(p.planLabel);
  const safeCycle = escapeHtml(p.cycleLabel);
  const safeExpires = escapeHtml(p.expiresAtIso.slice(0, 10));
  const safeAmount = escapeHtml(formatVnd(p.amountVnd));
  const title =
    lang === 'en'
      ? `Your ${safePlan} plan is now active`
      : lang === 'ja'
        ? `${safePlan} プランが有効化されました`
        : `Gói ${safePlan} của bạn đã được kích hoạt`;
  const sub =
    lang === 'en'
      ? 'Payment Receipt & Plan Activation'
      : lang === 'ja'
        ? 'お支払い明細・プラン有効化'
        : 'Hóa đơn điện tử & Kích hoạt gói thành viên';
  const featuresHtml = p.unlockedFeatures
    .map((f) => `<li style="margin:0 0 6px;font-size:13px;line-height:1.55;color:#2E2824;">${escapeHtml(f)}</li>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} · Pixel Planner</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F4F0;color:#1F1B18;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F6F4F0;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;background-color:#FFFFFF;border:1px solid #E6DDD0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:26px 28px 18px;border-bottom:1px solid #EFEAE2;">
              <div style="font-size:18px;font-weight:700;color:#1F1B18;">Pixel Planner</div>
              <div style="font-size:12px;color:#786E65;margin-top:4px;">${sub}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;font-weight:700;color:#1F1B18;">${title}</h1>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF7F2;border:1px solid #E6DDD0;border-radius:12px;margin:0 0 18px;">
                <tr>
                  <td style="padding:16px 18px;font-size:13px;line-height:1.7;color:#2E2824;">
                    <div><strong>Mã giao dịch:</strong> <span style="font-family:Consolas,monospace;color:#C85A28;">${safeOrder}</span></div>
                    <div><strong>Gói thành viên:</strong> ${safePlan} (${safeCycle})</div>
                    <div><strong>Số tiền thanh toán:</strong> ${safeAmount}</div>
                    <div><strong>Hiệu lực đến:</strong> ${safeExpires}</div>
                  </td>
                </tr>
              </table>
              <div style="font-size:13px;font-weight:700;color:#1F1B18;margin:0 0 8px;">Quyền lợi đã mở khóa</div>
              <ul style="margin:0;padding-left:18px;">${featuresHtml}</ul>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px 20px;border-top:1px solid #EFEAE2;background-color:#FAF7F2;font-size:11px;color:#8A8077;text-align:center;">
              Pixel Planner · Cảm ơn bạn đã đồng hành nâng cao hiệu suất mỗi ngày.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
