import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import type { PourPoint } from '../../domain/bigram';
import { silverCupPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Cup = NonNullable<StudyKit['cup']>;
type Props = { cup: Cup; s: Visit['cup']; update: Update<'cup'> };

const count = (n: number) => n.toLocaleString('en-US');
/** The point where a curve is lowest on the new text: where one would stop. */
const lowest = (points: readonly PourPoint[]) => points.reduce((b, p) => (p.fresh < b.fresh ? p : b));

/**
 * The Silver Cup (ADR 0035, proposal §8.2): fine-tuning on a letter-pair
 * model — against a fresh start, with cups of several sizes, and what it does
 * to the old text. Every number is made offline by scripts/well-data.ts;
 * nothing is trained here, and nothing is kept past the visit.
 */
export function SilverCup({ cup, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = cup.stations.find((x) => x.id === s.station) ?? cup.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => silverCupPrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Silver Cup</h2>
      <ol className="loop-stations" aria-label="The Silver Cup, station by station">
        {cup.stations.map((x) => (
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
      {station.id === 'pour' && <Pour cup={cup} s={s} update={update} />}
      {station.id === 'size' && <Size cup={cup} s={s} update={update} />}
      {station.id === 'forget' && <Forget cup={cup} s={s} update={update} />}
      <p className="small">
        Further reading:{' '}
        <a href={cup.reference.url} target="_blank" rel="noreferrer noopener">
          {cup.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Fine-tuning cases with an AI tutor</summary>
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

interface Line {
  readonly kind: 'tuned' | 'scratch' | 'old';
  readonly ys: readonly number[];
}
const [PW, PH] = [320, 150];
const PAD = { l: 34, r: 10, t: 10, b: 28 };

/** Losses against steps. The steps grow about threefold, so they are spaced evenly; `range` holds the frame still while a curve is drawn. */
function Losses({ steps, lines, range, label }: { steps: readonly number[]; lines: readonly Line[]; range: readonly number[]; label: string }) {
  const [lo, hi] = [Math.min(...range), Math.max(...range)];
  const X = (i: number) => PAD.l + (i / (steps.length - 1)) * (PW - PAD.l - PAD.r);
  const Y = (y: number) => PAD.t + ((hi - y) / (hi - lo)) * (PH - PAD.t - PAD.b);
  return (
    <svg className="loop-plot" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={label}>
      <line className="axis" x1={PAD.l} y1={PH - PAD.b + 4} x2={PW - PAD.r} y2={PH - PAD.b + 4} />
      {steps.map((x, i) => (
        <text key={x} className="tick" x={X(i)} y={PH - PAD.b + 15} textAnchor="middle">
          {x}
        </text>
      ))}
      <text className="tick" x={PW / 2} y={PH - 3} textAnchor="middle">
        steps
      </text>
      {[lo, hi].map((y) => (
        <text key={y} className="tick" x={PAD.l - 5} y={Y(y) + 3} textAnchor="end">
          {y.toFixed(2)}
        </text>
      ))}
      {lines.map((l) => (
        <g key={l.kind}>
          <polyline className={`water ${l.kind}`} points={l.ys.map((y, i) => `${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')} />
          <circle className="path-dot" cx={X(l.ys.length - 1)} cy={Y(l.ys.at(-1)!)} r={2.5} />
        </g>
      ))}
    </svg>
  );
}

const all = (lines: readonly (readonly PourPoint[])[], key: 'fresh' | 'old') => lines.flatMap((l) => l.map((p) => p[key]));

function Pour({ cup, s, update }: Props) {
  // The cup of five thousand letters: large enough to teach something, small enough to run out.
  const c = cup.data.cups.at(-2)!;
  const n = Math.min(s.poured, c.tuned.length);
  const done = n === c.tuned.length;
  return (
    <>
      <Losses
        steps={c.tuned.map((p) => p.step)}
        lines={[
          { kind: 'tuned', ys: c.tuned.slice(0, n).map((p) => p.fresh) },
          { kind: 'scratch', ys: c.scratch.slice(0, n).map((p) => p.fresh) },
        ]}
        range={all([c.tuned, c.scratch], 'fresh')}
        label={`Loss on new pages of Alice after ${c.tuned[n - 1]!.step} steps: ${c.tuned[n - 1]!.fresh.toFixed(3)} from the trained table, ${c.scratch[n - 1]!.fresh.toFixed(3)} from an empty one`}
      />
      <p className="muted small">Loss on pages of Alice neither has read. Solid: the trained table. Dashed: a fresh start.</p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Steps</th>
              <th scope="col">Trained</th>
              <th scope="col">Fresh start</th>
            </tr>
          </thead>
          <tbody>
            {c.tuned.slice(0, n).map((p, i) => (
              <tr key={p.step} className={i === n - 1 ? 'on' : ''}>
                <th scope="row">{p.step}</th>
                <td>{p.fresh.toFixed(3)}</td>
                <td>{c.scratch[i]!.fresh.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!done ? (
        <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, poured: v.poured + 1 }))}>
          Pour on, to step {c.tuned[n]!.step}
        </button>
      ) : (
        <>
          <p className="small" aria-live="polite">
            The trained table was best at step {lowest(c.tuned).step}, and rose from there. {cup.text.pour}
          </p>
          <button type="button" className="ghost" onClick={() => update((v) => ({ ...v, poured: 1 }))}>
            Empty the cup and start again
          </button>
        </>
      )}
    </>
  );
}

function Size({ cup, s, update }: Props) {
  const { cups } = cup.data;
  const c = cups[s.size] ?? cups[0]!;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Letters of Alice in the cup:</span>
        <Segmented label="Cup" value={String(s.size)} options={cups.map((x, i) => [String(i), count(x.letters)] as const)} onChange={(i) => update((v) => ({ ...v, size: Number(i) }))} />
      </div>
      <Losses
        steps={c.tuned.map((p) => p.step)}
        lines={[
          { kind: 'tuned', ys: c.tuned.map((p) => p.fresh) },
          { kind: 'scratch', ys: c.scratch.map((p) => p.fresh) },
        ]}
        range={all(cups.flatMap((x) => [x.tuned, x.scratch]), 'fresh')}
        label={`Loss on new pages of Alice with ${count(c.letters)} letters, from the trained table and from a fresh start, over ${c.tuned.at(-1)!.step} steps`}
      />
      <p className="muted small">Loss on pages of Alice neither has read. Solid: the trained table. Dashed: a fresh start.</p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Cup</th>
              <th scope="col">Trained, at best</th>
              <th scope="col">Fresh, at best</th>
            </tr>
          </thead>
          <tbody>
            {cups.map((x, i) => {
              const [t, f] = [lowest(x.tuned), lowest(x.scratch)];
              return (
                <tr key={x.letters} className={i === s.size ? 'on' : ''}>
                  <th scope="row">{count(x.letters)}</th>
                  <td>
                    {t.fresh.toFixed(3)} (step {t.step})
                  </td>
                  <td>
                    {f.fresh.toFixed(3)} (step {f.step})
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small">{cup.text.size}</p>
    </>
  );
}

function Forget({ cup, s, update }: Props) {
  const c = cup.data.cups.at(-1)!;
  const [first, last] = [c.tuned[0]!, c.tuned.at(-1)!];
  const { rows, steps } = cup.data.mixed;
  const mix = rows[s.share] ?? rows[0]!;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">The loss that rises:</span>
        <Segmented
          label="Your guess"
          value={s.guess ?? ''}
          options={[
            ['fresh', 'Alice'],
            ['old', 'Shakespeare'],
            ['neither', 'Neither'],
          ]}
          onChange={(guess) => update((v) => ({ ...v, guess: guess as 'fresh' | 'old' | 'neither' }))}
        />
      </div>
      {s.guess !== null && (
        <>
          <p className="small" aria-live="polite">
            <b className={s.guess === 'old' ? 'ok' : 'error'}>{s.guess === 'old' ? 'Right.' : 'Not this time.'}</b> Over {last.step} steps, Alice falls from {first.fresh.toFixed(3)} to {last.fresh.toFixed(3)}, and Shakespeare rises from {first.old.toFixed(3)} to {last.old.toFixed(3)}.
          </p>
          <Losses
            steps={c.tuned.map((p) => p.step)}
            lines={[
              { kind: 'tuned', ys: c.tuned.map((p) => p.fresh) },
              { kind: 'old', ys: c.tuned.map((p) => p.old) },
            ]}
            range={[...all([c.tuned], 'fresh'), ...all([c.tuned], 'old')]}
            label="Two losses while Alice is poured in: the one on Alice falls, the one on Shakespeare rises"
          />
          <p className="muted small">Solid: the loss on new pages of Alice. Dotted: on Shakespeare it has not read.</p>
          <p className="small">{cup.text.forget}</p>
          <div className="form-row stacked">
            <span className="small">Old text in every step:</span>
            <Segmented label="Old text" value={String(s.share)} options={rows.map((r, i) => [String(i), r.share === 0 ? 'None' : `${r.share * 100}%`] as const)} onChange={(i) => update((v) => ({ ...v, share: Number(i) }))} />
          </div>
          <p className="small" aria-live="polite">
            After {steps} steps: Alice <b>{mix.fresh.toFixed(3)}</b>, Shakespeare <b>{mix.old.toFixed(3)}</b>.
          </p>
          <p className="small">{cup.text.mix}</p>
        </>
      )}
    </>
  );
}
