/**
 * Export the art system to PNG sheets for review (no browser needed).
 *
 *   npm run art:export [outDir]
 *
 * Writes nodes-<world>.png, character.png and vignette-<world>.png.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PixelBuffer } from '../src/art/pixel';
import { png } from './lib/png';
import { buildVignetteScene } from '../src/art/preview/scene';
import { buildCharacter } from '../src/art/sprites/character';
import { buildNodeArt, NODE_STATES } from '../src/art/sprites/nodes';
import { NODE_KINDS } from '../src/art/sprites/structures';
import { THEME_IDS, THEMES } from '../src/art/themes';

const out = process.argv[2] ?? 'art-export';
mkdirSync(out, { recursive: true });

for (const id of THEME_IDS) {
  // Node sheet: rows = kinds, cols = states, 56px cells.
  const cell = 56;
  const sheet = new PixelBuffer(cell * NODE_STATES.length, cell * NODE_KINDS.length);
  sheet.rect(0, 0, sheet.width, sheet.height, '3');
  NODE_KINDS.forEach((kind, r) => {
    NODE_STATES.forEach((state, c) => {
      const art = buildNodeArt(kind, THEMES[id], state);
      const ox = c * cell + Math.floor((cell - art.size) / 2);
      const oy = r * cell + cell - art.size - 2;
      sheet.blit(art.frames[art.frames.length - 1]!, ox, oy);
      if (art.badge) sheet.blit(art.badge.frames[0]!, ox + art.badge.dx, oy + art.badge.dy);
    });
  });
  writeFileSync(join(out, `nodes-${id}.png`), png(sheet, 3));

  // Vignette (static, no shadows/clouds).
  const scene = buildVignetteScene(THEMES[id], 1000 + THEME_IDS.indexOf(id) * 77);
  const v = scene.raster.pixels.clone();
  for (const s of [...scene.sprites].sort((a, b) => a.z - b.z)) {
    v.blit(s.frames[0]!, s.x, s.y);
    if (s.node?.badge) v.blit(s.node.badge.frames[0]!, s.x + s.node.badge.dx, s.y + s.node.badge.dy);
  }
  writeFileSync(join(out, `vignette-${id}.png`), png(v, 3));
}

const hero = buildCharacter();
const frames = [
  ...hero.idle.down,
  ...hero.walk.down,
  ...hero.walk.up,
  ...hero.walk.right,
  ...hero.walk.left,
  ...hero.celebrate,
  ...hero.victory,
];
const strip = new PixelBuffer(frames.length * 18, 26);
strip.rect(0, 0, strip.width, strip.height, '4');
frames.forEach((f, i) => strip.blit(f, i * 18 + 1, 1));
writeFileSync(join(out, 'character.png'), png(strip, 6));

console.log(`Art exported to ${out}/`);
