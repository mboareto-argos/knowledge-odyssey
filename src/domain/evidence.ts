import type { ActivityKind } from '../content/balance';
import type { QuestNode } from '../content/schema';

/**
 * Evidence in parts (ADR 0020, option A of docs/proposals/w1-yard-adaptive.md
 * §9.1). Evidence stays one string in the journal; an activity whose checks
 * name parts records it with one fixed header per part, so each check can
 * read its own part. Nothing here touches the save.
 */

/** The header line that opens a part. */
export const partHeader = (part: string): string => `## ${part}`;

/** The parts an activity's evidence is recorded in, in check order (empty when it has none). */
export function partsOf(n: QuestNode, activity: ActivityKind): string[] {
  return (n.checks ?? []).filter((c) => c.activity === activity && c.part).map((c) => c.part!);
}

/** One evidence string from the parts' texts, each under its header, in order. */
export function joinParts(parts: readonly string[], texts: Readonly<Record<string, string>>): string {
  return parts.map((p) => `${partHeader(p)}\n\n${(texts[p] ?? '').trim()}`).join('\n\n');
}

/** An empty template with every header, to copy into a README. */
export const partsTemplate = (parts: readonly string[]): string => parts.map((p) => `${partHeader(p)}\n\n`).join('').trimEnd() + '\n';

/**
 * The text of each part, by part, read from the headers; a part whose header
 * is missing is left out, and text before the first header belongs to no
 * part. Null when the evidence has none of the headers at all: evidence
 * recorded before the parts.
 */
export function evidenceParts(text: string, parts: readonly string[]): Record<string, string> | null {
  const byHeader = new Map(parts.map((p) => [partHeader(p), p]));
  const out: Record<string, string[]> = {};
  let current: string | null = null;
  let found = false;
  for (const line of text.split(/\r?\n/)) {
    const part = byHeader.get(line.trim());
    if (part !== undefined) {
      found = true;
      current = part;
      out[part] ??= [];
      continue;
    }
    if (current) out[current]!.push(line);
  }
  if (!found) return null;
  return Object.fromEntries(Object.entries(out).map(([p, lines]) => [p, lines.join('\n').trim()]));
}
