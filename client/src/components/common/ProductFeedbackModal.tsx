import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, MessageSquarePlus, Star, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { FeedbackCategory } from '../../types/models';

interface ProductFeedbackModalProps {
  open: boolean;
  isStudentVerified?: boolean;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: FeedbackCategory; label: string }> = [
  { id: 'FEATURE', label: 'Tính năng mới' },
  { id: 'BUG', label: 'Báo lỗi' },
  { id: 'UX', label: 'Giao diện' },
  { id: 'OTHER', label: 'Khác' },
];

export function ProductFeedbackModal({
  open,
  isStudentVerified = false,
  onClose,
}: ProductFeedbackModalProps) {
  const [category, setCategory] = useState<FeedbackCategory>('FEATURE');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrMsg(null);
    setSubmitted(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || message.trim().length < 4) return;
    setBusy(true);
    setErrMsg(null);
    try {
      const res = await apiFetch('/api/feedback/product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, rating, message: message.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErrMsg(data.error || 'Chưa gửi được góp ý. Vui lòng thử lại.');
        return;
      }
      setMessage('');
      setSubmitted(true);
    } catch {
      setErrMsg('Mất kết nối tới máy chủ khi gửi góp ý.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="product-feedback-modal"
          className="fixed inset-0 z-[135] flex items-end justify-center bg-black/50 p-2 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] p-5 text-[#1C1917] shadow-2xl dark:border-[#2E2924] dark:bg-[#141210] dark:text-[#FAF7F2]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C85A28]/12 text-[#C85A28]">
                  <MessageSquarePlus className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <div>
                  <h2 className="font-editorial text-lg font-bold">Góp ý cải thiện Pixel Planner</h2>
                  <p className="text-[11px] text-[#6E655F] dark:text-[#A89F96]">
                    {isStudentVerified
                      ? 'Cảm ơn sinh viên Pro đã đồng hành đóng góp xây dựng sản phẩm'
                      : 'Chỉ 15 giây để giúp đội ngũ tối ưu trải nghiệm hằng ngày'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFFFF] text-[#6E655F] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#A89F96]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {submitted ? (
              <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-[#FFFFFF] p-6 text-center dark:bg-[#1C1917]">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#15803D]" strokeWidth={1.75} />
                <div className="mt-2.5 text-sm font-bold">Đã ghi nhận góp ý của bạn</div>
                <p className="mt-1 text-xs text-[#6E655F] dark:text-[#A89F96]">
                  Đội ngũ Pixel Planner sẽ xem xét và phản hồi ở các bản cập nhật sắp tới.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-4 cursor-pointer rounded-xl bg-[#C85A28] px-5 py-2 text-xs font-bold text-white"
                >
                  Đóng hộp góp ý
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Danh mục góp ý</label>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategory(c.id)}
                        className={`cursor-pointer rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                          category === c.id
                            ? 'border-[#C85A28] bg-[#C85A28] text-white'
                            : 'border-[#E6DDD0] bg-[#FFFFFF] text-[#1C1917] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#FAF7F2]'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Mức độ hài lòng</label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-label={`Đánh giá ${n} sao`}
                        onClick={() => setRating(n)}
                        className="cursor-pointer rounded-lg p-1.5 transition-transform hover:scale-110"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            n <= rating ? 'fill-[#C85A28] text-[#C85A28]' : 'text-[#A89F96]'
                          }`}
                          strokeWidth={1.75}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Nội dung chia sẻ</label>
                  <textarea
                    rows={3}
                    required
                    minLength={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    data-testid="feedback-message-input"
                    placeholder="Điều gì giúp Pixel Planner hỗ trợ việc học & làm việc của bạn tốt hơn?"
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FFFFFF] p-3 text-xs focus:border-[#C85A28] focus:outline-none dark:border-[#2E2924] dark:bg-[#1C1917]"
                  />
                </div>

                {errMsg && <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600">{errMsg}</div>}

                <button
                  type="submit"
                  disabled={busy || message.trim().length < 4}
                  data-testid="feedback-submit-btn"
                  className="w-full cursor-pointer rounded-xl bg-[#C85A28] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#B24E20] disabled:opacity-60"
                >
                  {busy ? 'Đang gửi góp ý...' : 'Gửi góp ý ngay'}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
