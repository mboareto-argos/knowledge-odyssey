import { describe, expect, it } from 'vitest';

import { GUIDE } from '../../../content/opening';
import { PALETTE, RAMPS } from '../../palette';
import { CHRONICLER_H, CHRONICLER_LOOP, CHRONICLER_POSES, CHRONICLER_W, chronicler, chroniclerAt } from './chronicler';
import { GUIDE_ICON, GUIDE_ICONS, guideIcon, SOUND_ICONS, soundIcon } from './icons';
import { SOUND_DEFAULT, soundState } from '../../../audio/sound';
import { SCENE_H, SCENE_W } from './scenery';
import { TITLE_FRAMES, titleVista, worldLight } from './title';
import { coverScale } from '../../../app/opening/OpeningArt';

const v2 = new Set(Object.keys(RAMPS));
/** Every painted pixel is a colour of the game's v2 palette. */
const inPalette = (data: Uint8Array) => [...data].every((i) => i === 0 || v2.has(PALETTE[i]!.ramp));

describe('the title’s vista', () => {
  it('is 320 × 180, fully painted, in the palette', () => {
    const v = titleVista(0);
    expect([v.width, v.height]).toEqual([SCENE_W, SCENE_H]);
    expect(v.countSolid()).toBe(SCENE_W * SCENE_H);
    expect(inPalette(v.data)).toBe(true);
  });

  it('moves, and its loop wraps', () => {
    const seen = new Set<string>();
    for (let f = 0; f < TITLE_FRAMES; f += 4) seen.add(titleVista(f).data.join());
    expect(seen.size).toBeGreaterThan(8);
    expect(titleVista(TITLE_FRAMES).data).toEqual(titleVista(0).data);
  });

  it('lights each world in turn: every world peaks once in a loop, never two at their height together', () => {
    for (let w = 0; w < 6; w++) {
      const peak = Math.max(...Array.from({ length: TITLE_FRAMES }, (_, f) => worldLight(w, f)));
      expect(peak, `world ${w + 1}`).toBeGreaterThan(0.95);
    }
    for (let f = 0; f < TITLE_FRAMES; f++) expect(Array.from({ length: 6 }, (_, w) => worldLight(w, f)).filter((k) => k > 0.9).length).toBeLessThanOrEqual(1);
  });

  it('spans the screen at a whole scale', () => {
    expect(coverScale(1280)).toBe(4);
    expect(coverScale(1366)).toBe(5);
    expect(coverScale(375)).toBe(2);
    expect(coverScale(812)).toBe(3);
    expect(coverScale(200)).toBe(1);
  });
});

describe('the Chronicler', () => {
  it('has four poses, each 18 × 28, outlined, in the palette, and all different', () => {
    expect(CHRONICLER_POSES).toEqual(['stand', 'breathe', 'blink', 'page']);
    const looks = CHRONICLER_POSES.map((p) => chronicler(p));
    for (const c of looks) {
      expect([c.width, c.height]).toEqual([CHRONICLER_W, CHRONICLER_H]);
      expect(c.countSolid()).toBeGreaterThan(300);
      expect(inPalette(c.data)).toBe(true);
    }
    expect(new Set(looks.map((c) => c.data.join())).size).toBe(4);
  });

  it('his loop uses every pose and wraps', () => {
    expect(new Set(CHRONICLER_LOOP)).toEqual(new Set(CHRONICLER_POSES));
    expect(chroniclerAt(CHRONICLER_LOOP.length).data).toEqual(chroniclerAt(0).data);
    expect(chroniclerAt(-1).data).toEqual(chroniclerAt(CHRONICLER_LOOP.length - 1).data);
  });
});

describe('the guide’s icons', () => {
  it('one per page of the guide, 16 × 16, in the palette, all different', () => {
    expect(GUIDE_ICONS).toEqual(GUIDE.map((p) => p.id));
    const icons = GUIDE_ICONS.map(guideIcon);
    for (const i of icons) {
      expect([i.width, i.height]).toEqual([GUIDE_ICON, GUIDE_ICON]);
      expect(i.countSolid()).toBeGreaterThan(60);
      expect(inPalette(i.data)).toBe(true);
    }
    expect(new Set(icons.map((i) => i.data.join())).size).toBe(GUIDE_ICONS.length);
  });
});

describe('the sound button’s icons', () => {
  it('has one per state of the mute button, 16 × 16, in the palette, each different', () => {
    const states = [SOUND_DEFAULT, { ...SOUND_DEFAULT, music: false }, { ...SOUND_DEFAULT, muted: true }].map(soundState);
    expect(SOUND_ICONS).toEqual(states);
    const icons = SOUND_ICONS.map(soundIcon);
    for (const i of icons) {
      expect([i.width, i.height]).toEqual([GUIDE_ICON, GUIDE_ICON]);
      expect(i.countSolid()).toBeGreaterThan(40);
      expect(inPalette(i.data)).toBe(true);
    }
    expect(new Set(icons.map((i) => i.data.join())).size).toBe(SOUND_ICONS.length);
  });
});
