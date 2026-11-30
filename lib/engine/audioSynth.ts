export class ArcadeAudioSynth {
  private context: AudioContext | null = null;
  private muted = false;

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  unlock(): void {
    const isBrowser = typeof window !== 'undefined';
    if (!isBrowser) {
      return;
    }

    if (!this.context) {
      const AudioConstructor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioConstructor) {
        this.context = new AudioConstructor();
      }
    }

    if (this.context && this.context.state === 'suspended') {
      this.context.resume().catch(() => undefined);
    }
  }

  playShot(): void {
    this.playTone('square', 680, 260, 0.045, 0.04);
  }

  playWaveCannon(): void {
    this.playTone('sawtooth', 420, 120, 0.24, 0.08);
  }

  playEnemyHit(): void {
    this.playTone('triangle', 320, 190, 0.035, 0.035);
  }

  playExplosion(large = false): void {
    const startFreq = large ? 140 : 210;
    const endFreq = large ? 38 : 62;
    const duration = large ? 0.34 : 0.14;
    const volume = large ? 0.09 : 0.055;
    this.playTone('sawtooth', startFreq, endFreq, duration, volume);
  }

  playPowerUp(): void {
    this.playTone('square', 520, 980, 0.14, 0.06);
  }

  playPlayerHit(): void {
    this.playTone('sawtooth', 260, 70, 0.28, 0.09);
  }

  playBossWarning(): void {
    this.playTone('square', 440, 330, 0.26, 0.06);
  }

  playUiSelect(): void {
    this.playTone('square', 620, 920, 0.055, 0.045);
  }

  playBarrelRoll(): void {
    this.playTone('triangle', 320, 760, 0.14, 0.055);
    this.playTone('sine', 540, 260, 0.22, 0.04);
  }

  playDeflect(): void {
    this.playTone('triangle', 980, 1680, 0.075, 0.055);
  }

  private playTone(
    waveform: OscillatorType,
    startFrequency: number,
    endFrequency: number,
    durationSeconds: number,
    gainLevel: number
  ): void {
    const canPlay = !this.muted && this.context !== null && this.context.state === 'running';
    if (!canPlay || !this.context) {
      return;
    }

    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();

    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(24, endFrequency),
      now + durationSeconds
    );

    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSeconds);

    oscillator.connect(gain);
    gain.connect(this.context.destination);

    oscillator.start(now);
    oscillator.stop(now + durationSeconds);
  }
}
