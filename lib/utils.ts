import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

const integerFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
});

const percentFormatter = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 0,
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLocaleNumber(value: number): string {
  return integerFormatter.format(Math.round(value));
}

export function formatLocalePercent(ratio: number): string {
  const clampedRatio = Math.max(0, Math.min(1, ratio));
  return percentFormatter.format(clampedRatio);
}
