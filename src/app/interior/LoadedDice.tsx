import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { diceRugPrompt } from '../../domain/prompts';
import { cupBand, favouriteBand, varietyBand, type Band, type DiceSentence } from '../../domain/sampling';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Dice = NonNullable<StudyKit['dice']>;
type Props = { dice: Dice; s: Visit['dice']; update: Update<'dice'> };

const count = (n: number) => n.toLocaleString('en-US');
const percent = (p: number) => (p > 0 && p < 0.001 ? '< 0.1%' : `${(100 * p).toFixed(1)}%`);
/** A token as the panel shows it: its leading space is understood, a line break is named. */
const shown = (t: string) => (t.trim() === '' ? 'new line' : t.trim());

/** The answers offered before each reveal. */
const BANDS: Readonly<Record<string, readonly (readonly [Band, string])[]>> = {
  heat: [['low', 'Under 10%'], ['middle', '10% to 50%'], ['high', 'Over 50%']],
  cup: [['low', 'Under 5'], ['middle', '5 to 100'], ['high', 'Over 100']],
  roll: [['low', 'One'], ['middle', '2 to 5'], ['high', '6 or more']],
};

/**
 * The Dice Rug (ADR 0037, proposal §7.2): a real model's next token, under a
 * temperature and a top-p. The scores were recorded offline by
 * scripts/dice-logits.ts; nothing runs a model here, and nothing is kept past
 * the visit.
 */
export function LoadedDice({ dice, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = dice.stations.find((x) => x.id === s.station) ?? dice.stations[0]!;
  const { sentences } = dice.data;
  const sentence = sentences[s.sentence] ?? sentences[0]!;
  const key = `${station.id}:${sentence.id}`;
  const guess = s.guess[key];
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => diceRugPrompt(), []);
  const at = (temperature: number) => sentence.settings.find((x) => x.temperature === temperature)!;
  const setting = at(s.temperature);
  const cup = setting.cups.find((c) => c.topP === s.topP)!;
  const favourite = shown(sentence.tokens[0]!);
  // What each guess is about: the heat station's hot dice, the plain dice for the others.
  const plain = at(1).cups;
  const right: Band = station.id === 'heat' ? favouriteBand(at(1.5).chances[0]!) : station.id === 'cup' ? cupBand(plain.find((c) => c.topP === 0.9)!.size) : varietyBand(new Set(plain.find((c) => c.topP === 1)!.rolls).size);
  const question = station.id === 'heat' ? `At T = 1, “${favourite}” has ${percent(at(1).chances[0]!)}. At T = 1.5 it has:` : station.id === 'cup' ? `Of ${count(dice.data.vocabulary)} tokens, how many reach p = 0.9 at T = 1?` : 'Ten rolls at T = 1, with every token in the cup. How many different answers?';
  return (
    <>
      <h2 id="ipanel-title">The Dice Rug</h2>
      <ol className="loop-stations" aria-label="The Dice Rug, station by station">
        {dice.stations.map((x) => (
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
      <p className="muted small">{dice.text.model}</p>
      <div className="form-row stacked">
        <span className="small">The sentence so far:</span>
        <Segmented label="The sentence so far" value={String(sentences.indexOf(sentence))} options={sentences.map((x, i) => [String(i), `${x.text} …`] as const)} onChange={(i) => update((v) => ({ ...v, sentence: Number(i) }))} />
      </div>
      <div className="form-row stacked">
        <span className="small">{question}</span>
        <Segmented label="Your guess" value={guess ?? ''} options={BANDS[station.id]!} onChange={(g) => g && update((v) => ({ ...v, guess: { ...v.guess, [key]: g } }))} />
      </div>
      {guess && (
        <>
          <p className="small" aria-live="polite">
            <b className={guess === right ? 'ok' : 'error'}>{guess === right ? 'Right.' : 'Not this time.'}</b> {dice.answers[station.id]?.[sentence.id]}
          </p>
          <div className="form-row stacked">
            <span className="small">Temperature:</span>
            <Segmented label="Temperature" value={String(s.temperature)} options={sentence.settings.map((x) => [String(x.temperature), String(x.temperature)] as const)} onChange={(t) => update((v) => ({ ...v, temperature: Number(t) }))} />
          </div>
          {station.id !== 'heat' && (
            <div className="form-row stacked">
              <span className="small">Top-p:</span>
              <Segmented label="Top-p" value={String(s.topP)} options={setting.cups.map((c) => [String(c.topP), c.topP === 1 ? '1 (all)' : String(c.topP)] as const)} onChange={(p) => update((v) => ({ ...v, topP: Number(p) }))} />
            </div>
          )}
          {station.id === 'heat' && <Chances sentence={sentence} temperature={s.temperature} />}
          {station.id === 'cup' && <Cups sentence={sentence} s={s} />}
          {station.id === 'roll' && (
            <>
              <p className="small" aria-live="polite">
                Ten rolls, <b>{new Set(cup.rolls).size} different</b>:
              </p>
              <ol className="dice-rolls">
                {cup.rolls.map((r, i) => (
                  <li key={i}>
                    <span className="muted">{sentence.text}</span> <b>{shown(r)}</b>
                  </li>
                ))}
              </ol>
              <p className="muted small">{dice.text.rolls}</p>
            </>
          )}
          <p className="small">{dice.closing[station.id]}</p>
        </>
      )}
      <p className="small">
        Further reading:{' '}
        <a href={dice.reference.url} target="_blank" rel="noreferrer noopener">
          {dice.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Sampling by hand with an AI tutor</summary>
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

function Chances({ sentence, temperature }: { sentence: DiceSentence; temperature: number }) {
  const { chances, rest } = sentence.settings.find((x) => x.temperature === temperature)!;
  const rows = [...sentence.tokens.map((t, i) => ({ name: shown(t), p: chances[i]! })), { name: 'all the others', p: rest }];
  return (
    <div className="table-scroll">
      <table className="loop-table dice-chances">
        <thead>
          <tr>
            <th scope="col">Next token</th>
            <th scope="col">Chance</th>
            <th scope="col" aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.name} className={i === 0 ? 'on' : ''}>
              <th scope="row">{r.name}</th>
              <td>{percent(r.p)}</td>
              <td aria-hidden="true">
                <span className="bar">
                  <span style={{ width: `${100 * r.p}%` }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Cups({ sentence, s }: { sentence: DiceSentence; s: Visit['dice'] }) {
  return (
    <div className="table-scroll">
      <table className="loop-table">
        <thead>
          <tr>
            <th scope="col">Tokens kept</th>
            {sentence.settings[0]!.cups.map((c) => (
              <th key={c.topP} scope="col">
                p = {c.topP}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sentence.settings.map((x) => (
            <tr key={x.temperature}>
              <th scope="row">T = {x.temperature}</th>
              {x.cups.map((c) => (
                <td key={c.topP}>{x.temperature === s.temperature && c.topP === s.topP ? <b className="ok">{count(c.size)}</b> : count(c.size)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
