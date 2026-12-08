import { describe, expect, it } from 'vitest';

import { PROLOGUE } from '../../../content/opening';
import { PROLOGUE_SCENES, prologueScene, SCENE_FRAMES, SCENE_H, SCENE_W } from './prologue';

describe('the prologue’s scenes', () => {
  it('one per panel, 320 × 180, fully painted', () => {
    expect(PROLOGUE_SCENES).toBe(PROLOGUE.length);
    for (let i = 0; i < PROLOGUE_SCENES; i++) {
      const s = prologueScene(i, 0);
      expect([s.width, s.height]).toEqual([SCENE_W, SCENE_H]);
      expect(s.countSolid(), `scene ${i + 1} has holes`).toBe(SCENE_W * SCENE_H);
    }
  });

  it('each one moves: its loop has more than one distinct frame, and wraps', () => {
    for (let i = 0; i < PROLOGUE_SCENES; i++) {
      const seen = new Set<string>();
      for (let f = 0; f < SCENE_FRAMES; f++) seen.add(prologueScene(i, f).data.join());
      expect(seen.size, `scene ${i + 1}`).toBeGreaterThan(1);
      expect(prologueScene(i, SCENE_FRAMES).data).toEqual(prologueScene(i, 0).data);
    }
  });
});
