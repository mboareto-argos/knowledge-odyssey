import { describe, expect, it } from 'vitest';

import { cameraFor, coverage, NO_INSETS, scaleFor, toRoomPixels, widest } from './interiorCamera';

const ROOM = { width: 320, height: 208 };

/** The camera as the interior drew it before the HUD (interiorView.ts until ADR 0019). */
function before(room: typeof ROOM, cw: number, ch: number, pose: { x: number; y: number }) {
  return {
    x: room.width <= cw ? -Math.floor((cw - room.width) / 2) : Math.round(Math.min(room.width - cw, Math.max(0, pose.x - cw / 2))),
    y: room.height <= ch ? -Math.floor((ch - room.height) / 2) : Math.round(Math.min(room.height - ch, Math.max(0, pose.y - 20 - ch / 2))),
  };
}

describe('interior scale', () => {
  it('is the largest whole scale that fits, never below 2×', () => {
    expect(scaleFor(ROOM, { width: 1280, height: 800 })).toBe(3);
    expect(scaleFor(ROOM, { width: 812, height: 164 })).toBe(2);
    expect(scaleFor(ROOM, { width: 2000, height: 1300 })).toBe(6);
  });

  it('is taken from the free area, with the HUD but never a panel', () => {
    const stage = { width: 1280, height: 800 };
    const hud = { top: 70, right: 0, bottom: 64, left: 0 };
    expect(scaleFor(ROOM, stage, hud)).toBe(3); // 1280 × 666 still fits 3×
    expect(scaleFor(ROOM, { width: 1400, height: 900 }, NO_INSETS)).toBe(4);
    expect(scaleFor(ROOM, { width: 1400, height: 900 }, hud)).toBe(3);
    // A panel adds to the camera's insets only: the scale is called with the HUD's, so it stays.
    const panel = { top: 0, right: 420, bottom: 0, left: 0 };
    expect(scaleFor(ROOM, stage, hud)).toBe(scaleFor(ROOM, stage, widest(hud, NO_INSETS)));
    expect(widest(hud, panel)).toEqual({ top: 70, right: 420, bottom: 64, left: 0 });
  });
});

describe('interior camera', () => {
  it('with no insets, is exactly the camera the room always had', () => {
    const views = [
      [406, 82],
      [640, 400],
      [236, 59],
      [160, 400],
      [187, 406],
    ] as const;
    for (const [cw, ch] of views)
      for (const pose of [{ x: 0, y: 0 }, { x: 160, y: 188 }, { x: 40, y: 60 }, { x: 300, y: 200 }, { x: 161, y: 101 }])
        expect(cameraFor(ROOM, { width: cw, height: ch }, NO_INSETS, pose), `${cw}×${ch} at ${pose.x},${pose.y}`).toEqual(before(ROOM, cw, ch, pose));
  });

  it('centres a room that fits in the free area, between the insets', () => {
    // 1280 × 800 at 3×: 427 × 267 room pixels, a plate of 24 on top and a dock of 22 below.
    const cam = cameraFor(ROOM, { width: 427, height: 267 }, { top: 24, right: 0, bottom: 22, left: 0 }, { x: 0, y: 0 });
    expect(cam.x).toBe(-53);
    // The free area is 221 tall: the room sits 6 below the plate, 7 above the dock.
    expect(cam.y).toBe(-(24 + 6));
    expect(208 - cam.y).toBeLessThanOrEqual(267 - 22);
  });

  it('keeps the explorer in the middle of the free area, not of the canvas', () => {
    // 812 × 375 at 2×: 406 × 188, a plate of 30, a dock of 30, a panel of 170 at the right.
    const insets = { top: 30, right: 170, bottom: 30, left: 0 };
    const view = { width: 406, height: 188 };
    const pose = { x: 160, y: 120 };
    const cam = cameraFor(ROOM, view, insets, pose);
    const freeW = view.width - insets.left - insets.right;
    const freeH = view.height - insets.top - insets.bottom;
    expect(pose.x - cam.x).toBeCloseTo(insets.left + freeW / 2, 0);
    expect(pose.y - 20 - cam.y).toBeCloseTo(insets.top + freeH / 2, 0);
  });

  it('lets every corner of the room reach the free area, so nothing stays under the HUD', () => {
    const insets = { top: 30, right: 170, bottom: 30, left: 12 };
    const view = { width: 406, height: 188 };
    const corners = [
      { x: 0, y: 0 },
      { x: 320, y: 0 },
      { x: 0, y: 208 },
      { x: 320, y: 208 },
    ];
    for (const c of corners) {
      const cam = cameraFor(ROOM, view, insets, { x: c.x, y: c.y + 20 });
      const sx = c.x - cam.x;
      const sy = c.y - cam.y;
      expect(sx, `x of ${c.x},${c.y}`).toBeGreaterThanOrEqual(insets.left);
      expect(sx).toBeLessThanOrEqual(view.width - insets.right);
      expect(sy, `y of ${c.x},${c.y}`).toBeGreaterThanOrEqual(insets.top);
      expect(sy).toBeLessThanOrEqual(view.height - insets.bottom);
    }
  });

  it('the doormat stays above the dock when the explorer walks out', () => {
    const insets = { top: 30, right: 0, bottom: 30, left: 0 };
    const cam = cameraFor(ROOM, { width: 406, height: 188 }, insets, { x: 160, y: 200 });
    expect(208 - cam.y).toBeLessThanOrEqual(188 - 30);
  });
});

describe('what the HUD covers', () => {
  const stage = { left: 0, top: 0, right: 812, bottom: 375 };
  it('a plate and a corner cover the top, a dock the bottom, a side sheet the right', () => {
    const plate = { left: 12, top: 12, right: 260, bottom: 64 };
    const corner = { left: 700, top: 12, right: 800, bottom: 52 };
    const dock = { left: 216, top: 307, right: 596, bottom: 363 };
    const sheet = { left: 439, top: 0, right: 812, bottom: 375 };
    expect(coverage(stage, [plate, corner, dock])).toEqual({ top: 64, right: 0, bottom: 68, left: 0 });
    expect(coverage(stage, [sheet])).toEqual({ top: 0, right: 373, bottom: 0, left: 0 });
  });

  it('a sheet from the bottom covers the bottom; something off the stage covers nothing', () => {
    const tall = { left: 0, top: 0, right: 375, bottom: 812 };
    expect(coverage(tall, [{ left: 0, top: 390, right: 375, bottom: 750 }])).toEqual({ top: 0, right: 0, bottom: 422, left: 0 });
    expect(coverage(tall, [{ left: 400, top: 0, right: 500, bottom: 40 }])).toEqual(NO_INSETS);
  });

  it('turns stage pixels into room pixels, rounding up', () => {
    expect(toRoomPixels({ top: 64, right: 373, bottom: 68, left: 0 }, 2)).toEqual({ top: 32, right: 187, bottom: 34, left: 0 });
    expect(toRoomPixels({ top: 65, right: 0, bottom: 0, left: 1 }, 3)).toEqual({ top: 22, right: 0, bottom: 0, left: 1 });
  });
});
