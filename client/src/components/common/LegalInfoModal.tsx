import { useState, type FormEvent } from 'react';
import {
  Check, CheckCircle2, Copy, Download, ExternalLink, FileText, Mail, Send, ShieldCheck,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { BottomSheetModal, LuxuryButton } from '../ui';
import { TurnstileWidget } from '../auth/TurnstileWidget';
import {
  buildLegalPlainText,
  CONTACT_CHANNELS,
  DATA_SUBJECT_RIGHTS_11,
  LEGAL_EFFECTIVE_DATE,
  TERMS_SECTIONS,
  ZALO_URL,
  type LegalDocTab,
} from './legalDocuments';

export type LegalModalTab = LegalDocTab | 'about' | 'feedback';

const TABS: { id: LegalDocTab; label: string; Icon: typeof FileText; attr: string }[] = [
  { id: 'terms', label: 'Điều khoản', Icon: FileText, attr: 'legal-tab-terms' },
  { id: 'privacy', label: 'Chính sách bảo mật', Icon: ShieldCheck, attr: 'legal-tab-privacy' },
  { id: 'contact', label: 'Liên hệ & DPO', Icon: Mail, attr: 'legal-tab-contact' },
];

function normalizeTab(tab: LegalModalTab): LegalDocTab {
  if (tab === 'privacy') return 'privacy';
  if (tab === 'contact' || tab === 'feedback') return 'contact';
  return 'terms';
}

export function LegalInfoModal({
  open,
  activeTab,
  onSelectTab,
  onClose,
}: {
  open: boolean;
  activeTab: LegalModalTab;
  onSelectTab: (tab: LegalModalTab) => void;
  onClose: () => void;
}) {
  const currentTab = normalizeTab(activeTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [category, setCategory] = useState<'feedback' | 'bug' | 'feature'>('feedback');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);

  const copyValue = async (id: string, value: string) => {
    await navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleDownloadDoc = () => {
    const content = buildLegalPlainText(currentTab);
    const fileMap: Record<LegalDocTab, string> = {
      terms: 'pixel-planner-dieu-khoan-su-dung.txt',
      privacy: 'pixel-planner-chinh-sach-bao-mat.txt',
      contact: 'pixel-planner-lien-he-dpo.txt',
    };
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileMap[currentTab];
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmitRequest = async (e: FormEvent) => {
    e.preventDefault();
    const clean = message.trim();
    if (clean.length < 5) {
      setErrorMsg('Vui lòng mô tả chi tiết ít nhất 5 ký tự.');
      return;
    }
    if (!turnstileToken) {
      setErrorMsg('Vui lòng hoàn tất xác thực bảo mật Cloudflare Turnstile.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          contact: contact.trim() || undefined,
          message: clean,
          source: 'legal-modal',
          turnstileToken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok) {
        setTurnstileReset((v) => v + 1);
        setErrorMsg(data.error || 'Chưa thể gửi yêu cầu lúc này.');
        return;
      }
      setSubmittedId(data.id || 'ok');
      setMessage('');
      setTurnstileReset((v) => v + 1);
    } catch {
      setErrorMsg('Chưa kết nối được máy chủ. Vui lòng bấm "Mở Zalo kèm nội dung" hoặc email DPO.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenZaloWithDraft = () => {
    const draft = `[Pixel Planner - ${category.toUpperCase()}] ${message.trim() || 'Cần hỗ trợ kỹ thuật / yêu cầu DPO.'}${
      contact.trim() ? ` (Liên hệ: ${contact.trim()})` : ''
    }`;
    void navigator.clipboard?.writeText(draft).catch(() => {});
    window.open(ZALO_URL, '_blank', 'noopener,noreferrer');
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Pháp lý, Bảo mật & Liên hệ DPO"
      subtitle={`Pixel Planner Studio · Ngày hiệu lực: ${LEGAL_EFFECTIVE_DATE}`}
      maxWidthClass="md:max-w-3xl"
    >
      <div className="space-y-4" data-attr="legal-info-modal">
        {/* Top Bar: 3 Tabs + Copy / Download Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Danh mục tài liệu pháp lý">
            {TABS.map(({ id, label, Icon, attr }) => {
              const active = currentTab === id;
              return (
                <LuxuryButton
                  key={id}
                  variant={active ? 'primary' : 'secondary'}
                  size="sm"
                  data-attr={attr}
                  onClick={() => { setErrorMsg(null); onSelectTab(id); }}
                  leftIcon={<Icon className="h-3.5 w-3.5" strokeWidth={1.7} />}
                >
                  {label}
                </LuxuryButton>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-attr="legal-copy-doc"
              onClick={() => void copyValue('full-doc', buildLegalPlainText(currentTab))}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
            >
              {copiedId === 'full-doc' ? <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" /> : <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />}
              <span>{copiedId === 'full-doc' ? 'Đã chép' : 'Sao chép'}</span>
            </button>
            <button
              type="button"
              data-attr="legal-download-doc"
              onClick={handleDownloadDoc}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>Tải .txt</span>
            </button>
          </div>
        </div>

        <div className="custom-scrollbar max-h-[60vh] space-y-4 overflow-y-auto pr-1 text-xs leading-[1.7] text-[var(--text-secondary)]">
          {currentTab === 'terms' && (
            <div className="space-y-3" data-attr="legal-content-terms">
              <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-[var(--text-primary)]">
                <div className="font-editorial text-base font-semibold">Điều khoản Sử dụng Dịch vụ</div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Tuân thủ Luật Giao dịch điện tử 2023, Luật Sở hữu trí tuệ Việt Nam &amp; thông lệ quốc tế · Hiệu lực: <strong>{LEGAL_EFFECTIVE_DATE}</strong>
                </p>
              </div>
              {TERMS_SECTIONS.map((sec) => (
                <section key={sec.heading} className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                  <h4 className="font-display text-xs font-bold text-[var(--text-primary)]">{sec.heading}</h4>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    {sec.points.map((pt) => <li key={pt}>{pt}</li>)}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {currentTab === 'privacy' && (
            <div className="space-y-3" data-attr="legal-content-privacy">
              <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-[var(--text-primary)]">
                <div className="font-editorial text-base font-semibold">Chính sách Bảo mật Dữ liệu Cá nhân</div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Tuân thủ Nghị định 13/2023/NĐ-CP VN, GDPR (Châu Âu) &amp; CCPA/CPRA · Hiệu lực: <strong>{LEGAL_EFFECTIVE_DATE}</strong>
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                  <h4 className="font-display font-bold text-[var(--text-primary)]">Local-First &amp; Zero-Knowledge E2EE</h4>
                  <p className="mt-1">
                    Nội dung công việc, tin nhắn AI, ghi chú và tên tệp đính kèm được mã hóa tại thiết bị bằng{' '}
                    <strong>AES-256-GCM</strong> (khóa dẫn xuất <strong>PBKDF2-SHA256 310.000 vòng</strong>) trước khi đồng bộ.
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                  <h4 className="font-display font-bold text-[var(--text-primary)]">Offline Egress Firewall &amp; 72h Notice</h4>
                  <p className="mt-1">
                    Chế độ <strong>Offline Lock Active</strong> chặn 100% lưu lượng outbound ra Internet (`0 byte`), chỉ cho phép loopback cục bộ. Cam kết <strong>không bán dữ liệu</strong> &amp; thông báo sự cố trong <strong>72 giờ</strong>.
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
                <h4 className="font-display font-bold text-[var(--text-primary)]">11 Quyền của Chủ thể Dữ liệu (Nghị định 13/2023/NĐ-CP &amp; GDPR)</h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DATA_SUBJECT_RIGHTS_11.map((r) => (
                    <div key={r.code} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                      <div className="font-semibold text-[var(--text-primary)]">{r.code}. {r.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{r.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {currentTab === 'contact' && (
            <div className="space-y-4" data-attr="legal-content-contact">
              <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-[var(--text-primary)]">
                <div className="font-editorial text-base font-semibold">Liên hệ Kỹ thuật &amp; Cán bộ Bảo vệ Dữ liệu (DPO)</div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Tiếp nhận yêu cầu quyền dữ liệu cá nhân, hỗ trợ cài đặt &amp; báo cáo lỗ hổng bảo mật · Hiệu lực: <strong>{LEGAL_EFFECTIVE_DATE}</strong>
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {CONTACT_CHANNELS.map((ch) => (
                  <div key={ch.id} className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[var(--text-muted)]">{ch.role}</div>
                      <div className="font-mono-num truncate font-bold text-[var(--text-primary)]">{ch.display}</div>
                    </div>
                    <button
                      type="button"
                      data-attr={`copy-contact-${ch.id}`}
                      onClick={() => void copyValue(ch.id, ch.value)}
                      className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                    >
                      {copiedId === ch.id ? <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedId === ch.id ? 'Đã chép' : 'Chép'}</span>
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={(e) => void handleSubmitRequest(e)} className="space-y-3 border-t border-[var(--border-hairline)] pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {([{ id: 'feedback', label: 'Yêu cầu DPO / Góp ý' }, { id: 'bug', label: 'Báo lỗi / Bảo mật' }, { id: 'feature', label: 'Đề xuất tính năng' }] as const).map((opt) => (
                    <LuxuryButton key={opt.id} variant={category === opt.id ? 'primary' : 'secondary'} size="sm" onClick={() => setCategory(opt.id)}>
                      {opt.label}
                    </LuxuryButton>
                  ))}
                </div>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Email hoặc SĐT Zalo nhận phản hồi"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Nội dung yêu cầu quyền dữ liệu cá nhân (trích xuất/xóa), báo cáo bảo mật hoặc hỗ trợ kỹ thuật..."
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <TurnstileWidget onTokenChange={setTurnstileToken} resetSignal={turnstileReset} />
                {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}
                {submittedId && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-primary)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Đã tiếp nhận yêu cầu (#{submittedId.slice(0, 8)}). Phản hồi tối đa trong 72 giờ.</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <LuxuryButton variant="secondary" size="md" onClick={handleOpenZaloWithDraft} leftIcon={<ExternalLink className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}>
                    Mở Zalo kèm nội dung
                  </LuxuryButton>
                  <LuxuryButton type="submit" variant="primary" size="md" loading={submitting} data-attr="feedback-submit-btn" leftIcon={<Send className="h-3.5 w-3.5" />}>
                    Gửi yêu cầu
                  </LuxuryButton>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </BottomSheetModal>
  );
}
