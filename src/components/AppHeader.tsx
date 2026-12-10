import type { HealthResponse } from '../../shared/types';
import type { Theme } from '../hooks/useTheme';

interface AppHeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
  health: HealthResponse | null;
}

/** Top command banner with tactical emblem, live server telemetry, and theme toggle. */
export function AppHeader({ theme, onToggleTheme, health }: AppHeaderProps) {
  const serverLabel = health
    ? `Server ${health.mode === 'live' ? 'Live AI' : 'Demo'} · v${health.version}`
    : 'Server status unknown';

  return (
    <header className="app-header">
      <div className="mx-auto flex max-w-[92rem] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3.5">
          <svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36" className="shrink-0">
            <polygon
              points="18,2 32,10 32,26 18,34 4,26 4,10"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="1.6"
            />
            <circle
              cx="18"
              cy="18"
              r="7.5"
              fill="none"
              stroke="var(--water-ink)"
              strokeWidth="1.2"
              strokeDasharray="3 2"
            />
            <path d="M16 11h4v5h5v4h-5v5h-4v-5h-5v-4h5z" fill="var(--drone-accent)" />
          </svg>
          <div>
            <h1 className="wordmark">
              AquaBridge<span className="wordmark-slash">//</span>Swarm
            </h1>
            <p className="muted mt-1 text-[0.78rem] leading-none">
              Tactical Flood Logistics: Heavy-Rig Routing, UAV Relay &amp; Clinical Triage
            </p>
          </div>
        </div>

        <nav aria-label="Utilities" className="flex flex-wrap items-center gap-2.5">
          <span className={`status-chip ${health ? 'tone-ok' : 'tone-warning'}`}>
            <span className="status-dot" aria-hidden="true" />
            <span style={{ color: 'var(--ink)' }}>{serverLabel}</span>
          </span>
          <a className="btn" href="#mission-manifest">
            Manifest
          </a>
          <button
            type="button"
            className="btn"
            onClick={onToggleTheme}
            aria-pressed={theme === 'light'}
          >
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14">
              <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M7 1.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" />
            </svg>
            Light theme
          </button>
        </nav>
      </div>
    </header>
  );
}
