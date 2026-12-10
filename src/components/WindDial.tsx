interface WindDialProps {
  x: number;
  y: number;
  windKmh: number;
  windFromDeg: number;
  ceilingKmh: number;
}

/** Instrument-style wind-vector HUD dial showing wind direction and UAV ceiling threshold. */
export function WindDial({ x, y, windKmh, windFromDeg, ceilingKmh }: WindDialProps) {
  const windToward = (windFromDeg + 180) % 360;
  const overCeiling = windKmh > ceilingKmh;
  const vectorColor = overCeiling ? 'var(--hazard)' : 'var(--water-ink)';

  return (
    <g transform={`translate(${x},${y})`}>
      <circle
        r={38}
        fill="var(--sheet)"
        fillOpacity={0.92}
        stroke="var(--rule-strong)"
        strokeWidth={1.2}
      />
      <circle r={30} fill="none" stroke="var(--rule)" strokeWidth={0.8} strokeDasharray="2 3" />
      {[0, 90, 180, 270].map((deg) => (
        <line
          key={deg}
          y1={-38}
          y2={-32}
          stroke="var(--ink)"
          strokeWidth={1.4}
          transform={`rotate(${deg})`}
        />
      ))}
      <text y={-20} fontSize={9.5} fontWeight={750} textAnchor="middle" fill="var(--muted)">
        N
      </text>
      <g transform={`rotate(${windToward})`}>
        <path d="M0,18 L0,-12" stroke={vectorColor} strokeWidth={2.8} strokeLinecap="round" />
        <path d="M-5.5,-7 L0,-19 L5.5,-7 Z" fill={vectorColor} />
      </g>
      <rect
        x={-45}
        y={44}
        width={90}
        height={19}
        rx={4}
        fill="var(--sheet)"
        stroke="var(--rule)"
        strokeWidth={0.8}
      />
      <text
        y={57}
        textAnchor="middle"
        fontSize={11.5}
        fontWeight={700}
        fill={overCeiling ? 'var(--hazard)' : 'var(--ink)'}
      >
        {`Wind ${windKmh} km/h`}
      </text>
    </g>
  );
}
