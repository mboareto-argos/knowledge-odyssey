import { describe, expect, it } from 'vitest';

import { PALETTE, RAMPS, isEmissive, rampIdx, rampLength, rampNameOf, shiftIndex } from '../palette';
import { bakeScene } from './compose';
import { buildOverworld, WORLDS } from './overworld';
import type { RegionScene } from './region';
import { buildHero, HERO_H, HERO_W } from './hero';
import { REGIONS } from './regions';

describe('v2 palette ramps', () => {
  it('maps every ramp step to its own colour', () => {
    for (const [name, colors] of Object.entries(RAMPS)) {
      expect(rampLength(name)).toBe(colors.length);
      colors.forEach((hex, step) => {
        const i = rampIdx(name, step);
        expect(rampNameOf(i)).toBe(name);
        expect(PALETTE[i]!.hex.toLowerCase()).toBe(hex.toLowerCase());
      });
    }
  });

  it('shifts along a ramp and clamps at its ends', () => {
    const top = rampLength('grass') - 1;
    expect(shiftIndex(rampIdx('grass', 3), 2)).toBe(rampIdx('grass', 5));
    expect(shiftIndex(rampIdx('grass', 1), -5)).toBe(rampIdx('grass', 0));
    expect(shiftIndex(rampIdx('grass', top), 3)).toBe(rampIdx('grass', top));
  });

  it('marks only bright molten, neon and gold steps as emissive', () => {
    expect(isEmissive(rampIdx('molten', 4))).toBe(true);
    expect(isEmissive(rampIdx('molten', 1))).toBe(false);
    expect(isEmissive(rampIdx('grass', 7))).toBe(false);
  });
});

const BUILDERS: Record<string, () => RegionScene> = { overworld: buildOverworld, ...REGIONS };

describe.each(Object.entries(BUILDERS))('%s scene', (_, build) => {
  const scene = build();

  it('is deterministic', () => {
    const a = bakeScene(scene.ground.pixels, scene.objects);
    const b = bakeScene(build().ground.pixels, build().objects);
    expect(Buffer.from(a.data).equals(Buffer.from(b.data))).toBe(true);
  });

  it('keeps nodes, route and objects inside the map', () => {
    const { width, height } = scene.ground;
    for (const n of scene.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThan(width);
      expect(n.y).toBeGreaterThanOrEqual(0);
      expect(n.y).toBeLessThan(height);
    }
    for (const p of scene.route) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThan(width);
    }
    for (const o of scene.objects) {
      expect(o.x + o.sprite.width).toBeGreaterThan(0);
      expect(o.x).toBeLessThan(width);
    }
  });

  it('has unique node ids', () => {
    const ids = scene.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('overworld', () => {
  it('shows all six worlds', () => {
    expect(WORLDS).toHaveLength(6);
    expect(buildOverworld().worlds).toHaveLength(6);
  });

  it('has a region map for every world', () => {
    expect(Object.keys(REGIONS).sort()).toEqual(WORLDS.map((w) => w.id).sort());
  });

  it('gives each region its own boss and checkpoint, and all six node kinds', () => {
    for (const build of Object.values(REGIONS)) {
      const scene = build();
      expect(new Set(scene.nodes.map((n) => n.kind))).toEqual(new Set(['checkpoint', 'main', 'side', 'challenge', 'discovery', 'boss']));
      expect(scene.nodes.filter((n) => n.kind === 'boss')).toHaveLength(1);
      expect(scene.nodes.filter((n) => n.kind === 'checkpoint')).toHaveLength(1);
    }
  });
});

describe('hero v2', () => {
  it('has every facing and pose at one size', () => {
    const h = buildHero();
    const frames = [...Object.values(h.idle).flat(), ...Object.values(h.walk).flat(), ...h.celebrate, ...h.victory];
    expect(frames.length).toBeGreaterThan(20);
    for (const f of frames) {
      expect(f.width).toBe(HERO_W);
      expect(f.height).toBe(HERO_H);
      expect(f.countSolid()).toBeGreaterThan(200);
    }
  });
});
