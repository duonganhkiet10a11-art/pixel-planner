import { useState, type FormEvent } from 'react';
import { CheckCircle2, ExternalLink, FileText, Info, MessageSquarePlus, Send, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { BottomSheetModal, LuxuryButton } from '../ui';

export type LegalModalTab = 'about' | 'privacy' | 'terms' | 'feedback';

const TABS: { id: LegalModalTab; label: string; Icon: typeof Info }[] = [
  { id: 'about', label: 'Giới thiệu', Icon: Info },
  { id: 'privacy', label: 'Quyền riêng tư', Icon: ShieldCheck },
  { id: 'terms', label: 'Điều khoản', Icon: FileText },
  { id: 'feedback', label: 'Góp ý, báo lỗi', Icon: MessageSquarePlus },
];

const ZALO_URL = 'https://zalo.me/0354279780';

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
  const [category, setCategory] = useState<'feedback' | 'bug' | 'feature'>('feedback');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmitFeedback = async (e: FormEvent) => {
    e.preventDefault();
    const clean = message.trim();
    if (clean.length < 5) {
      setErrorMsg('Vui lòng mô tả chi tiết ít nhất 5 ký tự.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, contact: contact.trim() || undefined, message: clean, source: 'web' }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Chưa thể gửi góp ý lúc này.');
        return;
      }
      setSubmittedId(data.id || 'ok');
      setMessage('');
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ. Bạn có thể bấm "Mở Zalo kèm nội dung" bên cạnh.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenZaloWithDraft = () => {
    const draft = `[Pixel Planner - ${category.toUpperCase()}] ${message.trim() || 'Cần hỗ trợ cài đặt / góp ý tính năng.'}${
      contact.trim() ? ` (Liên hệ: ${contact.trim()})` : ''
    }`;
    void navigator.clipboard?.writeText(draft).catch(() => {});
    window.open(ZALO_URL, '_blank', 'noopener,noreferrer');
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Thông tin & Hỗ trợ Pixel Planner"
      subtitle="Kiến trúc Local-First · Đồng bộ đa nền tảng · Zalo 0354 279 780"
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] pb-3">
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <LuxuryButton
                key={id}
                variant={active ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => {
                  setErrorMsg(null);
                  onSelectTab(id);
                }}
                leftIcon={<Icon className="h-3.5 w-3.5" strokeWidth={1.7} />}
              >
                {label}
              </LuxuryButton>
            );
          })}
        </div>

        {activeTab === 'about' && (
          <div className="space-y-3 text-xs leading-[1.7] text-[var(--text-secondary)]">
            <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
              Pixel Planner — Trợ lý Lịch trình &amp; AI Cá nhân
            </h4>
            <p>
              Pixel Planner kết hợp kiến trúc <strong>Local-First (SQLite &amp; SQLite FTS5 RAG)</strong> với{' '}
              <strong>Cloud Sync (Firebase Firestore)</strong>, giúp bạn làm việc tức thì trên trình duyệt PC,
              Windows Desktop (<code>.exe</code>), iPhone Safari PWA và Android mà không bị khóa chặt dữ liệu.
            </p>
            <ul className="list-disc space-y-1.5 pl-4">
              <li>Tự động hóa lịch trình tiếng Việt, đọc file Word/Excel và né khung giờ nghỉ cá nhân.</li>
              <li>Hỗ trợ model AI tự host trên máy (Ollama, LM Studio, FreeLLMAPI) hoặc Gemini Cloud fallback.</li>
              <li>Kênh hỗ trợ cài đặt &amp; hợp tác trực tiếp qua Zalo/ĐT: <strong>0354 279 780</strong>.</li>
            </ul>
          </div>
        )}

        {activeTab === 'privacy' && (
          <div className="space-y-3 text-xs leading-[1.7] text-[var(--text-secondary)]">
            <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
              Cam kết Quyền Riêng Tư &amp; Kiểm Soát Dữ Liệu
            </h4>
            <ul className="list-disc space-y-1.5 pl-4">
              <li>
                <strong>Xử lý tài liệu cục bộ:</strong> Tệp <code>.docx</code>, <code>.xlsx</code>, <code>.md</code> và
                chỉ mục ngữ nghĩa SQLite FTS5 RAG chỉ lưu trong thư mục được cấp quyền trên thiết bị/máy chủ riêng.
              </li>
              <li>
                <strong>Chế độ Local-Only Lock:</strong> Khi bật khóa ngoại tuyến 100% trong Cài đặt, hệ thống chặn
                toàn bộ kết nối ra Gemini Cloud, Firecrawl/URL fetch và tạm dừng đồng bộ đám mây.
              </li>
              <li>
                <strong>Đồng bộ Firebase theo tài khoản:</strong> Dữ liệu đăng nhập được tách biệt theo UID cá nhân,
                chỉ phục vụ đồng bộ lịch trình giữa các thiết bị của chính bạn.
              </li>
              <li>
                <strong>Quyền xóa vĩnh viễn:</strong> Bạn có thể xóa toàn bộ task, lịch sử chat, chỉ mục RAG hoặc khôi phục/xóa
                bản sao lưu bất cứ lúc nào ngay trong phần Cài đặt.
              </li>
            </ul>
          </div>
        )}

        {activeTab === 'terms' && (
          <div className="space-y-3 text-xs leading-[1.7] text-[var(--text-secondary)]">
            <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
              Điều Khoản Sử Dụng Dịch Vụ
            </h4>
            <ul className="list-disc space-y-1.5 pl-4">
              <li>
                <strong>Sử dụng hợp lệ:</strong> Không sử dụng công cụ đọc web/tài liệu để truy cập hệ thống không được
                cấp phép hoặc vi phạm bản quyền nội dung.
              </li>
              <li>
                <strong>Bảo mật khóa API cá nhân:</strong> Người dùng tự chịu trách nhiệm bảo quản{' '}
                <code>GEMINI_API_KEY</code> hoặc <code>FIRECRAWL_API_KEY</code> khi cấu hình trên máy chủ/Docker riêng.
              </li>
              <li>
                <strong>Miễn trừ model AI tự host:</strong> Chất lượng phản hồi khi sử dụng model nội bộ (Ollama, LM
                Studio, FreeLLMAPI) phụ thuộc vào phần cứng và tham số model bạn chọn; luôn kiểm tra lại lịch trình quan trọng
                với tính năng Hoàn tác (Undo).
              </li>
            </ul>
          </div>
        )}

        {activeTab === 'feedback' && (
          <form onSubmit={(e) => void handleSubmitFeedback(e)} className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'feedback', label: 'Góp ý chung' },
                  { id: 'bug', label: 'Báo lỗi' },
                  { id: 'feature', label: 'Đề xuất tính năng' },
                ] as const
              ).map((opt) => (
                <LuxuryButton
                  key={opt.id}
                  variant={category === opt.id ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setCategory(opt.id)}
                >
                  {opt.label}
                </LuxuryButton>
              ))}
            </div>

            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="SĐT Zalo hoặc Email để nhận phản hồi (không bắt buộc)"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />

            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Mô tả lỗi bạn gặp phải, ý tưởng cải tiến hoặc nhu cầu cài đặt riêng..."
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3.5 text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />

            {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}
            {submittedId && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Đã ghi nhận góp ý của bạn (#{submittedId.slice(0, 8)}). Cảm ơn bạn!</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <LuxuryButton
                variant="secondary"
                size="md"
                onClick={handleOpenZaloWithDraft}
                leftIcon={<ExternalLink className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
              >
                Mở Zalo kèm nội dung
              </LuxuryButton>
              <LuxuryButton
                type="submit"
                variant="primary"
                size="md"
                loading={submitting}
                data-attr="feedback-submit-btn"
                leftIcon={<Send className="h-3.5 w-3.5" />}
              >
                Gửi góp ý
              </LuxuryButton>
            </div>
          </form>
        )}
      </div>
    </BottomSheetModal>
  );
}
