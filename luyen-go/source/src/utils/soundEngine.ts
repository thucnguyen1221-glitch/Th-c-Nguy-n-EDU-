export type SwitchProfile = 'tactile' | 'thock' | 'clicky';

export const SWITCH_PROFILE_LABELS: Record<SwitchProfile, string> = {
  tactile: 'Tactile Brown',
  thock: 'Thock Linear',
  clicky: 'Clicky Blue',
};

/**
 * Zero-latency Web Audio API procedural mechanical switch & arcade synthesizer.
 * Pre-generates noise buffers on first unlock so every keydown triggers at t = ctx.currentTime (0ms artificial delay).
 */
class MechanicalSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseShort: AudioBuffer | null = null;
  private noiseMedium: AudioBuffer | null = null;
  private enabled = true;
  private profile: SwitchProfile = 'tactile';

  setEnabled(on: boolean) {
    this.enabled = on;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setProfile(profile: SwitchProfile) {
    this.profile = profile;
  }

  getProfile(): SwitchProfile {
    return this.profile;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.noiseShort) {
        this.noiseShort = this.buildDecayNoise(this.ctx, 0.028, 4.5);
        this.noiseMedium = this.buildDecayNoise(this.ctx, 0.052, 3.2);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private buildDecayNoise(ctx: AudioContext, sec: number, power: number): AudioBuffer {
    const len = Math.max(1, Math.ceil(ctx.sampleRate * sec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, power);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buf;
  }

  /** Trigger instant mechanical key downstroke sound (0ms artificial delay). */
  playKeyDown(opts: { ok?: boolean; isSpace?: boolean; isModifier?: boolean } = {}) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseShort || !this.noiseMedium) return;

    const now = ctx.currentTime;
    const { ok = true, isSpace = false, isModifier = false } = opts;
    const pitchJitter = 0.94 + Math.random() * 0.12;
    const sizeShift = isSpace ? 0.68 : isModifier ? 0.84 : 1.0;

    if (!ok) {
      // Crisp low muted error thump
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.065);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
      return;
    }

    // 1. Keycap bottom-out housing resonance ("thock" body)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    const baseBodyFreq =
      this.profile === 'thock' ? 145 : this.profile === 'clicky' ? 210 : 175;
    bodyOsc.frequency.setValueAtTime(baseBodyFreq * sizeShift * pitchJitter, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(62 * sizeShift, now + 0.036);

    const bodyVol = this.profile === 'thock' ? 0.22 : this.profile === 'tactile' ? 0.15 : 0.11;
    bodyGain.gain.setValueAtTime(bodyVol, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    bodyOsc.connect(bodyGain).connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.046);

    // 2. Switch stem transient (filtered noise)
    const src = ctx.createBufferSource();
    src.buffer = this.profile === 'thock' ? this.noiseMedium : this.noiseShort;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const centerFreq =
      this.profile === 'thock' ? 980 : this.profile === 'clicky' ? 3200 : 1850;
    filter.frequency.setValueAtTime(centerFreq * sizeShift * pitchJitter, now);
    filter.Q.setValueAtTime(this.profile === 'clicky' ? 2.4 : 1.3, now);

    const noiseGain = ctx.createGain();
    const noiseVol = this.profile === 'clicky' ? 0.24 : this.profile === 'tactile' ? 0.19 : 0.16;
    noiseGain.gain.setValueAtTime(noiseVol, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    src.connect(filter).connect(noiseGain).connect(ctx.destination);
    src.start(now);

    // 3. Clicky profile: crisp metallic click-jacket snap
    if (this.profile === 'clicky') {
      const snapOsc = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snapOsc.type = 'square';
      snapOsc.frequency.setValueAtTime(4200 * pitchJitter, now);
      snapOsc.frequency.exponentialRampToValueAtTime(1600, now + 0.011);
      snapGain.gain.setValueAtTime(0.065, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.013);
      snapOsc.connect(snapGain).connect(ctx.destination);
      snapOsc.start(now);
      snapOsc.stop(now + 0.015);
    }
  }

  /** Subtle top-out keycap return tick on keyup for physical realism */
  playKeyUp() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseShort) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseShort;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.038, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  /** Runner clear / vault chime scaled by combo */
  playObstacleClear(combo: number) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const semitoneLift = Math.min(12, Math.max(0, combo - 1));
    const rootFreq = 440 * Math.pow(2, semitoneLift / 12);

    [1, 1.25].forEach((mult, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.045;
      osc.frequency.setValueAtTime(rootFreq * mult, t0);
      gain.gain.setValueAtTime(0.09, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
  }

  /** Runner collision / shield break sound */
  playCollision() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseMedium) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** Lesson complete or level-up fanfare */
  playSuccessChime() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.09, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }
}

export const soundEngine = new MechanicalSoundEngine();
