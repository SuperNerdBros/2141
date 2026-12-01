/**
 * "+120 XP" style notes that rise over the action and fade, ported from the zombie game.
 * A repeat of the same note close by folds into it ("+120 XP" twice reads "+240 XP"),
 * and older notes slide up out of the way so lines never overlap.
 */

const TEXT_LIFE = 1.1;
const TEXT_RISE = 16;
const RISE_TIME = 0.6;
const FADE_TIME = 0.25;
const MAX_TEXTS = 32;
const MERGE_WINDOW = 0.6;
const MERGE_REACH = 36;
const LINE_HEIGHT = 13;
const LIFT_SPEED = 120;

const AMOUNT = /^\+(\d+)(.*)$/;

export type FloatingTextSize = 'normal' | 'large';

export interface FloatingText {
  readonly key: string;
  readonly base: string;
  readonly color: string;
  readonly size: FloatingTextSize;
  readonly x: number;
  readonly y: number;
  amount: number | null;
  text: string;
  age: number;
  life: number;
  lift: number;
  liftTarget: number;
}

export class FloatingTexts {
  readonly items: FloatingText[] = [];

  clear(): void {
    this.items.length = 0;
  }

  /** `life` keeps a note that must be read (a level up) on screen longer than the usual pop. */
  add(text: string, x: number, y: number, color: string, life = TEXT_LIFE, size: FloatingTextSize = 'normal'): void {
    const match = AMOUNT.exec(text);
    const base = match ? match[2] : text;
    const key = `${color}|${size}|${match ? '+' : ''}${base}`;

    const repeat = this.items.find(
      (item) =>
        item.key === key &&
        item.age < MERGE_WINDOW &&
        Math.abs(item.x - x) < MERGE_REACH &&
        Math.abs(item.y - y) < MERGE_REACH
    );
    if (repeat && match && repeat.amount !== null) {
      repeat.amount += Number(match[1]);
      repeat.text = `+${repeat.amount}${repeat.base}`;
      repeat.life = repeat.age + Math.max(life, TEXT_LIFE);
      return;
    }

    if (this.items.length >= MAX_TEXTS) {
      this.items.shift();
    }
    this.items.push({
      key,
      base,
      color,
      size,
      x,
      y,
      amount: match ? Number(match[1]) : null,
      text,
      age: 0,
      life,
      lift: 0,
      liftTarget: 0,
    });
  }

  update(dt: number): void {
    let kept = 0;
    for (const item of this.items) {
      item.age += dt;
      if (item.age < item.life) {
        this.items[kept++] = item;
      }
    }
    this.items.length = kept;

    // Newer notes win the spot; any older one overlapping it slides up a line.
    for (let newer = this.items.length - 1; newer >= 0; newer--) {
      const a = this.items[newer];
      for (let older = newer - 1; older >= 0; older--) {
        const b = this.items[older];
        const overlapsX = Math.abs(a.x - b.x) < 60;
        const aTop = a.y - rise(a.age) - a.liftTarget;
        const bTop = b.y - rise(b.age) - b.liftTarget;
        const overlapsY = Math.abs(aTop - bTop) < LINE_HEIGHT;
        if (overlapsX && overlapsY) {
          b.liftTarget += LINE_HEIGHT - (aTop - bTop);
        }
      }
    }
    for (const item of this.items) {
      item.lift = Math.min(item.liftTarget, item.lift + LIFT_SPEED * dt);
    }
  }
}

export function rise(age: number): number {
  return Math.round(Math.min(1, age / RISE_TIME) * TEXT_RISE);
}

export function textAlpha(item: FloatingText): number {
  const left = item.life - item.age;
  return Math.max(0, Math.min(1, left / FADE_TIME));
}
