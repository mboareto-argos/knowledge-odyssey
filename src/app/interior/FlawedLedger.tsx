import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { Ledger } from '../../content/studyKits';
import { FLAWS, lineResult, type Flaw, type LineResult, type Mark } from '../../domain/ledger';
import { ledgerPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox } from './shared';
import type { Update, Visit } from './visit';

const RESULT: Record<LineResult, string> = { found: '✓ Found', 'wrong-type': '≈ Right line, another flaw', missed: '✗ Missed', 'false-alarm': '✗ Not a flaw', clear: '' };

/**
 * The Flawed Ledger (ADR 0022, proposal §8.2): three short evaluation reports
 * with flaws planted in some lines. The learner flags lines and names the
 * flaw; the reveal shows what was found and missed, and the score as
 * reported against the honest one, computed offline. Nothing is kept past
 * the visit.
 */
export function FlawedLedger({ ledger, s, update, journal }: { ledger: Ledger; s: Visit['ledger']; update: Update<'ledger'>; journal?: { label: string; go(): void } }) {
  const report = ledger.reports.find((r) => r.id === s.report) ?? ledger.reports[0]!;
  const marks = s.marks[report.id] ?? {};
  const revealed = !!s.revealed[report.id];
  const [ai, setAi] = useState<AssistantId>('claude');
  const prompt = useMemo(() => ledgerPrompt(), []);
  const flawLabel = (f: Flaw) => ledger.flaws.find((x) => x.id === f)!.label;

  const setMark = (i: number, m: Mark) => update((v) => ({ ...v, marks: { ...v.marks, [report.id]: { ...(v.marks[report.id] ?? {}), [i]: m } } }));
  const results = report.lines.map((l, i) => lineResult(l.flaw, marks[i] ?? null));
  const planted = report.lines.filter((l) => l.flaw).length;
  const found = results.filter((r) => r === 'found').length;
  const alarms = results.filter((r) => r === 'false-alarm').length;
  const flagged = Object.values(marks).filter(Boolean).length;

  return (
    <>
      <h2 id="ipanel-title">Flawed Ledger</h2>
      <ol className="loop-stations" aria-label="The reports">
        {ledger.reports.map((r) => (
          <li key={r.id}>
            <button type="button" className={r.id === report.id ? 'on' : ''} aria-pressed={r.id === report.id} onClick={() => update((v) => ({ ...v, report: r.id }))}>
              {r.title}
              {s.revealed[r.id] ? ' ✓' : ''}
            </button>
          </li>
        ))}
      </ol>
      <p className="station-text">{ledger.text.intro}</p>
      <p className="small">
        <b>{report.title}.</b> {report.setting}
      </p>

      <ol className="ledger-lines">
        {report.lines.map((l, i) => {
          const r = results[i]!;
          const m = marks[i] ?? null;
          return (
            <li key={i} className={revealed ? r : m ? 'flagged' : ''}>
              <p>{l.text}</p>
              <select aria-label={`Line ${i + 1}: your verdict`} value={m ?? ''} disabled={revealed} onChange={(e) => setMark(i, (e.target.value || null) as Mark)}>
                <option value="">Sound</option>
                <option value="suspect">Suspect — flaw not named yet</option>
                {FLAWS.map((f) => (
                  <option key={f} value={f}>
                    {flawLabel(f)}
                  </option>
                ))}
              </select>
              {revealed && r !== 'clear' && (
                <p className="small">
                  <b className={r === 'found' ? 'ok' : 'error'}>{RESULT[r]}</b>
                  {l.flaw && (
                    <>
                      {' '}
                      — {flawLabel(l.flaw)}: {ledger.flaws.find((x) => x.id === l.flaw)!.why}
                    </>
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {!revealed ? (
        <div className="form-row">
          <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, revealed: { ...v.revealed, [report.id]: true } }))}>
            Reveal the flaws
          </button>
          <span className="small muted">{flagged} line{flagged === 1 ? '' : 's'} flagged</span>
        </div>
      ) : (
        <div aria-live="polite">
          <p>
            Found <b>{found}</b> of {planted}
            {alarms ? `, with ${alarms} false alarm${alarms > 1 ? 's' : ''}` : ''}.
          </p>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col" />
                  <th scope="col">As reported</th>
                  <th scope="col">Honest</th>
                </tr>
              </thead>
              <tbody>
                {report.numbers.map((n) => (
                  <tr key={n.label}>
                    <th scope="row">
                      {n.label} <span className="muted">({n.better} is better)</span>
                    </th>
                    <td>{n.reported.toFixed(3)}</td>
                    <td className="error">{n.honest.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">{report.verdict}</p>
          <p className="small muted">{ledger.text.synthetic}</p>
          <div className="form-row">
            <button
              type="button"
              className="ghost"
              onClick={() =>
                update((v) => ({ ...v, marks: { ...v.marks, [report.id]: {} }, revealed: { ...v.revealed, [report.id]: false } }))
              }
            >
              Clear and try this report again
            </button>
          </div>
        </div>
      )}

      <p className="small">
        Further reading:{' '}
        <a href={ledger.reference.url} target="_blank" rel="noreferrer noopener">
          {ledger.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>A new report to critique, with an AI tutor</summary>
        <p className="muted small">Suggested: Claude, for a report that hides its flaws well. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: it is a place to practise the analyse criterion, as often as you like.</p>
    </>
  );
}
