import { PixelBuffer } from '../pixel';
import type { Ramp3, WorldTheme } from '../themes';

/**
 * Map structures — one painter per node type. Every painter reads its
 * materials from the world theme, so six worlds × six node types come out of
 * six functions. Light comes from the top-left: left faces get the light
 * tone, right faces the dark one. Outlines are added last, automatically.
 */
export type NodeKind = 'main' | 'side' | 'discovery' | 'challenge' | 'checkpoint' | 'boss';

export interface StructureLook {
  /** Windows, fires and runes are lit (the place has been "visited"). */
  readonly lit: boolean;
  /** Mastery gilding: roofs and trims turn gold. */
  readonly gilded: boolean;
}

export const NODE_SIZE: Record<NodeKind, number> = {
  main: 32,
  side: 32,
  discovery: 32,
  challenge: 32,
  checkpoint: 32,
  boss: 48,
};

const GOLD: Ramp3 = ['q', 'U', 'Y'];

function roofOf(t: WorldTheme, look: StructureLook): Ramp3 {
  return look.gilded ? GOLD : t.roof;
}

function windowPx(b: PixelBuffer, x: number, y: number, w: number, h: number, t: WorldTheme, lit: boolean) {
  if (lit) {
    b.rect(x, y, w, h, t.glow[1]);
    b.hline(x, y + h - 1, w, t.glow[0]);
    b.set(x, y, t.glow[2]);
  } else {
    b.rect(x, y, w, h, 'K');
    b.set(x, y, 'p');
  }
}

/** Gabled roof between rows top..bottom, spanning x0..x1 at the eave. */
function gable(b: PixelBuffer, cx: number, top: number, bottom: number, halfBase: number, r: Ramp3) {
  const rows = bottom - top;
  for (let y = top; y <= bottom; y++) {
    const half = 1 + ((y - top) / rows) * (halfBase - 1);
    const x0 = Math.round(cx - half);
    const x1 = Math.round(cx + half) - 1;
    for (let x = x0; x <= x1; x++) {
      const left = x < cx;
      let c = left ? r[2] : r[1];
      // Shingle rows: dashed dark line every 3 rows.
      if ((y - top) % 3 === 2 && (x + y) % 3 !== 0) c = left ? r[1] : r[0];
      b.set(x, y, c);
    }
  }
  b.hline(Math.round(cx - halfBase), bottom, halfBase * 2, r[0]); // eave
}

function wallBlock(b: PixelBuffer, x: number, y: number, w: number, h: number, r: Ramp3, courses = true) {
  b.rect(x, y, w, h, r[1]);
  b.rect(x, y, 2, h, r[2]);
  b.rect(x + w - 3, y, 3, h, r[0]);
  b.hline(x, y, w, r[0]); // shadow under the eave
  b.hline(x, y + h - 1, w, r[0]);
  if (courses) {
    for (let yy = y + 4; yy < y + h - 1; yy += 4) {
      for (let xx = x + 2; xx < x + w - 3; xx++) if ((xx + yy) % 5 !== 0) b.set(xx, yy, r[0]);
    }
  }
}

function door(b: PixelBuffer, x: number, y: number, w: number, h: number, lit: boolean) {
  b.rect(x, y + 1, w, h - 1, lit ? 'o' : 'n');
  b.hline(x + 1, y, w - 2, lit ? 'o' : 'n');
  b.vline(x + Math.floor(w / 2), y + 1, h - 1, 'n');
  b.set(x + w - 2, y + Math.floor(h / 2), 'Y');
}

// ───────────────────────────── Toppers (main quest) ─────────────────────────────

function topper(b: PixelBuffer, t: WorldTheme, look: StructureLook) {
  const roof = roofOf(t, look);
  switch (t.topper) {
    case 'dome': {
      // Observatory: a drum rising from the ridge, a dome with an open slit
      // and a brass telescope pointed at the sky.
      wallBlock(b, 11, 8, 10, 6, t.wall, false);
      b.ellipse(10, 0, 12, 11, roof[1]);
      b.ellipse(11, 1, 6, 8, roof[2]);
      b.hline(11, 8, 10, roof[0]);
      b.hline(10, 9, 12, t.wall[0]);
      b.rect(16, 1, 2, 7, 'K');
      for (let i = 0; i < 6; i++) b.set(17 + i, 5 - i, i >= 4 ? 'Y' : 'U').set(17 + i, 6 - i, 'q');
      break;
    }
    case 'spire': {
      // Crystal spire humming with neural light.
      for (let y = 0; y <= 10; y++) {
        const half = y < 4 ? y * 0.6 : 2.4 - (y - 4) * 0.05;
        const x0 = Math.round(16 - half - 0.5);
        const x1 = Math.round(16 + half - 0.5);
        for (let x = x0; x <= x1; x++) b.set(x, y, x < 16 ? t.glow[2] : t.glow[1]);
      }
      b.vline(15, 3, 7, t.glow[look.lit ? 2 : 0]);
      b.set(16, 0, 'w');
      break;
    }
    case 'antenna': {
      // Library tower with a relay mast.
      b.rect(12, 5, 8, 6, t.wall[1]);
      b.rect(12, 5, 2, 6, t.wall[2]);
      b.rect(18, 5, 2, 6, t.wall[0]);
      windowPx(b, 15, 7, 2, 2, t, look.lit);
      b.hline(11, 4, 10, roof[0]);
      b.vline(16, 0, 4, 'g');
      b.set(16, 0, look.lit ? 'S' : 's');
      b.hline(14, 2, 5, 'g');
      break;
    }
    case 'arch': {
      // A ring portal hovering above the roof.
      b.ellipse(10, 0, 12, 12, t.glow[0]);
      b.ellipse(12, 2, 8, 8, look.lit ? t.glow[2] : 'V');
      b.ellipse(13, 3, 6, 6, look.lit ? t.glow[1] : 'K');
      break;
    }
    case 'chimney': {
      // Foundry stack.
      b.rect(19, 2, 5, 11, t.wall[1]);
      b.vline(19, 2, 11, t.wall[2]);
      b.vline(23, 2, 11, t.wall[0]);
      b.hline(18, 2, 7, 'p');
      b.hline(18, 1, 7, 's');
      if (look.lit) b.hline(20, 1, 3, 'T');
      break;
    }
    case 'shard': {
      // A crystal shard that floats, detached from the building.
      const rows = ['..Z..', '.ZXW.', 'ZZXWV', '.ZXW.', '.ZXV.', '..W..'];
      rows.forEach((r, y) => [...r].forEach((c, x) => c !== '.' && b.set(13 + x, 1 + y, look.gilded && c === 'Z' ? 'Y' : c)));
      if (look.lit) b.set(15, 2, 'w');
      break;
    }
  }
}

// ───────────────────────────── Painters ─────────────────────────────

function paintMain(t: WorldTheme, look: StructureLook): PixelBuffer {
  const b = new PixelBuffer(32, 32);
  wallBlock(b, 6, 17, 20, 13, t.wall);
  windowPx(b, 9, 20, 2, 3, t, look.lit);
  windowPx(b, 21, 20, 2, 3, t, look.lit);
  door(b, 14, 23, 4, 7, look.lit);
  topper(b, t, look);
  gable(b, 16, 10, 17, 12, roofOf(t, look));
  if (t.topper === 'dome') wallBlock(b, 12, 9, 8, 3, t.wall, false);
  // Steps.
  b.hline(13, 30, 6, t.wall[0]);
  return b.outline('k');
}

function paintSide(t: WorldTheme, look: StructureLook): PixelBuffer {
  const b = new PixelBuffer(32, 32);
  // Cottage.
  wallBlock(b, 7, 20, 13, 10, t.wall, false);
  windowPx(b, 9, 23, 2, 2, t, look.lit);
  door(b, 14, 24, 3, 6, look.lit);
  gable(b, 13.5, 13, 20, 8, roofOf(t, look));
  // Signpost with a quest note.
  b.vline(25, 18, 12, 'o');
  b.vline(26, 18, 12, 'n');
  b.rect(21, 17, 10, 6, 'q');
  b.hline(21, 17, 10, 'r');
  b.hline(21, 22, 10, 'o');
  b.rect(23, 18, 4, 3, 'w');
  b.hline(24, 19, 2, 's');
  b.set(29, 19, look.gilded ? 'Y' : t.accent[1]);
  return b.outline('k');
}

function paintDiscovery(t: WorldTheme, look: StructureLook): PixelBuffer {
  const b = new PixelBuffer(32, 32);
  const stone = t.cliff;
  // Broken pillars.
  const pillar = (x: number, top: number) => {
    b.rect(x, top, 4, 30 - top, stone[1]);
    b.vline(x, top, 30 - top, stone[2]);
    b.vline(x + 3, top, 30 - top, stone[0]);
    b.hline(x - 1, 29, 6, stone[0]);
    b.set(x + 1, top, '.').set(x + 3, top + 1, '.');
    // Moss.
    b.set(x, top + 3, '3').set(x, top + 4, '4').set(x + 1, top + 4, '3');
  };
  pillar(5, 11);
  pillar(23, 16);
  // Fallen lintel.
  b.rect(8, 27, 7, 3, stone[1]);
  b.hline(8, 27, 7, stone[2]);
  b.set(11, 28, stone[0]);
  // Relic chest with rune glow.
  const gold = look.gilded ? 'Y' : 'U';
  b.rect(13, 21, 8, 8, 'o');
  b.rect(13, 21, 8, 3, 'q');
  b.hline(13, 24, 8, gold);
  b.vline(13, 21, 8, gold);
  b.vline(20, 21, 8, gold);
  b.rect(16, 24, 2, 2, look.lit ? t.glow[2] : 'K');
  if (look.lit) {
    b.set(17, 18, t.glow[1]).set(15, 16, t.glow[2]).set(19, 15, t.glow[1]);
  }
  return b.outline('k');
}

function paintChallenge(t: WorldTheme, look: StructureLook): PixelBuffer {
  const b = new PixelBuffer(32, 32);
  // Furnace.
  wallBlock(b, 3, 12, 10, 18, t.cliff, true);
  b.hline(2, 11, 12, t.cliff[0]);
  b.rect(5, 21, 6, 6, 'k');
  if (look.lit) {
    b.rect(6, 23, 4, 4, 'S');
    b.rect(6, 24, 4, 3, 'T');
    b.hline(7, 25, 2, 'U');
    b.hline(7, 26, 2, 'Y');
  } else {
    b.rect(6, 23, 4, 4, 'K');
  }
  // Workbench / stone plinth.
  wallBlock(b, 13, 24, 16, 6, t.wall, false);
  // Anvil.
  const iron: Ramp3 = look.gilded ? GOLD : ['p', 's', 'g'];
  b.rect(16, 16, 11, 3, iron[1]);
  b.hline(16, 16, 11, iron[2]);
  b.rect(14, 16, 3, 2, iron[1]);
  b.set(14, 16, iron[2]);
  b.rect(19, 19, 5, 2, iron[0]);
  b.rect(18, 21, 7, 3, iron[1]);
  b.hline(18, 21, 7, iron[2]);
  // Hammer resting on the anvil.
  b.rect(22, 11, 4, 3, 's');
  b.hline(22, 11, 4, 'g');
  for (let i = 0; i < 4; i++) b.set(21 - i, 14 + i, 'o');
  return b.outline('k');
}

/** Checkpoint: banner pole and a campfire. `flame` picks the fire frame (0–2). */
function paintCheckpoint(t: WorldTheme, look: StructureLook, flame = 0): PixelBuffer {
  const b = new PixelBuffer(32, 32);
  const cloth = look.gilded ? GOLD : t.accent;
  // Pole.
  b.vline(20, 3, 27, 'o');
  b.vline(21, 3, 27, 'n');
  b.rect(19, 2, 4, 2, 'U');
  // Banner (swallowtail).
  b.rect(22, 5, 7, 10, cloth[1]);
  b.vline(22, 5, 10, cloth[2]);
  b.hline(22, 5, 7, cloth[2]);
  b.set(26, 14, '.').set(25, 14, '.').set(26, 13, '.');
  b.rect(24, 8, 3, 3, cloth[0]);
  b.set(25, 9, look.gilded ? 'w' : 'Y');
  // Stone ring + logs.
  b.ellipse(4, 25, 13, 6, 's');
  b.ellipse(6, 26, 9, 4, 'K');
  b.hline(6, 27, 9, 'n');
  for (let i = 0; i < 7; i++) b.set(7 + i, 29 - Math.floor(i / 2), 'o');
  if (look.lit) {
    const flames = [
      ['...T...', '..TUT..', '.TUYUT.', '.SUYYT.', '..SUS..'],
      ['..T....', '..TUT..', '.TUYT..', '.SUYYT.', '..SUS..'],
      ['....T..', '..TUT..', '..TYUT.', '.SUYYT.', '..SUS..'],
    ][flame % 3]!;
    flames.forEach((r, y) => [...r].forEach((c, x) => c !== '.' && b.set(7 + x, 21 + y, c)));
  }
  return b.outline('k');
}

function paintBoss(t: WorldTheme, look: StructureLook): PixelBuffer {
  const b = new PixelBuffer(48, 48);
  const wall = t.cliff;
  const crenel = (x: number, y: number, w: number) => {
    for (let i = 0; i < w; i += 3) b.rect(x + i, y, 2, 2, wall[1]).set(x + i, y, wall[2]);
  };
  // Keep.
  wallBlock(b, 13, 15, 22, 31, wall);
  crenel(13, 13, 22);
  // Towers.
  for (const x of [3, 35]) {
    wallBlock(b, x, 9, 10, 37, wall);
    crenel(x, 7, 10);
    windowPx(b, x + 4, 16, 2, 4, { ...t, glow: t.menace }, look.lit);
    // Conical roof.
    gable(b, x + 5, 0, 7, 6, roofOf(t, look));
  }
  // The eye of the keep: always awake.
  b.ellipse(19, 19, 10, 6, 'k');
  b.ellipse(20, 20, 8, 4, t.menace[1]);
  b.rect(23, 20, 2, 4, look.lit ? 'k' : t.menace[0]);
  b.set(21, 21, t.menace[2]);
  // Gate with portcullis.
  b.rect(19, 32, 10, 14, 'k');
  b.ellipse(19, 28, 10, 8, 'k');
  for (let x = 20; x < 28; x += 2) b.vline(x, 30, 16, 's');
  for (let y = 33; y < 46; y += 3) b.hline(20, y, 8, 's');
  // Banners either side of the gate.
  const cloth = look.gilded ? GOLD : t.menace;
  for (const x of [15, 30]) {
    b.rect(x, 28, 3, 9, cloth[1]);
    b.vline(x, 28, 9, cloth[2]);
    b.set(x + 1, 36, '.');
  }
  return b.outline('k');
}

export function paintStructure(kind: NodeKind, theme: WorldTheme, look: StructureLook, frame = 0): PixelBuffer {
  switch (kind) {
    case 'main':
      return paintMain(theme, look);
    case 'side':
      return paintSide(theme, look);
    case 'discovery':
      return paintDiscovery(theme, look);
    case 'challenge':
      return paintChallenge(theme, look);
    case 'checkpoint':
      return paintCheckpoint(theme, look, frame);
    case 'boss':
      return paintBoss(theme, look);
  }
}

export const NODE_KINDS: readonly NodeKind[] = ['main', 'side', 'discovery', 'challenge', 'checkpoint', 'boss'];
