import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AudioLines, Hand, Mic, MicOff, Send, Sparkles, X } from 'lucide-react';
import { pickVietnameseVoice, summarizeForVoice } from '../../utils/voiceSpeechUtils';
import { JarvisArcReactorHud, type JarvisHudPhase } from './JarvisArcReactorHud';

interface SpeechResultItem {
  0: { transcript: string };
  isFinal: boolean;
}
interface SpeechEventLike {
  results: ArrayLike<SpeechResultItem>;
}
interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: SpeechEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecCtor = new () => SpeechRecLike;

const SILENCE_CUTOFF_MS = 1300;
const BAR_COUNT = 24;

function getSpeechRecCtor(): SpeechRecCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface VoiceLiveOverlayProps {
  open: boolean;
  companionName: string;
  latestAssistantReply: string;
  isBusy: boolean;
  shiftBriefText?: string;
  onClose: () => void;
  onSendVoiceTurn: (text: string) => Promise<string | void>;
}

const PHASE_TELEMETRY: Record<JarvisHudPhase, { label: string; badgeClass: string }> = {
  listening: { label: 'ĐANG LẮNG NGHE', badgeClass: 'border-amber-400/50 bg-amber-500/15 text-amber-300' },
  thinking: { label: 'ĐANG PHÂN TÍCH', badgeClass: 'border-amber-300/50 bg-amber-400/20 text-amber-200' },
  speaking: { label: 'J.A.R.V.I.S. ĐANG NÓI', badgeClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300' },
  barge_in: { label: 'NGẮT LỜI TỨC THÌ', badgeClass: 'border-amber-300 bg-amber-400/25 text-amber-200' },
  paused: { label: 'TẠM DỪNG MICRO', badgeClass: 'border-white/15 bg-white/5 text-zinc-400' },
};

export function VoiceLiveOverlay({
  open,
  companionName,
  latestAssistantReply,
  isBusy,
  shiftBriefText,
  onClose,
  onSendVoiceTurn,
}: VoiceLiveOverlayProps) {
  const [phase, setPhase] = useState<JarvisHudPhase>('paused');
  const [muted, setMuted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [spokenSubtitle, setSpokenSubtitle] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualDraft, setManualDraft] = useState('');
  const [audioLevel, setAudioLevel] = useState(0.15);
  const [bins, setBins] = useState<number[]>(() => Array.from({ length: BAR_COUNT }, () => 0.15));

  const recRef = useRef<SpeechRecLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const bargeTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef('');
  const phaseRef = useRef<JarvisHudPhase>('paused');
  const mutedRef = useRef(false);
  const openRef = useRef(open);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  openRef.current = open;
  phaseRef.current = phase;
  mutedRef.current = muted;

  const sttSupported = Boolean(getSpeechRecCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const clearTimers = () => {
    if (silenceTimerRef.current) { window.clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
    if (bargeTimerRef.current) { window.clearTimeout(bargeTimerRef.current); bargeTimerRef.current = null; }
  };

  const stopRecognition = useCallback(() => {
    clearTimers();
    try { recRef.current?.abort(); } catch { /* noop */ }
    recRef.current = null;
  }, []);

  const stopMicAnalyser = useCallback(() => {
    micStreamRef.current?.getTracks().forEach((t) => { try { t.stop(); } catch { /* noop */ } });
    micStreamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  const stopAllAudio = useCallback(() => {
    stopRecognition();
    stopMicAnalyser();
    if (ttsSupported) window.speechSynthesis.cancel();
  }, [stopMicAnalyser, stopRecognition, ttsSupported]);

  const triggerBargeIn = useCallback(() => {
    if (ttsSupported) window.speechSynthesis.cancel();
    setPhase('barge_in');
    if (bargeTimerRef.current) window.clearTimeout(bargeTimerRef.current);
    bargeTimerRef.current = window.setTimeout(() => {
      if (openRef.current && !mutedRef.current) setPhase('listening');
    }, 360);
  }, [ttsSupported]);

  const startMicAnalyser = useCallback(async () => {
    if (micStreamRef.current || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!openRef.current || mutedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      micStreamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
    } catch {
      // Graceful fallback breathing animation when mic permission isn't granted
    }
  }, []);

  const startListeningRef = useRef<() => void>(() => {});

  const submitVoiceUtterance = useCallback(async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    transcriptRef.current = '';
    setLiveTranscript(clean);
    setPhase('thinking');
    try {
      const replyText = await onSendVoiceTurn(clean);
      if (!openRef.current) return;
      const toSpeak = summarizeForVoice(typeof replyText === 'string' && replyText ? replyText : latestAssistantReply, 3);
      setSpokenSubtitle(toSpeak || 'Đã ghi nhận.');
      if (toSpeak && ttsSupported) {
        setPhase('speaking');
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(toSpeak);
        const voice = pickVietnameseVoice();
        if (voice) utt.voice = voice;
        utt.lang = voice?.lang || 'vi-VN';
        utt.rate = 1.04;
        utt.onend = () => {
          if (openRef.current && phaseRef.current === 'speaking' && !mutedRef.current) {
            startListeningRef.current();
          }
        };
        utt.onerror = () => {
          if (openRef.current && phaseRef.current === 'speaking' && !mutedRef.current) {
            startListeningRef.current();
          }
        };
        window.speechSynthesis.speak(utt);
      } else if (!mutedRef.current) {
        startListeningRef.current();
      }
    } catch {
      if (openRef.current) {
        setErrorMsg('Chưa gửi được câu thoại vừa rồi, thử lại nhé.');
        setPhase('paused');
      }
    }
  }, [latestAssistantReply, onSendVoiceTurn, ttsSupported]);

  const startListening = useCallback(() => {
    if (!openRef.current || mutedRef.current) return;
    void startMicAnalyser();
    const Ctor = getSpeechRecCtor();
    if (!Ctor) {
      setPhase('paused');
      setErrorMsg('Trình duyệt chưa hỗ trợ Web Speech STT; bạn có thể gõ lệnh trực tiếp bên dưới.');
      return;
    }
    stopRecognition();
    setErrorMsg(null);
    transcriptRef.current = '';

    try {
      const rec = new Ctor();
      rec.lang = 'vi-VN';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = true;

      rec.onresult = (e) => {
        const joined = Array.from(e.results).map((r) => r[0]?.transcript || '').join(' ').trim();
        if (!joined) return;
        if (phaseRef.current === 'speaking') triggerBargeIn();
        transcriptRef.current = joined;
        setLiveTranscript(joined);
        clearTimers();
        silenceTimerRef.current = window.setTimeout(() => {
          const finalUtterance = transcriptRef.current.trim();
          if (finalUtterance && openRef.current) {
            stopRecognition();
            void submitVoiceUtterance(finalUtterance);
          }
        }, SILENCE_CUTOFF_MS);
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setErrorMsg('Chưa cấp quyền Micro — đang dùng chế độ mô phỏng nhịp thở.');
          setPhase('paused');
        } else if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
          setPhase('paused');
        }
      };

      rec.onend = () => {
        if (openRef.current && !mutedRef.current && (phaseRef.current === 'listening' || phaseRef.current === 'speaking')) {
          const pending = transcriptRef.current.trim();
          if (pending) void submitVoiceUtterance(pending);
          else if (phaseRef.current === 'listening') {
            try { rec.start(); } catch { setPhase('paused'); }
          }
        }
      };

      recRef.current = rec;
      rec.start();
      if (phaseRef.current !== 'speaking') setPhase('listening');
    } catch {
      setPhase('paused');
    }
  }, [startMicAnalyser, stopRecognition, submitVoiceUtterance, triggerBargeIn]);

  startListeningRef.current = startListening;

  useEffect(() => {
    if (!open) {
      stopAllAudio();
      setPhase('paused');
      setMuted(false);
      return undefined;
    }
    if (sttSupported && !mutedRef.current) startListening();
    else {
      void startMicAnalyser();
      setPhase('paused');
    }

    let rafId = 0;
    let tick = 0;
    const freqBuf = new Uint8Array(32);
    const frame = () => {
      tick += 0.08;
      const analyser = analyserRef.current;
      if (analyser && !mutedRef.current && phaseRef.current !== 'paused') {
        analyser.getByteFrequencyData(freqBuf);
        let sum = 0;
        const nextBins = Array.from({ length: BAR_COUNT }, (_, i) => {
          const v = freqBuf[i % freqBuf.length] / 255;
          sum += v;
          return Math.max(0.12, Math.min(1, v));
        });
        const avg = sum / BAR_COUNT;
        setAudioLevel(avg > 0.04 ? avg : 0.14 + Math.sin(tick) * 0.06);
        setBins(nextBins);
      } else {
        const baseAmp = phaseRef.current === 'speaking' ? 0.55 : phaseRef.current === 'listening' ? 0.28 : 0.1;
        setAudioLevel(baseAmp + Math.sin(tick) * 0.08);
        setBins(Array.from({ length: BAR_COUNT }, (_, i) => Math.max(0.1, baseAmp + Math.sin(tick * 1.4 + i * 0.45) * 0.18)));
      }
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      stopAllAudio();
    };
  }, [open, sttSupported, startListening, startMicAnalyser, stopAllAudio]);

  if (!open) return null;

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (next) {
      stopAllAudio();
      setPhase('paused');
    } else {
      startListening();
    }
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = manualDraft.trim();
    if (!clean || isBusy) return;
    setManualDraft('');
    void submitVoiceUtterance(clean);
  };

  const handleSpeakBriefing = () => {
    if (!shiftBriefText) return;
    const text = summarizeForVoice(shiftBriefText, 3);
    setSpokenSubtitle(text);
    if (ttsSupported) {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      const voice = pickVietnameseVoice();
      if (voice) utt.voice = voice;
      utt.lang = voice?.lang || 'vi-VN';
      setPhase('speaking');
      utt.onend = () => { if (openRef.current && !mutedRef.current) startListening(); };
      window.speechSynthesis.speak(utt);
    }
  };

  const telemetry = PHASE_TELEMETRY[phase];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="J.A.R.V.I.S. Live HUD"
      data-testid="voice-live-overlay"
      className="fixed inset-0 z-[185] flex h-dvh w-full flex-col justify-between overflow-hidden bg-[#0A0D10]/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-white backdrop-blur-2xl"
    >
      {/* Top Telemetry Bar */}
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2">
        <div className="inline-flex min-w-0 items-center gap-2 rounded-full border border-amber-400/30 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-md">
          <AudioLines className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate">J.A.R.V.I.S. LIVE · {companionName.toUpperCase()}</span>
        </div>

        <button
          type="button"
          onClick={() => { stopAllAudio(); onClose(); }}
          data-attr="voice-live-close"
          aria-label="Thoát J.A.R.V.I.S. Live"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 transition-colors hover:border-amber-400/50 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Center Arc Reactor HUD + Live Subtitles */}
      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 overflow-y-auto py-2 text-center">
        <JarvisArcReactorHud
          phase={phase}
          audioLevel={audioLevel}
          bins={bins}
          muted={muted}
          onCoreTap={() => {
            if (phase === 'speaking') triggerBargeIn();
            else toggleMute();
          }}
        />

        <span
          data-testid="voice-hud-status"
          className={`font-mono-num inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[11px] font-bold tracking-[0.14em] ${telemetry.badgeClass}`}
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
          <span>{telemetry.label}</span>
        </span>

        {/* Live Transcript & 3-Sentence Subtitle Box */}
        <div className="w-full max-w-md space-y-2 rounded-3xl border border-white/10 bg-white/[0.04] p-3.5 text-left backdrop-blur-md">
          <div className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Live Transcript &amp; Subtitles
          </div>
          {liveTranscript ? (
            <p className="text-xs leading-relaxed text-amber-200">
              <span className="font-semibold text-amber-400">Bạn:</span> &ldquo;{liveTranscript}&rdquo;
            </p>
          ) : (
            <p className="text-xs text-zinc-400">Hãy nói tự nhiên — tự động ngắt câu sau 1.3s im lặng.</p>
          )}
          {spokenSubtitle && (
            <p className="border-t border-white/10 pt-2 text-xs leading-relaxed text-emerald-200">
              <span className="font-semibold text-emerald-400">{companionName}:</span> {spokenSubtitle}
            </p>
          )}
          {errorMsg && <p className="text-[11px] text-rose-400">{errorMsg}</p>}
        </div>

        {/* Quick Controls (Mute, Barge-In, Briefing) */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            data-attr="voice-live-mute"
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-zinc-200 hover:border-amber-400/45"
          >
            {muted ? <MicOff className="h-3.5 w-3.5 text-rose-400" /> : <Mic className="h-3.5 w-3.5 text-amber-400" />}
            <span>{muted ? 'Bật Micro' : 'Tắt tiếng'}</span>
          </button>

          {phase === 'speaking' && (
            <button
              type="button"
              onClick={triggerBargeIn}
              data-attr="voice-live-bargein"
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3.5 text-xs font-semibold text-amber-200"
            >
              <Hand className="h-3.5 w-3.5" />
              <span>Ngắt lời</span>
            </button>
          )}

          {shiftBriefText && (
            <button
              type="button"
              onClick={handleSpeakBriefing}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3.5 text-xs font-semibold text-emerald-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Đọc tóm tắt ca</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Compact Input Fallback */}
      <form
        onSubmit={handleManualSubmit}
        className="mx-auto flex w-full max-w-md shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1.5 backdrop-blur-xl"
      >
        <input
          type="text"
          value={manualDraft}
          onChange={(e) => setManualDraft(e.target.value)}
          placeholder="Gõ nhanh câu lệnh nếu chưa dùng Micro..."
          className="min-h-[40px] min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-zinc-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!manualDraft.trim() || isBusy}
          aria-label="Gửi lệnh"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-amber-500 text-zinc-950 transition-colors hover:bg-amber-400 disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
