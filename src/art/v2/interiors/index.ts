import type { Interior } from '../../../content/interiors';
import type { PixelBuffer } from '../../pixel';
import { buildCamp, guideFrames } from './camp';
import { buildCaravan, caravanMasterFrames } from './caravan';
import { buildCottage, cartographerFrames } from './cottage';
import { buildGrove, lamplighterFrames } from './grove';
import { buildGuardian, guardianBowedFrames, guardianFrames } from './guardian';
import { buildLibrary, NO_STATE, scholarFrames, type InteriorArt, type RoomState } from './library';
import { astronomerFrames, buildObservatory } from './observatory';
import { buildHollow, titanFrames, titanRestingFrames } from './hollow';
import { buildHut, wordWeaverFrames } from './hut';
import { buildScriptorium, masterScribeFrames } from './scriptorium';
import { buildShrine, shrinekeeperFrames } from './shrine';
import { buildTree, rootwardenFrames } from './tree';
import { buildTrial, owlArbiterFrames } from './trial';
import { buildStones, stoneReaderFrames } from './stones';
import { buildWell, wellKeeperFrames } from './well';
import { buildYard, yardMasterFrames } from './yard';

/** Art for interiors and their people, by the keys interiors.ts uses. */
const ROOMS: Readonly<Record<string, (d: Interior, s: RoomState) => InteriorArt>> = { library: buildLibrary, camp: buildCamp, observatory: buildObservatory, cottage: buildCottage, yard: buildYard, stones: buildStones, guardian: buildGuardian, grove: buildGrove, shrine: buildShrine, tree: buildTree, hut: buildHut, trial: buildTrial, well: buildWell, hollow: buildHollow, caravan: buildCaravan, scriptorium: buildScriptorium };
const PEOPLE: Readonly<Record<string, () => PixelBuffer[]>> = { scholar: scholarFrames, guide: guideFrames, astronomer: astronomerFrames, cartographer: cartographerFrames, yardMaster: yardMasterFrames, stoneReader: stoneReaderFrames, guardian: guardianFrames, guardianBowed: guardianBowedFrames, lamplighter: lamplighterFrames, shrinekeeper: shrinekeeperFrames, rootwarden: rootwardenFrames, wordWeaver: wordWeaverFrames, owlArbiter: owlArbiterFrames, wellKeeper: wellKeeperFrames, titan: titanFrames, titanResting: titanRestingFrames, caravanMaster: caravanMasterFrames, masterScribe: masterScribeFrames };

export const hasInteriorArt = (key: string) => key in ROOMS;
export const hasPersonArt = (key: string) => key in PEOPLE;

const rooms = new Map<string, InteriorArt>();
/** A room's art for a state of its place (the same art for every state of a room that ignores it), built once per state. */
export function interiorArt(d: Interior, s: RoomState = NO_STATE): InteriorArt {
  const key = `${d.place}|${s.done ? 1 : 0}|${s.glow.join('')}`;
  let a = rooms.get(key);
  if (!a) rooms.set(key, (a = ROOMS[d.art]!(d, s)));
  return a;
}

const people = new Map<string, PixelBuffer[]>();
export function personFrames(look: string): PixelBuffer[] {
  let f = people.get(look);
  if (!f) people.set(look, (f = PEOPLE[look]!()));
  return f;
}

export { NO_STATE };
export type { InteriorArt, RoomState };
