import { clamp, crisp, type Camera, type Size } from './camera';
import type { Pt } from './pathGraph';

/**
 * Focusing a chosen place: the detail panel opens on the side of the screen
 * away from the place, and the camera zooms in and centres the place in the
 * part of the view the panel leaves free. Pure, so it is testable.
 */
export type PanelSide = 'left' | 'right' | 'top' | 'bottom';

/** View area covered by overlays on each side, in CSS px. */
export interface Insets {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export const NO_INSETS: Insets = { left: 0, right: 0, top: 0, bottom: 0 };

/** CSS px per scene px when a place is chosen (never zooms out). */
export const FOCUS_ZOOM = 4;

/**
 * Where the panel opens for a place at view point `p`: the other half of the
 * screen. Side panels on wide screens, top or bottom sheets on narrow ones.
 */
export function panelSide(p: Pt, view: Size, narrow: boolean): PanelSide {
  if (narrow) return p.y > view.height / 2 ? 'top' : 'bottom';
  return p.x > view.width / 2 ? 'left' : 'right';
}

/** The camera that shows scene point `p` zoomed in, centred in the area the insets leave free. */
export function focusCamera(cam: Camera, scene: Size, view: Size, p: Pt, insets: Insets, dpr = 1, zoom = FOCUS_ZOOM): Camera {
  const z = crisp(Math.max(cam.zoom, zoom), dpr);
  const freeW = Math.max(1, view.width - insets.left - insets.right);
  const freeH = Math.max(1, view.height - insets.top - insets.bottom);
  const cx = insets.left + freeW / 2;
  const cy = insets.top + freeH / 2;
  return clamp({ zoom: z, x: p.x - (cx - view.width / 2) / z, y: p.y - (cy - view.height / 2) / z }, scene, view);
}
