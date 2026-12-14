const SEASON_AUDIO_SRC =
  '/assets/aistudio/vidssave.com_DICE__SEASON__Official_Audio_128KBPS_d9ade51c.mp3';

const TARGET_VOLUME = 0.36;

class GalaxySeasonAudioPlayer {
  private audio: HTMLAudioElement | null = null;
  private fadeTimer: number | null = null;
  private active = false;
  private startingPromise: Promise<boolean> | null = null;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio(SEASON_AUDIO_SRC);
      el.loop = true;
      el.preload = 'none';
      el.volume = 0;
      this.audio = el;
    }
    return this.audio;
  }

  private clearFade(): void {
    if (this.fadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  public async start(): Promise<boolean> {
    const audio = this.ensureAudio();
    if (!audio) return false;
    if (this.active && !audio.paused) return true;
    if (this.startingPromise) return this.startingPromise;

    this.clearFade();

    this.startingPromise = (async () => {
      try {
        await audio.play();
        this.active = true;
        const startVol = audio.volume;
        const steps = 22;
        let step = 0;
        this.fadeTimer = window.setInterval(() => {
          step += 1;
          const t = Math.min(1, step / steps);
          const eased = 1 - Math.pow(1 - t, 2);
          audio.volume = Math.min(
            TARGET_VOLUME,
            startVol + (TARGET_VOLUME - startVol) * eased
          );
          if (step >= steps) {
            this.clearFade();
          }
        }, 55);
        return true;
      } catch {
        this.active = false;
        return false;
      } finally {
        this.startingPromise = null;
      }
    })();

    return this.startingPromise;
  }

  public stop(): void {
    const audio = this.audio;
    this.active = false;
    this.startingPromise = null;
    if (!audio) return;
    this.clearFade();

    const startVol = audio.volume;
    if (startVol <= 0.01 || audio.paused) {
      audio.volume = 0;
      audio.pause();
      return;
    }

    const steps = 12;
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const t = Math.min(1, step / steps);
      audio.volume = Math.max(0, startVol * (1 - t));
      if (step >= steps) {
        this.clearFade();
        audio.pause();
      }
    }, 40);
  }

  public isActive(): boolean {
    return this.active && Boolean(this.audio && !this.audio.paused);
  }
}

export const galaxyAudio = new GalaxySeasonAudioPlayer();
