/**
 * The app's icons (ADR 0026): the explorer from the game, on the night of the
 * theme in a gold frame, drawn from the game's own sprite and palette.
 *
 *   npx tsx scripts/pwa-icons.ts            write public/icons/*.png
 *   npx tsx scripts/pwa-icons.ts --check    fail if they are not what this writes
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PixelBuffer } from '../src/art/pixel';
import { heroV2 } from '../src/art/v2/region';
import { png, unpacked } from './lib/png';

/** The theme's ink (#0b0912), the page background and the manifest's colours. */
const NIGHT: [number, number, number] = [11, 9, 18];

function upscale(b: PixelBuffer, k: number): PixelBuffer {
  const out = new PixelBuffer(b.width * k, b.height * k);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.set(x, y, b.get(Math.floor(x / k), Math.floor(y / k)));
  return out;
}

/**
 * The explorer standing, centred on a square of `size` pixels. With `frame`, a
 * gold border with clipped corners; without it (maskable), only the figure,
 * small enough for the circle any platform may cut.
 */
function icon(size: number, heroScale: number, frame: boolean): PixelBuffer {
  const b = new PixelBuffer(size, size);
  if (frame) {
    const t = Math.max(1, Math.round(size / 32));
    for (let i = 0; i < t; i++) {
      const o = t + i;
      const n = size - 2 * o;
      b.rect(o + 1, o, n - 2, 1, 'Y').rect(o + 1, size - 1 - o, n - 2, 1, 'Y').rect(o, o + 1, 1, n - 2, 'Y').rect(size - 1 - o, o + 1, 1, n - 2, 'Y');
    }
  }
  const hero = upscale(heroV2().idle.down[0]!, heroScale);
  b.blit(hero, Math.floor((size - hero.width) / 2), Math.floor((size - hero.height) / 2) + (frame ? 0 : 1));
  return b;
}

const ICONS: { file: string; canvas: PixelBuffer; scale: number }[] = [
  { file: 'icon-192.png', canvas: icon(32, 1, true), scale: 6 },
  { file: 'icon-512.png', canvas: icon(32, 1, true), scale: 16 },
  { file: 'icon-maskable-512.png', canvas: icon(128, 3, false), scale: 4 },
  { file: 'apple-touch-icon.png', canvas: icon(36, 1, true), scale: 5 },
  { file: 'favicon-64.png', canvas: icon(32, 1, true), scale: 2 },
];

const dir = fileURLToPath(new URL('../public/icons/', import.meta.url));
mkdirSync(dir, { recursive: true });
const check = process.argv.includes('--check');
let stale = false;
for (const { file, canvas, scale } of ICONS) {
  const bytes = png(canvas, scale, NIGHT);
  if (check) {
    let now: Buffer | null = null;
    try {
      now = readFileSync(dir + file);
    } catch {
      // Missing counts as out of date.
    }
    // Compare what the images show, not their compressed bytes (see unpacked).
    if (!now || !unpacked(now).equals(unpacked(bytes))) {
      console.error(`public/icons/${file} is out of date: run npx tsx scripts/pwa-icons.ts`);
      stale = true;
    }
  } else writeFileSync(dir + file, bytes);
}
if (check && stale) process.exit(1);
console.log(check ? 'Icons are up to date.' : `Wrote ${ICONS.length} icons to public/icons/`);
