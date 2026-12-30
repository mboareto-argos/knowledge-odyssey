import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { tollScalePrompt } from '../../domain/prompts';
import { atMost, bill, interval, lastTurn, lighten, turnInput, turnParts } from '../../domain/toll';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Toll = NonNullable<StudyKit['toll']>;
type Props = { toll: Toll; s: Visit['toll']; update: Update<'toll'> };

const count = (n: number) => n.toLocaleString('en-US');
/** Whole percents, with one decimal under 10%, where it matters. */
const percent = (p: number) => `${Number((100 * p).toFixed(p < 0.1 ? 1 : 0))}%`;
const coins = (c: number) => c.toFixed(3);

/**
 * The Toll Scale (ADR 0037, proposal §7.3): the receipt of a conversation, the
 * window it has to fit in, and what a count of right answers proves. Only
 * arithmetic, in example coins; nothing is kept past the visit.
 */
export function TollScale({ toll, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = toll.stations.find((x) => x.id === s.station) ?? toll.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => tollScalePrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Toll Scale</h2>
      <ol className="loop-stations" aria-label="The Toll Scale, station by station">
        {toll.stations.map((x) => (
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
      {station.id === 'receipt' && <Receipt toll={toll} s={s} update={update} />}
      {station.id === 'load' && <LoadUp toll={toll} s={s} update={update} />}
      {station.id === 'proof' && <Proof toll={toll} s={s} update={update} />}
      <p className="small">
        Further reading:{' '}
        <a href={toll.reference.url} target="_blank" rel="noreferrer noopener">
          {toll.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Costs and proofs with an AI tutor</summary>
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

/** The verdict on a guess, read aloud when it lands. */
function Said({ right, children }: { right: boolean; children: React.ReactNode }) {
  return (
    <p className="small" aria-live="polite">
      <b className={right ? 'ok' : 'error'}>{right ? 'Right.' : 'Not this time.'}</b> {children}
    </p>
  );
}

function Receipt({ toll, s, update }: Props) {
  const { talk, bills } = toll;
  const turns = bills[0]!;
  const { sent } = bill(talk, turns);
  // The three answers: the texts typed by the learner, every text once, and what is really sent.
  const options = [talk.instructions + turns * talk.question, talk.instructions + turns * (talk.question + talk.answer), sent];
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Input tokens billed over {turns} turns:</span>
        <Segmented label="Your guess" value={s.sent === null ? '' : String(s.sent)} options={options.map((o) => [String(o), count(o)] as const)} onChange={(o) => update((v) => ({ ...v, sent: Number(o) }))} />
      </div>
      {s.sent !== null && (
        <>
          <Said right={s.sent === sent}>{toll.text.sent}</Said>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">Turn</th>
                  <th scope="col">Fixed</th>
                  <th scope="col">History</th>
                  <th scope="col">New</th>
                  <th scope="col">Sent</th>
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3, turns].map((i) => {
                  const p = turnParts(talk, i);
                  return (
                    <tr key={i}>
                      <th scope="row">{i}</th>
                      <td>{count(p.instructions)}</td>
                      <td>{count(p.history)}</td>
                      <td>{count(p.question)}</td>
                      <td>
                        <b>{count(turnInput(talk, i))}</b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted small">{toll.text.parts}</p>
          <p className="small">{toll.text.bill}</p>
          <div className="table-scroll">
            <table className="loop-table toll-bills">
              <thead>
                <tr>
                  <th scope="col">Turns</th>
                  <th scope="col">Sent</th>
                  <th scope="col">Once</th>
                  <th scope="col">Real</th>
                  <th scope="col">Cached</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((n) => {
                  const b = bill(talk, n);
                  return (
                    <tr key={n}>
                      <th scope="row">{n}</th>
                      <td>{count(b.sent)}</td>
                      <td>{coins(b.once)}</td>
                      <td>
                        <b>{coins(b.real)}</b>
                      </td>
                      <td>{coins(b.cached)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted small">{toll.text.cache}</p>
        </>
      )}
    </>
  );
}

function LoadUp({ toll, s, update }: Props) {
  const { talk, window } = toll;
  const last = lastTurn(talk, window);
  // Forgetting the history, forgetting that the answer must fit too, and the right one.
  const options = [last, last + 1, Math.floor(window / talk.question)];
  const loads = lighten(talk, window, toll.summary, toll.keep);
  const chosen = loads.find((l) => l.way === s.way);
  return (
    <>
      <div className="form-row stacked">
        <span className="small">The last turn that fits in {count(window)} tokens:</span>
        <Segmented label="Your guess" value={s.last === null ? '' : String(s.last)} options={options.map((o) => [String(o), String(o)] as const)} onChange={(o) => update((v) => ({ ...v, last: Number(o) }))} />
      </div>
      {s.last !== null && (
        <>
          <Said right={s.last === last}>
            Turn {last} sends {count(turnInput(talk, last))} and needs {talk.answer} more for the answer: {count(turnInput(talk, last) + talk.answer)}. Turn {last + 1} needs {count(turnInput(talk, last + 1) + talk.answer)}.
          </Said>
          <div className="form-row stacked">
            <span className="small">Turn {last + 1} is here. What do you leave behind?</span>
            <Segmented label="What to leave behind" value={s.way ?? ''} options={loads.map((l) => [l.way, toll.ways[l.way].label] as const)} onChange={(way) => way && update((v) => ({ ...v, way }))} />
          </div>
          {chosen && (
            <p className="small" aria-live="polite">
              It sends <b>{count(chosen.sent)}</b> tokens now, and {chosen.turns === 1 ? 'the next turn asks the same question again' : `${chosen.turns} turns fit before the question comes back`}. {toll.ways[chosen.way].lost}
            </p>
          )}
          <p className="small">{toll.text.load}</p>
        </>
      )}
    </>
  );
}

function Proof({ toll, s, update }: Props) {
  const { trials, claim } = toll;
  const name = ({ hits, tries }: { hits: number; tries: number }) => `${hits} of ${tries}`;
  const first = trials.find((t) => interval(t.hits, t.tries)[0] >= claim)!;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">The first of these to support “right at least {percent(claim)} of the time”:</span>
        <Segmented label="Your guess" value={s.proof ?? ''} options={trials.map((t) => [name(t), name(t)] as const)} onChange={(proof) => update((v) => ({ ...v, proof }))} />
      </div>
      {s.proof !== null && (
        <>
          <Said right={s.proof === name(first)}>{toll.text.proof}</Said>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">Result</th>
                  <th scope="col">The true rate may be (95%)</th>
                  <th scope="col">An 80% model does as well</th>
                </tr>
              </thead>
              <tbody>
                {trials.map((t) => {
                  const [lo, hi] = interval(t.hits, t.tries);
                  return (
                    <tr key={name(t)} className={t === first ? 'on' : ''}>
                      <th scope="row">{name(t)}</th>
                      <td>
                        {percent(lo)} to {percent(hi)}
                      </td>
                      <td>{percent(1 - atMost(t.hits - 1, t.tries, 0.8))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted small">{toll.text.trials}</p>
        </>
      )}
    </>
  );
}
