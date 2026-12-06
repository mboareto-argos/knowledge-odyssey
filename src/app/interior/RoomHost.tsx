import { Component, lazy, Suspense, useMemo, useState, type ReactNode } from 'react';

import { useApp } from '../store';

/**
 * The room is loaded on demand (ADR 0024): the interior, its art, the study
 * kits, the widgets and their data are a chunk of their own, fetched the
 * first time a place with a room is selected or entered. This file is the
 * only one outside that chunk that knows about it.
 */
let pending: Promise<typeof import('./Interior')> | null = null;

/** Start fetching the room's code, once. A failed fetch is forgotten, so the next call tries again. */
export function loadRoom(): Promise<typeof import('./Interior')> {
  pending ??= import('./Interior').catch((e: unknown) => {
    pending = null;
    throw e;
  });
  return pending;
}

/** Shows the room for the place the explorer is in, loading it first if needed. */
export function RoomHost() {
  const place = useApp((s) => s.interior);
  // React.lazy keeps a failed load for good: a new attempt needs a new lazy component.
  const [attempt, setAttempt] = useState(0);
  const Room = useMemo(() => lazy(() => loadRoom().then((m) => ({ default: m.Interior }))), [attempt]);
  if (!place) return null;
  return (
    <RoomBoundary key={attempt} retry={() => setAttempt((a) => a + 1)}>
      <Suspense fallback={<RoomLoading />}>
        <Room />
      </Suspense>
    </RoomBoundary>
  );
}

function RoomLoading() {
  return (
    <div className="room-loading" role="status">
      <span>Opening the door…</span>
    </div>
  );
}

class RoomBoundary extends Component<{ retry(): void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="room-loading" role="alertdialog" aria-modal="true" aria-labelledby="room-failed-title" aria-describedby="room-failed-text">
        <div className="room-failed">
          <h2 id="room-failed-title">The room could not be opened</h2>
          <p id="room-failed-text">Check your connection and try again. Your progress is not affected.</p>
          <div className="form-row">
            <button type="button" className="small-primary" autoFocus onClick={this.props.retry}>
              Try again
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                // Entering again later tries again too.
                this.props.retry();
                useApp.getState().leaveInterior();
              }}
            >
              Back to the map
            </button>
          </div>
        </div>
      </div>
    );
  }
}
