import { mapTourLines, roomTourLines } from '../../content/opening';
import { interiorOf, type Interior, type PointKind } from '../../content/interiors';
import type { Journey } from '../../content/schema';

/**
 * The tours' steps (ADR 0030): the line, and what the bubble points at — the
 * first visible match among alternatives of HUD elements (a box around all
 * of an alternative's elements), a place on the map, or nothing (centred).
 */
export type TourTarget = { readonly css: readonly (readonly string[])[] } | { readonly place: string };

export interface TourStep {
  readonly text: string;
  readonly target: TourTarget | null;
  /** Points of the room to light in its bar while the step shows. */
  readonly lit?: readonly PointKind[];
}

export function mapTour(j: Journey, bossNeeds: number): TourStep[] {
  const first = j.worlds[0]!;
  const camp = j.nodes.find((n) => n.world === first.id && n.kind === 'checkpoint')!;
  const lines = mapTourLines({ places: j.nodes.length, worlds: j.worlds.length, bossNeeds, camp: `the ${interiorOf(camp.id)?.name ?? 'first camp'}` });
  const targets: (TourTarget | null)[] = [
    { css: [['.hud .brand', '.hud .lvl', '.hud .xpbox'], ['.hud-plate']] },
    { css: [['.hud .journey', '.hud .next-boss']] },
    { place: camp.id },
    { css: [['button[title="Character, inventory and skills"]']] },
    { css: [['.save-btn']] },
    null,
  ];
  return lines.map((text, i) => ({ text, target: targets[i]! }));
}

export function roomTour(def: Interior): TourStep[] {
  const label = (k: PointKind) => def.points.find((p) => p.kind === k)?.label;
  const lines = roomTourLines({ mentor: label('mentor') ?? 'the mentor', resources: label('resources'), lesson: label('lesson'), practice: label('practice'), kit: label('kit') });
  return [
    { text: lines[0]!, target: { css: [['.interior-dock button[data-kind="mentor"]']] } },
    { text: lines[1]!, target: { css: [['.interior-dock']] }, lit: ['resources', 'lesson', 'practice', 'kit'] },
    { text: lines[2]!, target: null },
  ];
}
