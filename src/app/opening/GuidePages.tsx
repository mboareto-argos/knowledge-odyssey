import { useState } from 'react';

import type { GuideIconId } from '../../art/v2/opening/icons';
import { GUIDE } from '../../content/opening';
import { GuideIcon } from './OpeningArt';

/**
 * How the journey works (ADR 0030): nine short pages, one at a time, picked
 * from a row of their titles. Shared by the title and the player menu's Guide tab.
 */
export function GuidePages({ initial = 0 }: { initial?: number }) {
  const [at, setAt] = useState(initial);
  const page = GUIDE[at]!;
  return (
    <div className="guide">
      <nav className="guide-index" aria-label="Guide pages">
        {GUIDE.map((p, i) => (
          <button key={p.id} type="button" className={i === at ? 'on' : ''} aria-current={i === at ? 'page' : undefined} onClick={() => setAt(i)}>
            <GuideIcon id={p.id as GuideIconId} scale={1} />
            {p.title}
          </button>
        ))}
      </nav>
      <section className="guide-page" aria-labelledby={`guide-${page.id}`}>
        <h3 id={`guide-${page.id}`}>
          <GuideIcon id={page.id as GuideIconId} scale={2} />
          {page.title}
        </h3>
        <ul>
          {page.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <div className="guide-turn">
          <button type="button" className="ghost" onClick={() => setAt(at - 1)} disabled={at === 0}>
            ← {GUIDE[at - 1]?.title ?? 'Previous'}
          </button>
          <span className="guide-count">
            {at + 1} / {GUIDE.length}
          </span>
          <button type="button" className="ghost" onClick={() => setAt(at + 1)} disabled={at === GUIDE.length - 1}>
            {GUIDE[at + 1]?.title ?? 'Next'} →
          </button>
        </div>
      </section>
    </div>
  );
}
