import { useCallback, useEffect, useMemo, useState } from 'react';
import { LAUNCH_PREP_MIN } from '../shared/core/rendezvous';
import { getScenario } from '../shared/scenarios';
import type { Overrides, ScenarioId } from '../shared/types';
import { AppHeader } from './components/AppHeader';
import { ManifestPanel } from './components/ManifestPanel';
import { MapControls } from './components/MapControls';
import { MissionPlayback } from './components/MissionPlayback';
import { OpsMap } from './components/OpsMap';
import { ScenarioControls, type DispatchMode } from './components/ScenarioControls';
import { SwarmTrace } from './components/SwarmTrace';
import { TelemetryStrip } from './components/TelemetryStrip';
import { useDispatch } from './hooks/useDispatch';
import { useHealth } from './hooks/useHealth';
import { usePlayback } from './hooks/usePlayback';
import { usePreviousPlan } from './hooks/usePreviousPlan';
import { useTheme } from './hooks/useTheme';
import { chartGeometry } from './lib/chartGeometry';
import { diffPlans } from './lib/planDiff';
import { buildTimeline } from './lib/playback';

interface Plan {
  scenarioId: ScenarioId;
  overrides: Overrides;
}

const freshPlan = (scenarioId: ScenarioId): Plan => ({
  scenarioId,
  overrides: { blockedEdgeIds: [] },
});

/** AquaBridge Swarm tactical flood-response command center. */
export function App() {
  const { theme, toggle } = useTheme();
  const health = useHealth();
  const { status, manifest, error, dispatch } = useDispatch();
  const [plan, setPlan] = useState<Plan>(() => freshPlan('monsoon-surge'));
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<DispatchMode>('demo');

  const scenario = getScenario(plan.scenarioId);
  const blocked = useMemo(
    () => new Set(plan.overrides.blockedEdgeIds),
    [plan.overrides.blockedEdgeIds],
  );
  const windKmh = plan.overrides.windKmh ?? scenario.wind.speedKmh;

  const run = useCallback(
    (next: Plan) => {
      setPlan(next);
      void dispatch({ scenarioId: next.scenarioId, note, mode, overrides: next.overrides });
    },
    [dispatch, note, mode],
  );

  useEffect(() => {
    void dispatch({ scenarioId: 'monsoon-surge', mode: 'demo' });
  }, [dispatch]);

  const toggleEdge = (edgeId: string) => {
    const ids = plan.overrides.blockedEdgeIds;
    const blockedEdgeIds = ids.includes(edgeId)
      ? ids.filter((id) => id !== edgeId)
      : [...ids, edgeId];
    run({ ...plan, overrides: { ...plan.overrides, blockedEdgeIds } });
  };

  const statusText =
    status === 'loading'
      ? 'Swarm dispatching…'
      : status === 'success' && manifest
        ? `Mission ${manifest.missionId} ready: ${manifest.deliveryMode}, ETA ${manifest.totalEtaMin ?? 'n/a'} minutes (${manifest.mode} mode).`
        : '';

  const nameOf = (id: string) => scenario.nodes.find((n) => n.id === id)?.name ?? id;
  const previous = usePreviousPlan(manifest);
  const diff = manifest && previous ? diffPlans(manifest, previous, nameOf) : null;
  const geometry = useMemo(() => chartGeometry(scenario), [scenario]);
  const timeline = useMemo(
    () => (manifest ? buildTimeline(manifest, geometry.pt, LAUNCH_PREP_MIN) : null),
    [manifest, geometry],
  );
  const playback = usePlayback(manifest?.missionId ?? null, timeline?.total ?? 0);
  const busy = status === 'loading';

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <AppHeader theme={theme} onToggleTheme={toggle} health={health} />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto grid max-w-[92rem] gap-5 px-3 py-4 sm:px-6 sm:py-5"
      >
        <TelemetryStrip manifest={manifest} previous={previous} nameOf={nameOf} />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[21.5rem_minmax(0,1fr)]">
          <section aria-labelledby="controls-heading" className="hud-card rail no-print">
            <h2 id="controls-heading" className="section-title muted mb-4">
              Mission control
            </h2>
            <ScenarioControls
              scenarioId={plan.scenarioId}
              note={note}
              mode={mode}
              liveAvailable={health?.mode === 'live'}
              busy={busy}
              onScenarioChange={(id) => run(freshPlan(id))}
              onNoteChange={setNote}
              onModeChange={setMode}
              onDispatch={() => run(plan)}
            />
          </section>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5">
            <section aria-labelledby="map-heading" aria-busy={busy} className="hud-card">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 id="map-heading" className="section-title muted">
                    Regional operations map
                  </h2>
                  <p className="sector-title mt-1">{scenario.title}</p>
                </div>
                <p role="status" aria-live="polite" className="muted text-sm">
                  {statusText}
                </p>
              </div>

              {diff && (
                <p className="plan-diff mb-4 text-sm" aria-live="polite">
                  {diff.summary}
                </p>
              )}
              {error && (
                <div role="alert" className="panel tone-error mb-4 font-semibold">
                  Dispatch failed: {error}
                </div>
              )}

              <OpsMap
                scenario={scenario}
                manifest={manifest}
                blocked={blocked}
                windKmh={windKmh}
                busy={busy}
                previous={previous}
                playT={playback.t}
                timeline={timeline}
                onToggleEdge={toggleEdge}
              />

              {manifest && (
                <MissionPlayback
                  manifest={manifest}
                  timeline={timeline}
                  playback={playback}
                  nameOf={nameOf}
                />
              )}

              <MapControls
                scenario={scenario}
                blocked={blocked}
                windKmh={windKmh}
                onToggleEdge={toggleEdge}
                onWindChange={(w) => run({ ...plan, overrides: { ...plan.overrides, windKmh: w } })}
                onReset={() => run(freshPlan(plan.scenarioId))}
              />
            </section>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] xl:items-start">
              <section aria-labelledby="trace-heading" className="hud-card">
                <h2 id="trace-heading" className="section-title muted mb-4">
                  Multi-agent swarm trace
                </h2>
                <SwarmTrace trace={manifest?.trace ?? []} />
              </section>

              <section
                id="mission-manifest"
                aria-labelledby="manifest-heading"
                className="hud-card"
              >
                <h2 id="manifest-heading" className="section-title muted mb-4">
                  Mission manifest &amp; kit allocation
                </h2>
                {manifest ? (
                  <ManifestPanel manifest={manifest} scenario={getScenario(manifest.scenarioId)} />
                ) : (
                  <p className="muted text-sm">
                    {busy
                      ? 'Computing mission…'
                      : 'Choose a scenario and dispatch the swarm to build a manifest.'}
                  </p>
                )}
              </section>
            </div>
          </div>
        </div>
      </main>
      <footer className="muted mx-auto max-w-[92rem] px-6 pb-8 text-xs leading-relaxed">
        AquaBridge Swarm — routes, ETAs, battery, and payload allocations are computed by
        deterministic engines; Gemini only narrates tool outputs. Regional topology is simulated.
      </footer>
    </>
  );
}
