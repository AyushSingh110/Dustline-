import type { WeaponId } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private jitter(base: number): number {
    return base * (0.93 + Math.random() * 0.14);
  }

  public playGunshot(weapon: WeaponId, volumeScale: number = 1): void {
    if (volumeScale <= 0.04) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const vol = Math.min(1, volumeScale);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (weapon === 'p1911') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(this.jitter(1650), now);
      filter.Q.value = 1.2;
      gain.gain.setValueAtTime(0.16 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.09);
    } else if (weapon === 'm416') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(this.jitter(1350), now);
      filter.Q.value = 0.85;
      gain.gain.setValueAtTime(0.21 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.12);

      const punch = ctx.createOscillator();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(this.jitter(220), now);
      punch.frequency.exponentialRampToValueAtTime(58, now + 0.07);
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.16 * vol, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      punch.connect(pGain).connect(ctx.destination);
      punch.start(now);
      punch.stop(now + 0.08);
    } else if (weapon === 'akm') {
      // Heavy 7.62mm punch
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.jitter(1550), now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.15);
      gain.gain.setValueAtTime(0.26 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.17);

      const punch = ctx.createOscillator();
      punch.type = 'sawtooth';
      punch.frequency.setValueAtTime(this.jitter(175), now);
      punch.frequency.exponentialRampToValueAtTime(48, now + 0.1);
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.18 * vol, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      punch.connect(pGain).connect(ctx.destination);
      punch.start(now);
      punch.stop(now + 0.12);
    } else if (weapon === 's12k') {
      // Heavy 12-gauge shotgun boom
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.jitter(1020), now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.24);
      gain.gain.setValueAtTime(0.32 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.26);

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(this.jitter(135), now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.18);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.26 * vol, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      sub.connect(sGain).connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.2);
    } else {
      // Kar98k sharp supersonic rifle crack + deep echo tail
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(this.jitter(1900), now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.34);
      filter.Q.value = 0.7;
      gain.gain.setValueAtTime(0.34 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.38);

      const crack = ctx.createOscillator();
      crack.type = 'sawtooth';
      crack.frequency.setValueAtTime(this.jitter(290), now);
      crack.frequency.exponentialRampToValueAtTime(42, now + 0.22);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.24 * vol, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      crack.connect(cGain).connect(ctx.destination);
      crack.start(now);
      crack.stop(now + 0.25);
    }
  }

  public playHitMarker(armored: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = armored ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(armored ? 440 : 780, now);
    osc.frequency.exponentialRampToValueAtTime(armored ? 180 : 260, now + 0.055);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playExplosion(volumeScale: number = 1): void {
    if (volumeScale <= 0.04) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const vol = Math.min(1, volumeScale);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + 0.46);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.42 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.5);

    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(105, now);
    boom.frequency.exponentialRampToValueAtTime(24, now + 0.42);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.38 * vol, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    boom.connect(bGain).connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.45);
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.setValueAtTime(680, now + 0.045);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.setValueAtTime(420, now + 0.05);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playOutcome(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = victory ? [392, 493.88, 587.33, 783.99] : [261.63, 220, 174.61];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = victory ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now + idx * 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.1, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.36);
    });
  }

  public playKitTrigger(kit: 'recon' | 'dash' | 'smoke' | 'aegis', volumeScale: number = 1): void {
    if (volumeScale <= 0.05) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.min(1, volumeScale);

    if (kit === 'recon') {
      // Crisp tactical sonar sweep chime
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.42);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    } else if (kit === 'dash' && this.noiseBuffer) {
      // Pressurized kinetic combat slide whoosh
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.2 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.24);
    } else if (kit === 'smoke' && this.noiseBuffer) {
      // Tactical smoke canister pop + pressurized hiss
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1200, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.5);
    } else if (kit === 'aegis') {
      // Resonant ballistic overdrive pulse
      [293.66, 440, 587.33].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.04);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.09 * vol, now + i * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.26);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.04);
        osc.stop(now + i * 0.04 + 0.28);
      });
    }
  }

  public playSupplyPod(status: 'incoming' | 'landed' | 'opened'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (status === 'incoming') {
      [523.25, 659.25].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.14);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.08, now + idx * 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.2);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.22);
      });
    } else if (status === 'landed') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.35);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      [440, 554.37, 659.25].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.06);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.09, now + idx * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.24);
      });
    }
  }

  public playBountySting(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.3);
    });
  }
}
