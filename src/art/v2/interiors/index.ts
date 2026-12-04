import type { Interior } from '../../../content/interiors';
import type { PixelBuffer } from '../../pixel';
import { buildCamp, guideFrames } from './camp';
import { buildCottage, cartographerFrames } from './cottage';
import { buildLibrary, scholarFrames, type InteriorArt } from './library';
import { astronomerFrames, buildObservatory } from './observatory';
import { buildStones, stoneReaderFrames } from './stones';
import { buildYard, yardMasterFrames } from './yard';

/** Art for interiors and their people, by the keys interiors.ts uses. */
const ROOMS: Readonly<Record<string, (d: Interior) => InteriorArt>> = { library: buildLibrary, camp: buildCamp, observatory: buildObservatory, cottage: buildCottage, yard: buildYard, stones: buildStones };
const PEOPLE: Readonly<Record<string, () => PixelBuffer[]>> = { scholar: scholarFrames, guide: guideFrames, astronomer: astronomerFrames, cartographer: cartographerFrames, yardMaster: yardMasterFrames, stoneReader: stoneReaderFrames };

export const hasInteriorArt = (key: string) => key in ROOMS;
export const hasPersonArt = (key: string) => key in PEOPLE;

const rooms = new Map<Interior, InteriorArt>();
export function interiorArt(d: Interior): InteriorArt {
  let a = rooms.get(d);
  if (!a) rooms.set(d, (a = ROOMS[d.art]!(d)));
  return a;
}

const people = new Map<string, PixelBuffer[]>();
export function personFrames(look: string): PixelBuffer[] {
  let f = people.get(look);
  if (!f) people.set(look, (f = PEOPLE[look]!()));
  return f;
}

export type { InteriorArt };
