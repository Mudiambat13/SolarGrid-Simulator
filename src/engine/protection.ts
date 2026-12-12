import { formatSimTime } from './physics';
import type { ActiveFaultRecord, FaultType, SimulationState } from '../types/simulation';

export const FAULT_CATALOG: Array<{
  type: FaultType;
  labelEn: string;
  labelFr: string;
  relay: string;
  defaultTarget: string;
}> = [
  {
    type: 'phase_to_ground',
    labelEn: 'Single Phase-to-Ground Fault (L-G)',
    labelFr: 'Défaut Phase-Terre (L-G)',
    relay: 'ANSI 51N / 67N Earth Fault Relay',
    defaultTarget: 'LINE-110-SOLAR',
  },
  {
    type: 'phase_to_phase',
    labelEn: 'Phase-to-Phase Short Circuit (L-L)',
    labelFr: 'Court-Circuit Biphasé (L-L)',
    relay: 'ANSI 50/51 Overcurrent & 21 Distance',
    defaultTarget: 'LINE-66-RING',
  },
  {
    type: 'three_phase_short_circuit',
    labelEn: 'Three-Phase Symmetrical Short Circuit (3Φ)',
    labelFr: 'Court-Circuit Triphasé Symétrique (3Φ)',
    relay: 'ANSI 50 Instantaneous Overcurrent (25 ms)',
    defaultTarget: 'LINE-220-NORTH',
  },
  {
    type: 'transformer_overload',
    labelEn: 'Power Transformer Thermal Overload',
    labelFr: 'Surcharge Thermique Transformateur',
    relay: 'ANSI 49 Thermal & 51 Overload Relay',
    defaultTarget: 'TX-HV-01',
  },
  {
    type: 'line_overload',
    labelEn: 'Transmission Line Thermal Overload',
    labelFr: 'Surcharge Ligne de Transport',
    relay: 'ANSI 51 Timed Overcurrent Relay',
    defaultTarget: 'LINE-33-DIST',
  },
  {
    type: 'voltage_drop',
    labelEn: 'Severe Voltage Sag / Undervoltage (<0.85 pu)',
    labelFr: 'Creux de Tension / Sous-Tension (<0,85 pu)',
    relay: 'ANSI 27 Undervoltage Protection',
    defaultTarget: 'GRID-110KV',
  },
  {
    type: 'overvoltage',
    labelEn: 'Transient Overvoltage (>1.15 pu)',
    labelFr: 'Surtension Transitoire (>1,15 pu)',
    relay: 'ANSI 59 Overvoltage Protection',
    defaultTarget: 'GRID-110KV',
  },
  {
    type: 'underfrequency',
    labelEn: 'System Underfrequency (<49.2 Hz)',
    labelFr: 'Sous-Fréquence Réseau (<49,2 Hz)',
    relay: 'ANSI 81U Underfrequency Load Shedding',
    defaultTarget: 'GRID-110KV',
  },
  {
    type: 'overfrequency',
    labelEn: 'System Overfrequency (>50.8 Hz)',
    labelFr: 'Sur-Fréquence Réseau (>50,8 Hz)',
    relay: 'ANSI 81O Overfrequency Governor Trip',
    defaultTarget: 'GEN-THERM-01',
  },
  {
    type: 'generator_failure',
    labelEn: 'Generator Stator / Excitation Failure',
    labelFr: 'Défaillance Alternateur / Excitation',
    relay: 'ANSI 87G Generator Differential',
    defaultTarget: 'GEN-HYDRO-01',
  },
  {
    type: 'communication_failure',
    labelEn: 'SCADA RTU / IEC 61850 Telemetry Loss',
    labelFr: 'Perte Télémesure RTU / IEC 61850',
    relay: 'SCADA Watchdog / IEC 61850 GOOSE Timeout',
    defaultTarget: 'SUB-PV-110',
  },
];

export function executeFaultProtection(
  state: SimulationState,
  faultType: FaultType,
  targetId: string
): SimulationState {
  const timeStr = formatSimTime(state.weather.timeOfDayHours);
  const meta = FAULT_CATALOG.find((f) => f.type === faultType) ?? FAULT_CATALOG[0];
  let faultCurrentKa = 0;
  let targetName = targetId;
  const breakersOpened: string[] = [];
  let isolatedSection = targetId;

  let nextGenerators = state.generators;
  let nextLines = state.transmissionLines;
  let nextTransformers = state.transformers;
  let nextGrid = state.grid;
  let nextSubstations = state.substations;
  let nextConsumers = state.consumers;

  // Apply realistic physical fault & protection breaker trip
  if (faultType === 'phase_to_ground' || faultType === 'phase_to_phase' || faultType === 'three_phase_short_circuit' || faultType === 'line_overload') {
    const line = state.transmissionLines.find((l) => l.id === targetId) ?? state.transmissionLines[0];
    targetName = line.name;
    const baseFaultKa = line.voltageKv >= 200 ? 18.4 : line.voltageKv >= 100 ? 14.2 : 9.6;
    faultCurrentKa =
      faultType === 'three_phase_short_circuit'
        ? Number((baseFaultKa * 1.35).toFixed(2))
        : faultType === 'phase_to_phase'
          ? Number((baseFaultKa * 0.87).toFixed(2))
          : faultType === 'phase_to_ground'
            ? Number((baseFaultKa * 0.72).toFixed(2))
            : Number(((line.currentA / 1000) * 1.45).toFixed(2));

    nextLines = state.transmissionLines.map((l) =>
      l.id === line.id
        ? {
            ...l,
            faulted: true,
            relayTripped: true,
            breakerClosed: false,
            status: 'fault',
          }
        : l
    );
    breakersOpened.push(`CB-${line.id}`);
    isolatedSection = `${line.fromSubstation} ↔ ${line.toSubstation} (${line.voltageKv} kV)`;

    // If radial topology is active and 33 kV distribution trunk trips, radial downstream consumers lose supply
    if (line.id === 'LINE-33-DIST' && state.ems.distributionTopology === 'radial') {
      nextConsumers = state.consumers.map((c) =>
        c.priority > 1 ? { ...c, loadSheddingActive: true, status: 'fault' } : c
      );
    }
  } else if (faultType === 'transformer_overload') {
    const tx = state.transformers.find((t) => t.id === targetId) ?? state.transformers[2];
    targetName = tx.name;
    faultCurrentKa = Number(((tx.primaryCurrentA / 1000) * 1.55).toFixed(2));
    nextTransformers = state.transformers.map((t) =>
      t.id === tx.id
        ? { ...t, loadingPct: 132, temperatureC: 114, relayTripped: true, breakerClosed: false, status: 'fault' }
        : t
    );
    breakersOpened.push(`CB-${tx.id}-HV`, `CB-${tx.id}-LV`);
    isolatedSection = `${tx.name} (${tx.primaryKv}/${tx.secondaryKv} kV)`;
  } else if (faultType === 'generator_failure' || faultType === 'overfrequency') {
    const gen = state.generators.find((g) => g.id === targetId) ?? state.generators[0];
    targetName = gen.name;
    faultCurrentKa = faultType === 'generator_failure' ? 11.8 : 0.4;
    nextGenerators = state.generators.map((g) =>
      g.id === gen.id ? { ...g, faulted: true, breakerClosed: false, status: 'fault' } : g
    );
    breakersOpened.push(`GCB-${gen.id}`);
    isolatedSection = `${gen.name} Unit Bus`;
    if (faultType === 'overfrequency') {
      nextGrid = { ...nextGrid, frequencyHz: 50.92, status: 'warning' };
    }
  } else if (faultType === 'voltage_drop' || faultType === 'overvoltage' || faultType === 'underfrequency') {
    targetName = '110 kV Grid Intertie & Bus';
    faultCurrentKa = faultType === 'voltage_drop' ? 6.4 : 0.2;
    if (faultType === 'underfrequency') {
      // ANSI 81U drops Priority 3 sheddable load
      nextGrid = { ...nextGrid, frequencyHz: 48.85, status: 'fault' };
      nextConsumers = state.consumers.map((c) =>
        c.priority === 3 ? { ...c, loadSheddingActive: true, status: 'fault' } : c
      );
      breakersOpened.push('FEEDER-F3-UFLS');
      isolatedSection = 'UFLS Stage 1 Sheddable Feeders (48.85 Hz)';
    } else if (faultType === 'overvoltage') {
      nextGrid = { ...nextGrid, voltageKv: nextGrid.nominalVoltageKv * 1.17, status: 'fault' };
      breakersOpened.push('CB-CAP-BANK', 'CB-GRID-110KV');
      isolatedSection = 'Capacitor Bank & Grid Tie (1.17 pu)';
    } else {
      nextGrid = { ...nextGrid, voltageKv: nextGrid.nominalVoltageKv * 0.78, gridFaultActive: true, connected: false, status: 'fault' };
      breakersOpened.push('CB-GRID-110KV');
      isolatedSection = '110 kV Grid POI (0.78 pu Sag)';
    }
  } else if (faultType === 'communication_failure') {
    const sub = state.substations.find((s) => s.id === targetId) ?? state.substations[1];
    targetName = sub.name;
    faultCurrentKa = 0;
    nextSubstations = state.substations.map((s) =>
      s.id === sub.id ? { ...s, rtuConnected: false, status: 'warning' } : s
    );
    nextGrid = { ...nextGrid, communicationOk: false };
    isolatedSection = `${sub.name} RTU Telemetry Link`;
  }

  const record: ActiveFaultRecord = {
    id: `FLT-${Date.now().toString(36)}`,
    faultType,
    targetId,
    targetName,
    faultCurrentKa,
    relayTriggered: meta.relay,
    breakersOpened,
    isolatedSection,
    timestamp: timeStr,
    cleared: false,
    sequenceStepsEn: [
      `1. Fault Inception: ${meta.labelEn} detected on ${targetName}${faultCurrentKa > 0 ? ` (${faultCurrentKa} kA)` : ''}.`,
      `2. Instrument Transformers: CT/VT secondary signals exceed pickup threshold.`,
      `3. Relay Pickup & Trip: ${meta.relay} issues trip command within protection zone.`,
      `4. Breaker Opening: ${breakersOpened.length > 0 ? breakersOpened.join(', ') : 'Watchdog Failover'} opened to clear arc.`,
      `5. Topology Isolation: ${isolatedSection} isolated from healthy energized grid.`,
      `6. Restoration: Inspect cause, clear fault flag, reset relay, and reclose breaker under synchrocheck.`,
    ],
    sequenceStepsFr: [
      `1. Apparition du défaut : ${meta.labelFr} détecté sur ${targetName}${faultCurrentKa > 0 ? ` (${faultCurrentKa} kA)` : ''}.`,
      `2. Transformateurs de mesure : Les signaux TC/TP dépassent le seuil de réglage.`,
      `3. Relais de protection : ${meta.relay} déclenche dans sa zone sélective.`,
      `4. Ouverture disjoncteur : ${breakersOpened.length > 0 ? breakersOpened.join(', ') : 'Bascule chien de garde'} ouvert pour couper l'arc.`,
      `5. Isolement topologique : Section ${isolatedSection} isolée du réseau sain.`,
      `6. Reprise de service : Acquitter le défaut, réarmer le relais et refermer sous contrôle de synchronisme.`,
    ],
  };

  return {
    ...state,
    generators: nextGenerators,
    transmissionLines: nextLines,
    transformers: nextTransformers,
    substations: nextSubstations,
    grid: nextGrid,
    consumers: nextConsumers,
    activeFaults: [record, ...state.activeFaults].slice(0, 20),
  };
}

export function clearFaultRecord(state: SimulationState, faultId: string): SimulationState {
  const target = state.activeFaults.find((f) => f.id === faultId);
  if (!target) return state;

  return {
    ...state,
    generators: state.generators.map((g) =>
      g.id === target.targetId ? { ...g, faulted: false, breakerClosed: g.enabled } : g
    ),
    transmissionLines: state.transmissionLines.map((l) =>
      l.id === target.targetId ? { ...l, faulted: false, relayTripped: false, breakerClosed: true } : l
    ),
    transformers: state.transformers.map((t) =>
      t.id === target.targetId ? { ...t, relayTripped: false, breakerClosed: true } : t
    ),
    substations: state.substations.map((s) =>
      s.id === target.targetId ? { ...s, rtuConnected: true } : s
    ),
    grid: {
      ...state.grid,
      gridFaultActive: false,
      connected: true,
      communicationOk: true,
    },
    consumers: state.consumers.map((c) => ({
      ...c,
      loadSheddingActive: false,
    })),
    activeFaults: state.activeFaults.map((f) =>
      f.id === faultId ? { ...f, cleared: true } : f
    ),
  };
}
