export const MAX_LEVEL = 3;

export const LEVELS = Array.from({ length: MAX_LEVEL }, (_, index) => index + 1);

export function levelKey(level: number): string {
  return `levels.${Math.min(Math.max(Math.trunc(level), 1), MAX_LEVEL)}`;
}
