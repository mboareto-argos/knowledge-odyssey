import { describe, expect, it } from 'vitest';

import { ITEMS } from '../../content/items';
import { HERO_H, HERO_W } from './hero';
import { BREATH, buildPortrait, hasPortraitLook, PORTRAIT_H, PORTRAIT_W, portraitRows, portraitWearing } from './portrait';

const differs = (a: { data: Uint8Array }, b: { data: Uint8Array }) => a.data.some((v, i) => v !== b.data[i]);

describe('menu portrait', () => {
  it('is larger than the map sprite and has two frames', () => {
    const [still, breath] = buildPortrait();
    expect([still.width, still.height]).toEqual([PORTRAIT_W, PORTRAIT_H]);
    expect(PORTRAIT_W * PORTRAIT_H).toBeGreaterThan(HERO_W * HERO_H * 3);
    expect(differs(still, breath)).toBe(true);
  });

  it('has explorer proportions: at least four heads tall, with long legs', () => {
    const rows = portraitRows();
    const rowsWith = (c: string) => rows.flatMap((r, y) => (r.includes(c) ? [y] : []));
    // The head runs from the hat band (I) to the chin (the last skin row above the neck); skin is h.
    const band = rowsWith('I')[0]!;
    const chin = rowsWith('S')[0]! - 1; // the scarf starts under the chin
    const height = rows.length - [...rows].reverse().findIndex((r) => /[^.]/.test(r));
    expect(height / (chin - band + 1)).toBeGreaterThanOrEqual(4);
    // Trousers and boots take at least a third of the figure.
    expect(height - rowsWith('L')[0]!).toBeGreaterThanOrEqual(height / 3);
  });

  it('is posed, not mirrored', () => {
    const rows = portraitRows();
    expect(rows.filter((r) => r !== [...r].reverse().join('')).length).toBeGreaterThan(rows.length / 2);
  });

  it('breathes with the chest only: hat, face, satchel and boots stay put', () => {
    const [still, breath] = buildPortrait();
    for (let y = 0; y < PORTRAIT_H; y++)
      for (let x = 0; x < PORTRAIT_W; x++) {
        const moves = y > BREATH.top && y <= BREATH.bottom + 1 && x >= BREATH.left && x <= BREATH.right;
        if (!moves) expect(breath.get(x, y), `${x},${y}`).toBe(still.get(x, y));
      }
    expect(BREATH.top).toBeGreaterThan(19); // below the chin
    expect(BREATH.bottom).toBeLessThan(50); // above the boots
  });

  it('has art for every piece of gear, and each one changes the drawing', () => {
    const [plain] = buildPortrait();
    for (const item of ITEMS.filter((i) => i.kind === 'gear')) {
      expect(hasPortraitLook(item.look), item.look).toBe(true);
      expect(differs(buildPortrait([item.look])[0], plain), item.look).toBe(true);
    }
  });

  it('skips unknown looks and caches by combination, whatever the order', () => {
    expect(differs(buildPortrait(['nope'])[0], buildPortrait()[0])).toBe(false);
    expect(portraitWearing(['star-visor', 'tide-suit'])).toBe(portraitWearing(['tide-suit', 'star-visor']));
  });
});
