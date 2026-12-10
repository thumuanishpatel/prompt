import { useMemo, useState } from 'react';
import { isEdgePassable } from '../../shared/core/routing';
import type { MissionManifest, RoadNode, Scenario } from '../../shared/types';
import { chartGeometry, VIEW } from '../lib/chartGeometry';
import { mapDetail, type HoverTarget } from '../lib/mapDetails';
import { positionAt, trailAt, type Pt, type Timeline } from '../lib/playback';
import { WindDial } from './WindDial';

const FRAME = 20;
const GRID_STEP_DEG = 0.05;
const KM_PER_DEG_LAT = 111.32;
const SCALE_KM = 5;

interface OpsMapProps {
  scenario: Scenario;
  manifest: MissionManifest | null;
  blocked: ReadonlySet<string>;
  windKmh: number;
  busy?: boolean;
  previous?: MissionManifest | null;
  playT?: number | null;
  timeline?: Timeline | null;
  onToggleEdge?: (edgeId: string) => void;
}

type Hover = HoverTarget & { x: number; y: number };

const toPoints = (pts: readonly Pt[]) => pts.map((p) => `${p.x},${p.y}`).join(' ');

const NODE_SHAPES: Record<RoadNode['kind'], string> = {
  depot: 'M0,-9 L8,-4.5 L8,4.5 L0,9 L-8,4.5 L-8,-4.5 Z',
  clinic: 'M-3,-9 H3 V-3 H9 V3 H3 V9 H-3 V3 H-9 V-3 H-3 Z',
  village: 'M0,-8 L8,7 H-8 Z',
  junction: 'M-4.5,-4.5 H4.5 V4.5 H-4.5 Z',
  perimeter: 'M0,-9 L9,0 L0,9 L-9,0 Z',
};

const edgeKey = (a: string, b: string) => [a, b].sort().join('|');

function gridValues(min: number, max: number): number[] {
  const out: number[] = [];
  for (let v = Math.ceil(min / GRID_STEP_DEG) * GRID_STEP_DEG; v <= max; v += GRID_STEP_DEG) {
    out.push(Math.round(v * 1000) / 1000);
  }
  return out;
}

function insidePolygon(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Pt;
    const b = poly[j] as Pt;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

const SOUNDING_OFFSETS: readonly Pt[] = [-40, -20, 0, 20, 40].flatMap((dx) =>
  [-30, -15, 0, 15, 30].map((dy) => ({ x: dx, y: dy })),
);

function soundingSpot(poly: readonly Pt[], avoid: readonly Pt[]): Pt {
  const n = poly.length;
  const c = {
    x: poly.reduce((s, p) => s + p.x, 0) / n,
    y: poly.reduce((s, p) => s + p.y, 0) / n,
  };
  let best = c;
  let bestScore = -1;
  for (const o of SOUNDING_OFFSETS) {
    const cand = { x: c.x + o.x, y: c.y + o.y };
    if (!insidePolygon(cand, poly)) continue;
    const score = Math.min(...avoid.map((a) => Math.hypot(a.x - cand.x, (a.y - cand.y) * 2)));
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

/**
 * Tactical radar sector map: coordinate grid, concentric range rings, inundated zones with
 * depth callouts, interactive road vectors, emerald truck path, and orange UAV flight corridor.
 */
export function OpsMap({
  scenario,
  manifest,
  blocked,
  windKmh,
  busy = false,
  previous = null,
  playT = null,
  timeline = null,
  onToggleEdge,
}: OpsMapProps) {
  const { allPoints, project, pt } = useMemo(() => chartGeometry(scenario), [scenario]);
  const [hover, setHover] = useState<Hover | null>(null);
  const detail = hover ? mapDetail(hover, scenario, manifest, blocked) : null;
  const hoverAt = (target: HoverTarget, p: Pt) => setHover({ ...target, ...p });
  const clearHover = () => setHover(null);

  const lats = allPoints.map((p) => p.lat);
  const lons = allPoints.map((p) => p.lon);
  const env = {
    minLat: Math.min(...lats) - 0.15,
    maxLat: Math.max(...lats) + 0.15,
    minLon: Math.min(...lons) - 0.2,
    maxLon: Math.max(...lons) + 0.2,
  };
  const inner = { x0: FRAME, y0: FRAME, x1: VIEW.width - FRAME, y1: VIEW.height - FRAME };
  const latLines = gridValues(env.minLat, env.maxLat)
    .map((lat) => ({ lat, y: project({ lat, lon: env.minLon }).y }))
    .filter((l) => l.y > inner.y0 + 6 && l.y < inner.y1 - 6);
  const lonLines = gridValues(env.minLon, env.maxLon)
    .map((lon) => ({ lon, x: project({ lat: env.minLat, lon }).x }))
    .filter((l) => l.x > inner.x0 + 6 && l.x < inner.x1 - 6);

  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const scalePx = Math.abs(
    project({ lat: midLat, lon: lons[0] as number }).y -
      project({ lat: midLat + SCALE_KM / KM_PER_DEG_LAT, lon: lons[0] as number }).y,
  );
  const center = { x: VIEW.width / 2, y: VIEW.height / 2 };

  const avoidPts: Pt[] = [
    ...scenario.nodes.flatMap((n) => {
      const p = project(n.position);
      return [p, { x: p.x + 40, y: p.y }, { x: p.x + 80, y: p.y }];
    }),
    ...scenario.edges.flatMap((e) => {
      const a = pt(e.from);
      const b = pt(e.to);
      return [0.25, 0.5, 0.75].map((t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }));
    }),
  ];

  const truckPath = manifest?.truck?.path ?? [];
  const truckEdges = new Set(
    truckPath.slice(1).map((id, i) => edgeKey(truckPath[i] as string, id)),
  );
  const drone = manifest?.drone;
  const droneIds =
    drone?.status === 'ok' && drone.launchNodeId
      ? [drone.launchNodeId, ...drone.stops, drone.launchNodeId]
      : [];
  const closedCount = scenario.edges.filter(
    (e) => !isEdgePassable(e, scenario.truck, blocked),
  ).length;
  const description = `${scenario.title}. ${closedCount} of ${scenario.edges.length} roads closed to trucks. Wind ${windKmh} km/h from ${scenario.wind.fromDeg} degrees. ${
    manifest ? manifest.briefing : 'No mission dispatched yet.'
  }`;

  const prevTruck = previous?.truck?.path ?? [];
  const prevDrone =
    previous?.drone.status === 'ok' && previous.drone.launchNodeId
      ? [previous.drone.launchNodeId, ...previous.drone.stops, previous.drone.launchNodeId]
      : [];
  const showGhost =
    previous !== null &&
    (prevTruck.join('>') !== truckPath.join('>') || prevDrone.join('>') !== droneIds.join('>'));

  const playing = playT !== null && timeline !== null;
  const truckPos = playing ? positionAt(timeline.truck, playT) : null;
  const truckTrail = playing ? trailAt(timeline.truck, playT) : [];
  const droneVisible = playing && timeline.drone !== null && playT >= timeline.truck.end;
  const dronePos = droneVisible && timeline.drone ? positionAt(timeline.drone, playT) : null;
  const droneTrail = droneVisible && timeline.drone ? trailAt(timeline.drone, playT) : [];

  return (
    <figure className="m-0">
      <div className="chart-frame chart-scroll" data-busy={busy}>
        <div className="chart-canvas" onMouseLeave={clearHover}>
          <svg
            viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
            role="img"
            aria-labelledby="map-title map-desc"
            className="chart-svg block h-auto w-full"
          >
            <title id="map-title">Regional operations map</title>
            <desc id="map-desc">{description}</desc>
            <defs>
              <pattern
                id="flood-grid"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="var(--water-ink)"
                  strokeWidth="1"
                  strokeOpacity="0.35"
                />
              </pattern>
              <clipPath id="radar-frame">
                <rect
                  x={inner.x0}
                  y={inner.y0}
                  width={inner.x1 - inner.x0}
                  height={inner.y1 - inner.y0}
                  rx={4}
                />
              </clipPath>
              <marker
                id="drone-arrow"
                viewBox="0 0 10 10"
                refX="5"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0,1 L9,5 L0,9 Z" fill="var(--drone-accent)" />
              </marker>
            </defs>

            <rect width={VIEW.width} height={VIEW.height} fill="var(--land)" />

            <g clipPath="url(#radar-frame)">
              {/* Coordinate grid */}
              {latLines.map((l) => (
                <line
                  key={`lat${l.lat}`}
                  x1={inner.x0}
                  x2={inner.x1}
                  y1={l.y}
                  y2={l.y}
                  stroke="var(--land-edge)"
                  strokeWidth={0.9}
                />
              ))}
              {lonLines.map((l) => (
                <line
                  key={`lon${l.lon}`}
                  y1={inner.y0}
                  y2={inner.y1}
                  x1={l.x}
                  x2={l.x}
                  stroke="var(--land-edge)"
                  strokeWidth={0.9}
                />
              ))}

              {/* Concentric radar range rings */}
              {[1, 2, 3].map((ring) => (
                <circle
                  key={ring}
                  cx={center.x}
                  cy={center.y}
                  r={ring * scalePx}
                  fill="none"
                  stroke="var(--rule)"
                  strokeWidth={0.8}
                  strokeDasharray="3 5"
                  opacity={0.65}
                />
              ))}

              {/* Flood zones */}
              {scenario.floodZones.map((zone) => {
                const pts = zone.polygon.map((c) => project(c));
                const points = toPoints(pts);
                const c = soundingSpot(pts, avoidPts);
                return (
                  <g
                    key={zone.id}
                    onMouseEnter={() => hoverAt({ kind: 'zone', id: zone.id }, c)}
                    onMouseLeave={clearHover}
                  >
                    <polygon points={points} fill="var(--water)" fillOpacity={0.55} />
                    <polygon points={points} fill="url(#flood-grid)" />
                    <polygon
                      points={points}
                      fill="none"
                      stroke="var(--water-ink)"
                      strokeWidth={1.3}
                      strokeLinejoin="round"
                    />
                    <text
                      className="sounding"
                      x={c.x}
                      y={c.y + 4}
                      textAnchor="middle"
                      fontSize={12.5}
                      fill="var(--water-ink)"
                      paintOrder="stroke"
                      stroke="var(--land)"
                      strokeWidth={4}
                    >
                      {`${zone.depthM} m`}
                    </text>
                  </g>
                );
              })}

              {/* Road network */}
              {scenario.edges.map((edge) => {
                const a = pt(edge.from);
                const b = pt(edge.to);
                const closed = !isEdgePassable(edge, scenario.truck, blocked);
                const stroke = closed
                  ? 'var(--hazard)'
                  : edge.floodDepthM > 0
                    ? 'var(--water-ink)'
                    : 'var(--road)';
                const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
                return (
                  <g key={edge.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="var(--land)"
                      strokeWidth={7}
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={stroke}
                      strokeWidth={truckEdges.has(edgeKey(edge.from, edge.to)) ? 2 : 2.8}
                      strokeDasharray={closed ? '6 5' : undefined}
                      strokeLinecap="round"
                    />
                    {closed && (
                      <path
                        d={`M${mid.x - 5},${mid.y - 5} L${mid.x + 5},${mid.y + 5} M${mid.x + 5},${mid.y - 5} L${mid.x - 5},${mid.y + 5}`}
                        stroke="var(--hazard)"
                        strokeWidth={2.4}
                        strokeLinecap="round"
                      />
                    )}
                  </g>
                );
              })}

              {/* Previous plan ghost */}
              {showGhost && (
                <g className="ghost-route" opacity={0.75}>
                  {prevTruck.length > 1 && (
                    <polyline
                      points={toPoints(prevTruck.map(pt))}
                      fill="none"
                      stroke="var(--ink)"
                      strokeWidth={3}
                      strokeDasharray="1 7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {prevDrone.length > 1 && (
                    <polyline
                      points={toPoints(prevDrone.map(pt))}
                      fill="none"
                      stroke="var(--drone-accent)"
                      strokeWidth={2}
                      strokeDasharray="1 6"
                      strokeLinecap="round"
                    />
                  )}
                </g>
              )}

              {/* Active truck vector */}
              {truckPath.length > 1 && (
                <polyline
                  key={`route-${manifest?.missionId}`}
                  className="route-draw"
                  opacity={playing ? 0.35 : 1}
                  pathLength={1}
                  points={toPoints(truckPath.map(pt))}
                  fill="none"
                  stroke="var(--truck-accent)"
                  strokeWidth={5.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Active UAV corridor */}
              {droneIds.length > 1 && (
                <polyline
                  className="drone-corridor"
                  points={toPoints(droneIds.map(pt))}
                  fill="none"
                  stroke="var(--drone-accent)"
                  strokeWidth={2.5}
                  strokeDasharray="9 5"
                  markerMid="url(#drone-arrow)"
                  opacity={playing ? 0.45 : 1}
                />
              )}

              {/* Interactive road hit targets */}
              {scenario.edges.map((edge) => {
                const a = pt(edge.from);
                const b = pt(edge.to);
                const hovered = hover?.kind === 'edge' && hover.id === edge.id;
                return (
                  <line
                    key={`hit-${edge.id}`}
                    data-edge={edge.id}
                    className="road-hit"
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={hovered ? 'var(--primary)' : 'transparent'}
                    strokeOpacity={hovered ? 0.25 : 1}
                    strokeWidth={16}
                    strokeLinecap="round"
                    onMouseEnter={() =>
                      hoverAt(
                        { kind: 'edge', id: edge.id },
                        { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
                      )
                    }
                    onClick={() => onToggleEdge?.(edge.id)}
                  />
                );
              })}

              {/* Sector nodes */}
              {scenario.nodes.map((node) => {
                const { x, y } = project(node.position);
                const isRendezvous = manifest?.rendezvousNodeId === node.id;
                const isDepot = node.id === scenario.depotId;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${x},${y})`}
                    onMouseEnter={() => hoverAt({ kind: 'node', id: node.id }, { x, y })}
                    onMouseLeave={clearHover}
                  >
                    <circle r={14} fill="transparent" />
                    {isRendezvous && (
                      <>
                        <circle
                          className="handoff-pulse"
                          r={11}
                          fill="none"
                          stroke="var(--drone-accent)"
                          strokeWidth={2}
                        />
                        <circle r={15} fill="none" stroke="var(--drone-accent)" strokeWidth={2.2} />
                      </>
                    )}
                    <path
                      d={NODE_SHAPES[node.kind]}
                      fill={
                        node.kind === 'clinic'
                          ? 'var(--hazard)'
                          : isDepot
                            ? 'var(--truck-accent)'
                            : node.kind === 'perimeter'
                              ? 'var(--primary)'
                              : 'var(--ink)'
                      }
                      stroke="var(--land)"
                      strokeWidth={2}
                    />
                    <text
                      x={13}
                      y={4}
                      fontSize={12}
                      fontWeight={node.kind === 'clinic' || isDepot ? 720 : 540}
                      fill="var(--ink)"
                      paintOrder="stroke"
                      stroke="var(--land)"
                      strokeWidth={4}
                      strokeLinejoin="round"
                    >
                      {node.name}
                    </text>
                  </g>
                );
              })}

              {/* Playback trails & live markers */}
              {truckTrail.length > 1 && (
                <polyline
                  points={toPoints(truckTrail)}
                  fill="none"
                  stroke="var(--truck-accent)"
                  strokeWidth={5.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {droneTrail.length > 1 && (
                <polyline
                  points={toPoints(droneTrail)}
                  fill="none"
                  stroke="var(--drone-accent)"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {truckPos && (
                <g className="vehicle" transform={`translate(${truckPos.x},${truckPos.y})`}>
                  <rect
                    x={-11}
                    y={-8}
                    width={22}
                    height={16}
                    rx={3}
                    fill="var(--truck-accent)"
                    stroke="var(--land)"
                    strokeWidth={2}
                  />
                  <path d="M-6,-3 h7 v6 h-7 z M2,-1 h3 l2,2 v2 h-5 z" fill="var(--land)" />
                </g>
              )}
              {dronePos && (
                <g className="vehicle" transform={`translate(${dronePos.x},${dronePos.y})`}>
                  <circle r={13} fill="var(--land)" opacity={0.9} />
                  <path
                    d="M-7,-7 L7,7 M7,-7 L-7,7"
                    stroke="var(--drone-accent)"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                  {[-7, 7].flatMap((dx) =>
                    [-7, 7].map((dy) => (
                      <circle
                        key={`${dx}${dy}`}
                        cx={dx}
                        cy={dy}
                        r={3.2}
                        fill="none"
                        stroke="var(--drone-accent)"
                        strokeWidth={1.6}
                      />
                    )),
                  )}
                </g>
              )}

              {/* Scale bar */}
              <g transform={`translate(${inner.x0 + 16},${inner.y1 - 20})`}>
                <rect
                  x={-6}
                  y={-16}
                  width={scalePx + 42}
                  height={26}
                  rx={3}
                  fill="var(--sheet)"
                  opacity={0.9}
                />
                <rect x={0} y={0} width={scalePx / 2} height={4.5} fill="var(--primary)" />
                <rect
                  x={scalePx / 2}
                  y={0}
                  width={scalePx / 2}
                  height={4.5}
                  fill="var(--land)"
                  stroke="var(--primary)"
                  strokeWidth={1}
                />
                <text x={0} y={-5} fontSize={10.5} fill="var(--ink)">
                  0
                </text>
                <text x={scalePx} y={-5} fontSize={10.5} fill="var(--ink)" textAnchor="middle">
                  {`${SCALE_KM} km`}
                </text>
              </g>
            </g>

            {/* Outer tactical frame */}
            <rect
              x={inner.x0}
              y={inner.y0}
              width={inner.x1 - inner.x0}
              height={inner.y1 - inner.y0}
              rx={4}
              fill="none"
              stroke="var(--rule-strong)"
              strokeWidth={1.2}
            />

            <WindDial
              x={inner.x1 - 56}
              y={inner.y0 + 56}
              windKmh={windKmh}
              windFromDeg={scenario.wind.fromDeg}
              ceilingKmh={scenario.drone.maxWindKmh}
            />
          </svg>

          {detail && hover && (
            <div
              className="map-tip"
              aria-hidden="true"
              style={{
                left: `${(hover.x / VIEW.width) * 100}%`,
                top: `${(hover.y / VIEW.height) * 100}%`,
              }}
            >
              <strong>{detail.title}</strong>
              {detail.lines.map((line) => (
                <span key={line}>{line}</span>
              ))}
              {detail.action && onToggleEdge && <em>{detail.action}</em>}
            </div>
          )}
        </div>
      </div>

      <p className="pan-hint muted mt-2 text-xs">Swipe sideways to pan the sector radar.</p>

      <figcaption className="legend mt-3">
        <span className="legend-item">
          <svg aria-hidden="true" width="24" height="8">
            <line
              x1="2"
              y1="4"
              x2="22"
              y2="4"
              stroke="var(--truck-accent)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
          Truck vector
        </span>
        <span className="legend-item">
          <svg aria-hidden="true" width="24" height="8">
            <line
              x1="1"
              y1="4"
              x2="23"
              y2="4"
              stroke="var(--drone-accent)"
              strokeWidth="2.5"
              strokeDasharray="6 3"
            />
          </svg>
          UAV corridor
        </span>
        <span className="legend-item">
          <svg aria-hidden="true" width="14" height="14">
            <circle
              cx="7"
              cy="7"
              r="5.5"
              fill="none"
              stroke="var(--drone-accent)"
              strokeWidth="2"
            />
          </svg>
          Handoff pad
        </span>
        {showGhost && (
          <span className="legend-item">
            <svg aria-hidden="true" width="24" height="8">
              <line
                x1="2"
                y1="4"
                x2="22"
                y2="4"
                stroke="var(--ink)"
                strokeWidth="3"
                strokeDasharray="1 6"
                strokeLinecap="round"
              />
            </svg>
            Previous plan
          </span>
        )}
        <span className="legend-item">
          <svg aria-hidden="true" width="24" height="8">
            <line
              x1="2"
              y1="4"
              x2="22"
              y2="4"
              stroke="var(--hazard)"
              strokeWidth="2.8"
              strokeDasharray="5 4"
            />
          </svg>
          Closed road
        </span>
        <span className="legend-item">
          <svg aria-hidden="true" width="24" height="8">
            <line
              x1="2"
              y1="4"
              x2="22"
              y2="4"
              stroke="var(--water-ink)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </svg>
          Fordable water
        </span>
        <span className="legend-item">
          <svg aria-hidden="true" width="16" height="12">
            <rect
              x="1"
              y="1"
              width="14"
              height="10"
              fill="var(--water)"
              stroke="var(--water-ink)"
            />
          </svg>
          Inundation depth (m)
        </span>
      </figcaption>
    </figure>
  );
}
