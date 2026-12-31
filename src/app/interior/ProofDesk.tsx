import type { StudyKit } from '../../content/studyKits';
import { bestOf, compare, luckOf, markOf, type Mark } from '../../domain/prompting';
import { proofDeskPrompt } from '../../domain/prompts';
import { Segmented } from './shared';
import { Ask, percent, Said, StationPanel } from './stations';
import type { Update, Visit } from './visit';

type Drafts = NonNullable<StudyKit['drafts']>;
type Props = { drafts: Drafts; s: Visit['drafts']; update: Update<'drafts'> };

const flags = (row: string) => [...row].map((c) => c === '1');
const MARKS: Readonly<Record<Mark, { sign: string; name: string }>> = {
  both: { sign: '✓', name: 'both right' },
  fixed: { sign: '+', name: 'fixed by B' },
  broke: { sign: '−', name: 'broken by B' },
  neither: { sign: '✗', name: 'both wrong' },
};

/**
 * The Proof Desk (ADR 0038, proposal §7.1): is a new version of a prompt
 * better, or lucky? Example by example, then the best of many, then which score
 * may be published. Only arithmetic; nothing is kept past the visit.
 */
export function ProofDesk({ drafts, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = drafts.stations.find((x) => x.id === s.station) ?? drafts.stations[0]!;
  const choose = (q: string) => (id: string) => update((v) => ({ ...v, chose: { ...v.chose, [q]: id } }));
  return (
    <StationPanel
      title="The Proof Desk"
      stations={drafts.stations}
      station={station}
      onStation={(id) => update((v) => ({ ...v, station: id }))}
      reference={drafts.reference}
      tutor={{ summary: 'Better or lucky, with an AI tutor', prompt: proofDeskPrompt() }}
      journal={journal}
    >
      {station.id === 'versions' && (
        <Ask ask={drafts.better} chosen={s.chose.better} onChoose={choose('better')}>
          <Examples drafts={drafts} />
        </Ask>
      )}
      {station.id === 'best' && (
        <Ask ask={drafts.best} chosen={s.chose.best} onChoose={choose('best')}>
          <Best drafts={drafts} />
        </Ask>
      )}
      {station.id === 'seal' && <Seal drafts={drafts} chosen={s.chose.seal} onChoose={choose('seal')} />}
    </StationPanel>
  );
}

function Examples({ drafts }: { drafts: Drafts }) {
  const [a, b] = [flags(drafts.a), flags(drafts.b)];
  const seen = compare(a, b);
  const marks = a.map((v, i) => markOf(v, b[i]!));
  return (
    <>
      <ol className="proof-grid" aria-label="The examples, one by one">
        {marks.map((m, i) => (
          <li key={i} className={m} aria-label={`Example ${i + 1}: ${MARKS[m].name}`}>
            <span aria-hidden="true">{MARKS[m].sign}</span>
          </li>
        ))}
      </ol>
      <p className="muted small">
        {(['both', 'fixed', 'broke', 'neither'] as const).map((m) => `${MARKS[m].sign} ${MARKS[m].name}: ${marks.filter((x) => x === m).length}`).join(' · ')}
      </p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Fixed</th>
              <th scope="col">Broke</th>
              <th scope="col">Two equal versions do this</th>
            </tr>
          </thead>
          <tbody>
            {drafts.splits.map((x) => (
              <tr key={`${x.fixed}-${x.broke}`} className={x.fixed === seen.fixed && x.broke === seen.broke ? 'on' : ''}>
                <th scope="row">{x.fixed}</th>
                <td>{x.broke}</td>
                <td>{percent(luckOf(x.fixed, x.broke))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">{drafts.text.splits}</p>
    </>
  );
}

function Best({ drafts }: { drafts: Drafts }) {
  return (
    <>
      <div className="table-scroll">
        <table className="loop-table toll-bills captioned">
          <caption className="small">The best score to expect from 1, 5, 10 or 20 equal versions</caption>
          <thead>
            <tr>
              <th scope="col">Examples</th>
              {drafts.versions.map((v) => (
                <th key={v} scope="col">
                  {v}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {drafts.examples.map((n, i) => (
              <tr key={n} className={i === 0 ? 'on' : ''}>
                <th scope="row">{n}</th>
                {drafts.versions.map((v) => (
                  <td key={v}>{percent(bestOf(v, n, drafts.rate))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">{drafts.text.best}</p>
    </>
  );
}

function Seal({ drafts, chosen, onChoose }: { drafts: Drafts; chosen: string | undefined; onChoose(id: string): void }) {
  const right = drafts.reports.find((r) => r.publish)!;
  return (
    <>
      <ol className="ledger-lines">
        {drafts.reports.map((r) => (
          <li key={r.id} className={chosen ? (r.publish ? 'found' : 'missed') : ''}>
            <b>{r.name}.</b> {r.text}
            {chosen && <p className="small">{r.why}</p>}
          </li>
        ))}
      </ol>
      <div className="form-row stacked">
        <span className="small">Whose number may be published?</span>
        <Segmented label="The number to publish" value={chosen ?? ''} options={drafts.reports.map((r) => [r.id, r.name] as const)} onChange={onChoose} />
      </div>
      {chosen && (
        <Said right={chosen === right.id}>
          {right.name}. {drafts.text.seal}
        </Said>
      )}
    </>
  );
}
