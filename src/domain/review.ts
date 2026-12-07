import type { Journey } from '../content/schema';
import type { Embers } from '../content/studyKits';
import type { Ledger } from './journal';
import { checkState, STATE_RANK, type GuardianState } from './readiness';

type Card = Embers['cards'][number];

export interface ReviewCard {
  readonly card: Card;
  /** Where the card's check stands: the learner's own mark, or evidence without one. */
  readonly state: GuardianState;
  /** The place that taught it, and its room's point to go back to. */
  readonly place: string;
}

/**
 * The Embers' order (ADR 0027, proposal §8.3): from the weakest check to the
 * strongest by the learner's own marks — no evidence yet, Not yet, Recorded
 * not marked, Meets, Strong — with the world's order (the cards' order)
 * breaking a tie. A card from an optional place (a discovery) comes only
 * when that place has evidence: it was never asked of everyone.
 */
export function reviewOrder(j: Journey, l: Ledger, embers: Embers): ReviewCard[] {
  return embers.cards
    .flatMap((card, i) => {
      const n = j.nodes.find((x) => x.id === card.node);
      if (!n) return [];
      if (n.kind === 'discovery' && !Object.keys(l.records[card.node]?.activities ?? {}).length) return [];
      return [{ card, state: checkState(j, l, card.node, card.check), place: n.title, i }];
    })
    .sort((a, b) => STATE_RANK[a.state] - STATE_RANK[b.state] || a.i - b.i)
    .map(({ card, state, place }) => ({ card, state, place }));
}
