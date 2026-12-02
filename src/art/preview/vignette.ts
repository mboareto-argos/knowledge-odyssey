import type { PixelBuffer } from '../pixel';
import { draw, pixelCanvas, shadow, toCanvas } from '../render';
import { buildCharacter, CHAR_H, CHAR_W, type Facing } from '../sprites/character';
import { GLINT, paintCloud, SPARKLE } from '../sprites/props';
import type { WorldTheme } from '../themes';
import { buildVignetteScene, VIGNETTE_PATH as PATH, type SceneSprite } from './scene';

/**
 * Draws a vignette scene the way the overworld engine will compose the real
 * map: terrain → water glints → shadows → y-sorted sprites → sky.
 */
export interface Vignette {
  readonly canvas: HTMLCanvasElement;
  tick(timeMs: number): void;
}

const OPPOSITE: Record<Facing, Facing> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function createVignette(theme: WorldTheme, seed: number, scale: number): Vignette {
  const scene = buildVignetteScene(theme, seed);
  const { width: W, height: H } = scene;
  const terrain = toCanvas(scene.raster.pixels);
  const { canvas, ctx } = pixelCanvas(W, H, scale);

  const hero = buildCharacter();
  const cloud = toCanvas(paintCloud(seed % 3));
  const pathLen = PATH.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - PATH[i]!.x, p.y - PATH[i]!.y), 0);

  function heroAt(dist: number): { x: number; y: number; facing: Facing } {
    let d = dist;
    for (let i = 0; i < PATH.length - 1; i++) {
      const a = PATH[i]!;
      const b = PATH[i + 1]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= len) {
        const t = d / len;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const facing: Facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
        return { x: a.x + dx * t, y: a.y + dy * t, facing };
      }
      d -= len;
    }
    const last = PATH[PATH.length - 1]!;
    return { x: last.x, y: last.y, facing: 'down' };
  }

  function heroSprite(t: number): SceneSprite {
    // Walks the path, celebrates, walks back, idles.
    const speed = 0.026; // px per ms
    const leg = pathLen / speed;
    const tt = t % (leg * 2 + 2400);
    let pos: { x: number; y: number; facing: Facing };
    let frame: PixelBuffer;
    if (tt < leg) {
      pos = heroAt(tt * speed);
      frame = hero.walk[pos.facing][Math.floor(tt / 130) % 4]!;
    } else if (tt < leg + 1200) {
      pos = heroAt(pathLen);
      frame = hero.celebrate[Math.floor((tt - leg) / 200) % 4]!;
    } else if (tt < leg * 2 + 1200) {
      const p = heroAt(Math.max(0, pathLen - (tt - leg - 1200) * speed));
      pos = { ...p, facing: OPPOSITE[p.facing] };
      frame = hero.walk[pos.facing][Math.floor(tt / 130) % 4]!;
    } else {
      pos = heroAt(0);
      frame = hero.idle.down[Math.floor(tt / 500) % 2]!;
    }
    return { frames: [frame], x: pos.x - CHAR_W / 2, y: pos.y - CHAR_H + 2, z: pos.y + 2, shadow: [5, 1.5] };
  }

  function tick(time: number) {
    ctx.drawImage(terrain, 0, 0);

    for (const g of scene.glints) {
      const f = Math.floor((time + g.phase) / 220) % 8;
      if (f < GLINT.length) draw(ctx, GLINT[f]!, g.x, g.y);
    }

    const all = [...scene.sprites, heroSprite(time)].sort((a, b) => a.z - b.z);
    for (const s of all) {
      const w = s.frames[0]!.width;
      if (s.shadow) shadow(ctx, s.x + w / 2, s.z - 1, s.shadow[0], s.shadow[1]);
      draw(ctx, s.frames[Math.floor(time / 160) % s.frames.length]!, s.x, s.y);
      const badge = s.node?.badge;
      if (badge) {
        const bob = badge.bob ? Math.round(Math.sin(time / 260) * 1.5) : 0;
        draw(ctx, badge.frames[Math.floor(time / 450) % badge.frames.length]!, s.x + badge.dx, s.y + badge.dy + bob);
      }
      if (s.node?.shimmer) {
        for (let i = 0; i < 3; i++) {
          const ph = (time / 140 + i * 5) % 12;
          if (ph < 3) {
            const sx = s.x + 4 + ((i * 11 + Math.floor(time / 1680)) % (s.node.size - 8));
            const sy = s.y + 6 + ((i * 7) % (s.node.size - 12));
            draw(ctx, SPARKLE[Math.floor(ph)]!, sx, sy);
          }
        }
      }
    }

    // A cloud drifting high above, with its shadow on the ground.
    const cx = ((time / 60) % (W + 120)) - 80;
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.filter = 'brightness(0)';
    ctx.drawImage(cloud, Math.round(cx + 22), H - 70);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(cloud, Math.round(cx), H - 150);
    ctx.restore();
  }

  return { canvas, tick };
}
