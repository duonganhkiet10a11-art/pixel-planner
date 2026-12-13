import { useEffect, useState, type ClipboardEvent, type DragEvent, type FormEvent } from 'react';
import {
  Check, CheckCircle2, Copy, Download, ExternalLink, FileText, ImagePlus, Mail, Send, ShieldCheck, Trash2,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getStudioExtensionCopy } from '../../i18n/studioExtensionCopy';
import { apiFetch } from '../../lib/api';
import { readApiError } from '../../lib/apiErrors';
import { resolveCurrentPageContext } from '../../utils/clientTelemetry';
import { enqueueOutboxItem, getOutboxSyncState, OUTBOX_SYNCED_EVENT } from '../../utils/offlineOutbox';
import { BottomSheetModal } from '../ui';
import { TurnstileWidget } from '../auth/TurnstileWidget';
import {
  buildLegalPlainText, getLegalContent, LEGAL_EFFECTIVE_DATE, ZALO_URL,
  type LegalDocTab,
} from './legalDocuments';

export type LegalModalTab = LegalDocTab | 'about' | 'feedback';

interface ScreenshotAttachment {
  id: string;
  name: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  dataUrl: string;
}

const SUPPORT_EMAIL = 'kiet135555@gmail.com';

function normalizeTab(tab: LegalModalTab): LegalDocTab {
  if (tab === 'privacy') return 'privacy';
  if (tab === 'contact' || tab === 'feedback') return 'contact';
  return 'terms';
}

async function compressImageFile(file: File): Promise<ScreenshotAttachment | null> {
  if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) return null;
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = bitmapUrl;
    });
    const maxDim = 1440;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    if (dataUrl.length > 520_000) dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    if (dataUrl.length > 520_000) dataUrl = canvas.toDataURL('image/jpeg', 0.5);
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: (file.name || 'screenshot.jpg').replace(/\.\w+$/, '.jpg'),
      mimeType: 'image/jpeg',
      dataUrl,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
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
  const { t, lang, fmt } = useTranslation();
  const offCopy = getStudioExtensionCopy(lang).offline;
  const currentTab = normalizeTab(activeTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [category, setCategory] = useState<'feedback' | 'bug' | 'feature'>('bug');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<ScreenshotAttachment[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [queuedOutboxId, setQueuedOutboxId] = useState<string | null>(null);
  const [outboxSyncedTick, setOutboxSyncedTick] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileBypassReason, setTurnstileBypassReason] = useState<'network_unreachable' | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [pageContext, setPageContext] = useState('Landing / Workspace');

  useEffect(() => {
    const onSynced = () => setOutboxSyncedTick((v) => v + 1);
    window.addEventListener(OUTBOX_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(OUTBOX_SYNCED_EVENT, onSynced);
  }, []);

  const isDark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'OBSIDIAN_DARK';
  const cardSurface = isDark ? 'bg-[#211D1A] border-[#322B26] text-[#F5F5F4]' : 'bg-[#F3EFEA] border-[#E6DFD5] text-[#1C1917]';
  const inputSurface = isDark ? 'bg-[#171412] border-[#322B26] text-[#F5F5F4]' : 'bg-[#FAF8F5] border-[#E6DFD5] text-[#1C1917]';
  const mutedText = isDark ? 'text-[#A79B90]' : 'text-[#6E655F]';

  useEffect(() => {
    if (!open) return;
    setPageContext(resolveCurrentPageContext());
  }, [open, activeTab]);

  const deviceSummary = typeof window !== 'undefined'
    ? `${/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'iPhone' : /Android/i.test(navigator.userAgent) ? 'Android' : 'PC'} · ${window.innerWidth}x${window.innerHeight}`
    : 'PC';

  const appendImageFiles = async (files: FileList | File[]) => {
    const incoming = Array.from(files).slice(0, 3 - attachments.length);
    if (incoming.length === 0) return;
    const processed = await Promise.all(incoming.map(compressImageFile));
    const valid = processed.filter((x): x is ScreenshotAttachment => Boolean(x));
    if (valid.length > 0) setAttachments((prev) => [...prev, ...valid].slice(0, 3));
  };

  const handlePaste = (e: ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgs = items.filter((it) => it.type.startsWith('image/')).map((it) => it.getAsFile()).filter((f): f is File => Boolean(f));
    if (imgs.length > 0) void appendImageFiles(imgs);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer?.files?.length) void appendImageFiles(e.dataTransfer.files);
  };

  const copyValue = async (id: string, value: string) => {
    await navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const legalDoc = getLegalContent(lang);
  const handleDownloadDoc = () => {
    const content = buildLegalPlainText(currentTab, lang);
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixel-planner-${currentTab}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmitRequest = async (e: FormEvent) => {
    e.preventDefault();
    const clean = message.trim();
    if (clean.length < 5) { setErrorMsg(t.landing.legal.msgMinError); return; }
    if (!turnstileToken && !turnstileBypassReason && navigator.onLine) {
      setErrorMsg(t.common.errors.ERR_TURNSTILE_REQUIRED);
      return;
    }
    const ticketPayload = {
      category,
      senderEmail: contact.trim() || undefined,
      message: clean,
      pageContext,
      deviceInfo: deviceSummary,
      language: lang,
      attachments: attachments.map(({ name, mimeType, dataUrl }) => ({ name, mimeType, dataUrl })),
      turnstileToken: turnstileToken || undefined,
      turnstileBypassReason: !turnstileToken ? (turnstileBypassReason ?? (navigator.onLine ? undefined : 'network_unreachable')) : undefined,
    };

    const queueTicketLocally = () => {
      const localId = `ticket-${Date.now()}`;
      enqueueOutboxItem({
        id: localId,
        kind: 'support_ticket',
        payload: ticketPayload,
        createdAt: new Date().toISOString(),
      });
      setQueuedOutboxId(localId);
      setSubmittedId(null);
      setMessage('');
      setAttachments([]);
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      queueTicketLocally();
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setQueuedOutboxId(null);
    try {
      const res = await apiFetch('/api/support/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ticketPayload),
      });
      if (!res.ok) {
        if (res.status >= 500) {
          queueTicketLocally();
          return;
        }
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setTurnstileReset((v) => v + 1);
        setTurnstileBypassReason(null);
        setErrorMsg(await readApiError(res, data.error));
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      setSubmittedId(data.id || 'ok');
      setMessage('');
      setAttachments([]);
      setTurnstileBypassReason(null);
      setTurnstileReset((v) => v + 1);
    } catch {
      queueTicketLocally();
    } finally {
      setSubmitting(false);
    }
  };

  const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    `[Pixel Planner · ${category.toUpperCase()}] ${pageContext}`
  )}&body=${encodeURIComponent(
    `Page: ${pageContext}\nDevice: ${deviceSummary}\nLang: ${lang.toUpperCase()}\nReply-To: ${contact.trim() || 'N/A'}\n\n${message.trim()}`
  )}`;

  const handleOpenZaloWithDraft = () => {
    const draft = `[Pixel Planner - ${category.toUpperCase()} | ${pageContext}] ${message.trim() || 'Support / DPO'}${
      contact.trim() ? ` (${contact.trim()})` : ''
    }`;
    void navigator.clipboard?.writeText(draft).catch(() => {});
    window.open(ZALO_URL, '_blank', 'noopener,noreferrer');
  };

  const TABS: { id: LegalDocTab; label: string; Icon: typeof FileText; attr: string }[] = [
    { id: 'terms', label: t.landing.legal.tabTerms, Icon: FileText, attr: 'legal-tab-terms' },
    { id: 'privacy', label: t.landing.legal.tabPrivacy, Icon: ShieldCheck, attr: 'legal-tab-privacy' },
    { id: 'contact', label: t.landing.legal.tabContact, Icon: Mail, attr: 'legal-tab-contact' },
  ];

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={t.landing.legal.modalTitle}
      subtitle={fmt(t.landing.legal.modalSubtitle, { date: LEGAL_EFFECTIVE_DATE })}
      maxWidthClass="md:max-w-3xl"
      className={isDark ? '!bg-[#171412] !border-[#322B26] !text-[#F5F5F4]' : '!bg-[#FAF8F5] !border-[#E6DFD5] !text-[#1C1917]'}
    >
      <div className="space-y-4" data-attr="legal-info-modal" onPaste={handlePaste}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div className="flex flex-wrap gap-1.5" role="tablist">
            {TABS.map(({ id, label, Icon, attr }) => {
              const active = currentTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-attr={attr}
                  onClick={() => { setErrorMsg(null); onSelectTab(id); }}
                  className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                    active ? 'bg-[#D96B38] text-white hover:bg-[#C25928]' : `${cardSurface} border hover:border-[#D96B38]`
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-attr="legal-copy-doc"
              onClick={() => void copyValue('full-doc', buildLegalPlainText(currentTab, lang))}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold hover:border-[#D96B38] ${cardSurface}`}
            >
              {copiedId === 'full-doc' ? <Check className="h-3.5 w-3.5 text-[#D96B38]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedId === 'full-doc' ? t.common.copied : t.common.copy}</span>
            </button>
            <button
              type="button"
              data-attr="legal-download-doc"
              onClick={handleDownloadDoc}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold hover:border-[#D96B38] ${cardSurface}`}
            >
              <Download className="h-3.5 w-3.5 text-[#D96B38]" />
              <span>{t.landing.legal.downloadTxt}</span>
            </button>
          </div>
        </div>

        <div className="custom-scrollbar max-h-[62vh] space-y-4 overflow-y-auto pr-1 text-xs leading-[1.7]">
          {currentTab === 'terms' && (
            <div className="space-y-3" data-attr="legal-content-terms">
              <div className="rounded-2xl border border-[#D96B38]/35 bg-[#D96B38]/10 px-4 py-3">
                <div className="font-editorial text-base font-semibold">{t.landing.legal.termsHeading}</div>
                <p className={`text-[11px] ${mutedText}`}>{t.landing.legal.termsSub} · {LEGAL_EFFECTIVE_DATE}</p>
              </div>
              {legalDoc.termsSections.map((sec) => (
                <section key={sec.heading} className={`rounded-2xl border p-3.5 ${cardSurface}`}>
                  <h4 className="font-display text-xs font-bold">{sec.heading}</h4>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    {sec.points.map((pt) => <li key={pt}>{pt}</li>)}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {currentTab === 'privacy' && (
            <div className="space-y-3" data-attr="legal-content-privacy">
              <div className="rounded-2xl border border-[#D96B38]/35 bg-[#D96B38]/10 px-4 py-3">
                <div className="font-editorial text-base font-semibold">{t.landing.legal.privacyHeading}</div>
                <p className={`text-[11px] ${mutedText}`}>{t.landing.legal.privacySub} · {LEGAL_EFFECTIVE_DATE}</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className={`rounded-2xl border p-3.5 ${cardSurface}`}>
                  <h4 className="font-display font-bold">{t.landing.legal.privacyCard1Title}</h4>
                  <p className="mt-1">{t.landing.legal.privacyCard1Desc}</p>
                </div>
                <div className={`rounded-2xl border p-3.5 ${cardSurface}`}>
                  <h4 className="font-display font-bold">{t.landing.legal.privacyCard2Title}</h4>
                  <p className="mt-1">{t.landing.legal.privacyCard2Desc}</p>
                </div>
              </div>
              <div className={`space-y-2 rounded-2xl border p-3.5 ${cardSurface}`}>
                <h4 className="font-display font-bold">{t.landing.legal.rightsHeading}</h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {legalDoc.rights11.map((r) => (
                    <div key={r.code} className={`rounded-xl border p-2.5 ${inputSurface}`}>
                      <div className="font-semibold">{r.code}. {r.title}</div>
                      <div className={`text-[11px] ${mutedText}`}>{r.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {currentTab === 'contact' && (
            <div className="space-y-4" data-attr="legal-content-contact">
              <div className="rounded-2xl border border-[#D96B38]/35 bg-[#D96B38]/10 px-4 py-3">
                <div className="font-editorial text-base font-semibold">{t.landing.legal.contactHeading}</div>
                <p className={`text-[11px] ${mutedText}`}>{t.landing.legal.contactSub}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#D96B38]/30 bg-[#D96B38]/8 px-3.5 py-2 text-[11px]" data-testid="ticket-page-context">
                <span className="font-bold text-[#D96B38]">{t.landing.legal.pageContextLabel}:</span>
                <span className="font-mono-num font-semibold">{pageContext}</span>
                <span aria-hidden="true">·</span>
                <span className={`font-mono-num ${mutedText}`}>{deviceSummary} · {lang.toUpperCase()}</span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {legalDoc.channels.map((ch) => (
                  <div key={ch.id} className={`flex items-center justify-between gap-2 rounded-2xl border p-3 ${cardSurface}`}>
                    <div className="min-w-0">
                      <div className={`text-[11px] font-medium ${mutedText}`}>{ch.role}</div>
                      <div className="font-mono-num truncate font-bold">{ch.display}</div>
                    </div>
                    <button
                      type="button" data-attr={`copy-contact-${ch.id}`} onClick={() => void copyValue(ch.id, ch.value)}
                      className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold hover:border-[#D96B38] ${inputSurface}`}
                    >
                      {copiedId === ch.id ? <Check className="h-3.5 w-3.5 text-[#D96B38]" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedId === ch.id ? t.common.copied : t.common.copyShort}</span>
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={(e) => void handleSubmitRequest(e)} onDragOver={(e) => e.preventDefault()} onDrop={handleDrop} className="space-y-3 border-t border-[var(--border-hairline)] pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { id: 'feedback', label: t.landing.legal.catFeedback },
                    { id: 'bug', label: t.landing.legal.catBug },
                    { id: 'feature', label: t.landing.legal.catFeature },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCategory(opt.id)}
                      className={`min-h-[32px] cursor-pointer rounded-xl px-3 text-xs font-semibold transition-colors ${
                        category === opt.id ? 'bg-[#D96B38] text-white hover:bg-[#C25928]' : `${cardSurface} border hover:border-[#D96B38]`
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text" value={contact} onChange={(e) => setContact(e.target.value)}
                  placeholder={t.landing.legal.senderPlaceholder}
                  className={`min-h-[44px] w-full rounded-xl border px-3.5 text-xs focus:border-[#D96B38] focus:outline-none ${inputSurface}`}
                />
                <textarea
                  rows={3} value={message} onChange={(e) => setMessage(e.target.value)}
                  placeholder={t.landing.legal.messagePlaceholder}
                  className={`w-full rounded-xl border p-3 text-xs focus:border-[#D96B38] focus:outline-none ${inputSurface}`}
                />

                {/* Screenshot Upload / Drag-Drop / Paste Ctrl+V */}
                <div className={`space-y-2 rounded-2xl border border-dashed p-3 ${cardSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold">{t.landing.legal.attachTitle}</span>
                    <label className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#D96B38] px-3 text-[11px] font-semibold text-white hover:bg-[#C25928]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{t.landing.legal.attachPick}</span>
                      <input
                        type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden"
                        onChange={(e) => { if (e.target.files) void appendImageFiles(e.target.files); e.target.value = ''; }}
                      />
                    </label>
                  </div>
                  <div className={`text-[10px] ${mutedText}`}>{t.landing.legal.attachLimit}</div>
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {attachments.map((img) => (
                        <div key={img.id} className="relative h-16 w-24 overflow-hidden rounded-xl border border-[#D96B38]/40">
                          <img src={img.dataUrl} alt={img.name} className="h-full w-full object-cover" />
                          <button
                            type="button" aria-label={t.common.delete}
                            onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== img.id))}
                            className="absolute right-1 top-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <TurnstileWidget
                  onTokenChange={setTurnstileToken}
                  onBypassAvailable={setTurnstileBypassReason}
                  resetSignal={turnstileReset}
                />
                {errorMsg && <p className="text-xs font-medium text-rose-500">{errorMsg}</p>}
                {queuedOutboxId && (() => {
                  void outboxSyncedTick;
                  const state = getOutboxSyncState(queuedOutboxId);
                  const synced = state === 'synced';
                  return (
                    <div
                      data-testid="outbox-queued-banner"
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                        synced
                          ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'border-[#D96B38]/40 bg-[#D96B38]/12 text-[#D96B38]'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{synced ? offCopy.outboxSynced : offCopy.outboxPending}</span>
                    </div>
                  );
                })()}
                {submittedId && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#D96B38]/40 bg-[#D96B38]/12 px-3 py-2 text-xs font-medium text-[#D96B38]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{fmt(t.landing.legal.submitSuccess, { id: submittedId.slice(0, 8) })}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button type="button" onClick={handleOpenZaloWithDraft} className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold hover:border-[#D96B38] ${cardSurface}`}>
                    <ExternalLink className="h-3.5 w-3.5 text-[#D96B38]" />
                    <span>{t.landing.legal.zaloBtn}</span>
                  </button>
                  <a href={mailtoHref} data-attr="legal-mailto-1tap" className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold hover:border-[#D96B38] ${cardSurface}`}>
                    <Mail className="h-3.5 w-3.5 text-[#D96B38]" />
                    <span>{t.landing.legal.mailtoBtn}</span>
                  </a>
                  <button
                    type="submit" disabled={submitting} data-attr="feedback-submit-btn"
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#D96B38] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C25928] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{submitting ? t.common.saving : t.landing.legal.submitBtn}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </BottomSheetModal>
  );
}
