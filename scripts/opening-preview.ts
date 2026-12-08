/**
 * Render the opening's art to one PNG for review (ADR 0030):
 *   npx tsx scripts/opening-preview.ts <out.png> [scale] [frame]
 * The title's vista, the prologue's six scenes (two columns, in order), the
 * Chronicler in his four poses and the guide's nine icons.
 */
import { writeFileSync } from 'node:fs';
import { PixelBuffer } from '../src/art/pixel';
import { R } from '../src/art/v2/kit';
import { chronicler, CHRONICLER_POSES } from '../src/art/v2/opening/chronicler';
import { GUIDE_ICONS, guideIcon } from '../src/art/v2/opening/icons';
import { PROLOGUE_SCENES, prologueScene, SCENE_H, SCENE_W } from '../src/art/v2/opening/prologue';
import { titleVista } from '../src/art/v2/opening/title';
import { png } from './lib/png';

const [out, scaleArg, frameArg] = process.argv.slice(2);
if (!out) throw new Error('usage: opening-preview.ts <out.png> [scale] [frame]');
const frame = Number(frameArg ?? 0);
const gap = 4;
const W = 2 * SCENE_W + 3 * gap;
const rows = 1 + Math.ceil(PROLOGUE_SCENES / 2);
const strip = 48;
const sheet = new PixelBuffer(W, rows * (SCENE_H + gap) + gap + strip).rect(0, 0, W, rows * (SCENE_H + gap) + gap + strip, R('ink', 1));
sheet.blit(titleVista(frame * 8), gap, gap);
for (let i = 0; i < PROLOGUE_SCENES; i++) sheet.blit(prologueScene(i, frame), gap + (i % 2) * (SCENE_W + gap), gap + (1 + Math.floor(i / 2)) * (SCENE_H + gap));
// The Chronicler, to the right of the vista, larger.
const keeperY = gap + 8;
CHRONICLER_POSES.forEach((p, i) => {
  const c = chronicler(p);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (c.isSolid(x, y)) sheet.rect(SCENE_W + 2 * gap + 8 + (i % 2) * 70 + x * 3, keeperY + Math.floor(i / 2) * 90 + y * 3, 3, 3, c.get(x, y));
});
// The guide's icons, in a row along the foot, at three times their size.
GUIDE_ICONS.forEach((id, i) => {
  const c = guideIcon(id);
  const oy = rows * (SCENE_H + gap) + gap - 8;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (c.isSolid(x, y)) sheet.rect(gap + 8 + i * 70 + x * 3, oy + y * 3, 3, 3, c.get(x, y));
});
writeFileSync(out, png(sheet, Number(scaleArg ?? 2)));
