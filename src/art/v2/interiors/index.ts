import type { Interior } from '../../../content/interiors';
import type { PixelBuffer } from '../../pixel';
import { buildCamp, guideFrames } from './camp';
import { buildLibrary, scholarFrames, type InteriorArt } from './library';

/** Art for interiors and their people, by the keys interiors.ts uses. */
const ROOMS: Readonly<Record<string, (d: Interior) => InteriorArt>> = { library: buildLibrary, camp: buildCamp };
const PEOPLE: Readonly<Record<string, () => PixelBuffer[]>> = { scholar: scholarFrames, guide: guideFrames };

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
