import { describe, expect, it } from 'vitest';

import { idx } from '../palette';
import type { PixelBuffer } from '../pixel';
import { buildHero, HERO_H } from './hero';
import { buildPortrait } from './portrait';

const HAT = new Set(['sand1', 'sand2', 'sand3'].map(idx));
const SKIN = new Set(['skin3', 'skin4'].map(idx));
/** Face and hair: the head's width from any side. */
const HEAD = new Set(['skin3', 'skin4', 'dirt1', 'dirt2'].map(idx));

/** The widest run of these colours over rows [from, to). */
function widest(buf: PixelBuffer, colours: Set<number>, from: number, to: number): number {
  let best = 0;
  for (let y = from; y < to; y++) {
    const xs = [...Array(buf.width).keys()].filter((x) => colours.has(buf.get(x, y)));
    if (xs.length) best = Math.max(best, xs[xs.length - 1]! - xs[0]! + 1);
  }
  return best;
}
const lastRowWith = (buf: PixelBuffer, colours: Set<number>, to: number) => {
  for (let y = to - 1; y >= 0; y--) if ([...Array(buf.width).keys()].some((x) => colours.has(buf.get(x, y)))) return y;
  return -1;
};

describe('the explorer’s hat and head', () => {
  it('has a brim at most 1.8 times the head’s width, in the menu and on the map', () => {
    const [portrait] = buildPortrait();
    expect(widest(portrait, HAT, 0, 12) / widest(portrait, HEAD, 9, 20)).toBeLessThanOrEqual(1.8);
    for (const f of [buildHero().idle.down[0]!, buildHero().idle.right[0]!]) expect(widest(f, HAT, 0, 6) / widest(f, HEAD, 5, 11)).toBeLessThanOrEqual(1.8);
  });

  it('keeps hat and head under 45% of the map sprite’s height', () => {
    const f = buildHero().idle.down[0]!;
    const chin = lastRowWith(f, SKIN, 12);
    expect((chin + 1) / HERO_H).toBeLessThanOrEqual(0.45);
  });
});
