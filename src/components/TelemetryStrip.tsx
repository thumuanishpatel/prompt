import type { MissionManifest } from '../../shared/types';
import { diffPlans } from '../lib/planDiff';

interface TelemetryStripProps {
  manifest: MissionManifest | null;
  previous: MissionManifest | null;
  nameOf: (id: string) => string;
}

interface KpiCard {
  label: string;
  value: string;
  unit?: string;
  accent: string;
  delta?: { text: string; tone: 'ok' | 'error' | 'accent' };
}

/** Four-column top KPI telemetry strip with live what-if deltas. */
export function TelemetryStrip({ manifest, previous, nameOf }: TelemetryStripProps) {
  const diff = manifest && previous ? diffPlans(manifest, previous, nameOf) : null;
  const etaDelta = diff?.etaDelta ?? 0;
  const payloadDelta = diff?.payloadDeltaKg ?? 0;
  const handoff = manifest?.rendezvousNodeId ? nameOf(manifest.rendezvousNodeId) : '—';

  const cards: KpiCard[] = [
    {
      label: 'Total ETA',
      value: manifest?.totalEtaMin == null ? '—' : String(manifest.totalEtaMin),
      unit: manifest?.totalEtaMin == null ? undefined : 'min',
      accent: 'var(--primary)',
      delta:
        etaDelta !== 0
          ? {
              text: `${etaDelta > 0 ? '+' : '−'}${Math.abs(etaDelta)} min`,
              tone: etaDelta > 0 ? 'error' : 'ok',
            }
          : undefined,
    },
    {
      label: 'Delivery',
      value: manifest?.deliveryMode ?? '—',
      accent: 'var(--truck-accent)',
      delta: diff?.previousMode ? { text: `was ${diff.previousMode}`, tone: 'accent' } : undefined,
    },
    {
      label: 'Handoff at',
      value: handoff,
      accent: 'var(--drone-accent)',
      delta: diff?.previousHandoffId
        ? { text: `was ${nameOf(diff.previousHandoffId)}`, tone: 'accent' }
        : undefined,
    },
    {
      label: 'Payload',
      value: manifest ? String(manifest.allocation.totalWeightKg) : '—',
      unit: manifest ? `/ ${manifest.allocation.capacityKg} kg` : undefined,
      accent: 'var(--warn)',
      delta:
        payloadDelta !== 0
          ? {
              text: `${payloadDelta > 0 ? '+' : '−'}${Math.abs(payloadDelta)} kg`,
              tone: payloadDelta > 0 ? 'ok' : 'error',
            }
          : undefined,
    },
  ];

  return (
    <section aria-label="Mission telemetry summary" aria-hidden={!manifest} className="kpi-grid">
      {cards.map((c) => (
        <div key={c.label} className="kpi-tile" style={{ borderTopColor: c.accent }}>
          <span className="kpi-label">{c.label}</span>
          <span className="kpi-value">
            {c.value}
            {c.unit && <small>{c.unit}</small>}
          </span>
          {c.delta && <span className={`kpi-delta tone-${c.delta.tone}`}>{c.delta.text}</span>}
        </div>
      ))}
    </section>
  );
}
