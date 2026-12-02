import { PixelBuffer } from '../pixel';
import type { WorldTheme } from '../themes';
import { BEACON, PADLOCK, PENNANT, SEAL, STAR } from './props';
import { NODE_SIZE, paintStructure, type NodeKind } from './structures';

/**
 * Visual node states. This is the art-side vocabulary only; the quest system
 * decides which state a node is in (Etapa 4).
 */
export type NodeVisualState = 'locked' | 'available' | 'inProgress' | 'completed' | 'mastered';

export const NODE_STATES: readonly NodeVisualState[] = ['locked', 'available', 'inProgress', 'completed', 'mastered'];

/** Badge drawn above/beside a node, separate so the engine can animate it. */
export interface NodeBadge {
  readonly frames: readonly PixelBuffer[];
  /** Offset from the structure's top-left, in pixels. */
  readonly dx: number;
  readonly dy: number;
  /** Badge bobs up and down. */
  readonly bob: boolean;
}

export interface NodeArt {
  /** Structure frames (checkpoints animate their fire). */
  readonly frames: readonly PixelBuffer[];
  readonly badge: NodeBadge | null;
  /** Emit sparkles around the node (mastery). */
  readonly shimmer: boolean;
  readonly size: number;
}

export function buildNodeArt(kind: NodeKind, theme: WorldTheme, state: NodeVisualState): NodeArt {
  const size = NODE_SIZE[kind];
  const lit = state === 'inProgress' || state === 'completed' || state === 'mastered';
  const gilded = state === 'mastered';
  const frameCount = kind === 'checkpoint' && lit ? 3 : 1;
  let frames = Array.from({ length: frameCount }, (_, f) => paintStructure(kind, theme, { lit, gilded }, f));

  if (state === 'locked') {
    frames = frames.map((f) => f.silhouette('K', 'k'));
  }

  const center = Math.floor(size / 2);
  let badge: NodeBadge | null = null;
  switch (state) {
    case 'locked':
      badge = { frames: [PADLOCK], dx: center - 4, dy: size - 12, bob: false };
      break;
    case 'available':
      badge = { frames: BEACON, dx: center - 3, dy: -9, bob: true };
      break;
    case 'inProgress':
      badge = { frames: PENNANT, dx: 0, dy: size - 14, bob: false };
      break;
    case 'completed':
      badge = { frames: [SEAL], dx: size - 8, dy: size - 9, bob: false };
      break;
    case 'mastered':
      badge = { frames: [STAR], dx: center - 3, dy: -9, bob: true };
      break;
  }
  return { frames, badge, shimmer: gilded, size };
}
