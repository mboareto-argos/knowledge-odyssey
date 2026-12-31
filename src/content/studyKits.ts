import { StudyKitSchema, type PlaceKit, type StudyKit } from './kits/schema';
import { PLACE_KIT as camp } from './kits/w1-camp';
import { PLACE_KIT as cottage } from './kits/w1-cottage';
import { PLACE_KIT as guardian } from './kits/w1-guardian';
import { PLACE_KIT as library } from './kits/w1-library';
import { PLACE_KIT as observatory } from './kits/w1-observatory';
import { PLACE_KIT as stones } from './kits/w1-stones';
import { PLACE_KIT as yard } from './kits/w1-yard';
import { PLACE_KIT as grove } from './kits/w2-camp';
import { PLACE_KIT as shrine } from './kits/w2-shrine';
import { PLACE_KIT as tree } from './kits/w2-tree';
import { PLACE_KIT as hut } from './kits/w2-hut';
import { PLACE_KIT as trial } from './kits/w2-trial';
import { PLACE_KIT as well } from './kits/w2-well';
import { PLACE_KIT as titan } from './kits/w2-hydra';
import { PLACE_KIT as caravan } from './kits/w3-camp';
import { PLACE_KIT as scriptorium } from './kits/w3-scriptorium';

/**
 * The study material of every place with an interior (ADR 0014). The schema
 * lives in kits/schema.ts, what several kits read in kits/shared.ts, and each
 * place's kit in a file of its own named by the place id: kits/w1-camp.ts and
 * so on. A new place adds its file and a line to PLACE_KITS.
 */
export * from './kits/schema';

/** Every place's kit, in journey order. */
export const PLACE_KITS: readonly PlaceKit[] = [camp, library, observatory, cottage, yard, stones, guardian, grove, shrine, tree, hut, trial, well, titan, caravan, scriptorium];

/** Study material by place id, each kit checked against the schema. Only places with an interior that uses it have entries. */
export const STUDY_KITS: Readonly<Record<string, StudyKit>> = Object.fromEntries(PLACE_KITS.map((p) => [p.place, StudyKitSchema.parse(p.kit)]));

export const studyKit = (place: string): StudyKit | undefined => STUDY_KITS[place];
