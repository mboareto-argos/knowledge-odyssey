import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { CORNERS, folded, forward, lit, TARGETS, type Activation, type Net, type Vec2 } from '../../domain/perceptron';
import { twinLanternsPrompt } from '../../domain/prompts';
import { corner, Corners, CornersLegend, num, weights } from './Corners';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Twins = NonNullable<StudyKit['twins']>;

const wants = (i: number) => TARGETS.xor[i] === 1;

/**
 * The Twin Lanterns (ADR 0027, proposal §8.2): two lanterns before a third
 * draw XOR. The room evaluates one fixed network with a step, without a bend,
 * or with a sigmoid; nothing is trained here. Nothing is kept past the visit.
 */
export function TwinLanterns({ twins, s, update, journal }: { twins: Twins; s: Visit['twins']; update: Update<'twins'>; journal?: { label: string; go(): void } }) {
  const station = twins.stations.find((x) => x.id === s.station) ?? twins.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => twinLanternsPrompt(), []);
  const net: Net = twins.net;
  return (
    <>
      <h2 id="ipanel-title">The Twin Lanterns</h2>
      <ol className="loop-stations" aria-label="The Twin Lanterns, station by station">
        {twins.stations.map((x) => (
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
      {station.id === 'input' && <Input twins={twins} net={net} />}
      {station.id === 'hidden' && <Hidden twins={twins} net={net} act="step" />}
      {station.id === 'flat' && <Flat twins={twins} net={net} />}
      {station.id === 'soft' && <Soft twins={twins} net={net} steep={s.steep ?? twins.steepness[0]!} setSteep={(k) => update((v) => ({ ...v, steep: k }))} />}
      <p className="small">
        Further reading:{' '}
        <a href={twins.reference.url} target="_blank" rel="noreferrer noopener">
          {twins.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Hidden coordinates by hand with an AI tutor</summary>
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

/** The two hidden lanterns' lines among the corners. */
function Input({ twins, net }: { twins: Twins; net: Net }) {
  return (
    <>
      <Corners
        label="XOR’s four corners, with the OR lantern’s line and the AND lantern’s"
        points={CORNERS.map((p, i) => ({ p, wants: wants(i), lit: forward(net, p, 'step').out === 1 }))}
        lines={[
          { w: net.W1[0]!, b: net.b1[0], cls: 'or', label: 'h₁ (OR)' },
          { w: net.W1[1]!, b: net.b1[1], cls: 'and', label: 'h₂ (AND)' },
        ]}
      />
      <CornersLegend />
      <p className="small">{twins.text.input}</p>
    </>
  );
}

/** Where a set of corners land in the hidden space, with "×2" where two land together. */
function landed(net: Net, act: Activation): { p: Vec2; out: number; note?: string }[] {
  const r = CORNERS.map((x) => forward(net, x, act));
  return r.map((x, i) => {
    const k = r.filter((y) => y.h[0] === x.h[0] && y.h[1] === x.h[1]).length;
    return { p: x.h, out: x.out, ...(k > 1 && r.findIndex((y) => y.h[0] === x.h[0] && y.h[1] === x.h[1]) === i ? { note: `×${k}` } : {}) };
  });
}

/** The corners in the hidden space, and the last lantern's line there. */
function Hidden({ twins, net, act, text = twins.text.hidden }: { twins: Twins; net: Net; act: Activation; text?: string }) {
  const pts = landed(net, act);
  const right = pts.filter((x, i) => lit(x.out, act) === wants(i)).length;
  return (
    <>
      <Corners
        label={`The corners at their hidden coordinates (h₁, h₂), and the last lantern’s line: ${right} of 4 right`}
        points={pts.map((x, i) => ({ p: x.p, wants: wants(i), lit: lit(x.out, act), ...(x.note ? { note: x.note } : {}) }))}
        lines={[{ w: net.W2, b: net.b2, cls: '', label: 'h₁ − h₂ = 0.5' }]}
        axes={['h₁', 'h₂']}
      />
      <CornersLegend />
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Corner</th>
              <th scope="col">h₁</th>
              <th scope="col">h₂</th>
              <th scope="col">out</th>
              <th scope="col">XOR wants</th>
            </tr>
          </thead>
          <tbody>
            {pts.map((x, i) => (
              <tr key={i}>
                <th scope="row">{corner(CORNERS[i]!)}</th>
                <td>{num(x.p[0])}</td>
                <td>{num(x.p[1])}</td>
                <td className={lit(x.out, act) === wants(i) ? 'ok' : 'bad'}>{num(x.out)}</td>
                <td>{TARGETS.xor[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">
        {right} of 4 right. {text}
      </p>
    </>
  );
}

/** The same weights without the steps: one linear map. */
function Flat({ twins, net }: { twins: Twins; net: Net }) {
  const f = folded(net);
  const outs = CORNERS.map((x) => forward(net, x, 'identity').out);
  return (
    <>
      <Corners label={`Without the bend: out = ${num(f.w[0])}·x₁ + ${num(f.w[1])}·x₂ + ${num(f.b)}, the same at every corner`} points={CORNERS.map((p, i) => ({ p, wants: wants(i), lit: lit(outs[i]!, 'identity') }))} lines={[{ ...f, cls: '', label: 'W₂W₁x + b = 0' }]} />
      <CornersLegend />
      <p className="small">
        W₂W₁ = [{num(f.w[0])}, {num(f.w[1])}] and W₂b₁ + b₂ = {num(f.b)}: one lantern with {weights(f)}. At the four corners out = {outs.map(num).join(', ')}
        {f.w[0] === 0 && f.w[1] === 0 ? ', and with w = 0 there is no line at all.' : '.'}
      </p>
      <p className="small">
        <b>{twins.text.flat}</b>
      </p>
    </>
  );
}

/** A sigmoid for the step, steeper or gentler. */
function Soft({ twins, net, steep, setSteep }: { twins: Twins; net: Net; steep: number; setSteep(k: number): void }) {
  return (
    <>
      <div className="form-row">
        <span className="small">Steepness:</span>
        <Segmented label="Steepness" value={String(steep)} options={twins.steepness.map((k) => [String(k), `×${k}`] as const)} onChange={(k) => setSteep(Number(k))} />
      </div>
      <Hidden twins={twins} net={net} act={{ sigmoid: steep }} text={twins.text.soft} />
    </>
  );
}
