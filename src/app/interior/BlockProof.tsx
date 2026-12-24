import type { Proof } from '../../content/studyKits';
import { Code } from './shared';

/**
 * How a block written from memory proves itself (ADR 0036): what the tests
 * expect of it, the tests to copy, and what broken blocks do to each test. The
 * block is never shown: writing it is the task.
 */
export function BlockProof({ proof }: { proof: Proof }) {
  return (
    <>
      <h3>{proof.title}</h3>
      <p className="small">{proof.intro}</p>
      <h4>What the tests expect</h4>
      <ul className="small">
        {proof.contract.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <h4>Four tests</h4>
      <ol className="small">
        {proof.tests.map((t) => (
          <li key={t.name}>
            <b>{t.name}.</b> {t.text}
          </li>
        ))}
      </ol>
      <details>
        <summary>The tests, to copy ({proof.file})</summary>
        <Code text={proof.code} label={proof.file} />
        <p className="small muted">{proof.expected}</p>
      </details>
      <h4>Six broken blocks</h4>
      <p className="small muted">No peek: whether the second test catches it. Gap: the largest difference from the reference, to pass below 1e-5. Loss: after 300 steps.</p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Defect</th>
              <th scope="col">No peek</th>
              <th scope="col">Gap</th>
              <th scope="col">Loss</th>
            </tr>
          </thead>
          <tbody>
            {proof.broken.map((b) => (
              <tr key={b.defect}>
                <th scope="row">{b.defect}</th>
                <td className={b.blind ? 'error' : 'ok'}>{b.blind ? 'passes' : 'caught'}</td>
                <td className="ok">{b.gap.toFixed(2)}</td>
                <td>{b.loss.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">{proof.lesson}</p>
      <p className="small muted">{proof.checked}</p>
    </>
  );
}
