export interface SplashTimings {
  /** Fade from black to the mark, in ms. */
  readonly fadeIn: number;
  /** Time the mark stays fully lit, in ms. */
  readonly hold: number;
  /** Fade back to black before the next card, in ms. */
  readonly fadeOut: number;
}

export interface SplashCard {
  readonly id: string;
  readonly image: string;
  readonly kicker?: string;
  readonly title?: string;
  readonly ariaLabel: string;
  readonly bg?: string;
  readonly hold?: number;
}

/** The sequence of studio and platform cards shown on game boot (same set as the other Hall of the Gods games). */
export const SPLASH_CARDS: readonly SplashCard[] = [
  {
    id: 'hall-of-the-gods',
    image: '/brand/hall-of-the-gods.webp',
    kicker: 'Produced by',
    title: 'Hall of the Gods',
    ariaLabel: 'Hall of the Gods',
    bg: '#000000',
    hold: 400,
  },
  {
    id: 'majora-d',
    image: '/brand/majora-d-music-optimize.gif',
    ariaLabel: 'Music Producer and Artist: Majora D.',
    bg: '#110a25',
    hold: 1600,
  },
  {
    id: 'chem-x',
    image: '/brand/chemx.gif',
    kicker: 'https://chemicalx.xophz.com',
    ariaLabel: 'Built by Chemical X',
    bg: '#060a0f',
    hold: 1600,
  },
  {
    id: 'for-the-xp',
    image: '/brand/forthexp-powered.gif',
    kicker: 'https://www.forthexp.com',
    ariaLabel: 'Leveled UP For The XP!',
    bg: '#03060a',
    hold: 1400,
  },
];

/** Add `?nosplash` to the address to go straight to the game. */
const SKIP_QUERY = 'nosplash';

/** With reduced motion there is no fade, only a short hold. */
export function splashTimings(reducedMotion: boolean): SplashTimings {
  return reducedMotion
    ? { fadeIn: 0, hold: 1000, fadeOut: 0 }
    : { fadeIn: 400, hold: 1600, fadeOut: 500 };
}

export function shouldShowSplash(search: string): boolean {
  return !new URLSearchParams(search).has(SKIP_QUERY);
}
