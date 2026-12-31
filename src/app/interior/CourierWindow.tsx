import { RULINGS, type Ruling } from '../../content/kits/schema';
import type { StudyKit } from '../../content/studyKits';
import { allOf } from '../../domain/prompting';
import { courierWindowPrompt } from '../../domain/prompts';
import { Segmented } from './shared';
import { Ask, percent, Said, StationPanel } from './stations';
import type { Update, Visit } from './visit';

type Courier = NonNullable<StudyKit['courier']>;
type Props = { courier: Courier; s: Visit['courier']; update: Update<'courier'> };

const RULING_LABEL: Readonly<Record<Ruling, string>> = { run: 'Run it', error: 'Send an error', ask: 'Ask a person', refuse: 'Refuse' };

/**
 * The Courier's Window (ADR 0038, proposal §7.3): a model only proposes a
 * call, and the learner rules on it. Then what a few tries leave, and what many
 * steps cost. The shop is invented; nothing runs and nothing is kept past the
 * visit.
 */
export function CourierWindow({ courier, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = courier.stations.find((x) => x.id === s.station) ?? courier.stations[0]!;
  const choose = (q: string) => (id: string) => update((v) => ({ ...v, chose: { ...v.chose, [q]: id } }));
  return (
    <StationPanel
      title="The Courier’s Window"
      stations={courier.stations}
      station={station}
      onStation={(id) => update((v) => ({ ...v, station: id }))}
      reference={courier.reference}
      tutor={{ summary: 'More errands with an AI tutor', prompt: courierWindowPrompt() }}
      journal={journal}
    >
      {station.id === 'errands' && <Errands courier={courier} s={s} update={update} />}
      {station.id === 'tries' && (
        <Ask ask={courier.left} chosen={s.chose.left} onChoose={choose('left')}>
          <Rates name="Tries" value="All of them fail" rows={courier.tries} rate={courier.failure} />
          <p className="small">{courier.text.tries}</p>
          <Ask ask={courier.again} chosen={s.chose.again} onChoose={choose('again')} />
        </Ask>
      )}
      {station.id === 'long' && (
        <Ask ask={courier.whole} chosen={s.chose.whole} onChoose={choose('whole')}>
          <Rates name="Steps" value="The whole errand works" rows={courier.steps} rate={courier.step} />
          <p className="small">{courier.text.steps}</p>
        </Ask>
      )}
    </StationPanel>
  );
}

function Rates({ name, value, rows, rate }: { name: string; value: string; rows: readonly number[]; rate: number }) {
  return (
    <div className="table-scroll">
      <table className="loop-table">
        <thead>
          <tr>
            <th scope="col">{name}</th>
            <th scope="col">{value}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((n) => (
            <tr key={n}>
              <th scope="row">{n}</th>
              <td>{percent(allOf(rate, n))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Errands({ courier, s, update }: Props) {
  const ruled = courier.errands.filter((e) => s.rulings[e.id]);
  const right = ruled.filter((e) => s.rulings[e.id] === e.ruling).length;
  return (
    <>
      <p className="small">{courier.setting}</p>
      <p className="muted small">{courier.text.rulings}</p>
      <ol className="ledger-lines">
        {courier.errands.map((e, i) => {
          const mine = s.rulings[e.id];
          return (
            <li key={e.id} className={mine ? (mine === e.ruling ? 'found' : 'missed') : ''}>
              <code className="answer">{e.call}</code>
              <span className="small">{e.note}</span>
              <Segmented label={`Your ruling on errand ${i + 1}`} value={mine ?? ''} options={RULINGS.map((r) => [r, RULING_LABEL[r]] as const)} onChange={(r) => r && update((v) => ({ ...v, rulings: { ...v.rulings, [e.id]: r } }))} />
              {mine && (
                <Said right={mine === e.ruling} otherwise={`${RULING_LABEL[e.ruling]}.`}>
                  {e.why}
                </Said>
              )}
            </li>
          );
        })}
      </ol>
      {ruled.length === courier.errands.length && (
        <p className="small" aria-live="polite">
          <b>
            {right} of {ruled.length}
          </b>{' '}
          rulings as the shop would want them.
        </p>
      )}
    </>
  );
}
