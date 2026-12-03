import { describe, expect, it } from 'vitest';

import { toView } from './camera';
import { FOCUS_ZOOM, focusCamera, NO_INSETS, panelSide } from './focus';

const view = { width: 1000, height: 700 };
const scene = { width: 1200, height: 900 };

describe('focusing a chosen place', () => {
  it('opens the panel on the other half of the screen', () => {
    expect(panelSide({ x: 800, y: 300 }, view, false)).toBe('left');
    expect(panelSide({ x: 200, y: 300 }, view, false)).toBe('right');
    expect(panelSide({ x: 200, y: 600 }, view, true)).toBe('top');
    expect(panelSide({ x: 200, y: 100 }, view, true)).toBe('bottom');
  });

  it('zooms in and centres the place in the area the panel leaves free', () => {
    const cam = { x: 600, y: 450, zoom: 2 };
    const place = { x: 600, y: 450 };
    const right = { ...NO_INSETS, right: 400 };
    const c = focusCamera(cam, scene, view, place, right);
    expect(c.zoom).toBe(FOCUS_ZOOM);
    const v = toView(c, view, place.x, place.y);
    expect(v.x).toBeCloseTo(300); // centre of the free 600 px on the left
    expect(v.y).toBeCloseTo(350);
    const top = focusCamera(cam, scene, view, place, { ...NO_INSETS, top: 300 });
    expect(toView(top, view, place.x, place.y).y).toBeCloseTo(500); // centre of the free 400 px below
  });

  it('never zooms out and stays over the scene at its edges', () => {
    const c = focusCamera({ x: 600, y: 450, zoom: 5 }, scene, view, { x: 2, y: 2 }, NO_INSETS);
    expect(c.zoom).toBe(5);
    expect(c.x).toBeGreaterThanOrEqual(view.width / 5 / 2);
    expect(c.y).toBeGreaterThanOrEqual(view.height / 5 / 2);
    // Clamped at the edge, the place is still on screen.
    const v = toView(c, view, 2, 2);
    expect(v.x).toBeGreaterThanOrEqual(0);
    expect(v.y).toBeGreaterThanOrEqual(0);
  });
});
