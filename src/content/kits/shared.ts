import type { ActivityKind } from '../balance';
import type { Source } from './schema';

/**
 * What more than one place's kit reads: a sign from each World 01 place (its
 * evidence or a check), the skill levels a prerequisite may stand on, the
 * camp's six measurements and the licence most datasets carry.
 */

// ─── Signs from each place ─────────────────────────────────────────────────

export const camp = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-camp', activity });
export const campCheck = (check: string): Source => ({ kind: 'check', node: 'w1-camp', check });
export const library = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-library', activity });
export const libraryCheck = (check: string): Source => ({ kind: 'check', node: 'w1-library', check });
export const observatory = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-observatory', activity });
export const observatoryCheck = (check: string): Source => ({ kind: 'check', node: 'w1-observatory', check });
export const cottage = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-cottage', activity });
export const cottageCheck = (check: string): Source => ({ kind: 'check', node: 'w1-cottage', check });
export const yard = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-yard', activity });
export const yardCheck = (check: string): Source => ({ kind: 'check', node: 'w1-yard', check });
export const groveCheck = (check: string): Source => ({ kind: 'check', node: 'w2-camp', check });
export const shrineCheck = (check: string): Source => ({ kind: 'check', node: 'w2-shrine', check });
export const treeCheck = (check: string): Source => ({ kind: 'check', node: 'w2-tree', check });
export const hutCheck = (check: string): Source => ({ kind: 'check', node: 'w2-hut', check });
export const trialCheck = (check: string): Source => ({ kind: 'check', node: 'w2-trial', check });
export const caravanCheck = (check: string): Source => ({ kind: 'check', node: 'w3-camp', check });
/** Evidence from a World 02 place, by its room's short name. */
export const w2Evidence = (room: 'shrine' | 'tree' | 'hut' | 'trial', activity: ActivityKind): Source => ({ kind: 'evidence', node: `w2-${room}`, activity });
/** The Guardian defeated: World 01 is behind the learner (ADR 0027). */
export const guardianDefeated: Source = { kind: 'evidence', node: 'w1-guardian', activity: 'bossPassed' };
/** The Titan defeated: World 02 is behind the learner (ADR 0037). */
export const titanDefeated: Source = { kind: 'evidence', node: 'w2-hydra', activity: 'bossPassed' };
/** A check the Titan's list reads, by its room's short name. */
export const w2At = (room: 'shrine' | 'tree' | 'hut' | 'trial', check: string) => ({ node: `w2-${room}`, check });
/** A check the Guardian's list reads, by its room's short name. */
export const at = (room: 'library' | 'observatory' | 'cottage' | 'yard', check: string) => ({ node: `w1-${room}`, check });

// ─── Skill levels ──────────────────────────────────────────────────────────

export const LA_BRONZE = { skill: 'linear-algebra', level: 'bronze' } as const;
export const LA_SILVER = { skill: 'linear-algebra', level: 'silver' } as const;
export const LA_GOLD = { skill: 'linear-algebra', level: 'gold' } as const;
export const CALC_BRONZE = { skill: 'calculus', level: 'bronze' } as const;
export const CALC_SILVER = { skill: 'calculus', level: 'silver' } as const;
export const CALC_GOLD = { skill: 'calculus', level: 'gold' } as const;
export const PROB_BRONZE = { skill: 'probability', level: 'bronze' } as const;
export const PROB_SILVER = { skill: 'probability', level: 'silver' } as const;
export const PROB_GOLD = { skill: 'probability', level: 'gold' } as const;
export const ML_BRONZE = { skill: 'machine-learning', level: 'bronze' } as const;
export const ML_SILVER = { skill: 'machine-learning', level: 'silver' } as const;
export const ML_GOLD = { skill: 'machine-learning', level: 'gold' } as const;
export const SPEAKING_BRONZE = { skill: 'speaking', level: 'bronze' } as const;
export const NN_BRONZE = { skill: 'neural-networks', level: 'bronze' } as const;
export const NN_SILVER = { skill: 'neural-networks', level: 'silver' } as const;
export const BP_SILVER = { skill: 'backpropagation', level: 'silver' } as const;
export const EMB_SILVER = { skill: 'embeddings', level: 'silver' } as const;
export const TF_SILVER = { skill: 'transformers', level: 'silver' } as const;
export const READING_BRONZE = { skill: 'technical-reading', level: 'bronze' } as const;

// ─── Shared data ───────────────────────────────────────────────────────────

/** The camp's six measurements: the Learning Loop's data, and the Observatory's again (shared, never copied). */
export const CAMP_DATA = { x: [10, 20, 30, 40, 50, 60], y: [36, 49, 66, 79, 96, 109], b: 20 };
export const CC_BY = 'CC BY 4.0';
