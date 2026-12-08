import { describe, expect, it } from 'vitest';

import { GEAR_SLOTS } from '../../content/items';
import { JOURNEY } from '../../content/journey';
import { ICON_SIZE } from './gear';
import { glyph, GLYPH_SIZE, hasGlyph, slotOutline } from './ui';

describe('menu glyphs', () => {
  it('share the item icons’ grid', () => expect(GLYPH_SIZE).toBe(ICON_SIZE));

  it('has a glyph for every skill group and every tab and stat', () => {
    for (const g of JOURNEY.groups) expect([g.id, hasGlyph(g.id)]).toEqual([g.id, true]);
    for (const name of ['character', 'pack', 'skills', 'guide', 'level', 'xp', 'places', 'worlds', 'items', 'mastery'] as const) {
      const b = glyph(name);
      expect([name, b.width, b.height]).toEqual([name, GLYPH_SIZE, GLYPH_SIZE]);
    }
  });

  it('has an outline for every empty gear slot', () => {
    for (const s of GEAR_SLOTS) expect([slotOutline(s).width, slotOutline(s).height]).toEqual([GLYPH_SIZE, GLYPH_SIZE]);
  });
});
