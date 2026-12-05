/**
 * Render an interior to PNG for review, as the game composes it: the lit
 * room, its props (lit the same way, in depth order) and its people.
 *   npx tsx scripts/interior-preview.ts <place> <out.png> [scale] [frame]
 *   npx tsx scripts/interior-preview.ts <place> <out.png> [scale] people
 * `frame` picks every animated prop's frame (default 0); `people` instead
 * writes each person's distinct poses side by side. After them, `done` draws
 * the place as done and `glow=01212` sets the room's glow levels (ADR 0022).
 */
import { writeFileSync } from 'node:fs';
import { gradeSprite, lightScene } from '../src/art/v2/compose';
import { interiorArt, personFrames } from '../src/art/v2/interiors';
import { PixelBuffer } from '../src/art/pixel';
import { interiorOf } from '../src/content/interiors';
import { png, pngRGBA } from './lib/png';

const [place, out, scaleArg, mode, ...rest] = process.argv.slice(2);
const d = interiorOf(place ?? '');
if (!d || !out) throw new Error('usage: interior-preview.ts <place> <out.png> [scale] [frame|people] [done] [glow=…]');
const scale = Number(scaleArg ?? 3);
const glow = rest.find((a) => a.startsWith('glow='));
const art = interiorArt(d, { done: rest.includes('done'), glow: glow ? [...glow.slice(5)].map(Number) : [] });
const lookOf = (n: (typeof d.npcs)[number]) => art.looks?.[n.id] ?? n.look;

if (mode === 'people') {
  const poses: PixelBuffer[] = [];
  const seen = new Set<string>();
  for (const n of d.npcs)
    for (const f of personFrames(lookOf(n))) {
      // Compare the frames as drawn, before grading: a dark room grades every copy anew.
      const key = f.data.join();
      if (!seen.has(key)) poses.push(gradeSprite(f, art.grade.ambient));
      seen.add(key);
    }
  const cell = Math.max(...poses.map((p) => p.width)) + 4;
  const sheet = new PixelBuffer(poses.length * cell + 4, Math.max(...poses.map((p) => p.height)) + 4);
  poses.forEach((p, i) => sheet.blit(p, 4 + i * cell, 2));
  writeFileSync(out, png(sheet, scale * 3));
} else {
  const k = Number(mode ?? 0);
  const rgba = lightScene(art.base, art.lights, art.grade);
  const put = (src: Uint8ClampedArray, mask: Uint8ClampedArray, w: number, h: number, ox: number, oy: number) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (!mask[i + 3]) continue;
        const X = ox + x;
        const Y = oy + y;
        if (X < 0 || Y < 0 || X >= d.width || Y >= d.height) continue;
        rgba.set(src.subarray(i, i + 3), (Y * d.width + X) * 4);
      }
  };
  const sprites: { y: number; draw: () => void }[] = art.props.map((q) => ({
    y: q.baseY,
    draw: () => {
      const buf = q.frames ? q.frames[k % q.frames.length]! : q.buf;
      const lit = lightScene(buf, art.lights.map((l) => ({ ...l, x: l.x - q.x, y: l.y - q.y })), art.grade);
      put(lit, buf.toRGBA(), buf.width, buf.height, q.x, q.y);
    },
  }));
  for (const n of d.npcs)
    sprites.push({
      y: n.at.y,
      draw: () => {
        const f = gradeSprite(personFrames(lookOf(n))[0]!, art.grade.ambient);
        const c = f.toRGBA();
        put(c, c, f.width, f.height, Math.round(n.at.x - f.width / 2), Math.round(n.at.y - f.height + 1));
      },
    });
  sprites.sort((a, b) => a.y - b.y).forEach((s) => s.draw());
  writeFileSync(out, pngRGBA(rgba, d.width, d.height, scale));
}
console.log(`wrote ${out}`);
