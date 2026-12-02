import type { RegionScene } from '../src/art/v2/region';
/**
 * Export v2 region maps to PNG for review.
 *   npx tsx scripts/export-v2.ts <outDir> [scale]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REGIONS } from '../src/art/v2/regions';
import { buildOverworld } from '../src/art/v2/overworld';
import { renderRegionStill } from '../src/art/v2/renderRegion';
import { pngRGBA } from './lib/png';

const out = process.argv[2] ?? 'art-export';
const scale = Number(process.argv[3] ?? 2);
const only = process.argv[4];
mkdirSync(out, { recursive: true });

const builders: Record<string, () => RegionScene> = { overworld: buildOverworld, ...REGIONS };
for (const [id, build] of Object.entries(builders)) {
  if (only && only !== id) continue;
  const t = performance.now();
  const scene = build();
  const rgba = renderRegionStill(scene);
  writeFileSync(join(out, `region-${id}.png`), pngRGBA(rgba, scene.ground.width, scene.ground.height, scale));
  const crop = process.argv[5]?.split(',').map(Number);
  if (crop && crop.length === 4) {
    const [cx, cy, cw, ch] = crop as [number, number, number, number];
    const sub = new Uint8ClampedArray(cw * ch * 4);
    for (let y = 0; y < ch; y++) sub.set(rgba.subarray(((cy + y) * scene.ground.width + cx) * 4, ((cy + y) * scene.ground.width + cx + cw) * 4), y * cw * 4);
    writeFileSync(join(out, `region-${id}-crop.png`), pngRGBA(sub, cw, ch, 4));
  }
  console.log(`${id}: ${(performance.now() - t).toFixed(0)} ms`);
}
