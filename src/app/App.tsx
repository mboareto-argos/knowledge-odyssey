import { JOURNEY } from '../content/journey';
import { DEMO_LABEL, type DemoScenario } from './demo';
import { BossFight } from './BossFight';
import { Feedback } from './Feedback';
import { Hud, WorldStrip } from './Hud';
import { MapHost } from './MapHost';
import { Panel } from './Panel';
import { useApp } from './store';

export function App() {
  return (
    <div className="app">
      <Hud />
      <WorldStrip />
      <MapHost />
      <Panel />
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
      <select value={demo ?? 'fresh'} onChange={(e) => loadDemo(e.target.value as DemoScenario)} aria-label="Demo scenario">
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
      <button type="button" onClick={complete} title="Record demo evidence for the explorer's current place. Its XP is tagged as demo data.">
        Complete current place
      </button>
      {(demo || JOURNEY.demo) && <span className="muted">{demo ? 'Demo progress · demo XP' : 'Quest texts are demo content'}</span>}
    </section>
  );
}
