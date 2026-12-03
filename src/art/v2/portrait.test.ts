import { describe, expect, it } from 'vitest';

import { ITEMS } from '../../content/items';
import { HERO_H, HERO_W } from './hero';
import { buildPortrait, hasPortraitLook, PORTRAIT_H, PORTRAIT_W, portraitWearing } from './portrait';

const differs = (a: { data: Uint8Array }, b: { data: Uint8Array }) => a.data.some((v, i) => v !== b.data[i]);

describe('menu portrait', () => {
  it('is larger than the map sprite and has two frames', () => {
    const [still, breath] = buildPortrait();
    expect([still.width, still.height]).toEqual([PORTRAIT_W, PORTRAIT_H]);
    expect(PORTRAIT_W * PORTRAIT_H).toBeGreaterThan(HERO_W * HERO_H * 3);
    expect(differs(still, breath)).toBe(true);
  });

  it('breathes with the torso only: hat, face and boots stay put', () => {
    const [still, breath] = buildPortrait();
    for (const y of [0, 10, 17, 24, 44, 47]) for (let x = 0; x < PORTRAIT_W; x++) expect(breath.get(x, y)).toBe(still.get(x, y));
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
