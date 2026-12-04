import { useId } from 'react';

import type { StudyKit } from '../../content/studyKits';
import { CopyButton } from './shared';
import type { Update, Visit } from './visit';

type Vocabulary = NonNullable<StudyKit['vocabulary']>;

/** A markdown table to start a personal glossary from, with the definitions written here so far. */
export function glossaryTemplate(terms: Vocabulary['terms'], drafts: Readonly<Record<string, string>>): string {
  const cell = (t: string) => t.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
  return ['| Term | My definition | Example sentence |', '| --- | --- | --- |', ...terms.map((t) => `| ${t.term} | ${cell(drafts[t.term] ?? '')} |  |`)].join('\n');
}

/** Word Cards on the Vocabulary Line: write your own definition first, then reveal the reference one. */
export function WordCards({ vocabulary, s, update }: { vocabulary: Vocabulary; s: Visit['cards']; update: Update<'cards'> }) {
  const id = useId();
  const terms = vocabulary.terms;
  const at = Math.min(s.at, terms.length - 1);
  const t = terms[at]!;
  const draft = s.drafts[t.term] ?? '';
  const shown = !!s.revealed[t.term];
  const written = terms.filter((x) => s.drafts[x.term]?.trim()).length;
  const move = (d: number) => update((c) => ({ ...c, at: (at + d + terms.length) % terms.length }));
  return (
    <section className="word-cards" aria-labelledby={`${id}-h`}>
      <h3 id={`${id}-h`}>
        Word cards · {at + 1}/{terms.length} · {written} written
      </h3>
      <div className="word-card">
        <b className="term" lang="en">
          {t.term}
        </b>
        <p className="small">
          <i>“{t.example}”</i>
        </p>
        <label className="small muted" htmlFor={`${id}-def`}>
          Your definition, in English, before you reveal
        </label>
        <textarea id={`${id}-def`} rows={2} value={draft} onChange={(e) => update((c) => ({ ...c, drafts: { ...c.drafts, [t.term]: e.target.value } }))} />
        {shown ? (
          <p className="small reveal">
            <b>Reference:</b> {t.definition}
          </p>
        ) : (
          <button type="button" className="ghost small-btn" onClick={() => update((c) => ({ ...c, revealed: { ...c.revealed, [t.term]: true } }))}>
            Reveal
          </button>
        )}
        <div className="form-row">
          <button type="button" className="ghost small-btn" onClick={() => move(-1)} aria-label="Previous card">
            ← Previous
          </button>
          <button type="button" className="ghost small-btn" onClick={() => move(1)} aria-label="Next card">
            Next →
          </button>
        </div>
      </div>
      <div className="form-row">
        <CopyButton text={glossaryTemplate(terms, s.drafts)} label="Copy glossary template" className="small-primary" />
      </div>
      <p className="muted small">A markdown table with Term, My definition and Example sentence, holding the definitions you wrote here. Keep it in your notes: the cards are not saved.</p>
      <p className="small">
        Check your definitions against{' '}
        <a href={vocabulary.reference.url} target="_blank" rel="noreferrer noopener">
          {vocabulary.reference.title} ↗
        </a>
      </p>
    </section>
  );
}
