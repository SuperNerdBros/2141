/**
 * Streams the "Space Monkeys" score with two <audio> decks so every cue change crossfades.
 * The engine calls `sync()` each step with the track it wants and a level (0..1);
 * the director handles autoplay unlock, fades, ducking and mute.
 */

const MUSIC_ROOT = '/audio/music';

export const TITLE_TRACK = `${MUSIC_ROOT}/title-dark-atmosphere.mp3`;
export const TUTORIAL_TRACK = `${MUSIC_ROOT}/stage-deep-darkness.mp3`;

/** Stage n plays STAGE_TRACKS[(n - 1) % length]. */
export const STAGE_TRACKS = [
  `${MUSIC_ROOT}/stage-sinister-pulse.mp3`,
  `${MUSIC_ROOT}/stage-ominous-tension.mp3`,
  `${MUSIC_ROOT}/stage-menacing-void.mp3`,
  `${MUSIC_ROOT}/stage-suspense-take.mp3`,
  `${MUSIC_ROOT}/stage-deep-darkness.mp3`,
] as const;

/** Stage n's boss plays BOSS_TRACKS[(n - 1) % length]. */
export const BOSS_TRACKS = [
  `${MUSIC_ROOT}/boss-industrial-rampage.mp3`,
  `${MUSIC_ROOT}/boss-dark-psytrance.mp3`,
  `${MUSIC_ROOT}/boss-dark-psytrance-alt.mp3`,
] as const;

export function stageTrack(stageNumber: number): string {
  return STAGE_TRACKS[(Math.max(1, stageNumber) - 1) % STAGE_TRACKS.length];
}

export function bossTrack(stageNumber: number): string {
  return BOSS_TRACKS[(Math.max(1, stageNumber) - 1) % BOSS_TRACKS.length];
}

/** Overall music level under the synth SFX. */
const MASTER_VOLUME = 0.55;
/** Seconds for a full fade from silent to full (or back). */
const FADE_SECONDS = 1.1;

interface Deck {
  element: HTMLAudioElement;
  src: string | null;
  gain: number;
}

export class MusicDirector {
  private readonly decks: Deck[] = [];
  private activeDeck = 0;
  private muted = false;
  private unlocked = false;
  private wantedSrc: string | null = null;
  private wantedLevel = 0;

  constructor() {
    if (typeof window === 'undefined') {
      return;
    }

    for (let index = 0; index < 2; index++) {
      const element = new Audio();
      element.loop = true;
      element.preload = 'auto';
      element.volume = 0;
      this.decks.push({ element, src: null, gain: 0 });
    }

    // Browsers only allow audio after a gesture; the first key or tap anywhere starts the score.
    window.addEventListener('pointerdown', this.unlock, { capture: true });
    window.addEventListener('keydown', this.unlock, { capture: true });
  }

  readonly unlock = (): void => {
    if (this.unlocked) {
      return;
    }
    this.unlocked = true;
    window.removeEventListener('pointerdown', this.unlock, { capture: true });
    window.removeEventListener('keydown', this.unlock, { capture: true });
    const deck = this.decks[this.activeDeck];
    if (deck?.src) {
      this.playDeck(deck);
    }
  };

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolumes();
  }

  /** Ask for a track (or null for silence) at a level; fades toward it over time. */
  sync(src: string | null, level: number, dt: number): void {
    if (this.decks.length === 0) {
      return;
    }

    this.wantedLevel = Math.max(0, Math.min(1, level));
    if (src !== this.wantedSrc) {
      this.wantedSrc = src;
      this.switchTo(src);
    }

    const step = dt / FADE_SECONDS;
    for (let index = 0; index < this.decks.length; index++) {
      const deck = this.decks[index];
      const isWanted = index === this.activeDeck && deck.src !== null && deck.src === this.wantedSrc;
      const target = isWanted ? this.wantedLevel : 0;
      if (deck.gain < target) {
        deck.gain = Math.min(target, deck.gain + step);
      } else if (deck.gain > target) {
        deck.gain = Math.max(target, deck.gain - step);
      }

      const isFadedOut = index !== this.activeDeck && deck.gain === 0;
      if (isFadedOut && !deck.element.paused) {
        deck.element.pause();
      }
    }
    this.applyVolumes();
  }

  stop(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.unlock, { capture: true });
      window.removeEventListener('keydown', this.unlock, { capture: true });
    }
    for (const deck of this.decks) {
      deck.element.pause();
      deck.element.removeAttribute('src');
      deck.element.load();
      deck.src = null;
      deck.gain = 0;
    }
  }

  private switchTo(src: string | null): void {
    const current = this.decks[this.activeDeck];
    if (src === current.src) {
      return;
    }

    // Coming back to the track still fading out on the other deck: pick it up where it is.
    const otherIndex = 1 - this.activeDeck;
    const other = this.decks[otherIndex];
    this.activeDeck = otherIndex;
    if (src === null) {
      return;
    }
    if (other.src !== src) {
      other.src = src;
      other.element.src = src;
      other.element.currentTime = 0;
      other.gain = 0;
    }
    this.playDeck(other);
  }

  private playDeck(deck: Deck): void {
    if (!this.unlocked || !deck.element.paused) {
      return;
    }
    deck.element.play().catch(() => undefined);
  }

  private applyVolumes(): void {
    for (const deck of this.decks) {
      deck.element.volume = this.muted ? 0 : deck.gain * MASTER_VOLUME;
    }
  }
}
