import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import { VERDICTS, type Duels } from '../../content/studyKits';
import { outcomeOf, type DuelVariant, type Outcome } from '../../domain/duels';
import { duelPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Duel = Duels['duels'][number];
type Side = { readonly name: string; readonly run: DuelVariant };
type Props = { s: Visit['duels']; update: Update<'duels'> };

const f3 = (v: number): string => v.toFixed(3);
const mean = (xs: readonly number[]): number => xs.reduce((t, x) => t + x, 0) / xs.length;
const VERDICT_LABEL = { supported: 'Supported', 'not supported': 'Not supported', contradicted: 'Contradicted' } as const;

/**
 * The Duelling Heads (ADR 0036, proposal §8.2): two architectures trained
 * offline on one budget. The learner predicts, then compares three seeds of
 * each, then judges what the result proves — the step a small experiment
 * most often gets wrong. Nothing is trained here, and nothing is kept past
 * the visit.
 */
export function DuellingHeads({ duels, s, update, journal }: Props & { duels: Duels; journal?: { label: string; go(): void } }) {
  const duel = duels.duels.find((d) => d.id === s.duel) ?? duels.duels[0]!;
  const [ai, setAi] = useState<AssistantId>('claude');
  const prompt = useMemo(() => duelPrompt(), []);
  const { about } = duels.data;
  const reference = duel.reference ?? duels.reference;
  return (
    <>
      <h2 id="ipanel-title">Duelling Heads</h2>
      <ol className="loop-stations" aria-label="The duels">
        {duels.duels.map((d) => (
          <li key={d.id}>
            <button type="button" className={d.id === duel.id ? 'on' : ''} aria-pressed={d.id === duel.id} onClick={() => update((v) => ({ ...v, duel: d.id }))}>
              {d.label}
            </button>
          </li>
        ))}
      </ol>
      <p className="station-text">{duels.intro}</p>
      <Fight key={duel.id} duel={duel} duels={duels} s={s} update={update} />
      <p className="muted small">
        Every model reads the same tiny Shakespeare with the same split: {about.steps.toLocaleString('en-US')} steps of {about.batch} windows of {about.context} characters, seeds {about.seeds.join(', ')}. Trained once, offline, with PyTorch {about.torch}.
      </p>
      <p className="small">
        Further reading:{' '}
        <a href={reference.url} target="_blank" rel="noreferrer noopener">
          {reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Design a fair duel with an AI tutor</summary>
        <p className="muted small">Suggested: Claude, for questions about a design. The prompt works in any of the three.</p>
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

function Fight({ duel, duels, s, update }: Props & { duel: Duel; duels: Duels }) {
  const guess = s.guess[duel.id];
  const round = duel.rounds[s.round[duel.id] ?? 0] ?? duel.rounds[0]!;
  const side = (x: { name: string; variant: string }): Side => ({ name: x.name, run: duels.data.variants[x.variant]! });
  // The guess is about the first round; the others show what another condition does to it.
  const first = duel.rounds[0]!;
  const [a, b] = [side(round.a), side(round.b)];
  const truth = outcomeOf(side(first.a).run, side(first.b).run);
  const options: readonly (readonly [Outcome, string])[] = [
    ['a', first.a.name],
    ['b', first.b.name],
    ['tie', 'A tie'],
  ];
  return (
    <>
      <p>{duel.question}</p>
      <div className="form-row stacked">
        <span className="small">Lower validation loss at the end:</span>
        <Segmented label="Your prediction" value={guess ?? ''} options={options} onChange={(g) => update((v) => ({ ...v, guess: { ...v.guess, [duel.id]: g as Outcome } }))} />
      </div>
      {guess === undefined ? (
        <p className="small muted">A tie means that the two sides’ ranges over the seeds touch. Predict to see the results.</p>
      ) : (
        <>
          <p className="small" aria-live="polite">
            <b className={guess === truth ? 'ok' : 'error'}>{guess === truth ? 'Right.' : 'Not this time.'}</b> {duel.rounds.length > 1 && `${first.label}. `}
            {truth === 'tie' ? 'It is a tie: the ranges touch.' : `${truth === 'a' ? first.a.name : first.b.name} ends lower with every seed.`}
          </p>
          {duel.rounds.length > 1 && (
            <div className="form-row stacked">
              <span className="small">Condition:</span>
              <Segmented label="Condition" value={round.id} options={duel.rounds.map((r) => [r.id, r.label] as const)} onChange={(id) => update((v) => ({ ...v, round: { ...v.round, [duel.id]: duel.rounds.findIndex((r) => r.id === id) } }))} />
            </div>
          )}
          <Curves a={a} b={b} every={duels.data.about.every} />
          <p className="muted small">
            Mean validation loss of three seeds, from step {duels.data.about.every}. Solid: {a.name}. Dashed: {b.name}.
          </p>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">Side</th>
                  <th scope="col">Mean</th>
                  <th scope="col">Range</th>
                  <th scope="col">Size</th>
                  <th scope="col">Time</th>
                </tr>
              </thead>
              <tbody>
                {[a, b].map((x) => (
                  <tr key={x.name}>
                    <th scope="row">{x.name}</th>
                    <td>{f3(mean(x.run.finals))}</td>
                    <td>
                      {f3(Math.min(...x.run.finals))}–{f3(Math.max(...x.run.finals))}
                    </td>
                    <td>{Math.round(x.run.params / 1000)}k</td>
                    <td>{x.run.seconds} s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small" aria-live="polite">
            {round.note}
          </p>
          <Claims duel={duel} s={s} update={update} />
        </>
      )}
    </>
  );
}

/** The step the duel is for: what do these numbers prove? */
function Claims({ duel, s, update }: Props & { duel: Duel }) {
  const judged = s.judged[duel.id] ?? {};
  return (
    <>
      <h3>What does it prove?</h3>
      <p className="small muted">Judge each claim by this experiment alone. Not supported: it may be true, but these numbers do not show it. Contradicted: they show the opposite.</p>
      <ol className="ledger-lines">
        {duel.claims.map((c, i) => {
          const mine = judged[i];
          return (
            <li key={c.text} className={mine ? (mine === c.verdict ? 'found' : 'missed') : ''}>
              <span>{c.text}</span>
              <Segmented label={`Verdict on claim ${i + 1}`} value={mine ?? ''} options={VERDICTS.map((v) => [v, VERDICT_LABEL[v]] as const)} onChange={(v) => update((x) => ({ ...x, judged: { ...x.judged, [duel.id]: { ...x.judged[duel.id], [i]: v as (typeof VERDICTS)[number] } } }))} />
              {mine && (
                <p className="small" aria-live="polite">
                  <b className={mine === c.verdict ? 'ok' : 'error'}>{mine === c.verdict ? 'Right.' : `${VERDICT_LABEL[c.verdict]}.`}</b> {c.why}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

const [PW, PH] = [320, 150];
const PAD = { l: 34, r: 10, t: 10, b: 28 };

/** Two mean curves. The first point, before any training, is left out: every model starts near ln 65, and it would flatten the rest. */
function Curves({ a, b, every }: { a: Side; b: Side; every: number }) {
  const [ya, yb] = [a.run.mean.slice(1), b.run.mean.slice(1)];
  const [lo, hi] = [Math.min(...ya, ...yb), Math.max(...ya, ...yb)];
  const X = (i: number) => PAD.l + (i / (ya.length - 1)) * (PW - PAD.l - PAD.r);
  const Y = (y: number) => PAD.t + ((hi - y) / (hi - lo)) * (PH - PAD.t - PAD.b);
  const line = (ys: readonly number[]) => ys.map((y, i) => `${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
  return (
    <svg className="loop-plot" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={`Validation loss over ${ya.length * every} steps: ${a.name} ends at ${f3(ya.at(-1)!)}, ${b.name} at ${f3(yb.at(-1)!)}`}>
      <line className="axis" x1={PAD.l} y1={PH - PAD.b + 4} x2={PW - PAD.r} y2={PH - PAD.b + 4} />
      {ya.map((_, i) => ((i + 1) % 3 === 1 ? (
        <text key={i} className="tick" x={X(i)} y={PH - PAD.b + 15} textAnchor={i === ya.length - 1 ? 'end' : 'middle'}>
          {(i + 1) * every}
        </text>
      ) : null))}
      <text className="tick" x={PW / 2} y={PH - 3} textAnchor="middle">
        steps
      </text>
      {[lo, hi].map((y) => (
        <text key={y} className="tick" x={PAD.l - 5} y={Y(y) + 3} textAnchor="end">
          {y.toFixed(2)}
        </text>
      ))}
      <polyline className="water tuned" points={line(ya)} />
      <polyline className="water scratch" points={line(yb)} />
    </svg>
  );
}
