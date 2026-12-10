import { haversineKm, round } from '../core/geo.js';
import type { RoadEdge, RoadNode } from '../types.js';

/** Ratio of road length to great-circle distance across delta embankments. */
const ROAD_TORTUOSITY = 1.28;

/** Fictional Godavari-delta operating region used across all crisis presets. */
export const REGION_NODES: readonly RoadNode[] = [
  {
    id: 'hub-amalapuram',
    name: 'Amalapuram Supply Hub',
    kind: 'depot',
    position: { lat: 16.58, lon: 82.0 },
    dry: true,
  },
  {
    id: 'jn-razole',
    name: 'Razole Causeway',
    kind: 'junction',
    position: { lat: 16.55, lon: 82.07 },
    dry: true,
  },
  {
    id: 'jn-kothapeta',
    name: 'Kothapeta Bypass',
    kind: 'junction',
    position: { lat: 16.51, lon: 81.99 },
    dry: true,
  },
  {
    id: 'jn-vainateya',
    name: 'Vainateya Bridge',
    kind: 'junction',
    position: { lat: 16.49, lon: 82.08 },
    dry: false,
  },
  {
    id: 'pad-mummidivaram',
    name: 'Mummidivaram Helipad',
    kind: 'perimeter',
    position: { lat: 16.54, lon: 82.15 },
    dry: true,
  },
  {
    id: 'pad-sakhinetipalli',
    name: 'Sakhinetipalli Levee',
    kind: 'perimeter',
    position: { lat: 16.46, lon: 82.03 },
    dry: true,
  },
  {
    id: 'vil-katrenikona',
    name: 'Katrenikona Sector',
    kind: 'village',
    position: { lat: 16.49, lon: 82.16 },
    dry: false,
  },
  {
    id: 'vil-malkipuram',
    name: 'Malkipuram Ward',
    kind: 'village',
    position: { lat: 16.42, lon: 82.07 },
    dry: false,
  },
  {
    id: 'cl-antarvedi',
    name: 'Antarvedi Field Clinic',
    kind: 'clinic',
    position: { lat: 16.45, lon: 82.12 },
    dry: false,
  },
  {
    id: 'cl-yanam',
    name: 'Yanam Relief Clinic',
    kind: 'clinic',
    position: { lat: 16.5, lon: 82.21 },
    dry: false,
  },
];

const nodeById = new Map(REGION_NODES.map((n) => [n.id, n]));

type EdgeSpec = readonly [
  id: string,
  from: string,
  to: string,
  depthM: number,
  impassable: boolean,
];

/** Builds road edges whose length derives from node geometry so km >= great-circle distance. */
export function buildEdges(specs: readonly EdgeSpec[]): RoadEdge[] {
  return specs.map(([id, from, to, floodDepthM, impassable]) => {
    const a = nodeById.get(from);
    const b = nodeById.get(to);
    if (!a || !b) throw new Error(`Unknown node in edge ${id}`);
    return {
      id,
      from,
      to,
      km: round(haversineKm(a.position, b.position) * ROAD_TORTUOSITY, 2),
      floodDepthM,
      impassable,
    };
  });
}

/** Peak-cyclone road state: bridge spans and coastal spurs are submerged. */
export const MONSOON_EDGES: readonly EdgeSpec[] = [
  ['r1', 'hub-amalapuram', 'jn-razole', 0, false],
  ['r2', 'hub-amalapuram', 'jn-kothapeta', 0, false],
  ['r3', 'jn-razole', 'pad-mummidivaram', 0.12, false],
  ['r4', 'jn-kothapeta', 'pad-sakhinetipalli', 0.18, false],
  ['r5', 'jn-razole', 'jn-vainateya', 0.95, false],
  ['r6', 'jn-kothapeta', 'jn-vainateya', 0.72, false],
  ['r7', 'jn-vainateya', 'cl-antarvedi', 1.3, true],
  ['r8', 'pad-mummidivaram', 'vil-katrenikona', 0.85, false],
  ['r9', 'vil-katrenikona', 'cl-yanam', 1.05, true],
  ['r10', 'pad-sakhinetipalli', 'vil-malkipuram', 0.65, false],
  ['r11', 'vil-malkipuram', 'cl-antarvedi', 0.9, false],
  ['r12', 'jn-vainateya', 'vil-katrenikona', 1.15, true],
];

/** Receding-water state: the bypass -> Vainateya Bridge -> Antarvedi corridor becomes fordable. */
export const RECEDING_EDGES: readonly EdgeSpec[] = MONSOON_EDGES.map((spec) => {
  if (spec[0] === 'r6') return ['r6', 'jn-kothapeta', 'jn-vainateya', 0.32, false] as const;
  if (spec[0] === 'r7') return ['r7', 'jn-vainateya', 'cl-antarvedi', 0.42, false] as const;
  return spec;
});

export const FLOOD_ZONES = [
  {
    id: 'fz-delta-core',
    depthM: 1.2,
    polygon: [
      { lat: 16.515, lon: 82.045 },
      { lat: 16.51, lon: 82.115 },
      { lat: 16.46, lon: 82.155 },
      { lat: 16.41, lon: 82.105 },
      { lat: 16.425, lon: 82.045 },
      { lat: 16.475, lon: 82.05 },
    ],
  },
  {
    id: 'fz-coastal-east',
    depthM: 0.95,
    polygon: [
      { lat: 16.52, lon: 82.145 },
      { lat: 16.525, lon: 82.235 },
      { lat: 16.475, lon: 82.24 },
      { lat: 16.47, lon: 82.15 },
    ],
  },
];
