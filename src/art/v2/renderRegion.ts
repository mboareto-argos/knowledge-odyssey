import { PixelBuffer } from '../pixel';
import { bakeScene, lightScene } from './compose';
import { BADGES, type RegionScene } from './region';

/**
 * Static render of a region (first animation frame, hero at a route point):
 * used for PNG export and as the live view's base layer.
 */
export function bakeRegion(scene: RegionScene, opts: { animated?: boolean } = {}): PixelBuffer {
  const objects = [...scene.objects];
  if (opts.animated !== false) {
    for (const a of scene.animated) objects.push({ sprite: a.frames[0]!, x: a.x, y: a.y, baseY: a.baseY, shadow: false });
  }
  return bakeScene(scene.ground.pixels, objects);
}

export function drawBadges(buf: PixelBuffer, scene: RegionScene, frame = 0): void {
  for (const n of scene.nodes) {
    const frames = BADGES[n.state];
    const b = frames[frame % frames.length]!;
    buf.blit(b, Math.round(n.x - b.width / 2), Math.round(n.y - b.height - 3));
  }
}

export function renderRegionStill(scene: RegionScene, heroAt = scene.id === 'overworld' ? 0 : 0.38): Uint8ClampedArray {
  const buf = bakeRegion(scene);
  const r = scene.route;
  const p = r[Math.floor((r.length - 1) * heroAt)]!;
  const hero = scene.hero.idle.down[0]!;
  buf.blit(hero, Math.round(p.x - hero.width / 2), Math.round(p.y - hero.height + 2));
  drawBadges(buf, scene);
  const clouds = (scene as { clouds?: { sprite: PixelBuffer; x: number; y: number }[] }).clouds;
  for (const c of clouds ?? []) buf.blit(c.sprite, c.x, c.y);
  return lightScene(buf, scene.lights, scene.grade);
}
