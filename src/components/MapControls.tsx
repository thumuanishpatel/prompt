import type { Scenario } from '../../shared/types';

interface MapControlsProps {
  scenario: Scenario;
  blocked: ReadonlySet<string>;
  windKmh: number;
  onToggleEdge: (edgeId: string) => void;
  onWindChange: (windKmh: number) => void;
  onReset: () => void;
}

const WIND_STEP_KMH = 5;
const MAX_WIND_KMH = 150;

/** What-if simulator controls: road segment closures and wind-speed adjustments. */
export function MapControls({
  scenario,
  blocked,
  windKmh,
  onToggleEdge,
  onWindChange,
  onReset,
}: MapControlsProps) {
  const nameOf = (id: string) => scenario.nodes.find((n) => n.id === id)?.name ?? id;
  const ceiling = scenario.drone.maxWindKmh;
  const overCeiling = windKmh > ceiling;
  const pct = (v: number) => `${Math.min(100, (v / MAX_WIND_KMH) * 100)}%`;

  return (
    <div className="no-print rule-top mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_17.5rem]">
      <fieldset>
        <legend className="field-label">Road blockages</legend>
        <p className="muted mb-2.5 text-xs">
          Click any road vector on the radar map or toggle segments below to force a swarm re-plan.
        </p>
        <details className="road-list">
          <summary>
            All {scenario.edges.length} roads
            {blocked.size > 0 ? `, ${blocked.size} closed by you` : ''}
          </summary>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {scenario.edges.map((edge) => {
              const isBlocked = blocked.has(edge.id);
              return (
                <button
                  key={edge.id}
                  type="button"
                  className="btn road-toggle"
                  aria-pressed={isBlocked}
                  onClick={() => onToggleEdge(edge.id)}
                >
                  <span className="road-swatch" aria-hidden="true" />
                  <span className="road-name">
                    {nameOf(edge.from)} – {nameOf(edge.to)}
                  </span>
                  {edge.impassable ? ' (flooded out)' : ''}
                  {edge.floodDepthM > 0 && !edge.impassable && (
                    <span className="muted font-normal">{edge.floodDepthM} m water</span>
                  )}
                </button>
              );
            })}
          </div>
        </details>
      </fieldset>

      <fieldset>
        <legend className="field-label">Wind speed</legend>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn"
            disabled={windKmh <= 0}
            onClick={() => onWindChange(Math.max(0, windKmh - WIND_STEP_KMH))}
          >
            − {WIND_STEP_KMH} km/h
          </button>
          <output
            aria-label="Current wind speed"
            className="min-w-20 flex-1 text-center text-lg font-bold"
            style={{ color: overCeiling ? 'var(--hazard)' : undefined }}
          >
            {windKmh} km/h
          </output>
          <button
            type="button"
            className="btn"
            disabled={windKmh >= MAX_WIND_KMH}
            onClick={() => onWindChange(Math.min(MAX_WIND_KMH, windKmh + WIND_STEP_KMH))}
          >
            + {WIND_STEP_KMH} km/h
          </button>
        </div>
        <div className="gauge mt-3" aria-hidden="true">
          <span
            className="gauge-fill"
            style={{
              width: pct(windKmh),
              background: overCeiling ? 'var(--hazard)' : 'var(--water-ink)',
            }}
          />
          <span className="gauge-limit" style={{ left: pct(ceiling) }} />
        </div>
        <p className="muted mt-2 text-xs">
          Drone ceiling: {ceiling} km/h
          {overCeiling ? '. Drones are grounded.' : ''}
        </p>
        <button type="button" className="btn mt-3" onClick={onReset}>
          Reset what-if changes
        </button>
      </fieldset>
    </div>
  );
}
