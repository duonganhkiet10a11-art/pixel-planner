import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AudioLines, Hand, Mic, MicOff, RotateCcw, Send, Sparkles, Volume2, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { speakConciseText, summarizeForVoice, unlockSpeechAndAudio } from '../../utils/voiceSpeechUtils';
import { JarvisArcReactorHud, type JarvisHudPhase } from './JarvisArcReactorHud';

interface SpeechResultItem { 0: { transcript: string }; isFinal: boolean }
interface SpeechEventLike { results: ArrayLike<SpeechResultItem> }
interface SpeechRecLike {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: SpeechEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
}
type SpeechRecCtor = new () => SpeechRecLike;

const SILENCE_CUTOFF_MS = 1300;
const BAR_COUNT = 24;
const SPEED_OPTIONS = [1.1, 1.25, 1.4] as const;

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

const PHASE_BADGE: Record<JarvisHudPhase, string> = {
  listening: 'border-amber-400/50 bg-amber-500/15 text-amber-300',
  thinking: 'border-amber-300/50 bg-amber-400/20 text-amber-200',
  speaking: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
  barge_in: 'border-amber-300 bg-amber-400/25 text-amber-200',
  paused: 'border-white/15 bg-white/5 text-zinc-400',
};

export function VoiceLiveOverlay({
  open, companionName, latestAssistantReply, isBusy, shiftBriefText, onClose, onSendVoiceTurn,
}: VoiceLiveOverlayProps) {
  const { lang, speechLocale, t } = useTranslation();
  const [phase, setPhase] = useState<JarvisHudPhase>('paused');
  const [muted, setMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.25);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [spokenSubtitle, setSpokenSubtitle] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualDraft, setManualDraft] = useState('');
  const [audioLevel, setAudioLevel] = useState(0.15);
  const [bins, setBins] = useState<number[]>(() => Array.from({ length: BAR_COUNT }, () => 0.15));

  const recRef = useRef<SpeechRecLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const bargeTimerRef = useRef<number | null>(null);
  const cancelSpeakRef = useRef<(() => void) | null>(null);
  const transcriptRef = useRef('');
  const phaseRef = useRef<JarvisHudPhase>('paused');
  const mutedRef = useRef(false);
  const openRef = useRef(open);
  const speechRateRef = useRef(speechRate);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  openRef.current = open;
  phaseRef.current = phase;
  mutedRef.current = muted;
  speechRateRef.current = speechRate;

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
    micStreamRef.current?.getTracks().forEach((tr) => { try { tr.stop(); } catch { /* noop */ } });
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
    cancelSpeakRef.current?.();
    cancelSpeakRef.current = null;
    if (ttsSupported) window.speechSynthesis.cancel();
  }, [stopMicAnalyser, stopRecognition, ttsSupported]);

  const startListeningRef = useRef<() => void>(() => {});

  const playSpeechText = useCallback((text: string) => {
    const clean = summarizeForVoice(text, 2);
    setSpokenSubtitle(clean || text);
    if (!clean || !ttsSupported) {
      if (!mutedRef.current && sttSupported) startListeningRef.current();
      else setPhase('paused');
      return;
    }
    setPhase('speaking');
    cancelSpeakRef.current?.();
    cancelSpeakRef.current = speakConciseText({
      text: clean,
      lang,
      rate: speechRateRef.current,
      onEnd: () => {
        if (!openRef.current) return;
        if (phaseRef.current === 'speaking' && !mutedRef.current && sttSupported) {
          startListeningRef.current();
        } else if (phaseRef.current === 'speaking') {
          setPhase('paused');
        }
      },
    });
  }, [lang, sttSupported, ttsSupported]);

  const triggerBargeIn = useCallback(() => {
    cancelSpeakRef.current?.();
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
      if (!openRef.current || mutedRef.current) { stream.getTracks().forEach((tr) => tr.stop()); return; }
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
    } catch { /* fallback visualizer */ }
  }, []);

  const submitVoiceUtterance = useCallback(async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    transcriptRef.current = '';
    setLiveTranscript(clean);
    setPhase('thinking');
    try {
      const replyText = await onSendVoiceTurn(clean);
      if (!openRef.current) return;
      const raw = typeof replyText === 'string' && replyText ? replyText : latestAssistantReply;
      playSpeechText(raw);
    } catch {
      if (openRef.current) {
        setErrorMsg(t.workspace.voice.voiceFailed);
        setPhase('paused');
      }
    }
  }, [latestAssistantReply, onSendVoiceTurn, playSpeechText, t.workspace.voice.voiceFailed]);

  const startListening = useCallback(() => {
    if (!openRef.current || mutedRef.current) return;
    void startMicAnalyser();
    const Ctor = getSpeechRecCtor();
    if (!Ctor) {
      setPhase('paused');
      setErrorMsg(t.workspace.voice.sttUnsupported);
      return;
    }
    stopRecognition();
    setErrorMsg(null);
    transcriptRef.current = '';
    try {
      const rec = new Ctor();
      rec.lang = speechLocale;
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
        if (ev.error === 'not-allowed') { setErrorMsg(t.workspace.voice.micDenied); setPhase('paused'); }
        else if (ev.error !== 'aborted' && ev.error !== 'no-speech') setPhase('paused');
      };
      rec.onend = () => {
        if (openRef.current && !mutedRef.current && (phaseRef.current === 'listening' || phaseRef.current === 'speaking')) {
          const pending = transcriptRef.current.trim();
          if (pending) void submitVoiceUtterance(pending);
          else if (phaseRef.current === 'listening') { try { rec.start(); } catch { setPhase('paused'); } }
        }
      };
      recRef.current = rec;
      rec.start();
      if (phaseRef.current !== 'speaking') setPhase('listening');
    } catch { setPhase('paused'); }
  }, [speechLocale, startMicAnalyser, stopRecognition, submitVoiceUtterance, t.workspace.voice.micDenied, t.workspace.voice.sttUnsupported, triggerBargeIn]);

  startListeningRef.current = startListening;

  useEffect(() => {
    if (!open) { stopAllAudio(); setPhase('paused'); setMuted(false); return undefined; }
    if (sttSupported && !mutedRef.current) startListening();
    else { void startMicAnalyser(); setPhase('paused'); }
    let rafId = 0; let tick = 0;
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
        setAudioLevel(sum / BAR_COUNT > 0.04 ? sum / BAR_COUNT : 0.14 + Math.sin(tick) * 0.06);
        setBins(nextBins);
      } else {
        const baseAmp = phaseRef.current === 'speaking' ? 0.55 : phaseRef.current === 'listening' ? 0.28 : 0.1;
        setAudioLevel(baseAmp + Math.sin(tick) * 0.08);
        setBins(Array.from({ length: BAR_COUNT }, (_, i) => Math.max(0.1, baseAmp + Math.sin(tick * 1.4 + i * 0.45) * 0.18)));
      }
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);
    return () => { window.cancelAnimationFrame(rafId); stopAllAudio(); };
  }, [open, sttSupported, startListening, startMicAnalyser, stopAllAudio]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { stopAllAudio(); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, stopAllAudio]);

  if (!open) return null;

  const toggleMute = () => {
    unlockSpeechAndAudio();
    const next = !muted;
    setMuted(next);
    if (next) { stopAllAudio(); setPhase('paused'); }
    else startListening();
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    unlockSpeechAndAudio();
    const clean = manualDraft.trim();
    if (!clean || isBusy) return;
    setManualDraft('');
    void submitVoiceUtterance(clean);
  };

  const phaseLabelMap: Record<JarvisHudPhase, string> = {
    listening: t.workspace.voice.listening,
    thinking: t.workspace.voice.thinking,
    speaking: t.workspace.voice.speaking,
    barge_in: t.workspace.voice.bargeIn,
    paused: t.workspace.voice.paused,
  };

  return (
    <div
      role="dialog" aria-modal="true" aria-label={t.workspace.voice.badge} data-testid="voice-live-overlay"
      className="fixed inset-0 z-[185] flex h-dvh w-full flex-col justify-between overflow-hidden bg-[#0A0D10]/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-white backdrop-blur-2xl"
    >
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2">
        <div className="inline-flex min-w-0 items-center gap-2 rounded-full border border-amber-400/30 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-md">
          <AudioLines className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate">J.A.R.V.I.S. · {companionName.toUpperCase()}</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-white/5 p-0.5" aria-label={t.workspace.voice.speedLabel}>
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                data-attr={`voice-speed-${spd}`}
                onClick={() => setSpeechRate(spd)}
                className={`cursor-pointer rounded-full px-2 py-1 text-[10px] font-mono-num font-bold transition-colors ${
                  speechRate === spd ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300 hover:text-white'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <button
            type="button" onClick={() => { stopAllAudio(); onClose(); }} data-attr="voice-live-close" aria-label={t.common.close}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 transition-colors hover:border-amber-400/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 overflow-y-auto py-2 text-center">
        <JarvisArcReactorHud
          phase={phase} audioLevel={audioLevel} bins={bins} muted={muted}
          onCoreTap={() => { unlockSpeechAndAudio(); if (phase === 'speaking') triggerBargeIn(); else toggleMute(); }}
        />

        <span data-testid="voice-hud-status" className={`font-mono-num inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[11px] font-bold tracking-[0.14em] ${PHASE_BADGE[phase]}`}>
          <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
          <span>{phaseLabelMap[phase]}</span>
        </span>

        <div className="w-full max-w-md space-y-2 rounded-3xl border border-white/10 bg-white/[0.04] p-3.5 text-left backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Live Transcript</span>
            {(spokenSubtitle || latestAssistantReply) && (
              <button
                type="button"
                data-attr="voice-replay-btn"
                onClick={() => { unlockSpeechAndAudio(); playSpeechText(spokenSubtitle || latestAssistantReply); }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-white/20"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                <span>{t.workspace.voice.replayBtn}</span>
              </button>
            )}
          </div>
          {liveTranscript ? (
            <p className="text-xs leading-relaxed text-amber-200">&ldquo;{liveTranscript}&rdquo;</p>
          ) : (
            <p className="text-xs text-zinc-400">{t.workspace.voice.inputPlaceholder}</p>
          )}
          {spokenSubtitle && (
            <p className="border-t border-white/10 pt-2 text-xs leading-relaxed text-emerald-200">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-400"><Volume2 className="h-3 w-3" /> {companionName}:</span> {spokenSubtitle}
            </p>
          )}
          {errorMsg && <p className="text-[11px] text-rose-400">{errorMsg}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button" onTouchStart={unlockSpeechAndAudio} onClick={toggleMute} data-attr="voice-live-mute"
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-zinc-200 hover:border-amber-400/45"
          >
            {muted ? <MicOff className="h-3.5 w-3.5 text-rose-400" /> : <Mic className="h-3.5 w-3.5 text-amber-400" />}
            <span>{muted ? t.workspace.voice.unmuteBtn : t.workspace.voice.muteBtn}</span>
          </button>

          {phase === 'speaking' && (
            <button
              type="button" onClick={triggerBargeIn} data-attr="voice-live-bargein"
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3.5 text-xs font-semibold text-amber-200"
            >
              <Hand className="h-3.5 w-3.5" />
              <span>{t.workspace.voice.interruptBtn}</span>
            </button>
          )}

          {shiftBriefText && (
            <button
              type="button"
              onTouchStart={unlockSpeechAndAudio}
              onClick={() => { unlockSpeechAndAudio(); playSpeechText(shiftBriefText); }}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3.5 text-xs font-semibold text-emerald-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t.workspace.voice.briefingBtn}</span>
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleManualSubmit} className="mx-auto flex w-full max-w-md shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1.5 backdrop-blur-xl">
        <input
          type="text" value={manualDraft} onChange={(e) => setManualDraft(e.target.value)}
          placeholder={t.workspace.voice.inputPlaceholder}
          className="min-h-[40px] min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-zinc-400 focus:outline-none"
        />
        <button
          type="submit" disabled={!manualDraft.trim() || isBusy} aria-label={t.workspace.voice.sendBtn}
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-amber-500 text-zinc-950 transition-colors hover:bg-amber-400 disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
