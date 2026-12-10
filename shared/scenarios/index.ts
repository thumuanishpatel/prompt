import type { Drone, MedicalKit, Overrides, Scenario, ScenarioId, Truck } from '../types.js';
import { FLOOD_ZONES, MONSOON_EDGES, RECEDING_EDGES, REGION_NODES, buildEdges } from './region.js';

const TRUCK: Truck = { id: 'RIG-14', speedKmh: 40, maxWadingDepthM: 0.5, maxPayloadKg: 800 };

const DRONE: Drone = {
  id: 'AERO-MED-9',
  cruiseKmh: 72,
  maxPayloadKg: 5,
  batteryWh: 900,
  whPerKm: 12,
  maxWindKmh: 45,
  reservePct: 20,
};

const kit = (
  sku: string,
  name: string,
  weightKg: number,
  clinicalUrgency: number,
  destinationId: string,
): MedicalKit => ({ sku, name, weightKg, clinicalUrgency, destinationId });

const ANTARVEDI_KITS: MedicalKit[] = [
  kit('SER-04', 'Polyvalent antivenom vials', 0.9, 96, 'cl-antarvedi'),
  kit('INS-08', 'Cold-chain insulin pack', 1.1, 91, 'cl-antarvedi'),
  kit('BLD-12', 'O-neg packed red cells', 1.6, 88, 'cl-antarvedi'),
  kit('ABX-06', 'Broad-spectrum IV antibiotics', 1.7, 84, 'cl-antarvedi'),
  kit('ORS-40', 'Oral rehydration cartons', 2.4, 72, 'cl-antarvedi'),
  kit('TRM-10', 'Surgical trauma pack', 2.1, 62, 'cl-antarvedi'),
];

/** Three one-click delta flood response presets. */
export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'monsoon-surge',
    title: 'Delta Surge',
    summary:
      'Vainateya Bridge is submerged at 1.3 m. Heavy rigs detour to a dry embankment pad and transfer critical cargo to the UAV.',
    depotId: 'hub-amalapuram',
    nodes: [...REGION_NODES],
    edges: buildEdges(MONSOON_EDGES),
    floodZones: FLOOD_ZONES,
    wind: { speedKmh: 19, fromDeg: 215 },
    truck: TRUCK,
    drone: DRONE,
    kits: ANTARVEDI_KITS,
  },
  {
    id: 'high-wind-abort',
    title: 'Gale-Force Abort',
    summary:
      'A 56 km/h coastal squall breaches the 45 km/h UAV ceiling. Receding bridge water allows the truck to ford directly to the clinic.',
    depotId: 'hub-amalapuram',
    nodes: [...REGION_NODES],
    edges: buildEdges(RECEDING_EDGES),
    floodZones: FLOOD_ZONES,
    wind: { speedKmh: 56, fromDeg: 245 },
    truck: TRUCK,
    drone: DRONE,
    kits: ANTARVEDI_KITS,
  },
  {
    id: 'dual-clinic-triage',
    title: 'Twin-Island Triage',
    summary:
      'Antarvedi and Yanam clinics request 11.4 kg of stock against a 5 kg drone cap. Knapsack triage prioritizes life-saving urgency.',
    depotId: 'hub-amalapuram',
    nodes: [...REGION_NODES],
    edges: buildEdges(MONSOON_EDGES),
    floodZones: FLOOD_ZONES,
    wind: { speedKmh: 21, fromDeg: 195 },
    truck: TRUCK,
    drone: DRONE,
    kits: [
      kit('SER-04', 'Polyvalent antivenom vials', 0.9, 96, 'cl-antarvedi'),
      kit('INS-08', 'Cold-chain insulin pack', 1.1, 91, 'cl-antarvedi'),
      kit('ORS-40', 'Oral rehydration cartons', 2.4, 70, 'cl-antarvedi'),
      kit('OXY-22', 'Portable O2 concentrator cell', 2.3, 93, 'cl-yanam'),
      kit('OBS-15', 'Obstetric hemorrhage kit', 1.5, 87, 'cl-yanam'),
      kit('ABX-06', 'Broad-spectrum IV antibiotics', 1.9, 85, 'cl-yanam'),
      kit('BLD-12', 'O-neg packed red cells', 1.3, 42, 'cl-yanam'),
    ],
  },
];

/** Looks up a preset scenario by id. */
export function getScenario(id: ScenarioId): Scenario {
  const scenario = SCENARIOS.find((s) => s.id === id);
  if (!scenario) throw new Error(`Unknown scenario ${id}`);
  return scenario;
}

interface ResolvedScenario {
  scenario: Scenario;
  blocked: ReadonlySet<string>;
}

/** Applies operator what-if overrides (road closures, wind speed) immutably. */
export function resolveScenario(id: ScenarioId, overrides: Overrides): ResolvedScenario {
  const base = getScenario(id);
  const validEdges = new Set(base.edges.map((e) => e.id));
  const blocked = new Set(overrides.blockedEdgeIds.filter((edgeId) => validEdges.has(edgeId)));
  const wind =
    overrides.windKmh === undefined ? base.wind : { ...base.wind, speedKmh: overrides.windKmh };
  return { scenario: { ...base, wind }, blocked };
}
