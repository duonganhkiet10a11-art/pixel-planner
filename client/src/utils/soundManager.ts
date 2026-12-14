import { apiFetch, canAccessProtectedApi } from '../lib/api';

export type SoundKey = 'task-done' | 'all-clear' | 'gym-flex';

export interface PlayOptions {
  force?: boolean;
}

const SOUND_PATHS: Record<SoundKey, string> = {
  'task-done': '/sounds/task-done.mp3',
  'all-clear': '/sounds/all-clear.mp3',
  'gym-flex': '/sounds/gym-flex.mp3',
};

const DEFAULT_SFX_VOLUME = 0.25;
const GAIN_BOOST = 0.9;

class SoundManager {
  private enabled = false;
  private volume = DEFAULT_SFX_VOLUME;
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loadingPromises = new Map<SoundKey, Promise<AudioBuffer | null>>();
  private unlocked = false;
  private preloaded = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.bindUnlockListeners();
    }
  }

  private bindUnlockListeners(): void {
    const unlock = () => {
      if (!this.enabled) return;
      void this.unlockAudioContext();
      if (this.unlocked) {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('touchstart', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return null;
      this.audioCtx = new AudioContextClass();
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = this.effectiveGain(this.volume);
      this.gainNode.connect(this.audioCtx.destination);
    }
    return this.audioCtx;
  }

  private effectiveGain(vol: number): number {
    return Math.min(1.0, Math.max(0, vol * GAIN_BOOST));
  }

  public async initFromSettings(): Promise<void> {
    if (typeof window === 'undefined' || !canAccessProtectedApi()) return;
    try {
      const res = await apiFetch('/api/settings');
      if (!res.ok) return;
      const data = (await res.json()) as { sfxEnabled?: boolean; sfxVolume?: number };
      this.configure({ enabled: data.sfxEnabled, volume: data.sfxVolume });
    } catch {
      // Ignore offline boot
    }
  }

  public async unlockAudioContext(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    if (ctx.state === 'running') {
      this.unlocked = true;
    }
  }

  public configure(opts: { enabled?: boolean; volume?: number }): void {
    if (typeof opts.enabled === 'boolean') this.enabled = opts.enabled;
    if (typeof opts.volume === 'number' && !Number.isNaN(opts.volume)) {
      this.volume = Math.min(1, Math.max(0, opts.volume));
      if (this.gainNode && this.audioCtx) {
        this.gainNode.gain.setValueAtTime(this.effectiveGain(this.volume), this.audioCtx.currentTime);
      }
    }
  }

  private preloadAll(): void {
    if (this.preloaded) return;
    this.preloaded = true;
    (Object.keys(SOUND_PATHS) as SoundKey[]).forEach((k) => void this.loadBuffer(k));
  }

  private async loadBuffer(key: SoundKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return cached;
    const inflight = this.loadingPromises.get(key);
    if (inflight) return inflight;

    const promise = (async () => {
      try {
        const ctx = this.ensureContext();
        if (!ctx) return null;
        const res = await fetch(SOUND_PATHS[key]);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.buffers.set(key, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loadingPromises.delete(key);
      }
    })();

    this.loadingPromises.set(key, promise);
    return promise;
  }

  private playSynthChime(ctx: AudioContext, key: SoundKey, targetGain: number): void {
    const now = ctx.currentTime;
    const notes =
      key === 'all-clear'
        ? [523.25, 659.25, 783.99, 1046.5]
        : [587.33, 880.0];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const t = now + idx * 0.07;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(Math.min(0.18, Math.max(0.06, targetGain * 0.35)), t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  private async playSound(key: SoundKey, options?: PlayOptions): Promise<void> {
    if (typeof window === 'undefined') return;
    const force = Boolean(options?.force);
    if (!force && (!this.enabled || this.volume <= 0)) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode) return;
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

    const baseVol = force && this.volume <= 0 ? DEFAULT_SFX_VOLUME : this.volume;
    const resolvedGain = this.effectiveGain(baseVol);
    this.gainNode.gain.setValueAtTime(resolvedGain, ctx.currentTime);

    let buffer = this.buffers.get(key);
    if (!buffer) {
      this.preloadAll();
      buffer = (await this.loadBuffer(key)) ?? undefined;
    }

    if (!buffer) {
      this.playSynthChime(ctx, key, resolvedGain);
      return;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (force && this.volume <= 0) {
      const previewGain = ctx.createGain();
      previewGain.gain.value = resolvedGain;
      source.connect(previewGain);
      previewGain.connect(ctx.destination);
    } else {
      source.connect(this.gainNode);
    }
    source.start(0);
  }

  public play(key: SoundKey, options?: PlayOptions): void {
    void this.playSound(key, options);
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
