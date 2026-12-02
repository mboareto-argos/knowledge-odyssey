import { describe, expect, it } from 'vitest';
import { PALETTE } from './palette';
import { PixelBuffer } from './pixel';
import { buildCharacter, CHAR_H, CHAR_W } from './sprites/character';
import { buildNodeArt, NODE_STATES } from './sprites/nodes';
import { NODE_KINDS, NODE_SIZE } from './sprites/structures';
import { paintTree } from './sprites/props';
import { cornersFromAscii, Layer, rasterizeTerrain, TILE } from './terrain';
import { THEME_IDS, THEMES } from './themes';

describe('palette', () => {
  it('has unique single-character codes and valid hex colours', () => {
    const codes = PALETTE.map((p) => p.code).filter(Boolean);
    expect(new Set(codes).size).toBe(codes.length);
    const names = PALETTE.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    for (const p of PALETTE) {
      expect(p.code.length).toBeLessThanOrEqual(1);
      expect(p.hex).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
    }
    expect(PALETTE[0]!.name).toBe('transparent');
  });

  it('every theme ramp only uses palette colours', () => {
    const codes = new Set(PALETTE.map((p) => p.code));
    for (const id of THEME_IDS) {
      const t = THEMES[id];
      for (const r of [t.wall, t.roof, t.accent, t.glow, t.ground, t.highland, t.cliff, t.path, t.menace, t.shore, t.sprinkles]) {
        for (const c of r) expect(codes.has(c), `${id}: "${c}"`).toBe(true);
      }
    }
  });
});

describe('PixelBuffer', () => {
  it('rejects ragged grids and unknown codes', () => {
    expect(() => PixelBuffer.fromGrid(['kk', 'k'])).toThrow(/width/);
    expect(() => PixelBuffer.fromGrid(['k?'])).toThrow(/Unknown palette code/);
  });

  it('outline wraps solid pixels without overwriting them', () => {
    const b = PixelBuffer.fromGrid(['...', '.4.', '...']).outline('k');
    expect(b.get(1, 1)).not.toBe(b.get(0, 1));
    expect(b.countSolid()).toBe(5); // centre + 4 neighbours
  });
});

describe('character', () => {
  const sheet = buildCharacter();
  const all = [
    ...Object.values(sheet.idle).flat(),
    ...Object.values(sheet.walk).flat(),
    ...sheet.celebrate,
    ...sheet.victory,
  ];

  it('every frame is 16×24', () => {
    for (const f of all) {
      expect(f.width).toBe(CHAR_W);
      expect(f.height).toBe(CHAR_H);
    }
  });

  it('walk cycles have four frames in every direction', () => {
    for (const frames of Object.values(sheet.walk)) expect(frames).toHaveLength(4);
  });

  it('left is the mirror of right', () => {
    expect(sheet.walk.left[1]!.data).toEqual(sheet.walk.right[1]!.flipX().data);
  });
});

describe('map structures', () => {
  it('paints every node kind × state × world at the declared size', () => {
    for (const id of THEME_IDS) {
      for (const kind of NODE_KINDS) {
        for (const state of NODE_STATES) {
          const art = buildNodeArt(kind, THEMES[id], state);
          expect(art.size).toBe(NODE_SIZE[kind]);
          for (const f of art.frames) {
            expect(f.width).toBe(NODE_SIZE[kind]);
            expect(f.countSolid()).toBeGreaterThan(80);
          }
        }
      }
    }
  });

  it('each state is visually distinct from the others', () => {
    const t = THEMES.w1;
    const sig = NODE_STATES.map((s) => {
      const a = buildNodeArt('main', t, s);
      return `${Array.from(a.frames[0]!.data).join('')}|${a.badge?.frames[0]?.data.join('') ?? ''}`;
    });
    expect(new Set(sig).size).toBe(NODE_STATES.length);
  });

  it('locked nodes are silhouettes (two colours only)', () => {
    const art = buildNodeArt('boss', THEMES.w3, 'locked');
    const colours = new Set(Array.from(art.frames[0]!.data).filter((v) => v !== 0));
    expect(colours.size).toBe(2);
  });

  it('trees exist for every world', () => {
    for (const id of THEME_IDS) expect(paintTree(THEMES[id].tree).countSolid()).toBeGreaterThan(40);
  });
});

describe('terrain', () => {
  const grid = cornersFromAscii(['gggg', 'gwwg', 'g~wg', 'hhgg']);

  it('is deterministic for a seed', () => {
    const a = rasterizeTerrain({ ...grid, seed: 7, themeAt: () => THEMES.w1 });
    const b = rasterizeTerrain({ ...grid, seed: 7, themeAt: () => THEMES.w1 });
    expect(a.pixels.data).toEqual(b.pixels.data);
  });

  it('produces water where the corners say water, ground where they say ground', () => {
    const r = rasterizeTerrain({ ...grid, seed: 7, themeAt: () => THEMES.w1 });
    expect(r.width).toBe(3 * TILE);
    // Centre of tile (1,1): corners w,w,~,w → wet.
    expect(r.layers[(TILE + 8) * r.width + TILE + 8]).toBeLessThanOrEqual(Layer.Water);
    // Top-left corner pixel: ground.
    expect(r.layers[0]).toBe(Layer.Ground);
  });

  it('rejects malformed corner maps', () => {
    expect(() => cornersFromAscii(['gg', 'g'])).toThrow();
    expect(() => cornersFromAscii(['gx'])).toThrow(/Unknown terrain/);
  });
});
