import { RUBRIC_LABEL, RUBRIC_LEVELS, type ActivityKind, type RubricLevel } from '../../content/balance';
import { JOURNEY } from '../../content/journey';
import { nodeById } from '../../domain/progress';
import { useApp } from '../store';
import { formatDay } from '../viewModel';

/**
 * The checks of one activity: after its evidence is recorded, the learner
 * marks how each concept went, on the boss rubric's scale. No XP, nothing
 * locks; places ahead read it to suggest what to reinforce or skip (ADR 0016).
 */
export function Checks({ node, activity }: { node: string; activity: ActivityKind }) {
  const n = nodeById(JOURNEY, node);
  const record = useApp((s) => s.ledger.records[node]);
  const mark = useApp((s) => s.markCheck);
  const mine = (n.checks ?? []).filter((c) => c.activity === activity);
  if (!mine.length || !record?.activities[activity]) return null;
  return (
    <div className="checks">
      <h4>How did it go?</h4>
      <p className="muted small">Be honest: this earns no XP and locks nothing. The places ahead use it to suggest what to reinforce or skip.</p>
      <ul>
        {mine.map((c) => {
          const now = record.checks[c.id];
          const what: Record<RubricLevel, string> = { notYet: 'Not there yet: say so, and the places ahead will help.', meets: c.meets, strong: c.strong };
          return (
            <li key={c.id}>
              <fieldset>
                <legend>
                  <b>{c.label}</b>
                  {now && (
                    <span className="muted small">
                      {' '}
                      · marked <time dateTime={now.at}>{formatDay(now.at)}</time>
                      {now.demo && <span className="demo-tag"> demo</span>}
                    </span>
                  )}
                </legend>
                <div className="segmented check-levels">
                  {RUBRIC_LEVELS.map((l) => (
                    <button key={l} type="button" className={now?.level === l ? 'on' : ''} aria-pressed={now?.level === l} title={what[l]} onClick={() => now?.level !== l && mark(node, c.id, l)}>
                      {RUBRIC_LABEL[l]}
                    </button>
                  ))}
                </div>
                <p className="small muted">
                  <b>Meets:</b> {c.meets} <b>Strong:</b> {c.strong}
                </p>
              </fieldset>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Every check of a place and its latest mark, for the record. */
export function MarkedChecks({ node }: { node: string }) {
  const n = nodeById(JOURNEY, node);
  const record = useApp((s) => s.ledger.records[node]);
  if (!n.checks?.length) return null;
  const marked = n.checks.flatMap((c) => {
    const m = record?.checks[c.id];
    return m ? [{ c, m }] : [];
  });
  return (
    <>
      <h3>
        How it went · {marked.length}/{n.checks.length}
      </h3>
      {marked.length ? (
        <ul className="archive-checks">
          {marked.map(({ c, m }) => (
            <li key={c.id}>
              <span className={`check-badge ${m.level}`}>{RUBRIC_LABEL[m.level]}</span> <b>{c.label}</b> <time dateTime={m.at}>{formatDay(m.at)}</time>
              {m.demo && <span className="demo-tag"> demo</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">No checks marked yet. They appear with each exercise once its evidence is recorded.</p>
      )}
    </>
  );
}
