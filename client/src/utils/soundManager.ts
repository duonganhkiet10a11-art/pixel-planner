import { apiFetch } from '../lib/api';

export type SoundKey = 'key-tap' | 'task-done' | 'all-clear' | 'gym-flex';

export interface PlayOptions {
  force?: boolean;
}

const SOUND_PATHS: Record<SoundKey, string> = {
  'key-tap': '/sounds/key-tap.mp3',
  'task-done': '/sounds/task-done.mp3',
  'all-clear': '/sounds/all-clear.mp3',
  'gym-flex': '/sounds/gym-flex.mp3',
};

const DEFAULT_SFX_VOLUME = 0.55;
const GAIN_BOOST = 1.65;
const IGNORED_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'Tab',
  'Escape',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Insert',
  'ContextMenu',
  'NumLock',
  'ScrollLock',
  'Pause',
]);

export function shouldPlayKeyTap(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (IGNORED_KEYS.has(e.key)) return false;
  if (/^F\d{1,2}$/.test(e.key)) return false;
  return true;
}

function trimLeadingSilence(
  ctx: AudioContext,
  buffer: AudioBuffer,
  threshold = 0.01
): AudioBuffer {
  let firstActiveSample = buffer.length;
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length && i < firstActiveSample; i += 1) {
      if (Math.abs(data[i]) >= threshold) {
        firstActiveSample = i;
        break;
      }
    }
  }

  if (firstActiveSample === 0 || firstActiveSample >= buffer.length) {
    return buffer;
  }

  const trimmedLength = buffer.length - firstActiveSample;
  const trimmed = ctx.createBuffer(
    buffer.numberOfChannels,
    trimmedLength,
    buffer.sampleRate
  );

  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const src = buffer.getChannelData(ch);
    trimmed.copyToChannel(src.subarray(firstActiveSample), ch);
  }
  return trimmed;
}

class SoundManager {
  private enabled = true;
  private volume = DEFAULT_SFX_VOLUME;
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loadingPromises = new Map<SoundKey, Promise<AudioBuffer | null>>();
  private unlocked = false;
  private preloaded = false;
  private lastKeyTapAt = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      this.bindUnlockListeners();
    }
  }

  private bindUnlockListeners(): void {
    const unlock = () => {
      void this.unlockAudioContext();
      this.preloadAll();
      if (this.unlocked) {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('touchstart', unlock);
        window.removeEventListener('keydown', unlock);
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextClass) return null;
      this.audioCtx = new AudioContextClass();
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = this.effectiveGain(this.volume);
      this.gainNode.connect(this.audioCtx.destination);
    }
    return this.audioCtx;
  }

  private effectiveGain(vol: number): number {
    return Math.min(1.65, Math.max(0, vol * GAIN_BOOST));
  }

  public async initFromSettings(): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      const res = await apiFetch('/api/settings');
      if (!res.ok) return;
      const data = (await res.json()) as {
        sfxEnabled?: boolean;
        sfxVolume?: number;
      };
      this.configure({
        enabled: data.sfxEnabled,
        volume: data.sfxVolume,
      });
    } catch {
      // Ignore offline boot
    }
  }

  public async unlockAudioContext(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) {
      this.unlocked = true;
      return;
    }

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      this.unlocked = true;
    } catch {
      // Wait for next user gesture
    }
  }

  private preloadAll(): void {
    if (this.preloaded) return;
    this.preloaded = true;
    (Object.keys(SOUND_PATHS) as SoundKey[]).forEach((key) => {
      void this.loadBuffer(key);
    });
  }

  private async loadBuffer(key: SoundKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return cached;

    const existingPromise = this.loadingPromises.get(key);
    if (existingPromise) return existingPromise;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = fetch(SOUND_PATHS[key])
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arrayBuffer) => ctx.decodeAudioData(arrayBuffer))
      .then((decoded) => {
        const finalBuffer =
          key === 'key-tap' ? trimLeadingSilence(ctx, decoded, 0.01) : decoded;
        this.buffers.set(key, finalBuffer);
        return finalBuffer;
      })
      .catch(() => null)
      .finally(() => {
        this.loadingPromises.delete(key);
      });

    this.loadingPromises.set(key, promise);
    return promise;
  }

  private clampVolume(val: number): number {
    return Math.min(1, Math.max(0, Number.isFinite(val) ? val : DEFAULT_SFX_VOLUME));
  }

  public configure(options: { enabled?: boolean; volume?: number }): void {
    if (typeof options.enabled === 'boolean') {
      this.enabled = options.enabled;
    }
    if (typeof options.volume === 'number') {
      this.volume = this.clampVolume(options.volume);
      if (this.gainNode && this.audioCtx) {
        this.gainNode.gain.setValueAtTime(
          this.effectiveGain(this.volume),
          this.audioCtx.currentTime
        );
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getVolume(): number {
    return this.volume;
  }

  private playSynthFallback(
    ctx: AudioContext,
    key: SoundKey,
    targetGain: number
  ): void {
    const now = ctx.currentTime;
    if (key === 'key-tap') {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.04);
      env.gain.setValueAtTime(Math.max(0.18, targetGain * 0.45), now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    const notes =
      key === 'all-clear'
        ? [523.25, 659.25, 783.99, 1046.5]
        : key === 'gym-flex'
          ? [392.0, 523.25, 659.25]
          : [587.33, 880.0];

    notes.forEach((freq, idx) => {
      const noteOsc = ctx.createOscillator();
      const noteEnv = ctx.createGain();
      const t = now + idx * 0.065;
      noteOsc.type = 'sine';
      noteOsc.frequency.setValueAtTime(freq, t);
      noteEnv.gain.setValueAtTime(0.001, t);
      noteEnv.gain.linearRampToValueAtTime(Math.max(0.22, targetGain * 0.5), t + 0.015);
      noteEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      noteOsc.connect(noteEnv);
      noteEnv.connect(ctx.destination);
      noteOsc.start(t);
      noteOsc.stop(t + 0.25);
    });
  }

  /** Synchronous 0ms key-tap playback (never awaits before starting source). */
  public playKeyTapInstant(options?: PlayOptions): void {
    if (typeof window === 'undefined') return;
    const force = Boolean(options?.force);
    if (!force && (!this.enabled || this.volume <= 0)) return;

    const now = performance.now();
    if (!force && now - this.lastKeyTapAt < 30) return;
    this.lastKeyTapAt = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode) return;

    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {});
    }

    this.preloadAll();

    const baseVol = force && this.volume <= 0 ? DEFAULT_SFX_VOLUME : this.volume;
    const effective = this.effectiveGain(baseVol);
    const buffer = this.buffers.get('key-tap');

    if (ctx.state === 'running') {
      if (!buffer) {
        this.playSynthFallback(ctx, 'key-tap', effective * 0.9);
        return;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 0.96 + Math.random() * 0.08;

      if (force && this.volume <= 0) {
        const previewGain = ctx.createGain();
        previewGain.gain.value = effective * 0.9;
        source.connect(previewGain);
        previewGain.connect(ctx.destination);
      } else {
        const tapGain = ctx.createGain();
        tapGain.gain.value = 0.9;
        source.connect(tapGain);
        tapGain.connect(this.gainNode);
      }
      source.start(0);
    } else if (force) {
      void this.playSound('key-tap', 0.9, options);
    }
  }

  private async playSound(
    key: SoundKey,
    gainScale = 1,
    options?: PlayOptions
  ): Promise<void> {
    if (typeof window === 'undefined') return;
    const force = Boolean(options?.force);
    if (!force && (!this.enabled || this.volume <= 0)) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode) return;

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    const baseVol = force && this.volume <= 0 ? DEFAULT_SFX_VOLUME : this.volume;
    const resolvedGain = this.effectiveGain(baseVol) * gainScale;
    this.gainNode.gain.setValueAtTime(this.effectiveGain(baseVol), ctx.currentTime);

    let buffer = this.buffers.get(key);
    if (!buffer) {
      this.preloadAll();
      buffer = (await this.loadBuffer(key)) ?? undefined;
    }

    if (!buffer) {
      this.playSynthFallback(ctx, key, resolvedGain);
      return;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    if (force && this.volume <= 0) {
      const previewGain = ctx.createGain();
      previewGain.gain.value = resolvedGain;
      source.connect(previewGain);
      previewGain.connect(ctx.destination);
    } else if (gainScale === 1) {
      source.connect(this.gainNode);
    } else {
      const subGain = ctx.createGain();
      subGain.gain.value = gainScale;
      source.connect(subGain);
      subGain.connect(this.gainNode);
    }

    source.start(0);
  }

  public playKeyTap(options?: PlayOptions): void {
    this.playKeyTapInstant(options);
  }

  public play(
    key: Exclude<SoundKey, 'key-tap'>,
    options?: PlayOptions
  ): void {
    void this.playSound(key, 1, options);
  }

  public playTaskDone(options?: PlayOptions): void {
    this.play('task-done', options);
  }

  public playAllClear(options?: PlayOptions): void {
    this.play('all-clear', options);
  }

  public playGymFlex(options?: PlayOptions): void {
    this.play('gym-flex', options);
  }
}

export const soundManager = new SoundManager();
