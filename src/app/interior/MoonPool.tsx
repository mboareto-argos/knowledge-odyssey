import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { perplexity } from '../../domain/bigram';
import { moonPoolPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Pool = NonNullable<StudyKit['pool']>;
type Props = { pool: Pool; s: Visit['pool']; update: Update<'pool'> };

const count = (n: number) => n.toLocaleString('en-US');
/** A letter as the panel shows it, with the space named. */
const shown = (c: string) => (c === ' ' ? 'space' : c);

/**
 * The Moon Pool (ADR 0035, proposal §8.1): pretraining on a letter-pair
 * model — the next letter as its own label, and what more text changes. Every
 * number is made offline by scripts/well-data.ts; nothing is trained here, and
 * nothing is kept past the visit.
 */
export function MoonPool({ pool, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = pool.stations.find((x) => x.id === s.station) ?? pool.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => moonPoolPrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Moon Pool</h2>
      <ol className="loop-stations" aria-label="The Moon Pool, station by station">
        {pool.stations.map((x) => (
          <li key={x.id}>
            <button type="button" className={x.id === station.id ? 'on' : ''} aria-pressed={x.id === station.id} onClick={() => update((v) => ({ ...v, station: x.id }))}>
              {x.label}
            </button>
          </li>
        ))}
      </ol>
      <p className="station-text" aria-live="polite">
        <b>{station.label}:</b> {station.text}
      </p>
      <p className="muted small">{pool.text.toy}</p>
      {station.id === 'next' && <Next pool={pool} s={s} update={update} />}
      {station.id === 'depth' && <Depth pool={pool} s={s} update={update} />}
      <p className="small">
        Further reading:{' '}
        <a href={pool.reference.url} target="_blank" rel="noreferrer noopener">
          {pool.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Labels and losses with an AI tutor</summary>
        <p className="muted small">Suggested: ChatGPT, for small problems one step at a time. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: it is a place to try the idea, as often as you like.</p>
    </>
  );
}

function Next({ pool, s, update }: Props) {
  const d = pool.data;
  const x = d.next[s.letter] ?? d.next[0]!;
  const best = x.top[0]!;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">The letter before:</span>
        <Segmented label="The letter before" value={String(s.letter)} options={d.next.map((n, i) => [String(i), shown(n.after)] as const)} onChange={(i) => update((v) => ({ ...v, letter: Number(i), guess: null }))} />
      </div>
      <div className="form-row stacked">
        <span className="small">The well expects next:</span>
        <Segmented label="Your guess" value={s.guess ?? ''} options={x.options.map((o) => [o, shown(o)] as const)} onChange={(guess) => update((v) => ({ ...v, guess }))} />
      </div>
      {s.guess !== null && (
        <>
          <p className="small" aria-live="polite">
            <b className={s.guess === best.letter ? 'ok' : 'error'}>{s.guess === best.letter ? 'Right.' : 'Not this time.'}</b> After “{shown(x.after)}” the likeliest is “{shown(best.letter)}”, with probability {best.p.toFixed(3)}.
          </p>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">Next letter</th>
                  <th scope="col">Probability</th>
                  <th scope="col">Loss if it comes</th>
                </tr>
              </thead>
              <tbody>
                {x.top.map((t, i) => (
                  <tr key={t.letter} className={i === 0 ? 'on' : ''}>
                    <th scope="row">{shown(t.letter)}</th>
                    <td>{t.p.toFixed(3)}</td>
                    <td>{(-Math.log(t.p)).toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">{pool.text.next}</p>
        </>
      )}
    </>
  );
}

function Depth({ pool, s, update }: Props) {
  const { rows, steps } = pool.data.depth;
  const lowest = rows.reduce((b, r, i) => (r.train < rows[b]!.train ? i : b), 0);
  const known = s.well !== null;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Lowest loss on its own training text, by letters read:</span>
        <Segmented label="Your guess" value={known ? String(s.well) : ''} options={rows.map((r, i) => [String(i), count(r.letters)] as const)} onChange={(i) => update((v) => ({ ...v, well: Number(i) }))} />
      </div>
      {known && (
        <>
          <p className="small" aria-live="polite">
            <b className={s.well === lowest ? 'ok' : 'error'}>{s.well === lowest ? 'Right.' : 'Not this time.'}</b> The well of {count(rows[lowest]!.letters)} letters knows them best, {rows[lowest]!.train.toFixed(3)}, and does worst on new ones, {rows[lowest]!.held.toFixed(3)}. A blind guess costs ln 27 = {pool.data.uniform.toFixed(3)}.
          </p>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">Letters</th>
                  <th scope="col">Train</th>
                  <th scope="col">New text</th>
                  <th scope="col">Perplexity</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.letters}>
                    <th scope="row">{count(r.letters)}</th>
                    <td>{r.train.toFixed(3)}</td>
                    <td>{r.held.toFixed(3)}</td>
                    <td>{perplexity(r.held).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">{steps} steps each. Train: the loss on the letters it read. New text: the loss, and the perplexity, on Shakespeare it has not.</p>
          <p className="small">{pool.text.depth}</p>
          <p className="small">{pool.text.perplexity}</p>
        </>
      )}
    </>
  );
}
