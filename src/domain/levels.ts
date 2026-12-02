import { LEVEL_TITLES, LEVEL_XP } from '../content/balance';

export interface LevelInfo {
  readonly level: number;
  readonly title: string;
  readonly xp: number;
  /** XP at which this level started. */
  readonly floor: number;
  /** XP needed for the next level, or null at the top. */
  readonly next: number | null;
  /** 0–1 progress through this level (1 at the top). */
  readonly progress: number;
}

export function titleFor(level: number): string {
  let title = LEVEL_TITLES[0]!.title;
  for (const t of LEVEL_TITLES) if (level >= t.from) title = t.title;
  return title;
}

export function levelOf(xp: number): LevelInfo {
  let i = 0;
  while (i + 1 < LEVEL_XP.length && xp >= LEVEL_XP[i + 1]!) i++;
  const floor = LEVEL_XP[i]!;
  const next = LEVEL_XP[i + 1] ?? null;
  return { level: i + 1, title: titleFor(i + 1), xp, floor, next, progress: next === null ? 1 : (xp - floor) / (next - floor) };
}
