import type { AgentTraceStep } from '../../shared/types';

interface SwarmTraceProps {
  trace: readonly AgentTraceStep[];
}

const MODE_LABEL: Record<AgentTraceStep['mode'], string> = {
  gemini: 'Gemini',
  fallback: 'Fallback',
  demo: 'Demo',
  cached: 'Cached',
};

/** Card-based execution pipeline of the four autonomous swarm agents. */
export function SwarmTrace({ trace }: SwarmTraceProps) {
  if (trace.length === 0) {
    return (
      <p className="muted text-sm">Dispatch a scenario to inspect the 4-agent swarm pipeline.</p>
    );
  }
  return (
    <ol className="pipeline">
      {trace.map((step, i) => (
        <li key={step.agent} className="agent-card">
          <span className={`agent-index tone-${step.status}`} aria-hidden="true">
            {i + 1}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold">
                <span className="sr-only">{i + 1}. </span>
                {step.agent}
              </span>
              <span className={`pill tone-${step.status}`}>{step.status}</span>
              <span className="pill tone-accent">{MODE_LABEL[step.mode]}</span>
            </div>
            <p className="mt-1.5 text-[0.9rem] leading-relaxed">{step.summary}</p>
            {step.note && <p className="serif-voice muted mt-1.5 italic">“{step.note}”</p>}
            <p className="muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <code>{step.tool}</code>
              <span>{step.durationMs} ms</span>
              <span>
                {step.tokens.input} in / {step.tokens.output} out tokens
              </span>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
