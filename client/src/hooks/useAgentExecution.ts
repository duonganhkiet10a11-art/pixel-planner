import { useCallback, useEffect, useRef, useState } from 'react';
import { getActiveLanguage, type AppLanguage } from '../i18n/I18nContext';
import { getStudioExtensionCopy } from '../i18n/studioExtensionCopy';
import { apiFetch, canAccessProtectedApi } from '../lib/api';
import { readApiError } from '../lib/apiErrors';
import type { AgentReceipt, ChatMessage, AgentTraceStep, AiProviderStatusMap, ExecutedAction, ExecutionStepItem, ParsedAttachment, PlanGateErrorCode, PlanTier, QuotaExhaustedNotice, ReasoningModeId, Task, UserSetting, WebSourceMeta } from '../types/models';
import { addPlanTasksViaApi, consumeAgentSseStream, markPlanMessageApplied, pickAiProfile, readStoredAppliedPlanIds, type AppliedActionsSummary } from '../utils/agentSseClient';
import { ANALYTICS_EVENTS, trackEvent } from '../utils/analytics';
import {
  clearGuestChatSnapshot,
  countGuestUserTurns,
  GUEST_FREE_TURN_LIMIT,
  isGuestAuthBlockedResponse,
  readGuestChatSnapshot,
  writeGuestChatSnapshot,
} from '../utils/guestChatSnapshot';
import { buildClientShiftPreset, detectClientRequestedShift, runLocalFallbackAi } from '../utils/localFallbackAi';
import { enqueueOutboxItem } from '../utils/offlineOutbox';
import { writeOfflineTasksCache } from '../utils/offlineTaskStore';
import { chatSyncGuard } from './useRealtimeSync';
import { deduplicateMessages } from '../utils/chatDedupe';
import { extractPlanTasksFromMarkdown, type PlanTaskCandidate } from '../components/companion/ResearchSourceCard';

const AI_REQUEST_TIMEOUT_MS = 30000;

export type AgentStage = 0 | 1 | 2 | 3;

interface UseAgentExecutionParams {
  isAuthenticated?: boolean;
  messages?: ChatMessage[];
  activeSettings: UserSetting;
  activeTasks: Task[];
  activeSessionId?: string | null;
  today: string;
  isConnected: boolean;
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  setMessages?: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  syncNow: () => Promise<void>;
  highlightTasks: (ids: string[]) => void;
  onCelebrate: () => void;
  onExpandChat: () => void;
  onSessionActivity?: (sessionId?: string | null, sessionTitle?: string, userMessageText?: string) => void;
  onApplyServerEffects?: (applied: AppliedActionsSummary) => Promise<void> | void;
  currentPlan?: PlanTier;
  reasoningMode?: ReasoningModeId;
  onPlanGateError?: (code: PlanGateErrorCode, message: string, requiredPlan?: PlanTier) => void;
  onQuotaError?: (notice: QuotaExhaustedNotice) => void;
  onBillingUsed?: () => void;
}

export function useAgentExecution({
  isAuthenticated = false,
  messages = [],
  activeSettings,
  activeTasks,
  activeSessionId,
  today,
  setTasks,
  setMessages,
  syncNow,
  highlightTasks,
  onCelebrate,
  onExpandChat,
  onSessionActivity,
  onApplyServerEffects,
  currentPlan = 'FREE',
  reasoningMode = 'MEDIUM',
  onPlanGateError,
  onQuotaError,
  onBillingUsed,
}: UseAgentExecutionParams) {
  const [isAgentExecuting, setIsAgentExecuting] = useState(false);
  const [localFallbackMode, setLocalFallbackMode] = useState(false);
  const [guestLimitReached, setGuestLimitReached] = useState<boolean>(() => !isAuthenticated && Boolean(readGuestChatSnapshot()?.limitReached));
  const [prefillDraft, setPrefillDraft] = useState<string | null>(null);
  const [prefillSeq, setPrefillSeq] = useState(0);
  const [agentStage, setAgentStage] = useState<AgentStage>(0);
  const [liveSteps, setLiveSteps] = useState<ExecutionStepItem[]>([]);
  const [thinkingStartedAt, setThinkingStartedAt] = useState<number | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [followUpChips, setFollowUpChips] = useState<string[]>([]);
  const [latestReceipt, setLatestReceipt] = useState<AgentReceipt | null>(null);
  const [pendingSchedule, setPendingSchedule] = useState<{ messageId?: string; tasks: PlanTaskCandidate[] } | null>(null);
  const [appliedPlanIds, setAppliedPlanIds] = useState<Record<string, boolean>>(() => readStoredAppliedPlanIds());
  const [providerStatus, setProviderStatus] = useState<AiProviderStatusMap>({
    gemini: { connected: false },
    freellmapi: { connected: false },
    ollama: { connected: false },
  });
  const abortCtrlRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);
  const isExecutingRef = useRef(false);
  const activeStreamMsgIdRef = useRef<string | null>(null);
  const liveStepsRef = useRef<ExecutionStepItem[]>([]);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;
  const lastAttachmentRef = useRef<{ sessionId: string | null; extractedContext: string; fileName: string } | null>(null);

  const requestPrefillDraft = useCallback((text: string) => {
    setPrefillDraft(text);
    setPrefillSeq((n) => n + 1);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      setGuestLimitReached(false);
    } else if (messages.length === 0) {
      const snap = readGuestChatSnapshot();
      if (!snap || snap.messages.length === 0) {
        setGuestLimitReached(false);
      }
    }
  }, [isAuthenticated, messages.length]);

  useEffect(() => {
    if (!isAuthenticated && messages.length > 0) {
      const prev = readGuestChatSnapshot();
      writeGuestChatSnapshot({
        messages,
        pendingPrompt: prev?.pendingPrompt,
        limitReached: guestLimitReached || Boolean(prev?.limitReached),
        updatedAt: new Date().toISOString(),
      });
    }
  }, [guestLimitReached, isAuthenticated, messages]);

  useEffect(() => {
    const onLangChange = (ev: Event) => {
      const nextLang = (ev as CustomEvent<AppLanguage>).detail ?? getActiveLanguage();
      setFollowUpChips((prev) =>
        prev.length > 0 ? [...getStudioExtensionCopy(nextLang).defaultFollowUps] : prev
      );
    };
    window.addEventListener('pp:lang-change', onLangChange);
    return () => window.removeEventListener('pp:lang-change', onLangChange);
  }, []);

  useEffect(() => {
    if (lastAttachmentRef.current && lastAttachmentRef.current.sessionId !== (activeSessionId ?? null)) {
      lastAttachmentRef.current = null;
    }
    if (!isAuthenticated && countGuestUserTurns(messagesRef.current) < GUEST_FREE_TURN_LIMIT) {
      setGuestLimitReached(false);
    }
  }, [activeSessionId, isAuthenticated]);

  const refreshProviderStatus = useCallback(async () => {
    if (!canAccessProtectedApi()) return;
    try {
      const res = await apiFetch('/api/settings/ai-provider-status');
      if (res.ok) setProviderStatus((await res.json()) as AiProviderStatusMap);
    } catch {
      // keep previous status
    }
  }, []);

  useEffect(() => {
    void refreshProviderStatus();
  }, [activeSettings.aiProvider, activeSettings.localAiUrl, refreshProviderStatus]);

  useEffect(() => {
    const onRecovered = () => setLocalFallbackMode(false);
    window.addEventListener('pp:network-recovered', onRecovered);
    return () => window.removeEventListener('pp:network-recovered', onRecovered);
  }, []);

  const runLockedAgent = useCallback(async (fn: (reqId: string, signal: AbortSignal) => Promise<void>) => {
    if (isExecutingRef.current || isAgentExecuting) return;
    isExecutingRef.current = true;
    const reqId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    requestIdRef.current = reqId;
    setIsAgentExecuting(true);
    chatSyncGuard.beginStream();
    setAgentStage(1);
    setThinkingStartedAt(Date.now());
    const initSteps: ExecutionStepItem[] = [{ key: 'intent_analysis', status: 'running' }];
    liveStepsRef.current = initSteps;
    setLiveSteps(initSteps);
    setStreamingText('');
    try {
      await fn(reqId, ctrl.signal);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') throw err;
    } finally {
      chatSyncGuard.endStream(3000);
      abortCtrlRef.current = null;
      requestIdRef.current = null;
      activeStreamMsgIdRef.current = null;
      liveStepsRef.current = [];
      setAgentStage(0);
      setLiveSteps([]);
      setThinkingStartedAt(null);
      setStreamingText('');
      setMessages?.((prev) => prev.filter((m) => !m.id.startsWith('stream-pending-')));
      isExecutingRef.current = false;
      setIsAgentExecuting(false);
    }
  }, [isAgentExecuting]);

  const recordReceipt = useCallback((id: string, actions: ExecutedAction[], trace: AgentTraceStep[], undoId?: string | null, providerUsed?: string, modelUsed?: string, sources?: WebSourceMeta[]) => {
    if (actions.length === 0) return;
    highlightTasks(actions.flatMap((a) => a.affectedTaskIds));
    setLatestReceipt({
      id: undoId ?? id,
      executedActions: actions,
      agentTrace: trace,
      undoAvailable: Boolean(undoId),
      providerUsed,
      modelUsed,
      sources,
      timestamp: new Date().toISOString(),
    });
    onCelebrate();
  }, [highlightTasks, onCelebrate]);

  const handleSendMessage = useCallback(
    async (
      message: string,
      includeTasksOrAttachment: boolean | ParsedAttachment | null = false,
      opts?: { regenerate?: boolean; replaceMessageId?: string; replaceFromMessageId?: string; attachment?: ParsedAttachment | null; voiceMode?: boolean }
    ) => {
      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      try {
      const passedAttachment =
        includeTasksOrAttachment && typeof includeTasksOrAttachment === 'object'
          ? includeTasksOrAttachment
          : null;
      const includeTasks =
        typeof includeTasksOrAttachment === 'boolean'
          ? includeTasksOrAttachment || activeTasks.length > 0
          : activeTasks.length > 0;
      const freshAttachment = opts?.attachment ?? passedAttachment ?? null;
      const shouldReuseFile = !freshAttachment && /\b(file|tài liệu|bảng tính|excel|word)\b/i.test(message) && lastAttachmentRef.current;
      const attachmentContext = freshAttachment?.extractedContext ?? (shouldReuseFile ? shouldReuseFile.extractedContext : undefined);
      const attachmentMeta = freshAttachment
        ? { fileName: freshAttachment.fileName, fileType: freshAttachment.fileType, fileSize: freshAttachment.fileSize, sheetCount: freshAttachment.sheetCount, previewSummary: freshAttachment.previewSummary }
        : undefined;
      if (freshAttachment) {
        lastAttachmentRef.current = { sessionId: activeSessionId ?? null, extractedContext: freshAttachment.extractedContext, fileName: freshAttachment.fileName };
      }
      const hasUrl = /https?:\/\/\S+/i.test(message);
      // Immediately clear any staged proposal from previous turns before sending a new prompt
      setPendingSchedule(null);
      trackEvent(ANALYTICS_EVENTS.CHAT_MESSAGE_SENT, { has_attachment: Boolean(freshAttachment), has_url: hasUrl, provider: activeSettings.aiProvider });
      if (hasUrl || freshAttachment) {
        trackEvent(ANALYTICS_EVENTS.URL_OR_DOC_RESEARCHED, { has_url: hasUrl, attachment_type: freshAttachment?.fileType ?? null });
      }
      if (!isAuthenticated && currentPlan === 'FREE' && !opts?.regenerate && !opts?.replaceFromMessageId) {
        const currentGuestTurns = countGuestUserTurns(messagesRef.current);
        if (currentGuestTurns >= GUEST_FREE_TURN_LIMIT) {
          writeGuestChatSnapshot({
            messages: messagesRef.current,
            pendingPrompt: message,
            limitReached: true,
            updatedAt: new Date().toISOString(),
          });
          setGuestLimitReached(true);
          return;
        }
      }
      // Optimistic UI: show the user's bubble and assistant placeholder immediately, before the AI answers.
      const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const streamPlaceholderId = `stream-pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const nowUserIso = new Date().toISOString();
      const nowAssistantIso = new Date(Date.now() + 1).toISOString();
      const optimisticUserMsg: ChatMessage = {
        id: optimisticId,
        sessionId: activeSessionId ?? null,
        role: 'user',
        content: message,
        ...(attachmentMeta ? { attachmentMetaJson: JSON.stringify(attachmentMeta) } : {}),
        vibe: activeSettings.aiVibe,
        triggerType: 'CHAT',
        createdAt: nowUserIso,
      };
      const placeholderAssistantMsg: ChatMessage = {
        id: streamPlaceholderId,
        sessionId: activeSessionId ?? null,
        role: 'assistant',
        content: '',
        actionReceiptJson: null,
        vibe: activeSettings.aiVibe,
        triggerType: 'CHAT',
        createdAt: nowAssistantIso,
      };
      const preSendMessages = messagesRef.current;
      if (setMessages && !opts?.regenerate) {
        if (opts?.replaceFromMessageId) {
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === opts.replaceFromMessageId);
            const prefix = idx >= 0 ? prev.slice(0, idx) : prev;
            return [...prefix, optimisticUserMsg, placeholderAssistantMsg];
          });
        } else {
          setMessages((prev) => [...prev, optimisticUserMsg, placeholderAssistantMsg]);
        }
      }
      const activeLang = getActiveLanguage();
      const executeOfflineTurn = (reqId: string) => {
        const fb = runLocalFallbackAi({ message, tasks: activeTasks, settings: activeSettings, attachment: freshAttachment, language: activeLang, voiceMode: Boolean(opts?.voiceMode) });
        if (fb.mutatedTasks?.length) {
          for (const m of fb.mutatedTasks) {
            if (m.type === 'clear_completed') {
              setTasks((prev) => {
                const next = prev.filter((t) => !t.isCompleted);
                writeOfflineTasksCache(next);
                return next;
              });
            } else if (m.type === 'complete' && m.query) {
              const q = m.query.toLowerCase();
              setTasks((prev) => {
                const next = prev.map((t) => (t.title.toLowerCase().includes(q) ? { ...t, isCompleted: true } : t));
                writeOfflineTasksCache(next);
                return next;
              });
            } else if (m.type === 'delete' && m.query) {
              const q = m.query.toLowerCase();
              setTasks((prev) => {
                const next = prev.filter((t) => !t.title.toLowerCase().includes(q));
                writeOfflineTasksCache(next);
                return next;
              });
            } else if (m.type === 'reschedule' && m.query && m.scheduledTime) {
              const q = m.query.toLowerCase();
              const nextTime = m.scheduledTime;
              setTasks((prev) => {
                const next = prev.map((t) =>
                  t.title.toLowerCase().includes(q)
                    ? { ...t, dueTime: nextTime, updatedAt: new Date().toISOString() }
                    : t
                );
                writeOfflineTasksCache(next);
                return next;
              });
            }
          }
        }
        const assistantMsgId = `local-ai-${Date.now()}`;
        const nowIso = new Date().toISOString();
        let autoAppliedOffline = false;
        const createdOfflineTasks: Task[] = [];
        if (fb.intent === 'schedule_action' && fb.proposedTasks.length > 0) {
          fb.proposedTasks.forEach((pt, idx) => {
            const tempId = `local-${Date.now()}-${idx}`;
            const payload = {
              title: pt.title,
              description: pt.durationMinutes ? `[${pt.durationMinutes}p]` : null,
              category: pt.category ?? ('WORK' as const),
              priority: pt.priority ?? ('MEDIUM' as const),
              dueDate: today,
              dueTime: pt.scheduledTime ?? null,
            };
            enqueueOutboxItem({ id: tempId, kind: 'task_op', op: { type: 'create', tempId, payload }, createdAt: nowIso });
            createdOfflineTasks.push({
              id: tempId,
              ...payload,
              reminderAt: null,
              isNotified: false,
              isCompleted: false,
              completedAt: null,
              isImportantDay: false,
              repeatType: 'NONE',
              orderIndex: activeTasks.length + idx,
              createdAt: nowIso,
              updatedAt: nowIso,
            });
          });
          setTasks((prev) => {
            const next = [...prev, ...createdOfflineTasks];
            writeOfflineTasksCache(next);
            return next;
          });
          autoAppliedOffline = true;
        }
        const shiftSuffix = fb.shiftUpdate
          ? activeLang === 'en'
            ? fb.shiftUpdate.shiftMode === 'NIGHT'
              ? ' & switched to Night Shift'
              : fb.shiftUpdate.shiftMode === 'DAY'
                ? ' & switched to Day Shift'
                : ` & updated shift (${fb.shiftUpdate.workStartHour}–${fb.shiftUpdate.workEndHour})`
            : activeLang === 'ja'
              ? fb.shiftUpdate.shiftMode === 'NIGHT'
                ? '・夜勤シフトへ切替'
                : '・シフト更新'
              : fb.shiftUpdate.shiftMode === 'NIGHT'
                ? ' & chuyển sang Ca Đêm'
                : fb.shiftUpdate.shiftMode === 'DAY'
                  ? ' & chuyển sang Ca Ngày'
                  : ` & cập nhật ca ${fb.shiftUpdate.workStartHour}–${fb.shiftUpdate.workEndHour}`
          : '';
        const offlineAppliedBanner =
          createdOfflineTasks.length > 0 || fb.shiftUpdate
            ? activeLang === 'en'
              ? `Added ${createdOfflineTasks.length} block(s) to Today's Plan${shiftSuffix}`
              : activeLang === 'ja'
                ? `本日の予定に ${createdOfflineTasks.length} 件追加${shiftSuffix}`
                : `Đã thêm ${createdOfflineTasks.length} khung giờ vào Kế hoạch hôm nay${shiftSuffix}`
            : undefined;
        if (fb.shiftUpdate || createdOfflineTasks.length > 0) {
          void onApplyServerEffects?.({
            tasksAdded: createdOfflineTasks.length,
            createdTasks: createdOfflineTasks,
            ...(fb.shiftUpdate ?? {}),
            ...(offlineAppliedBanner ? { summaryLabel: offlineAppliedBanner } : {}),
          });
        }
        const localExecutionSteps: ExecutionStepItem[] = [
          { key: 'intent_analysis', status: 'done', durationMs: 42 },
          { key: 'schedule_context', status: 'done', durationMs: 68, detail: `${fb.shiftUpdate?.workStartHour ?? activeSettings.workStartHour}–${fb.shiftUpdate?.workEndHour ?? activeSettings.workEndHour}` },
          { key: 'synthesizing', status: 'done', durationMs: 110, detail: 'local-fallback' },
        ];
        const receiptJson = JSON.stringify({
          id: reqId,
          intent: fb.intent,
          proposedTasks: fb.proposedTasks,
          isApplied: autoAppliedOffline,
          ...(offlineAppliedBanner ? { appliedBanner: offlineAppliedBanner } : {}),
          executedActions:
            createdOfflineTasks.length > 0
              ? [{ tool: 'create_tasks', summary: `Dự phòng Cục bộ: +${createdOfflineTasks.length} đầu việc`, affectedTaskIds: createdOfflineTasks.map((t) => t.id) }]
              : [],
          agentTrace: [{ step: 1, phase: 'fallback', detail: 'Dự phòng Cục bộ' }],
          executionSteps: localExecutionSteps,
          undoAvailable: false,
          providerUsed: fb.providerUsed,
          modelUsed: fb.modelUsed,
        });
        const localAssistantMsg: ChatMessage = {
          id: assistantMsgId,
          sessionId: activeSessionId ?? null,
          role: 'assistant',
          content: fb.reply,
          actionReceiptJson: receiptJson,
          vibe: activeSettings.aiVibe,
          triggerType: 'CHAT',
          createdAt: nowIso,
        };
        setMessages?.((prev) => {
          const withoutPending = prev.filter((m) => m.id !== streamPlaceholderId);
          return deduplicateMessages([...withoutPending, localAssistantMsg]);
        });
        const canPersistToServer =
          (typeof navigator === 'undefined' || navigator.onLine) && !activeSettings.localOnlyLock;
        if (canPersistToServer) {
          const targetSid = activeSessionId || 'default';
          void apiFetch(`/api/chat/sessions/${encodeURIComponent(targetSid)}/messages/local`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userContent: message,
              assistantContent: fb.reply,
              actionReceiptJson: receiptJson,
              attachmentMetaJson: attachmentMeta ? JSON.stringify(attachmentMeta) : null,
              vibe: activeSettings.aiVibe,
            }),
          })
            .then(async (persistRes) => {
              if (!persistRes.ok) {
                enqueueOutboxItem({
                  id: assistantMsgId,
                  kind: 'chat_note',
                  localId: assistantMsgId,
                  sessionId: activeSessionId ?? null,
                  message,
                  assistantContent: fb.reply,
                  actionReceiptJson: receiptJson,
                  attachmentMetaJson: attachmentMeta ? JSON.stringify(attachmentMeta) : null,
                  vibe: activeSettings.aiVibe,
                  createdAt: nowIso,
                });
                return;
              }
              const persisted = (await persistRes.json()) as {
                sessionId?: string;
                sessionTitle?: string;
                userMessage?: ChatMessage;
                assistantMessage?: ChatMessage;
              };
              setMessages?.((prev) => {
                let next = [...prev];
                if (persisted.userMessage) {
                  const hasOpt = next.some((m) => m.id === optimisticId);
                  next = hasOpt
                    ? next.map((m) => (m.id === optimisticId ? persisted.userMessage! : m))
                    : [...next, persisted.userMessage];
                }
                if (persisted.assistantMessage) {
                  const hasLocal = next.some((m) => m.id === assistantMsgId);
                  next = hasLocal
                    ? next.map((m) =>
                        m.id === assistantMsgId
                          ? { ...persisted.assistantMessage!, isPinned: m.isPinned, pinnedAt: m.pinnedAt }
                          : m
                      )
                    : [...next, persisted.assistantMessage];
                }
                return deduplicateMessages(next);
              });
              onSessionActivity?.(persisted.sessionId ?? activeSessionId, persisted.sessionTitle, message);
            })
            .catch(() => {
              enqueueOutboxItem({
                id: assistantMsgId,
                kind: 'chat_note',
                localId: assistantMsgId,
                sessionId: activeSessionId ?? null,
                message,
                assistantContent: fb.reply,
                actionReceiptJson: receiptJson,
                attachmentMetaJson: attachmentMeta ? JSON.stringify(attachmentMeta) : null,
                vibe: activeSettings.aiVibe,
                createdAt: nowIso,
              });
            });
        } else {
          enqueueOutboxItem({
            id: assistantMsgId,
            kind: 'chat_note',
            localId: assistantMsgId,
            sessionId: activeSessionId ?? null,
            message,
            assistantContent: fb.reply,
            actionReceiptJson: receiptJson,
            attachmentMetaJson: attachmentMeta ? JSON.stringify(attachmentMeta) : null,
            vibe: activeSettings.aiVibe,
            createdAt: nowIso,
          });
        }
        setLocalFallbackMode(true);
        setPendingSchedule(!autoAppliedOffline && fb.intent === 'schedule_action' && fb.proposedTasks.length > 0 ? { messageId: assistantMsgId, tasks: fb.proposedTasks } : null);
        recordReceipt(
          reqId,
          createdOfflineTasks.length > 0
            ? [{ tool: 'create_tasks', summary: `Dự phòng Cục bộ: +${createdOfflineTasks.length} đầu việc`, affectedTaskIds: createdOfflineTasks.map((t) => t.id) }]
            : [],
          [{ step: 1, phase: 'fallback', detail: 'Dự phòng Cục bộ (Mất kết nối máy chủ)' }],
          null,
          fb.providerUsed,
          fb.modelUsed
        );
      };

      await runLockedAgent(async (requestId, signal) => {
        if (
          (typeof navigator !== 'undefined' && !navigator.onLine) ||
          localFallbackMode ||
          (activeSettings.localOnlyLock && activeSettings.aiProvider !== 'ollama')
        ) {
          executeOfflineTurn(requestId);
          return;
        }
        let res: Response;
        let timedOut = false;
        const timeoutCtrl = new AbortController();
        const timeoutTimer = window.setTimeout(() => {
          timedOut = true;
          timeoutCtrl.abort();
        }, AI_REQUEST_TIMEOUT_MS);
        const onParentAbort = () => timeoutCtrl.abort();
        signal.addEventListener('abort', onParentAbort, { once: true });
        try {
          res = await apiFetch('/api/ai/chat/stream', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: timeoutCtrl.signal,
            body: JSON.stringify({
              message, requestId, sessionId: activeSessionId ?? undefined,
              regenerate: opts?.regenerate, replaceMessageId: opts?.replaceMessageId, replaceFromMessageId: opts?.replaceFromMessageId,
              attachmentContext, attachmentMeta, ...pickAiProfile(activeSettings),
              language: activeLang,
              voiceMode: Boolean(opts?.voiceMode),
              streamSteps: true,
              reasoningMode,
              ...(isAuthenticated ? {} : { guestTurnsCount: countGuestUserTurns(preSendMessages) }),
              ...(includeTasks ? { tasksSnapshot: activeTasks.filter((t) => t.dueDate <= today).slice(0, 30) } : {}),
            }),
          });
          if (res.status === 403 && activeSessionId) {
            const errClone = await res.clone().json().catch(() => ({})) as { error?: string; code?: string };
            if (/own this chat session/i.test(String(errClone?.error || '')) || errClone?.code === 'ERR_SESSION_FORBIDDEN') {
              try { window.localStorage.removeItem('pp_active_session_v3_2'); } catch { /* ignore */ }
              res = await apiFetch('/api/ai/chat/stream', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: timeoutCtrl.signal,
                body: JSON.stringify({
                  message, requestId: `${requestId}-r`,
                  regenerate: opts?.regenerate,
                  attachmentContext, attachmentMeta, ...pickAiProfile(activeSettings),
                  language: activeLang,
                  voiceMode: Boolean(opts?.voiceMode),
                  streamSteps: true,
                  reasoningMode,
                  ...(isAuthenticated ? {} : { guestTurnsCount: countGuestUserTurns(preSendMessages) }),
                  ...(includeTasks ? { tasksSnapshot: activeTasks.filter((t) => t.dueDate <= today).slice(0, 30) } : {}),
                }),
              });
            }
          }
        } catch (err) {
          window.clearTimeout(timeoutTimer);
          signal.removeEventListener('abort', onParentAbort);
          if ((err as Error).name === 'AbortError' && signal.aborted && !timedOut) throw err;
          executeOfflineTurn(requestId);
          return;
        }
        window.clearTimeout(timeoutTimer);
        signal.removeEventListener('abort', onParentAbort);

        if (!res.ok) {
          let errCode: string | null = null;
          let parsedErrText = '';
          let requiredPlan: PlanTier | undefined;
          let limitType: QuotaExhaustedNotice['limitType'] = '5H';
          let resetsInText = '';
          let canFallbackLow = false;
          try {
            const clone = res.clone();
            const errJson = (await clone.json()) as {
              code?: string;
              error?: string;
              requiredPlan?: PlanTier;
              limitType?: QuotaExhaustedNotice['limitType'];
              resetsInText?: string;
              canFallbackLow?: boolean;
            };
            errCode = typeof errJson?.code === 'string' ? errJson.code : null;
            parsedErrText = typeof errJson?.error === 'string' ? errJson.error : '';
            requiredPlan = errJson?.requiredPlan;
            if (errJson?.limitType) limitType = errJson.limitType;
            if (errJson?.resetsInText) resetsInText = errJson.resetsInText;
            canFallbackLow = Boolean(errJson?.canFallbackLow);
          } catch { /* non-json error */ }

          if (errCode === 'QUOTA_WINDOW_EXHAUSTED' || errCode === 'MODE_LOCKED') {
            setMessages?.((prev) => prev.filter((m) => m.id !== optimisticId && m.id !== streamPlaceholderId));
            requestPrefillDraft(message);
            onQuotaError?.({
              limitType: errCode === 'MODE_LOCKED' ? 'MODE' : limitType,
              resetsInText,
              requiredPlan: requiredPlan ?? (currentPlan === 'FREE' ? 'PRO' : 'ULTRA_PRO'),
              canFallbackLow,
              message: parsedErrText || 'Bạn đã dùng hết hạn mức sử dụng hiện tại.',
            });
            return;
          }

          if (
            errCode === 'PLAN_LIMIT_REACHED' ||
            errCode === 'TASK_LIMIT_REACHED' ||
            errCode === 'FEATURE_REQUIRES_PRO' ||
            errCode === 'FEATURE_REQUIRES_ULTRA'
          ) {
            setMessages?.((prev) => prev.filter((m) => m.id !== optimisticId && m.id !== streamPlaceholderId));
            onPlanGateError?.(errCode, parsedErrText || 'Tính năng yêu cầu nâng cấp gói.', requiredPlan);
            return;
          }

          if (!isAuthenticated && currentPlan === 'FREE' && isGuestAuthBlockedResponse(res.status, errCode, parsedErrText)) {
            setMessages?.((prev) => prev.filter((m) => m.id !== optimisticId && m.id !== streamPlaceholderId));
            writeGuestChatSnapshot({
              messages: preSendMessages,
              pendingPrompt: message,
              limitReached: true,
              updatedAt: new Date().toISOString(),
            });
            setGuestLimitReached(true);
            return;
          }
          if (res.status >= 500 || res.status === 404) {
            executeOfflineTurn(requestId);
            return;
          }
          setMessages?.((prev) => prev.filter((m) => m.id !== optimisticId && m.id !== streamPlaceholderId));
          throw new Error(parsedErrText || await readApiError(res, 'Không gửi được tin nhắn. Vui lòng thử lại.'));
        }
        let returnedSessionId = activeSessionId;
        let returnedSessionTitle: string | undefined;
        let streamedAccumulator = '';
        let receivedDone = false;
        const assistantMessageId = `stream-${requestId}`;
        const streamStartedAt = new Date().toISOString();
        activeStreamMsgIdRef.current = assistantMessageId;
        const commitDonePayload = (payload: Parameters<Parameters<typeof consumeAgentSseStream>[1]['onDone']>[0]) => {
          receivedDone = true;
          returnedSessionId = payload.sessionId ?? activeSessionId;
          returnedSessionTitle = payload.sessionTitle;
          chatSyncGuard.endStream(3000);
          const finishedSteps = (payload.executionSteps && payload.executionSteps.length > 0
            ? payload.executionSteps
            : liveStepsRef.current.map((s) => ({ ...s, status: 'done' as const })));
          const am = payload.assistantMessage as (ChatMessage & { text?: string; message?: string }) | undefined;
          const rawAmContent = am?.content ?? am?.text ?? am?.message ?? '';
          const canonicalContent = String(rawAmContent).trim() ? String(rawAmContent) : streamedAccumulator;
          const safeContent = canonicalContent.trim()
            ? canonicalContent
            : 'Đã xử lý xong yêu cầu của bạn.';

          let effectiveApplied: AppliedActionsSummary | undefined = payload.appliedActions;
          let effectiveProposed = payload.proposedTasks;
          const serverMissingScheduleEffects =
            !effectiveApplied ||
            (effectiveApplied.tasksAdded === 0 && !effectiveApplied.workStartHour);

          if (serverMissingScheduleEffects) {
            const clientShift = detectClientRequestedShift(message);
            const looksLikeScheduleCmd =
              Boolean(clientShift) ||
              /^(?:xếp|chia|lên|tạo|thêm|lập|plan|schedule|\/lich|\/cadem)\b/i.test(message.trim()) ||
              /\b(?:xếp\s+lịch|ca\s*đêm|ca\s*ngày|night\s*shift|day\s*shift)\b/i.test(message);
            if (looksLikeScheduleCmd) {
              const mdExtracted = extractPlanTasksFromMarkdown(safeContent);
              const fallbackCandidates =
                payload.proposedTasks && payload.proposedTasks.length > 0
                  ? payload.proposedTasks
                  : mdExtracted.length > 0
                    ? mdExtracted
                    : buildClientShiftPreset(clientShift, activeLang);
              const nowIso = new Date().toISOString();
              const localTasks: Task[] = fallbackCandidates.map((pt, idx) => ({
                id: `ai-local-${Date.now()}-${idx}`,
                title: pt.title,
                description: pt.durationMinutes ? `[${pt.durationMinutes}p]` : null,
                category: (pt.category ?? 'WORK') as Task['category'],
                priority: (pt.priority ?? 'MEDIUM') as Task['priority'],
                dueDate: today,
                dueTime: pt.scheduledTime ?? null,
                reminderAt: null,
                isNotified: false,
                isCompleted: false,
                completedAt: null,
                isImportantDay: false,
                repeatType: 'NONE',
                orderIndex: activeTasks.length + idx,
                createdAt: nowIso,
                updatedAt: nowIso,
              }));
              const shiftSuffix = clientShift
                ? activeLang === 'en'
                  ? clientShift.shiftMode === 'NIGHT'
                    ? ' & switched to Night Shift'
                    : clientShift.shiftMode === 'DAY'
                      ? ' & switched to Day Shift'
                      : ` & updated shift (${clientShift.workStartHour}–${clientShift.workEndHour})`
                  : activeLang === 'ja'
                    ? clientShift.shiftMode === 'NIGHT'
                      ? '・夜勤シフトへ切替'
                      : '・シフト更新'
                    : clientShift.shiftMode === 'NIGHT'
                      ? ' & chuyển sang Ca Đêm'
                      : clientShift.shiftMode === 'DAY'
                        ? ' & chuyển sang Ca Ngày'
                        : ` & cập nhật ca ${clientShift.workStartHour}–${clientShift.workEndHour}`
                : '';
              const summaryLabel =
                localTasks.length > 0 || clientShift
                  ? activeLang === 'en'
                    ? `Added ${localTasks.length} block(s) to Today's Plan${shiftSuffix}`
                    : activeLang === 'ja'
                      ? `本日の予定に ${localTasks.length} 件追加${shiftSuffix}`
                      : `Đã thêm ${localTasks.length} khung giờ vào Kế hoạch hôm nay${shiftSuffix}`
                  : undefined;
              effectiveProposed = fallbackCandidates;
              effectiveApplied = {
                tasksAdded: localTasks.length,
                createdTasks: localTasks,
                ...(clientShift ?? {}),
                ...(summaryLabel ? { summaryLabel } : {}),
              };
            }
          }

          const fallbackReceipt = JSON.stringify({
            id: payload.undoSnapshotId ?? requestId,
            intent: effectiveProposed && effectiveProposed.length > 0 ? 'schedule_action' : payload.intent,
            proposedTasks: effectiveProposed,
            isApplied: Boolean(effectiveApplied && effectiveApplied.tasksAdded > 0),
            ...(effectiveApplied?.summaryLabel ? { appliedBanner: effectiveApplied.summaryLabel } : {}),
            executedActions: payload.executedActions ?? [],
            agentTrace: payload.agentTrace ?? [],
            executionSteps: finishedSteps,
            undoAvailable: Boolean(payload.undoSnapshotId),
            providerUsed: payload.providerUsed,
            modelUsed: payload.modelUsed,
            sources: payload.sources,
          });
          if (effectiveApplied) {
            void onApplyServerEffects?.(effectiveApplied);
          }

          if (canonicalContent.trim() || am) {
            let finalActionReceiptJson = am?.actionReceiptJson || fallbackReceipt;
            if (effectiveApplied && (effectiveApplied.tasksAdded > 0 || effectiveApplied.summaryLabel)) {
              try {
                const parsedR = finalActionReceiptJson ? (JSON.parse(finalActionReceiptJson) as Record<string, unknown>) : {};
                if (effectiveProposed?.length) parsedR.proposedTasks = effectiveProposed;
                if (effectiveApplied.tasksAdded > 0) parsedR.isApplied = true;
                if (effectiveApplied.summaryLabel) parsedR.appliedBanner = effectiveApplied.summaryLabel;
                finalActionReceiptJson = JSON.stringify(parsedR);
              } catch { /* keep fallback */ }
            }
            const committedAssistant: ChatMessage = am
              ? {
                  ...am,
                  role: am.role || 'assistant',
                  content: safeContent,
                  actionReceiptJson: finalActionReceiptJson,
                }
              : {
                  id: assistantMessageId,
                  sessionId: returnedSessionId ?? null,
                  role: 'assistant',
                  content: safeContent,
                  actionReceiptJson: finalActionReceiptJson,
                  vibe: activeSettings.aiVibe,
                  triggerType: 'CHAT',
                  createdAt: streamStartedAt,
                };
            setMessages?.((prev) => {
              let updated = prev.filter((m) => m.id !== streamPlaceholderId);
              const canonicalUser = payload.userMessage;
              if (canonicalUser) {
                const hasCanonicalUser = updated.some((m) => m.id === canonicalUser.id);
                const hasOptimisticUser = updated.some((m) => m.id === optimisticId);
                if (hasCanonicalUser && hasOptimisticUser) {
                  updated = updated
                    .filter((m) => m.id !== optimisticId)
                    .map((m) => (m.id === canonicalUser.id ? canonicalUser : m));
                } else if (hasCanonicalUser) {
                  updated = updated.map((m) => (m.id === canonicalUser.id ? canonicalUser : m));
                } else if (hasOptimisticUser) {
                  updated = updated.map((m) => (m.id === optimisticId ? canonicalUser : m));
                } else {
                  updated = [...updated, canonicalUser];
                }
              }
              const existingIdx = updated.findIndex(
                (m) => m.id === committedAssistant.id || m.id === assistantMessageId
              );
              const nextList =
                existingIdx !== -1
                  ? updated.map((m, idx) => (idx === existingIdx ? committedAssistant : m))
                  : [...updated, committedAssistant];
              return deduplicateMessages(nextList);
            });
            activeStreamMsgIdRef.current = null;
          }
          if (payload.followUpChips) setFollowUpChips(payload.followUpChips);
          setPendingSchedule(payload.intent === 'schedule_action' && payload.proposedTasks?.length ? { tasks: payload.proposedTasks } : null);
          recordReceipt(requestId, payload.executedActions, payload.agentTrace, payload.undoSnapshotId, payload.providerUsed, payload.modelUsed, payload.sources);
        };

        const ctype = res.headers.get('content-type') || '';
        if (res.ok && ctype.includes('application/json')) {
          const jsonPayload = (await res.json().catch(() => null)) as Parameters<typeof commitDonePayload>[0] | null;
          if (jsonPayload) commitDonePayload(jsonPayload);
        } else if (res.ok && res.body) {
          await consumeAgentSseStream(res, {
            onStage: (stage) => setAgentStage(stage),
            onStep: (incoming) => {
              setLiveSteps((prev) => {
                const idx = prev.findIndex((s) => s.key === incoming.key);
                const next = idx === -1 ? [...prev, incoming] : prev.map((s, i) => (i === idx ? { ...s, ...incoming } : s));
                liveStepsRef.current = next;
                return next;
              });
            },
            onDelta: (delta) => {
              streamedAccumulator += delta;
              if (setMessages) {
                setMessages((prev) => {
                  const idx = prev.findIndex((m) => m.id === assistantMessageId || m.id === streamPlaceholderId);
                  if (idx !== -1) {
                    return prev.map((m, i) =>
                      i === idx ? { ...m, id: assistantMessageId, content: streamedAccumulator } : m
                    );
                  }
                  return deduplicateMessages([
                    ...prev,
                    {
                      id: assistantMessageId,
                      sessionId: returnedSessionId ?? null,
                      role: 'assistant',
                      content: streamedAccumulator,
                      actionReceiptJson: null,
                      vibe: activeSettings.aiVibe,
                      triggerType: 'CHAT',
                      createdAt: streamStartedAt,
                    },
                  ]);
                });
              } else {
                setStreamingText((prev) => prev + delta);
              }
            },
            onDone: commitDonePayload,
          });
          if (!receivedDone && streamedAccumulator.trim()) {
            commitDonePayload({
              sessionId: returnedSessionId ?? undefined,
              executedActions: [],
              agentTrace: [],
              executionSteps: liveStepsRef.current.map((s) => ({ ...s, status: 'done' as const })),
            });
          }
        }
        setAgentStage(3);
        onBillingUsed?.();
        onSessionActivity?.(returnedSessionId, returnedSessionTitle, message);
        await syncNow();
      });
      } catch (err) {
        const e = err as Error & { code?: string; requiredPlan?: PlanTier };
        if (
          e.code === 'PLAN_LIMIT_REACHED' ||
          e.code === 'TASK_LIMIT_REACHED' ||
          e.code === 'FEATURE_REQUIRES_PRO' ||
          e.code === 'FEATURE_REQUIRES_ULTRA'
        ) {
          onPlanGateError?.(e.code, e.message, e.requiredPlan);
          return;
        }
        throw err;
      } finally {
        isSubmittingRef.current = false;
      }
    },
    [activeSessionId, activeSettings, activeTasks, currentPlan, isAuthenticated, localFallbackMode, onApplyServerEffects, onBillingUsed, onPlanGateError, onQuotaError, onSessionActivity, reasoningMode, recordReceipt, runLockedAgent, setMessages, setTasks, syncNow, today]
  );

  const handleAiScheduleToday = useCallback(async () => {
    onExpandChat();
    await runLockedAgent(async (reqId, signal) => {
      const res = await apiFetch('/api/ai/auto-schedule', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
        body: JSON.stringify({
          dueDate: today, profession: activeSettings.profession, customRoleTitle: activeSettings.customRoleTitle,
          energyPeak: activeSettings.energyPeak, breakPreference: activeSettings.breakPreference, planningStyle: activeSettings.planningStyle,
          dailyBriefingNote: activeSettings.dailyBriefingNote, workStartHour: activeSettings.workStartHour, workEndHour: activeSettings.workEndHour, dailyFocusGoal: activeSettings.dailyFocusGoal,
        }),
      });
      setAgentStage(3);
      if (res.ok) {
        const data = (await res.json()) as { tasks?: Task[]; executedActions?: ExecutedAction[]; agentTrace?: AgentTraceStep[]; undoSnapshotId?: string | null };
        if (data.tasks) setTasks((prev) => [...prev.filter((t) => t.dueDate !== today), ...data.tasks!]);
        recordReceipt(reqId, data.executedActions ?? [], data.agentTrace ?? [], data.undoSnapshotId);
      }
      await syncNow();
    });
  }, [activeSettings, onExpandChat, recordReceipt, runLockedAgent, setTasks, syncNow, today]);

  const handleAbortAgent = useCallback(async () => {
    const reqId = requestIdRef.current;
    const streamMsgId = activeStreamMsgIdRef.current;
    abortCtrlRef.current?.abort();
    abortCtrlRef.current = null;
    requestIdRef.current = null;
    activeStreamMsgIdRef.current = null;
    isSubmittingRef.current = false;
    isExecutingRef.current = false;
    setAgentStage(0);
    setLiveSteps([]);
    setThinkingStartedAt(null);
    setStreamingText('');
    setIsAgentExecuting(false);
    if (streamMsgId) {
      setMessages?.((prev) =>
        prev.filter((m) => !(m.id === streamMsgId && !m.content.trim()) && !m.id.startsWith('stream-pending-'))
      );
    } else {
      setMessages?.((prev) => prev.filter((m) => !m.id.startsWith('stream-pending-')));
    }
    if (reqId) {
      await apiFetch('/api/ai/abort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: reqId }),
      }).catch(() => {});
    }
  }, [setMessages]);

  const handleUndoAgent = useCallback(async () => {
    if (isAgentExecuting) return;
    setIsAgentExecuting(true);
    setAgentStage(3);
    try {
      const res = await apiFetch('/api/ai/undo', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as { restored?: boolean; tasks?: Task[] };
        if (data.restored && data.tasks) setTasks(data.tasks);
        setLatestReceipt((prev) => (prev ? { ...prev, undoAvailable: false } : null));
        await syncNow();
      }
    } finally {
      setAgentStage(0);
      setIsAgentExecuting(false);
    }
  }, [isAgentExecuting, setTasks, syncNow]);

  const handleClearMessages = useCallback(async () => {
    clearGuestChatSnapshot();
    setGuestLimitReached(false);
    setMessages?.([]);
    const query = activeSessionId ? `?sessionId=${encodeURIComponent(activeSessionId)}` : '';
    await apiFetch(`/api/ai/messages${query}`, { method: 'DELETE' }).catch(() => null);
    setPendingSchedule(null);
    setLatestReceipt(null);
    setFollowUpChips([]);
    await syncNow();
    onSessionActivity?.(activeSessionId);
  }, [activeSessionId, onSessionActivity, setMessages, syncNow]);

  const handleRegenerateMessage = useCallback(
    async (assistantMessageId: string, promptContent: string) => {
      await handleSendMessage(promptContent, false, { regenerate: true, replaceMessageId: assistantMessageId });
    },
    [handleSendMessage]
  );

  const handleEditAndResend = useCallback(
    async (userMessageId: string, nextContent: string) => {
      await handleSendMessage(nextContent, false, { replaceFromMessageId: userMessageId });
    },
    [handleSendMessage]
  );

  const markMessagePlanApplied = useCallback(async (messageId?: string, skipApi = false) => {
    if (!messageId) return;
    setAppliedPlanIds((prev) => ({ ...prev, [messageId]: true }));
    if (skipApi || messageId.startsWith('local-ai-') || Boolean(activeSettings.localOnlyLock)) return;
    await markPlanMessageApplied(messageId);
  }, [activeSettings.localOnlyLock]);

  const handleBatchAddPlanTasks = useCallback(async (planTasks: PlanTaskCandidate[], messageId?: string) => {
    if (planTasks.length === 0) return;
    const isStrictOffline =
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      Boolean(activeSettings.localOnlyLock) ||
      Boolean(messageId?.startsWith('local-ai-'));
    await runLockedAgent(async (reqId, signal) => {
      const data = isStrictOffline ? null : await addPlanTasksViaApi(today, planTasks, signal).catch(() => null);
      setAgentStage(3);
      if (data) {
        if (data.tasks) setTasks((prev) => [...prev.filter((t) => t.dueDate !== today), ...data.tasks!]);
        recordReceipt(reqId, data.executedActions ?? [], data.agentTrace ?? [], data.undoSnapshotId);
      } else {
        const nowIso = new Date().toISOString();
        const localCreated: Task[] = planTasks.map((pt, idx) => {
          const tempId = `local-${Date.now()}-${idx}`;
          const payload = {
            title: pt.title,
            description: pt.durationMinutes ? `[${pt.durationMinutes}p]` : null,
            category: pt.category ?? ('WORK' as const),
            priority: pt.priority ?? ('MEDIUM' as const),
            dueDate: today,
            dueTime: pt.scheduledTime ?? null,
          };
          if (!isStrictOffline) {
            enqueueOutboxItem({ id: tempId, kind: 'task_op', op: { type: 'create', tempId, payload }, createdAt: nowIso });
          }
          return {
            id: tempId,
            ...payload,
            reminderAt: null,
            isNotified: false,
            isCompleted: false,
            completedAt: null,
            isImportantDay: false,
            repeatType: 'NONE',
            orderIndex: activeTasks.length + idx,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
        });
        setTasks((prev) => {
          const next = [...prev, ...localCreated];
          writeOfflineTasksCache(next);
          return next;
        });
        recordReceipt(reqId, [{ tool: 'create_tasks', summary: `Đã thêm ${localCreated.length} việc cục bộ (Offline)`, affectedTaskIds: localCreated.map((t) => t.id) }], [], null, 'local-fallback');
      }
      await markMessagePlanApplied(messageId, isStrictOffline);
      setPendingSchedule(null);
      trackEvent(ANALYTICS_EVENTS.PLAN_TASKS_BATCH_ADDED, { count: planTasks.length });
      if (!isStrictOffline) {
        await syncNow().catch(() => {});
      }
    });
  }, [activeSettings.localOnlyLock, activeTasks.length, markMessagePlanApplied, recordReceipt, runLockedAgent, setTasks, syncNow, today]);

  return {
    isAgentExecuting,
    localFallbackMode,
    setLocalFallbackMode,
    guestLimitReached,
    setGuestLimitReached,
    prefillDraft,
    prefillSeq,
    requestPrefillDraft,
    agentStage,
    liveSteps,
    thinkingStartedAt,
    streamingText,
    followUpChips,
    latestReceipt,
    pendingSchedule,
    appliedPlanIds,
    markMessagePlanApplied,
    setLatestReceipt,
    providerStatus,
    refreshProviderStatus,
    handleSendMessage: (msg: string, attachment?: ParsedAttachment | null, extraOpts?: { voiceMode?: boolean }) =>
      handleSendMessage(msg, activeTasks.length > 0, { attachment, ...extraOpts }),
    handleRegenerateMessage,
    handleEditAndResend,
    handleAiScheduleToday,
    handleBatchAddPlanTasks,
    handleAbortAgent,
    handleUndoAgent,
    handleClearMessages,
  };
}
