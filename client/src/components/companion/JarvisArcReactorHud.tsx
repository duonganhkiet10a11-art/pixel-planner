import { Mic, MicOff, Sparkles, Volume2 } from 'lucide-react';

export type JarvisHudPhase = 'listening' | 'thinking' | 'speaking' | 'barge_in' | 'paused';

interface JarvisArcReactorHudProps {
  phase: JarvisHudPhase;
  audioLevel: number;
  bins: number[];
  muted: boolean;
  onCoreTap: () => void;
}

const TICK_ANGLES = Array.from({ length: 36 }, (_, i) => i * 10);

export function JarvisArcReactorHud({
  phase,
  audioLevel,
  bins,
  muted,
  onCoreTap,
}: JarvisArcReactorHudProps) {
  const isSpeaking = phase === 'speaking';
  const isThinking = phase === 'thinking';
  const isBargeIn = phase === 'barge_in';
  const primaryHex = isSpeaking ? '#10B981' : isBargeIn ? '#FBBF24' : '#F59E0B';
  const secondaryHex = isSpeaking ? '#34D399' : '#FBBF24';
  const scalePulse = phase === 'paused' || muted ? 1 : 1 + Math.min(0.16, audioLevel * 0.16);

  return (
    <div className="relative flex h-64 w-64 shrink-0 items-center justify-center select-none sm:h-72 sm:w-72">
      {/* Ambient Radial Aura */}
      <div
        style={{
          background: `radial-gradient(circle, ${primaryHex}33 0%, ${primaryHex}10 48%, transparent 72%)`,
          transform: `scale(${scalePulse})`,
        }}
        className="pointer-events-none absolute inset-0 rounded-full transition-transform duration-150"
      />

      {/* SVG 3-Ring Concentric Orbital Reactor + Radial Audio Bars */}
      <svg className="h-full w-full overflow-visible" viewBox="0 0 240 240" aria-hidden="true">
        {/* Outer Ring (Counter-clockwise tick marks) */}
        <g
          style={{
            transformOrigin: '120px 120px',
            animation: 'spin 28s linear infinite reverse',
          }}
        >
          <circle
            cx="120"
            cy="120"
            r="108"
            fill="none"
            stroke={primaryHex}
            strokeOpacity="0.28"
            strokeWidth="1.2"
            strokeDasharray="18 8 4 8"
          />
          {TICK_ANGLES.map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const inner = deg % 30 === 0 ? 100 : 104;
            const outer = 108;
            return (
              <line
                key={deg}
                x1={120 + Math.cos(rad) * inner}
                y1={120 + Math.sin(rad) * inner}
                x2={120 + Math.cos(rad) * outer}
                y2={120 + Math.sin(rad) * outer}
                stroke={secondaryHex}
                strokeOpacity={deg % 30 === 0 ? 0.85 : 0.35}
                strokeWidth={deg % 30 === 0 ? 1.8 : 1}
              />
            );
          })}
        </g>

        {/* Middle Ring (Clockwise orbital segments) */}
        <g
          style={{
            transformOrigin: '120px 120px',
            animation: `spin ${isThinking ? '5s' : '16s'} linear infinite`,
          }}
        >
          <circle
            cx="120"
            cy="120"
            r="88"
            fill="none"
            stroke={secondaryHex}
            strokeOpacity="0.55"
            strokeWidth="2"
            strokeDasharray="44 18 12 18"
          />
          <circle
            cx="120"
            cy="120"
            r="82"
            fill="none"
            stroke={primaryHex}
            strokeOpacity="0.25"
            strokeWidth="1"
          />
        </g>

        {/* Inner Ring + Real-time Radial Equalizer Bars */}
        <g
          style={{
            transformOrigin: '120px 120px',
            animation: 'spin 11s linear infinite reverse',
          }}
        >
          <circle
            cx="120"
            cy="120"
            r="64"
            fill="none"
            stroke={primaryHex}
            strokeOpacity="0.65"
            strokeWidth="2.4"
            strokeDasharray="24 10"
          />
          {bins.map((val, idx) => {
            const angle = (idx / bins.length) * Math.PI * 2;
            const barLen = 4 + val * 16;
            const r1 = 67;
            const r2 = r1 + barLen;
            return (
              <line
                key={idx}
                x1={120 + Math.cos(angle) * r1}
                y1={120 + Math.sin(angle) * r1}
                x2={120 + Math.cos(angle) * r2}
                y2={120 + Math.sin(angle) * r2}
                stroke={secondaryHex}
                strokeOpacity={0.55 + val * 0.45}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            );
          })}
        </g>
      </svg>

      {/* Center Core Interactive Trigger */}
      <button
        type="button"
        onClick={onCoreTap}
        aria-label={muted ? 'Bật micro J.A.R.V.I.S.' : 'Tạm dừng hoặc ngắt lời'}
        style={{
          boxShadow: `0 0 34px -4px ${primaryHex}88, inset 0 0 18px ${primaryHex}40`,
          borderColor: `${primaryHex}88`,
        }}
        className="absolute z-10 flex h-24 w-24 cursor-pointer items-center justify-center rounded-full border bg-[#0E1318]/90 text-white backdrop-blur-xl transition-transform duration-150 active:scale-95"
      >
        {muted || phase === 'paused' ? (
          <MicOff className="h-8 w-8 text-zinc-400" />
        ) : isSpeaking ? (
          <Volume2 className="h-9 w-9 animate-pulse text-emerald-400" />
        ) : isThinking ? (
          <Sparkles className="h-8 w-8 animate-spin text-amber-300" />
        ) : (
          <Mic className="h-8 w-8 text-amber-400" />
        )}
      </button>
    </div>
  );
}
