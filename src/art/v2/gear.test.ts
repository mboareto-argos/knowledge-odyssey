import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../../content/journey';
import { hasIcon, hasWornLook, heroWearing, ICON_SIZE, itemIcon } from './gear';
import { buildHero, HERO_H, HERO_W } from './hero';

const differs = (a: { data: Uint8Array }, b: { data: Uint8Array }) => a.data.some((v, i) => v !== b.data[i]);

describe('item art', () => {
  it('has an icon for every item and worn art for every piece of gear', () => {
    for (const it of JOURNEY.items) {
      expect([it.id, hasIcon(it.look)]).toEqual([it.id, true]);
      const icon = itemIcon(it.look);
      expect([icon.width, icon.height]).toEqual([ICON_SIZE, ICON_SIZE]);
      expect(differs(icon, itemIcon(it.look, false))).toBe(true);
      if (it.kind === 'gear') expect([it.id, hasWornLook(it.look)]).toEqual([it.id, true]);
    }
  });

  it('shows each piece of gear on the explorer, in every pose, at the same size', () => {
    const plain = buildHero();
    for (const it of JOURNEY.items.filter((i) => i.kind === 'gear')) {
      const worn = heroWearing([it.look]);
      for (const pose of ['down', 'right'] as const) {
        const f = worn.idle[pose][0]!;
        expect([f.width, f.height]).toEqual([HERO_W, HERO_H]);
        expect([it.id, pose, differs(f, plain.idle[pose][0]!)]).toEqual([it.id, pose, true]);
      }
    }
    // Gear in different slots combines.
    const both = heroWearing(['thermal-coat', 'star-visor']).idle.down[0]!;
    expect(differs(both, heroWearing(['thermal-coat']).idle.down[0]!)).toBe(true);
    expect(heroWearing(['star-visor', 'thermal-coat'])).toBe(heroWearing(['thermal-coat', 'star-visor']));
  });
});
