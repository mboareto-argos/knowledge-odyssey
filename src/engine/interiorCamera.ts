/**
 * Scale and camera for an interior, with room for a HUD over the room
 * (docs/proposals/interior-hud.md §3.4). Pure, so the tests check the same
 * numbers the canvas uses.
 *
 * An inset is how much of the stage something drawn over it hides, from each
 * edge. With no insets, the scale and camera are the ones the room always had.
 */
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Pixel art never shrinks below 2×. */
export const MIN_SCALE = 2;

/**
 * The largest whole scale that shows the room in the free area: the stage
 * less the HUD's insets. A panel's insets are left out on purpose, so opening
 * one never changes the zoom.
 */
export function scaleFor(room: Size, stage: Size, hud: Insets = NO_INSETS): number {
  const w = Math.max(1, stage.width - hud.left - hud.right);
  const h = Math.max(1, stage.height - hud.top - hud.bottom);
  return Math.max(MIN_SCALE, Math.floor(Math.min(w / room.width, h / room.height)));
}

/** The larger inset on each side. */
export const widest = (a: Insets, b: Insets): Insets => ({
  top: Math.max(a.top, b.top),
  right: Math.max(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom),
  left: Math.max(a.left, b.left),
});

/** Insets in stage pixels, in room pixels at a scale (rounded up, so nothing hides under an edge). */
export const toRoomPixels = (i: Insets, scale: number): Insets => ({
  top: Math.ceil(i.top / scale),
  right: Math.ceil(i.right / scale),
  bottom: Math.ceil(i.bottom / scale),
  left: Math.ceil(i.left / scale),
});

/**
 * One axis of the camera: the room's size, what the canvas shows, the insets
 * at the start and end, and the spot to keep in view. The room is centred in
 * the free part if it fits; otherwise the spot is, and the room may slide past
 * its own edge by up to an inset, so every corner can reach the free part.
 */
function axis(size: number, view: number, start: number, end: number, focus: number): number {
  const free = view - start - end;
  // `+ 0` turns −0 into 0.
  if (size <= free) return 0 - (start + Math.floor((free - size) / 2)) + 0;
  return Math.round(Math.min(size - view + end, Math.max(-start, focus - start - free / 2))) + 0;
}

/**
 * The camera's top-left corner in room pixels. `view` is what the canvas
 * shows, in room pixels; `insets` too. The explorer is kept a little below
 * the middle (their head, not their feet).
 */
export function cameraFor(room: Size, view: Size, insets: Insets, pose: { x: number; y: number }): { x: number; y: number } {
  return {
    x: axis(room.width, view.width, insets.left, insets.right, pose.x),
    y: axis(room.height, view.height, insets.top, insets.bottom, pose.y - 20),
  };
}

/**
 * How much of the stage each overlay hides. An overlay that spans most of the
 * stage's width covers the top or the bottom (whichever edge it is nearer);
 * one that spans most of its height, the left or the right; a small one, like
 * a plate in a corner, covers the top or the bottom it sits at.
 */
export function coverage(stage: DOMRectLike, overlays: readonly DOMRectLike[]): Insets {
  let top = 0;
  let right = 0;
  let bottom = 0;
  let left = 0;
  const sw = stage.right - stage.left;
  const sh = stage.bottom - stage.top;
  for (const r of overlays) {
    const w = Math.min(r.right, stage.right) - Math.max(r.left, stage.left);
    const h = Math.min(r.bottom, stage.bottom) - Math.max(r.top, stage.top);
    if (w <= 0 || h <= 0) continue;
    if (h >= 0.6 * sh && w < 0.6 * sw) {
      if (r.left - stage.left < stage.right - r.right) left = Math.max(left, r.right - stage.left);
      else right = Math.max(right, stage.right - r.left);
    } else if (r.top - stage.top < stage.bottom - r.bottom) top = Math.max(top, r.bottom - stage.top);
    else bottom = Math.max(bottom, stage.bottom - r.top);
  }
  return { top, right, bottom, left };
}

export interface DOMRectLike {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
