/**
 * Map camera: which scene point sits at the centre of the view, and how many
 * CSS pixels one scene pixel takes. Pure functions, so pan, zoom and pinch are
 * testable without a browser.
 *
 * The minimum zoom keeps pixel art legible: on a phone the map is panned, not
 * shrunk until it is unreadable (see the Etapa 3 brief).
 */
export interface Camera {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Smallest scale at which the art stays readable, in CSS px per scene px. */
export const LEGIBLE_ZOOM = 1.5;
export const MAX_ZOOM = 6;

/** Zoom range for a scene in a view: never below legible, never below "fills the view". */
export function zoomRange(scene: Size, view: Size): [number, number] {
  const cover = Math.max(view.width / scene.width, view.height / scene.height);
  const min = Math.max(LEGIBLE_ZOOM, Math.min(cover, MAX_ZOOM));
  return [min, Math.max(min, MAX_ZOOM)];
}

/** Keep the zoom in range and the view over the scene. */
export function clamp(c: Camera, scene: Size, view: Size): Camera {
  const [lo, hi] = zoomRange(scene, view);
  const zoom = Math.min(hi, Math.max(lo, c.zoom));
  const axis = (v: number, sceneLen: number, viewLen: number) => {
    const half = viewLen / zoom / 2;
    return sceneLen <= half * 2 ? sceneLen / 2 : Math.min(sceneLen - half, Math.max(half, v));
  };
  return { x: axis(c.x, scene.width, view.width), y: axis(c.y, scene.height, view.height), zoom };
}

/** View-space (CSS px) point → scene point. */
export function toScene(c: Camera, view: Size, px: number, py: number): { x: number; y: number } {
  return { x: c.x + (px - view.width / 2) / c.zoom, y: c.y + (py - view.height / 2) / c.zoom };
}

/** Scene point → view-space (CSS px) point. */
export function toView(c: Camera, view: Size, x: number, y: number): { x: number; y: number } {
  return { x: (x - c.x) * c.zoom + view.width / 2, y: (y - c.y) * c.zoom + view.height / 2 };
}

/** Drag the map by a view-space delta. */
export function panBy(c: Camera, dx: number, dy: number): Camera {
  return { ...c, x: c.x - dx / c.zoom, y: c.y - dy / c.zoom };
}

/** Zoom to `zoom` keeping the scene point under view point (px, py) fixed. */
export function zoomAt(c: Camera, view: Size, zoom: number, px: number, py: number): Camera {
  const anchor = toScene(c, view, px, py);
  return { zoom, x: anchor.x - (px - view.width / 2) / zoom, y: anchor.y - (py - view.height / 2) / zoom };
}

/** Round the zoom so one scene pixel covers a whole number of device pixels (crisp art). */
export function crisp(zoom: number, dpr: number): number {
  return Math.max(1, Math.round(zoom * dpr)) / dpr;
}

/** Next crisp zoom step in or out. */
export function step(zoom: number, dpr: number, dir: 1 | -1): number {
  const device = Math.round(zoom * dpr);
  const next = dir > 0 ? Math.max(device + 1, Math.round(device * 1.25)) : Math.min(device - 1, Math.round(device / 1.25));
  return Math.max(1, next) / dpr;
}

/** Default camera for a scene: legible, centred on `focus`. */
export function framing(scene: Size, view: Size, focus: { x: number; y: number }, dpr: number): Camera {
  const [lo] = zoomRange(scene, view);
  const fit = Math.min(view.width / scene.width, view.height / scene.height);
  const zoom = crisp(Math.max(lo, Math.min(fit * 1.6, 3)), dpr);
  return clamp({ x: focus.x, y: focus.y, zoom: Math.max(zoom, lo) }, scene, view);
}
