import { NETS, type Net } from '../../content/kits/schema';
import type { StudyKit } from '../../content/studyKits';
import { mask, type Chance } from '../../domain/prompting';
import { stencilPressPrompt } from '../../domain/prompts';
import { Segmented } from './shared';
import { Ask, percent, Said, StationPanel } from './stations';
import type { Update, Visit } from './visit';

type Stencil = NonNullable<StudyKit['stencil']>;
type Props = { stencil: Stencil; s: Visit['stencil']; update: Update<'stencil'> };

const NET_LABEL: Readonly<Record<Net, string>> = { none: 'It is right', parser: 'Parser', schema: 'Validator', rule: 'My rule', test: 'Test set' };
/** A token as the panel shows it: its leading space is understood, a line break is named. */
const shown = (t: string) => (t.trim() === '' ? 'new line' : t.trim());

/**
 * The Stencil Press (ADR 0038, proposal §7.2): a schema is a mask over the
 * chances a model already had, so it guarantees the form and not the value.
 * The chances were recorded offline by scripts/stencil-logits.ts; no model runs
 * here, and nothing is kept past the visit.
 */
export function StencilPress({ stencil, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = stencil.stations.find((x) => x.id === s.station) ?? stencil.stations[0]!;
  const form = stencil.forms.find((f) => f.station === station.id);
  const letter = form && stencil.data.letters.find((l) => l.id === form.letter);
  const masked = form && letter && mask(letter.options, form.allowed);
  return (
    <StationPanel
      title="The Stencil Press"
      stations={stencil.stations}
      station={station}
      onStation={(id) => update((v) => ({ ...v, station: id }))}
      reference={stencil.reference}
      tutor={{ summary: 'Forms and values with an AI tutor', prompt: stencilPressPrompt() }}
      journal={journal}
    >
      {form && letter && masked && (
        <>
          <Chances caption="With no form" name="Next token" rows={letter.favourites} />
          <Ask ask={form.ask} chosen={s.chose[station.id]} onChoose={(id) => update((v) => ({ ...v, chose: { ...v.chose, [station.id]: id } }))}>
            <Chances caption={`With the form: the options held ${percent(masked.kept)} and now share it all`} name="Option" rows={masked.shared} />
            <p className="small">{form.closing}</p>
          </Ask>
          <p className="muted small">{stencil.text.model}</p>
        </>
      )}
      {station.id === 'nets' && <Nets stencil={stencil} s={s} update={update} />}
    </StationPanel>
  );
}

function Chances({ caption, name, rows }: { caption: string; name: string; rows: readonly Chance[] }) {
  return (
    <div className="table-scroll">
      <table className="loop-table dice-chances captioned">
        <caption className="small">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{name}</th>
            <th scope="col">Chance</th>
            <th scope="col" aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.token}>
              <th scope="row">{shown(r.token)}</th>
              <td>{percent(r.chance)}</td>
              <td aria-hidden="true">
                <span className="bar">
                  <span style={{ width: `${100 * r.chance}%` }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Nets({ stencil, s, update }: Props) {
  const done = stencil.answers.every((a) => s.nets[a.id]);
  return (
    <>
      <p className="small">
        The letter: “{stencil.letter}” {stencil.form}
      </p>
      <p className="small">
        <b>{stencil.text.nets}</b>
      </p>
      <ol className="ledger-lines">
        {stencil.answers.map((a, i) => {
          const mine = s.nets[a.id];
          return (
            <li key={a.id} className={mine ? (mine === a.net ? 'found' : 'missed') : ''}>
              {a.note && <span className="small">{a.note}</span>}
              <code className="answer">{a.json}</code>
              <Segmented label={`What catches answer ${i + 1}`} value={mine ?? ''} options={NETS.map((n) => [n, NET_LABEL[n]] as const)} onChange={(n) => n && update((v) => ({ ...v, nets: { ...v.nets, [a.id]: n } }))} />
              {mine && (
                <Said right={mine === a.net} otherwise={`${NET_LABEL[a.net]}.`}>
                  {a.why}
                </Said>
              )}
            </li>
          );
        })}
      </ol>
      {done && <p className="small">{stencil.text.caught}</p>}
    </>
  );
}
