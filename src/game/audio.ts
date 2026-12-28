class SoundManager {
  private ctx: AudioContext | null = null;
  private volume = 0.5;
  private muted = false;
  private lastFootstepTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainScale = 0.15,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const peak = Math.max(0.001, this.volume * gainScale);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playFootstep(): void {
    const now = performance.now();
    if (now - this.lastFootstepTime < 260) return;
    this.lastFootstepTime = now;
    this.playTone(110 + Math.random() * 25, 0.05, 'triangle', 0.08);
  }

  public playSuccess(): void {
    this.playTone(523.25, 0.09, 'square', 0.12, 0);
    this.playTone(659.25, 0.09, 'square', 0.12, 0.08);
    this.playTone(783.99, 0.14, 'square', 0.12, 0.16);
  }

  public playFail(): void {
    this.playTone(220, 0.14, 'sawtooth', 0.14, 0);
    this.playTone(165, 0.22, 'sawtooth', 0.14, 0.12);
  }

  public playDefectFound(): void {
    this.playTone(440, 0.08, 'triangle', 0.15, 0);
    this.playTone(587.33, 0.12, 'triangle', 0.15, 0.08);
  }

  public playToolboxWhistle(): void {
    this.playTone(880, 0.12, 'sine', 0.16, 0);
    this.playTone(1046.5, 0.18, 'sine', 0.16, 0.12);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 0.15, 'square', 0.12, i * 0.11));
  }

  public playDefeat(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => this.playTone(n, 0.2, 'sawtooth', 0.12, i * 0.14));
  }
}

export const soundManager = new SoundManager();
