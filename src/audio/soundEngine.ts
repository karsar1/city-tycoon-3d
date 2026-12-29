class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.72;
  private musicVolume = 0.25;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private mutedByPause = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.mutedByPause) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => { /* ignore until gesture */ });
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
    this.updateMusicLoop();
  }

  setVolumes(sfx: number, music: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.updateMusicLoop();
  }

  setPaused(paused: boolean): void {
    this.mutedByPause = paused;
    if (paused && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    } else if (!paused) {
      this.updateMusicLoop();
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.16,
    delay = 0,
    endFreq?: number
  ): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    const peak = Math.max(0.001, gainLevel * this.sfxVolume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick(): void {
    this.tone(520, 0.06, 'sine', 0.09, 0, 390);
  }

  playDiceRoll(): void {
    // Subtle shaker cup toss whoosh before physical bounce clacks fire in DiceV2
    this.tone(190, 0.08, 'sine', 0.06, 0, 320);
    this.tone(280, 0.06, 'triangle', 0.045, 0.04, 210);
  }

  /** Crisp ivory-on-stone physical dice bounce synced directly to physics impacts. */
  playDiceBounce(intensity = 0.7): void {
    const v = Math.max(0.18, Math.min(1, intensity));
    const base = 360 + v * 140;
    this.tone(base, 0.042, 'triangle', 0.11 * v, 0, base * 0.52);
    this.tone(base * 2.15, 0.022, 'sine', 0.055 * v, 0.004, base * 1.4);
  }

  /** Tactile ivory-on-ivory die collision click. */
  playDiceClack(intensity = 0.75): void {
    const v = Math.max(0.25, Math.min(1, intensity));
    this.tone(920, 0.028, 'triangle', 0.095 * v, 0, 560);
    this.tone(1520, 0.018, 'sine', 0.05 * v, 0.003, 980);
  }

  /** Warm damped wooden bumper rail tap when a die bounces off the DiceArenaV2 rim. */
  playDiceWallBounce(intensity = 0.6): void {
    const v = Math.max(0.2, Math.min(1, intensity));
    this.tone(245, 0.048, 'triangle', 0.095 * v, 0, 155);
  }

  /** Subtle warm chime when dice settle on their final result (extra sparkle on doubles). */
  playDiceSettle(isDouble = false): void {
    if (isDouble) {
      this.tone(587.33, 0.11, 'sine', 0.09, 0);
      this.tone(880.0, 0.16, 'triangle', 0.1, 0.065);
    } else {
      this.tone(440, 0.08, 'sine', 0.055, 0, 520);
    }
  }

  /**
   * Nuanced tactile board-piece step sound:
   * gentle ascending pitch as the token hops, warm chime at corners, solid settle on arrival.
   */
  playHop(stepIndex = 0, isCorner = false, isFinal = false): void {
    const lift = Math.min(12, stepIndex) * 14;
    if (isFinal) {
      this.tone(420 + lift * 0.5, 0.09, 'triangle', 0.115, 0, 340);
      this.tone(660, 0.11, 'sine', 0.065, 0.03);
    } else if (isCorner) {
      this.tone(480 + lift * 0.4, 0.085, 'triangle', 0.1, 0, 580 + lift * 0.4);
    } else {
      this.tone(310 + lift, 0.065, 'triangle', 0.085, 0, 420 + lift);
    }
  }

  playBuyProperty(): void {
    this.tone(523.25, 0.16, 'triangle', 0.16, 0);
    this.tone(659.25, 0.18, 'triangle', 0.16, 0.08);
    this.tone(783.99, 0.28, 'sine', 0.15, 0.16);
  }

  playCoins(): void {
    this.tone(987.77, 0.12, 'sine', 0.11, 0);
    this.tone(1318.5, 0.20, 'sine', 0.11, 0.07);
  }

  playPayment(): void {
    this.tone(360, 0.14, 'triangle', 0.11, 0, 260);
    this.tone(240, 0.18, 'triangle', 0.09, 0.09, 175);
  }

  playBuild(): void {
    this.tone(392, 0.12, 'triangle', 0.15, 0);
    this.tone(523.25, 0.14, 'triangle', 0.15, 0.08);
    this.tone(659.25, 0.22, 'sine', 0.16, 0.15);
  }

  playCardReveal(): void {
    this.tone(440, 0.10, 'sine', 0.10, 0, 620);
    this.tone(660, 0.16, 'triangle', 0.11, 0.07);
  }

  playDetention(): void {
    this.tone(210, 0.22, 'sawtooth', 0.09, 0, 145);
    this.tone(155, 0.30, 'sawtooth', 0.08, 0.18, 105);
  }

  playTimerWarning(): void {
    this.tone(880, 0.07, 'square', 0.06, 0);
    this.tone(880, 0.07, 'square', 0.06, 0.14);
  }

  playTimeout(): void {
    this.tone(330, 0.18, 'triangle', 0.14, 0, 220);
    this.tone(220, 0.28, 'triangle', 0.12, 0.14, 150);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.32 + (i === 3 ? 0.35 : 0), 'triangle', 0.16, i * 0.12);
    });
  }

  private updateMusicLoop(): void {
    if (typeof window === 'undefined') return;
    if (this.musicVolume <= 0.01 || this.mutedByPause) {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      return;
    }
    if (this.musicTimer !== null) return;

    // Gentle sunlit marimba/city-walk chord progression (offline Web Audio)
    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
    ];
    this.musicTimer = window.setInterval(() => {
      if (this.mutedByPause || this.musicVolume <= 0.01 || !this.ctx || this.ctx.state !== 'running') return;
      const chord = chords[Math.floor(this.musicStep / 4) % chords.length];
      const freq = chord[this.musicStep % chord.length];
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const peak = 0.038 * this.musicVolume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.68);
      this.musicStep += 1;
    }, 560);
  }
}

export const soundEngine = new SoundEngine();
