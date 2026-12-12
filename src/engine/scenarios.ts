import { formatSimTime, stepSimulation } from './physics';
import type {
  AlarmItem,
  AlarmPriority,
  OperatingMode,
  SimulationState,
} from '../types/simulation';

export interface ScenarioDefinition {
  id: OperatingMode;
  label: string;
  labelFr: string;
  shortDescription: string;
}

export const OPERATING_SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'normal_operation',
    label: 'Normal Operation',
    labelFr: 'Fonctionnement Normal',
    shortDescription: 'Nominal midday irradiance, auto BESS balancing, grid synchronized at 50 Hz.',
  },
  {
    id: 'high_irradiation',
    label: 'High Solar Irradiation',
    labelFr: 'Forte Irradiation Solaire',
    shortDescription: 'Peak solar noon clear-sky irradiance (>1000 W/m²) with high ambient heat.',
  },
  {
    id: 'cloudy_weather',
    label: 'Cloudy Weather',
    labelFr: 'Temps Nuageux',
    shortDescription: 'Heavy 78% cloud cover attenuating direct beam irradiance.',
  },
  {
    id: 'night_operation',
    label: 'Night Operation',
    labelFr: 'Exploitation Nocturne',
    shortDescription: 'Zero solar irradiance (21:30); Hydro, Thermal, Wind & BESS serve night loads.',
  },
  {
    id: 'battery_charging',
    label: 'Battery Charging',
    labelFr: 'Charge Batterie (BESS)',
    shortDescription: 'Forced BESS charging mode at 4.5 MW during surplus midday PV generation.',
  },
  {
    id: 'battery_discharging',
    label: 'Battery Discharging',
    labelFr: 'Décharge Batterie (BESS)',
    shortDescription: 'Peak-shaving evening discharge at 4.2 MW supporting local feeders.',
  },
  {
    id: 'grid_failure',
    label: 'Grid Failure',
    labelFr: 'Défaut Réseau HTB',
    shortDescription: '110 kV utility grid fault causing anti-islanding trip and priority load shedding.',
  },
  {
    id: 'inverter_failure',
    label: 'Inverter Failure',
    labelFr: 'Défaut Onduleur',
    shortDescription: 'Overcurrent/overvoltage trip on Central Inverter Station 1B.',
  },
  {
    id: 'transformer_overload',
    label: 'Transformer Overload',
    labelFr: 'Surcharge Transformateur',
    shortDescription: 'T1 step-up transformer isolated, forcing full plant load onto T2 (>100% MVA).',
  },
  {
    id: 'consumer_overload',
    label: 'Consumer Overload',
    labelFr: 'Surcharge Consommateurs',
    shortDescription: 'Peak industrial & commercial surge pushing feeders beyond 115% contracted load.',
  },
  {
    id: 'emergency_shutdown',
    label: 'Emergency Shutdown',
    labelFr: 'Arrêt d’Urgence (ESD)',
    shortDescription: 'Plant-wide ESD trip opening DC breakers, inverters, BESS, and HV tie.',
  },
  {
    id: 'maintenance_mode',
    label: 'Maintenance Mode',
    labelFr: 'Mode Consignation (LOTO)',
    shortDescription: 'Lockout-tagout (LOTO) state with earthing switches closed and assets isolated.',
  },
];

export function applyOperatingScenario(
  current: SimulationState,
  mode: OperatingMode
): SimulationState {
  let next: SimulationState = {
    ...current,
    operatingMode: mode,
    emergencyShutdown: false,
    maintenanceMode: false,
    weather: {
      ...current.weather,
      manualOverride: false,
      cloudCoverPct: 10,
      ambientTempC: 26.5,
      windSpeedMs: 7.4,
      humidityPct: 42,
    },
    dcSystem: {
      ...current.dcSystem,
      dcBreakerClosed: true,
      groundFaultActive: false,
      arrays: current.dcSystem.arrays.map((a) => ({ ...a, isolatorClosed: true })),
    },
    inverters: current.inverters.map((inv) => ({
      ...inv,
      manualEnabled: true,
      antiIslandingTrip: false,
      overvoltageTrip: false,
      overcurrentTrip: false,
    })),
    bess: {
      ...current.bess,
      mode: 'auto',
      breakerClosed: true,
      fireAlarmActive: false,
      bmsFault: false,
    },
    generators: current.generators.map((g) => ({
      ...g,
      faulted: false,
      enabled: g.technology !== 'diesel',
      breakerClosed: g.technology !== 'diesel',
    })),
    transmissionLines: current.transmissionLines.map((l) => ({
      ...l,
      faulted: false,
      relayTripped: false,
      breakerClosed: true,
      disconnectorClosed: true,
    })),
    substations: current.substations.map((s) => ({ ...s, rtuConnected: true })),
    transformers: current.transformers.map((tx) => ({
      ...tx,
      breakerClosed: true,
      disconnectorClosed: true,
      earthingSwitchClosed: false,
      relayTripped: false,
    })),
    grid: {
      ...current.grid,
      connected: true,
      gridFaultActive: false,
      communicationOk: true,
    },
    microgrid: {
      ...current.microgrid,
      mode: 'grid_connected',
      blackStartStep: 0,
    },
    consumers: current.consumers.map((c) => ({
      ...c,
      connected: true,
      loadSheddingActive: false,
    })),
  };

  switch (mode) {
    case 'normal_operation':
      next.weather.timeOfDayHours = 11.5;
      next.bess.socPct = Math.max(next.bess.socPct, 55);
      break;
    case 'high_irradiation':
      next.weather.timeOfDayHours = 12.5;
      next.weather.cloudCoverPct = 0;
      next.weather.ambientTempC = 36.0;
      next.weather.windSpeedMs = 1.8;
      next.weather.manualOverride = true;
      next.weather.manualGhiWm2 = 1045;
      break;
    case 'cloudy_weather':
      next.weather.timeOfDayHours = 13.0;
      next.weather.cloudCoverPct = 78;
      next.weather.ambientTempC = 21.0;
      next.weather.windSpeedMs = 6.2;
      next.weather.humidityPct = 74;
      break;
    case 'night_operation':
      next.weather.timeOfDayHours = 21.5;
      next.weather.cloudCoverPct = 15;
      next.weather.ambientTempC = 17.5;
      next.bess.mode = 'auto';
      next.bess.socPct = Math.max(next.bess.socPct, 72);
      break;
    case 'battery_charging':
      next.weather.timeOfDayHours = 12.0;
      next.weather.cloudCoverPct = 5;
      next.bess.mode = 'charge';
      next.bess.targetPowerKw = 4500;
      next.bess.socPct = Math.min(next.bess.socPct, 42);
      break;
    case 'battery_discharging':
      next.weather.timeOfDayHours = 18.75;
      next.weather.cloudCoverPct = 20;
      next.bess.mode = 'discharge';
      next.bess.targetPowerKw = 4200;
      next.bess.socPct = Math.max(next.bess.socPct, 82);
      break;
    case 'grid_failure':
      next.weather.timeOfDayHours = 14.0;
      next.grid.gridFaultActive = true;
      next.grid.connected = false;
      next.microgrid.mode = 'islanded';
      break;
    case 'inverter_failure':
      next.weather.timeOfDayHours = 12.0;
      next.inverters = next.inverters.map((inv) =>
        inv.id === 'INV-02' ? { ...inv, overcurrentTrip: true } : inv
      );
      break;
    case 'transformer_overload':
      next.weather.timeOfDayHours = 12.5;
      next.weather.manualOverride = true;
      next.weather.manualGhiWm2 = 1020;
      next.transformers = next.transformers.map((tx) =>
        tx.id === 'TX-MV-01' ? { ...tx, breakerClosed: false } : tx
      );
      break;
    case 'consumer_overload':
      next.weather.timeOfDayHours = 17.5;
      next.consumers = next.consumers.map((c) => ({
        ...c,
        contractedKw: Math.round(c.contractedKw * 1.45),
      }));
      break;
    case 'emergency_shutdown':
      next.emergencyShutdown = true;
      next.dcSystem.dcBreakerClosed = false;
      next.bess.breakerClosed = false;
      next.grid.connected = false;
      break;
    case 'maintenance_mode':
      next.maintenanceMode = true;
      next.dcSystem.dcBreakerClosed = false;
      next.bess.breakerClosed = false;
      next.transformers = next.transformers.map((tx) => ({
        ...tx,
        breakerClosed: false,
        disconnectorClosed: false,
        earthingSwitchClosed: true,
      }));
      break;
  }

  const stepped = stepSimulation(next, 1);
  return evaluateAlarms(stepped, current.alarms);
}

export function evaluateAlarms(
  state: SimulationState,
  existingAlarms: AlarmItem[]
): SimulationState {
  const timeStr = formatSimTime(state.weather.timeOfDayHours);
  const detected: Array<{
    equipmentId: string;
    equipmentName: string;
    priority: AlarmPriority;
    message: string;
  }> = [];

  if (state.emergencyShutdown) {
    detected.push({
      equipmentId: 'PLANT-ESD',
      equipmentName: 'Plant Safety PLC',
      priority: 'critical',
      message: 'Emergency Shutdown (ESD) active — all DC/AC breakers and generators tripped.',
    });
  }

  if (state.maintenanceMode) {
    detected.push({
      equipmentId: 'PLANT-LOTO',
      equipmentName: 'Substation LOTO',
      priority: 'low',
      message: 'Plant in Maintenance Mode — earthing switches closed and circuits isolated.',
    });
  }

  if (state.dcSystem.groundFaultActive) {
    detected.push({
      equipmentId: 'DC-BUS',
      equipmentName: 'DC Main Bus',
      priority: 'critical',
      message: `DC Ground Fault detected — Insulation resistance dropped to ${state.dcSystem.insulationResistanceMOhm} MΩ.`,
    });
  }

  if (state.grid.gridFaultActive) {
    detected.push({
      equipmentId: 'GRID-110KV',
      equipmentName: '110 kV Grid Intertie',
      priority: 'critical',
      message: 'Utility Grid Fault (Loss of Mains) — anti-islanding protection engaged.',
    });
  } else if (!state.grid.connected && !state.emergencyShutdown && !state.maintenanceMode) {
    detected.push({
      equipmentId: 'GRID-110KV',
      equipmentName: '110 kV Grid Intertie',
      priority: 'high',
      message: 'Grid Breaker Open — microgrid operating in islanded mode.',
    });
  }

  if (!state.grid.communicationOk) {
    detected.push({
      equipmentId: 'SCADA-RTU',
      equipmentName: 'IEC 61850 / RTU Telemetry',
      priority: 'high',
      message: 'SCADA RTU communication timeout — fallback local relay protection active.',
    });
  }

  for (const gen of state.generators) {
    if (gen.faulted) {
      detected.push({
        equipmentId: gen.id,
        equipmentName: gen.name,
        priority: 'critical',
        message: `${gen.id} tripped on ANSI 87G/81 protection fault.`,
      });
    }
  }

  for (const line of state.transmissionLines) {
    if (line.faulted || line.relayTripped) {
      detected.push({
        equipmentId: line.id,
        equipmentName: line.name,
        priority: 'critical',
        message: `${line.id} (${line.voltageKv || line.nominalVoltageKv} kV) isolated by ${line.relayType}.`,
      });
    } else if (line.loadingPct > 90) {
      detected.push({
        equipmentId: line.id,
        equipmentName: line.name,
        priority: 'high',
        message: `${line.id} thermal line overload warning (${line.loadingPct}% MVA).`,
      });
    }
  }

  for (const inv of state.inverters) {
    if (inv.overcurrentTrip || inv.overvoltageTrip || inv.antiIslandingTrip) {
      const reason = inv.overcurrentTrip
        ? 'Overcurrent Fault'
        : inv.overvoltageTrip
          ? 'DC Overvoltage Fault'
          : 'Anti-Islanding Trip';
      detected.push({
        equipmentId: inv.id,
        equipmentName: inv.name,
        priority: 'high',
        message: `${inv.id} tripped: ${reason}. Manual fault reset required.`,
      });
    } else if (inv.temperatureC > 64) {
      detected.push({
        equipmentId: inv.id,
        equipmentName: inv.name,
        priority: 'medium',
        message: `${inv.id} cabinet over-temperature warning (${inv.temperatureC} °C).`,
      });
    }
  }

  if (state.bess.fireAlarmActive) {
    detected.push({
      equipmentId: 'BESS-01',
      equipmentName: 'BESS Container Bank',
      priority: 'critical',
      message: 'BESS thermal runaway / fire suppression alarm triggered — PCS locked out.',
    });
  }
  if (state.bess.bmsFault) {
    detected.push({
      equipmentId: 'BESS-01',
      equipmentName: 'BESS Container Bank',
      priority: 'high',
      message: 'BMS communication/interlock fault active.',
    });
  }
  if (state.bess.socPct <= 14 && state.bess.breakerClosed) {
    detected.push({
      equipmentId: 'BESS-01',
      equipmentName: 'BESS Container Bank',
      priority: 'medium',
      message: `BESS Low State of Charge (${state.bess.socPct.toFixed(1)}%).`,
    });
  }

  for (const tx of state.transformers) {
    if (tx.relayTripped) {
      detected.push({
        equipmentId: tx.id,
        equipmentName: tx.name,
        priority: 'critical',
        message: `${tx.id} protection relay tripped (Overload/Thermal Trip at ${tx.loadingPct}%).`,
      });
    } else if (tx.loadingPct > 90 || tx.temperatureC > 85) {
      detected.push({
        equipmentId: tx.id,
        equipmentName: tx.name,
        priority: 'high',
        message: `${tx.id} overload warning: ${tx.loadingPct}% MVA loading, ${tx.temperatureC} °C oil temp.`,
      });
    }
  }

  const shedConsumers = state.consumers.filter((c) => c.loadSheddingActive);
  if (shedConsumers.length > 0) {
    detected.push({
      equipmentId: 'DIST-SHED',
      equipmentName: 'Distribution Feeders',
      priority: 'high',
      message: `Load shedding active on ${shedConsumers.length} feeder(s): ${shedConsumers.map((c) => c.id).join(', ')}.`,
    });
  }

  const overloadedConsumers = state.consumers.filter(
    (c) => c.connected && c.voltageDropPct > 3.0
  );
  if (overloadedConsumers.length > 0) {
    detected.push({
      equipmentId: 'DIST-VOLT',
      equipmentName: 'MV Distribution Bus',
      priority: 'medium',
      message: `Feeder voltage drop >3.0% detected on ${overloadedConsumers.map((c) => c.id).join(', ')}.`,
    });
  }

  const nextAlarms: AlarmItem[] = existingAlarms.map((existing) => {
    const stillPresent = detected.some(
      (d) => d.equipmentId === existing.equipmentId && d.message === existing.message
    );
    return {
      ...existing,
      active: stillPresent,
    };
  });

  for (const d of detected) {
    const exists = nextAlarms.some(
      (a) => a.active && a.equipmentId === d.equipmentId && a.message === d.message
    );
    if (!exists) {
      nextAlarms.unshift({
        id: `ALM-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: timeStr,
        simTimeHours: state.weather.timeOfDayHours,
        equipmentId: d.equipmentId,
        equipmentName: d.equipmentName,
        priority: d.priority,
        message: d.message,
        acknowledged: false,
        active: true,
      });
    }
  }

  return {
    ...state,
    alarms: nextAlarms.slice(0, 60),
  };
}
