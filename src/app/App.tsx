import { JOURNEY } from '../content/journey';
import { DEMO_LABEL, type DemoScenario } from './demo';
import { BossFight } from './BossFight';
import { Feedback } from './Feedback';
import { Hud, WorldStrip } from './Hud';
import { MapHost } from './MapHost';
import { Panel } from './Panel';
import { SaveNotice } from './SaveMenu';
import { useApp } from './store';

export function App() {
  return (
    <div className="app">
      <Hud />
      <WorldStrip />
      <MapHost />
      <Panel />
      <SaveNotice />
      <Feedback />
      <BossFight />
      {import.meta.env.DEV && <DemoBar />}
    </div>
  );
}

/** Development-only switch between demo scenarios. Clearly labelled, never persisted. */
function DemoBar() {
  const demo = useApp((s) => s.demo);
  const loadDemo = useApp((s) => s.loadDemo);
  const complete = useApp((s) => s.demoComplete);
  return (
    <section className="demo" aria-label="Demo controls (development only)">
      <strong>DEMO</strong>
      <select value={demo ?? 'real'} onChange={(e) => loadDemo(e.target.value as DemoScenario | 'real')} aria-label="Demo scenario">
        <option value="real">Your progress (saved)</option>
        {demo === 'edited' && (
          <option value="edited" disabled>
            Edited by demo controls
          </option>
        )}
        {(Object.keys(DEMO_LABEL) as DemoScenario[]).map((k) => (
          <option key={k} value={k}>
            {DEMO_LABEL[k]}
          </option>
        ))}
      </select>
      <button type="button" onClick={complete} title="Switch to a demo copy and record placeholder evidence for the current place. Your real progress is not touched.">
        Complete current place
      </button>
      {(demo || JOURNEY.demo) && <span className="muted">{demo ? 'Demo · not saved' : 'Quest texts are demo content'}</span>}
    </section>
  );
}
