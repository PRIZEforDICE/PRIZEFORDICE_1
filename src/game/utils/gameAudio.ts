class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.55;

  public configure(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    duration = 0.12,
    type: OscillatorType = 'sine',
    gainFactor = 0.18,
    delaySec = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    const peak = Math.max(0.002, this.volume * gainFactor);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.playTone(620, 0.06, 'triangle', 0.14);
  }

  public playSuccess() {
    this.playTone(523.25, 0.11, 'sine', 0.16, 0);
    this.playTone(659.25, 0.11, 'sine', 0.16, 0.08);
    this.playTone(783.99, 0.18, 'triangle', 0.18, 0.16);
  }

  public playLevelUp() {
    this.playTone(523.25, 0.12, 'triangle', 0.18, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.18, 0.09);
    this.playTone(783.99, 0.12, 'triangle', 0.18, 0.18);
    this.playTone(1046.5, 0.28, 'sine', 0.2, 0.27);
  }

  public playDiceRoll() {
    this.playTone(330, 0.06, 'square', 0.07, 0);
    this.playTone(415, 0.06, 'square', 0.07, 0.07);
    this.playTone(495, 0.08, 'triangle', 0.12, 0.14);
  }

  public playCardFlip() {
    this.playTone(740, 0.07, 'sine', 0.12, 0);
    this.playTone(880, 0.09, 'sine', 0.12, 0.05);
  }

  public playTreasure() {
    this.playTone(587.33, 0.11, 'sine', 0.16, 0);
    this.playTone(739.99, 0.11, 'sine', 0.16, 0.08);
    this.playTone(880, 0.2, 'triangle', 0.18, 0.16);
  }

  public playError() {
    this.playTone(220, 0.14, 'sawtooth', 0.09, 0);
    this.playTone(185, 0.16, 'sawtooth', 0.08, 0.1);
  }

  public playRhythmNote(lane: number, hit: 'perfect' | 'good' | 'miss') {
    if (hit === 'miss') {
      this.playTone(150, 0.09, 'sawtooth', 0.07);
      return;
    }
    const scale = [523.25, 587.33, 659.25, 783.99];
    const freq = scale[lane % scale.length];
    this.playTone(freq, hit === 'perfect' ? 0.16 : 0.11, 'triangle', hit === 'perfect' ? 0.2 : 0.13);
  }

  public playRhythmBeatStep(step: number) {
    const bassFreq = step % 4 === 0 ? 110 : step % 4 === 2 ? 130.81 : 98;
    this.playTone(bassFreq, 0.11, 'sine', 0.08);
  }
}

export const gameAudio = new GameAudioEngine();
