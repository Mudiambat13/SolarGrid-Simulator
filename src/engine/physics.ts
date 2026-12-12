import type {
  BESSState,
  ConsumerNode,
  DCSystemState,
  EMSState,
  EngineeringAnalysisConfig,
  GeneratorUnit,
  GridState,
  InverterUnit,
  MicrogridState,
  PlantKPIs,
  PVFieldConfig,
  SimulationState,
  SolarWeatherState,
  SubstationNode,
  TransformerUnit,
  TransmissionLine,
} from '../types/simulation';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function formatSimTime(hours: number): string {
  const normalized = ((hours % 24) + 24) % 24;
  const hh = Math.floor(normalized);
  const mm = Math.floor((normalized - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function computeSolarResource(
  weather: SolarWeatherState,
  pvField: PVFieldConfig
): SolarWeatherState {
  const { latitudeDeg, dayOfYear, timeOfDayHours, cloudCoverPct, manualOverride, manualGhiWm2 } =
    weather;

  const declinationDeg = 23.45 * Math.sin(DEG_TO_RAD * ((360 / 365) * (284 + dayOfYear)));
  const declRad = declinationDeg * DEG_TO_RAD;
  const latRad = latitudeDeg * DEG_TO_RAD;

  const hourAngleDeg = (timeOfDayHours - 12) * 15;
  const hourAngleRad = hourAngleDeg * DEG_TO_RAD;

  const sinElev =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
  const solarElevationDeg = Math.asin(clamp(sinElev, -1, 1)) * RAD_TO_DEG;

  const cosElev = Math.cos(solarElevationDeg * DEG_TO_RAD);
  let solarAzimuthDeg = 180;
  if (cosElev > 0.001) {
    const cosAz = clamp(
      (Math.sin(declRad) - Math.sin(latRad) * sinElev) / (Math.cos(latRad) * cosElev),
      -1,
      1
    );
    const azDeg = Math.acos(cosAz) * RAD_TO_DEG;
    solarAzimuthDeg = hourAngleDeg <= 0 ? azDeg : 360 - azDeg;
  }

  let ghiWm2 = 0;
  let dniWm2 = 0;
  let dhiWm2 = 0;

  if (solarElevationDeg > 0.5) {
    const elevRad = solarElevationDeg * DEG_TO_RAD;
    const i0 = 1367 * (1 + 0.033 * Math.cos(DEG_TO_RAD * ((360 * dayOfYear) / 365)));
    const airMass =
      1 / (Math.sin(elevRad) + 0.50572 * Math.pow(solarElevationDeg + 6.07995, -1.6364));

    const clearSkyDni = i0 * Math.pow(0.7, Math.pow(clamp(airMass, 1, 20), 0.678));
    const clearSkyDhi = 0.11 * clearSkyDni * Math.sin(elevRad) + 18;
    const clearSkyGhi = clearSkyDni * Math.sin(elevRad) + clearSkyDhi;

    const cloudFraction = clamp(cloudCoverPct / 100, 0, 1);
    const cloudAttenuation = 1 - 0.75 * Math.pow(cloudFraction, 3.4);

    if (manualOverride) {
      ghiWm2 = Math.max(0, manualGhiWm2);
      const diffuseRatio = clamp(0.18 + 0.78 * cloudFraction, 0.12, 0.95);
      dhiWm2 = ghiWm2 * diffuseRatio;
      dniWm2 = Math.max(0, (ghiWm2 - dhiWm2) / Math.max(Math.sin(elevRad), 0.1));
    } else {
      ghiWm2 = Math.max(0, clearSkyGhi * cloudAttenuation);
      const beamAttenuation = Math.max(0.03, 1 - 0.95 * Math.pow(cloudFraction, 1.8));
      dniWm2 = Math.max(0, clearSkyDni * beamAttenuation);
      dhiWm2 = Math.max(0, ghiWm2 - dniWm2 * Math.sin(elevRad));
    }
  } else if (manualOverride && manualGhiWm2 > 0) {
    ghiWm2 = manualGhiWm2;
    dhiWm2 = ghiWm2 * 0.35;
    dniWm2 = ghiWm2 * 0.65;
  }

  let poaWm2 = 0;
  if (ghiWm2 > 0) {
    if (pvField.mountingType === 'tracker') {
      const elevRad = Math.max(5, solarElevationDeg) * DEG_TO_RAD;
      const azFromSouthRad = (solarAzimuthDeg - 180) * DEG_TO_RAD;
      const trackerTiltRad = Math.atan2(
        Math.cos(elevRad) * Math.sin(azFromSouthRad),
        Math.sin(elevRad)
      );
      const clampedTiltRad = clamp(trackerTiltRad, -55 * DEG_TO_RAD, 55 * DEG_TO_RAD);
      const cosIncidence = clamp(
        Math.cos(elevRad) * Math.sin(azFromSouthRad) * Math.sin(clampedTiltRad) +
          Math.sin(elevRad) * Math.cos(clampedTiltRad),
        0,
        1
      );
      const beamPoa = dniWm2 * cosIncidence;
      const diffusePoa = dhiWm2 * ((1 + Math.cos(clampedTiltRad)) / 2);
      const albedoPoa = ghiWm2 * 0.2 * ((1 - Math.cos(clampedTiltRad)) / 2);
      poaWm2 = beamPoa + diffusePoa + albedoPoa;
    } else {
      const tiltRad = pvField.fixedTiltDeg * DEG_TO_RAD;
      const elevRad = Math.max(5, solarElevationDeg) * DEG_TO_RAD;
      const azOffsetRad = (solarAzimuthDeg - 180) * DEG_TO_RAD;
      const cosIncidence = clamp(
        Math.sin(elevRad) * Math.cos(tiltRad) +
          Math.cos(elevRad) * Math.sin(tiltRad) * Math.cos(azOffsetRad),
        0,
        1
      );
      const beamPoa = dniWm2 * cosIncidence;
      const diffusePoa = dhiWm2 * ((1 + Math.cos(tiltRad)) / 2);
      const albedoPoa = ghiWm2 * 0.2 * ((1 - Math.cos(tiltRad)) / 2);
      poaWm2 = beamPoa + diffusePoa + albedoPoa;
    }
  }

  const windCoolingFactor = 1 / (1 + 0.035 * Math.max(0, weather.windSpeedMs - 1));
  const moduleTempC =
    weather.ambientTempC +
    (poaWm2 / 800) * (pvField.noctC - 20) * (1 - pvField.moduleEfficiencyPct / 100) * windCoolingFactor;

  return {
    ...weather,
    ghiWm2: Number(ghiWm2.toFixed(1)),
    dniWm2: Number(dniWm2.toFixed(1)),
    dhiWm2: Number(dhiWm2.toFixed(1)),
    poaWm2: Number(poaWm2.toFixed(1)),
    moduleTempC: Number(moduleTempC.toFixed(1)),
    solarElevationDeg: Number(solarElevationDeg.toFixed(2)),
    solarAzimuthDeg: Number(solarAzimuthDeg.toFixed(1)),
  };
}

export function computeDCSystem(
  weather: SolarWeatherState,
  pvField: PVFieldConfig,
  prevDc: DCSystemState,
  emergencyShutdown: boolean,
  maintenanceMode: boolean
): { dcSystem: DCSystemState; installedCapacityMwp: number } {
  const totalModules =
    pvField.modulesPerString * pvField.stringsPerArray * pvField.arrayCount;
  const installedCapacityMwp = Number(((totalModules * pvField.moduleRatedPowerWp) / 1e6).toFixed(2));

  const irradianceRatio = weather.poaWm2 / 1000;
  const deltaT = weather.moduleTempC - 25;
  const tempFactor = clamp(1 + (pvField.tempCoeffPctPerC / 100) * deltaT, 0.65, 1.15);
  const shadingFactor = 1 - clamp(pvField.shadingLossPct / 100, 0, 0.9);
  const soilingFactor = 1 - clamp(pvField.soilingLossPct / 100, 0, 0.9);
  const dcCableFactor = 1 - clamp(pvField.dcCableLossPct / 100, 0, 0.25);

  const systemShutdown = emergencyShutdown || maintenanceMode || !prevDc.dcBreakerClosed || prevDc.groundFaultActive;

  const vmpPerModuleStc = 41.5;
  const vmpTempCoeffPerC = -0.0028;
  const vmpPerModule =
    weather.poaWm2 > 15
      ? vmpPerModuleStc * (1 + vmpTempCoeffPerC * deltaT) * (0.94 + 0.06 * clamp(irradianceRatio, 0, 1))
      : 0;
  const baseStringVoltageV = vmpPerModule * pvField.modulesPerString;

  const insulationResistanceMOhm = prevDc.groundFaultActive
    ? 0.08
    : Number(clamp(480 - weather.humidityPct * 2.8, 45, 500).toFixed(1));

  let totalDcPowerKw = 0;
  let totalDcCurrentA = 0;
  let totalDcCableLossKw = 0;

  const arrays = prevDc.arrays.map((arr, idx) => {
    const active = idx < pvField.arrayCount;
    if (!active) {
      return {
        ...arr,
        totalStrings: pvField.stringsPerArray,
        stringsActive: 0,
        dcVoltageV: 0,
        dcCurrentA: 0,
        dcPowerKw: 0,
        combinerTempC: weather.ambientTempC,
        status: 'stopped' as const,
      };
    }

    const arrayClosed = arr.isolatorClosed && !systemShutdown;
    const activeStrings = arrayClosed ? pvField.stringsPerArray : 0;
    const arrayModules = pvField.modulesPerString * activeStrings;
    const rawArrayKw =
      (arrayModules * pvField.moduleRatedPowerWp * irradianceRatio * tempFactor * shadingFactor * soilingFactor) /
      1000;
    const netArrayKw = rawArrayKw * dcCableFactor;
    const cableLossKw = rawArrayKw - netArrayKw;

    const dcV = arrayClosed && weather.poaWm2 > 15 ? baseStringVoltageV : 0;
    const dcI = dcV > 50 ? (netArrayKw * 1000) / dcV : 0;
    const combinerTempC = Number(
      (weather.ambientTempC + (dcI / Math.max(1, pvField.stringsPerArray * 14)) * 18).toFixed(1)
    );

    totalDcPowerKw += netArrayKw;
    totalDcCurrentA += dcI;
    totalDcCableLossKw += cableLossKw;

    let status: DCSystemState['arrays'][number]['status'] = 'running';
    if (maintenanceMode) status = 'maintenance';
    else if (prevDc.groundFaultActive || emergencyShutdown) status = 'fault';
    else if (!arr.isolatorClosed || !prevDc.dcBreakerClosed || weather.poaWm2 <= 15) status = 'stopped';
    else if (combinerTempC > 62) status = 'warning';

    return {
      ...arr,
      totalStrings: pvField.stringsPerArray,
      stringsActive: activeStrings,
      dcVoltageV: Number(dcV.toFixed(1)),
      dcCurrentA: Number(dcI.toFixed(1)),
      dcPowerKw: Number(netArrayKw.toFixed(2)),
      combinerTempC,
      status,
    };
  });

  const activeArraysCount = arrays.filter((a) => a.dcVoltageV > 0).length;
  const avgDcVoltageV =
    activeArraysCount > 0
      ? arrays.reduce((s, a) => s + a.dcVoltageV, 0) / activeArraysCount
      : 0;
  const stringCurrentA =
    activeArraysCount > 0 && pvField.stringsPerArray > 0
      ? totalDcCurrentA / (activeArraysCount * pvField.stringsPerArray)
      : 0;

  return {
    installedCapacityMwp,
    dcSystem: {
      ...prevDc,
      dcVoltageV: Number(avgDcVoltageV.toFixed(1)),
      dcCurrentA: Number(totalDcCurrentA.toFixed(1)),
      dcPowerKw: Number(totalDcPowerKw.toFixed(2)),
      stringCurrentA: Number(stringCurrentA.toFixed(2)),
      insulationResistanceMOhm,
      dcBusLossKw: Number(totalDcCableLossKw.toFixed(2)),
      arrays,
    },
  };
}

export function computeInverterEfficiency(loadRatio: number, tempC: number): number {
  if (loadRatio <= 0.01) return 0;
  const r = clamp(loadRatio, 0.02, 1.15);
  const baseEff = 94.6 + 15.2 * r - 11.7 * r * r;
  const thermalPenalty = tempC > 55 ? (tempC - 55) * 0.18 : 0;
  return Number(clamp(baseEff - thermalPenalty, 85, 98.8).toFixed(2));
}

export function computeInverters(
  dcSystem: DCSystemState,
  weather: SolarWeatherState,
  grid: GridState,
  prevInverters: InverterUnit[],
  emergencyShutdown: boolean,
  maintenanceMode: boolean
): InverterUnit[] {
  const runningCapable = prevInverters.filter(
    (inv) =>
      inv.manualEnabled &&
      !inv.antiIslandingTrip &&
      !inv.overvoltageTrip &&
      !inv.overcurrentTrip &&
      !emergencyShutdown &&
      !maintenanceMode
  );
  const totalCapableKw = runningCapable.reduce((sum, inv) => sum + inv.ratedPowerKw, 0);

  return prevInverters.map((inv) => {
    const gridDisconnected = !grid.connected && !grid.gridFaultActive;
    const antiIslandingTrip =
      inv.antiIslandingTrip || (grid.gridFaultActive && inv.manualEnabled && !emergencyShutdown);
    const overvoltageTrip = inv.overvoltageTrip || dcSystem.dcVoltageV > 1520;

    const faulted = antiIslandingTrip || overvoltageTrip || inv.overcurrentTrip || emergencyShutdown;

    if (maintenanceMode) {
      return {
        ...inv,
        status: 'maintenance',
        dcInputVoltageV: 0,
        dcInputCurrentA: 0,
        acOutputVoltageV: 0,
        acOutputCurrentA: 0,
        activePowerKw: 0,
        reactivePowerKvar: 0,
        frequencyHz: 0,
        efficiencyPct: 0,
        mpptTracking: false,
        coolingActive: false,
        temperatureC: Number(Math.max(weather.ambientTempC, inv.temperatureC * 0.92 + weather.ambientTempC * 0.08).toFixed(1)),
      };
    }

    if (faulted) {
      return {
        ...inv,
        antiIslandingTrip,
        overvoltageTrip,
        status: 'fault',
        dcInputVoltageV: 0,
        dcInputCurrentA: 0,
        acOutputVoltageV: 0,
        acOutputCurrentA: 0,
        activePowerKw: 0,
        reactivePowerKvar: 0,
        frequencyHz: 0,
        efficiencyPct: 0,
        mpptTracking: false,
        coolingActive: inv.temperatureC > 35,
        temperatureC: Number((inv.temperatureC * 0.9 + weather.ambientTempC * 0.1).toFixed(1)),
      };
    }

    if (!inv.manualEnabled || dcSystem.dcPowerKw < 10 || !dcSystem.dcBreakerClosed || gridDisconnected) {
      return {
        ...inv,
        status: 'stopped',
        dcInputVoltageV: Number(dcSystem.dcVoltageV.toFixed(1)),
        dcInputCurrentA: 0,
        acOutputVoltageV: grid.connected ? 690 : 0,
        acOutputCurrentA: 0,
        activePowerKw: 0,
        reactivePowerKvar: 0,
        frequencyHz: grid.connected ? grid.frequencyHz : 0,
        efficiencyPct: 0,
        mpptTracking: false,
        coolingActive: false,
        temperatureC: Number((inv.temperatureC * 0.9 + weather.ambientTempC * 0.1).toFixed(1)),
      };
    }

    const share = totalCapableKw > 0 ? inv.ratedPowerKw / totalCapableKw : 0;
    const allocatedDcKw = Math.min(dcSystem.dcPowerKw * share, inv.ratedPowerKw * 1.05);
    const loadRatio = allocatedDcKw / inv.ratedPowerKw;
    const temperatureC = Number(
      clamp(weather.ambientTempC + 10 + loadRatio * 26, weather.ambientTempC, 78).toFixed(1)
    );
    const efficiencyPct = computeInverterEfficiency(loadRatio, temperatureC);
    const activePowerKw = Number((allocatedDcKw * (efficiencyPct / 100)).toFixed(2));
    const dcInputCurrentA =
      dcSystem.dcVoltageV > 50 ? Number(((allocatedDcKw * 1000) / dcSystem.dcVoltageV).toFixed(1)) : 0;

    const acOutputVoltageV = 690;
    const reactivePowerKvar = Number((activePowerKw * 0.08).toFixed(2));
    const apparentKva = Math.hypot(activePowerKw, reactivePowerKvar);
    const acOutputCurrentA = Number(((apparentKva * 1000) / (Math.sqrt(3) * acOutputVoltageV)).toFixed(1));
    const coolingActive = temperatureC > 38;

    let status: InverterUnit['status'] = 'running';
    if (temperatureC > 64 || loadRatio > 0.98) status = 'warning';

    return {
      ...inv,
      status,
      dcInputVoltageV: Number(dcSystem.dcVoltageV.toFixed(1)),
      dcInputCurrentA,
      acOutputVoltageV,
      acOutputCurrentA,
      activePowerKw,
      reactivePowerKvar,
      frequencyHz: grid.frequencyHz,
      efficiencyPct,
      temperatureC,
      coolingActive,
      mpptTracking: true,
    };
  });
}

export function computeBESS(
  prevBess: BESSState,
  pvAcKw: number,
  demandKw: number,
  gridConnected: boolean,
  ambientTempC: number,
  dtHours: number,
  emergencyShutdown: boolean,
  maintenanceMode: boolean
): BESSState {
  const lockedOut =
    emergencyShutdown ||
    maintenanceMode ||
    prevBess.fireAlarmActive ||
    prevBess.bmsFault ||
    !prevBess.breakerClosed ||
    prevBess.temperatureC > 58;

  if (lockedOut) {
    let status: BESSState['status'] = 'stopped';
    if (maintenanceMode) status = 'maintenance';
    else if (prevBess.fireAlarmActive || prevBess.bmsFault || emergencyShutdown || prevBess.temperatureC > 58)
      status = 'fault';

    return {
      ...prevBess,
      powerKw: 0,
      currentA: 0,
      coolingActive: prevBess.temperatureC > 30,
      temperatureC: Number(Math.max(ambientTempC, prevBess.temperatureC - 0.15).toFixed(1)),
      status,
    };
  }

  let requestedPowerKw = 0;
  const netBalanceBeforeBess = pvAcKw - demandKw;

  if (prevBess.mode === 'auto') {
    if (netBalanceBeforeBess > 50 && prevBess.socPct < 95) {
      requestedPowerKw = -Math.min(netBalanceBeforeBess, prevBess.maxChargeKw);
    } else if (netBalanceBeforeBess < -50 && prevBess.socPct > 12) {
      requestedPowerKw = Math.min(-netBalanceBeforeBess, prevBess.maxDischargeKw);
    }
  } else if (prevBess.mode === 'charge') {
    if (prevBess.socPct < 98 && (gridConnected || pvAcKw > 50)) {
      const availableForCharge = gridConnected
        ? prevBess.maxChargeKw
        : Math.min(prevBess.maxChargeKw, Math.max(0, pvAcKw - demandKw * 0.2));
      requestedPowerKw = -Math.min(prevBess.targetPowerKw, availableForCharge);
    }
  } else if (prevBess.mode === 'discharge') {
    if (prevBess.socPct > 10) {
      requestedPowerKw = Math.min(prevBess.targetPowerKw, prevBess.maxDischargeKw);
    }
  }

  if (prevBess.temperatureC > 44) {
    const derate = clamp(1 - (prevBess.temperatureC - 44) * 0.08, 0.25, 1);
    requestedPowerKw *= derate;
  }

  const oneWayEff = Math.sqrt(prevBess.roundTripEfficiencyPct / 100);
  let actualPowerKw = requestedPowerKw;
  let nextSocPct = prevBess.socPct;

  if (actualPowerKw < 0) {
    const chargeKw = -actualPowerKw;
    const maxEnergyCanStoreKwh = ((98 - prevBess.socPct) / 100) * prevBess.capacityKwh;
    const maxPossibleChargeKw = dtHours > 0 ? maxEnergyCanStoreKwh / (dtHours * oneWayEff) : chargeKw;
    const boundedChargeKw = Math.min(chargeKw, maxPossibleChargeKw);
    actualPowerKw = -boundedChargeKw;
    const deltaKwh = boundedChargeKw * oneWayEff * dtHours;
    nextSocPct = clamp(prevBess.socPct + (deltaKwh / prevBess.capacityKwh) * 100, 5, 100);
  } else if (actualPowerKw > 0) {
    const maxEnergyAvailableKwh = ((prevBess.socPct - 10) / 100) * prevBess.capacityKwh;
    const maxPossibleDischargeKw = dtHours > 0 ? (maxEnergyAvailableKwh * oneWayEff) / dtHours : actualPowerKw;
    actualPowerKw = Math.min(actualPowerKw, maxPossibleDischargeKw);
    const deltaKwh = (actualPowerKw / oneWayEff) * dtHours;
    nextSocPct = clamp(prevBess.socPct - (deltaKwh / prevBess.capacityKwh) * 100, 5, 100);
  }

  const voltageV = Number((1160 + (nextSocPct / 100) * 305).toFixed(1));
  const currentA = voltageV > 0 ? Number(((actualPowerKw * 1000) / voltageV).toFixed(1)) : 0;

  const cRate = Math.abs(actualPowerKw) / Math.max(1, prevBess.capacityKwh);
  const coolingActive = prevBess.temperatureC > 30 || cRate > 0.35;
  const targetTempC = ambientTempC + 4 + cRate * 28 - (coolingActive ? 8 : 0);
  const temperatureC = Number(
    clamp(prevBess.temperatureC + (targetTempC - prevBess.temperatureC) * 0.12, ambientTempC, 65).toFixed(1)
  );

  let status: BESSState['status'] = Math.abs(actualPowerKw) > 1 ? 'running' : 'stopped';
  if (nextSocPct <= 15 || temperatureC > 42) status = 'warning';

  return {
    ...prevBess,
    socPct: Number(nextSocPct.toFixed(2)),
    powerKw: Number(actualPowerKw.toFixed(2)),
    voltageV,
    currentA,
    temperatureC,
    coolingActive,
    status,
  };
}

/**
 * Computes wind turbine power using cubic cut-in / rated / cut-out aerodynamics.
 */
export function computeWindPowerMw(windSpeedMs: number, ratedMw: number): number {
  if (windSpeedMs < 3.0 || windSpeedMs > 25.0) return 0;
  if (windSpeedMs >= 12.0) return ratedMw;
  const normalized = (windSpeedMs - 3.0) / (12.0 - 3.0);
  return Number((ratedMw * Math.pow(normalized, 2.6)).toFixed(2));
}

/**
 * Computes all 6 power generation technologies deterministically.
 */
export function computeGenerators(
  prevGens: GeneratorUnit[],
  weather: SolarWeatherState,
  pvAcMw: number,
  bess: BESSState,
  installedPvMwp: number,
  freqHz: number,
  ems: EMSState,
  totalDemandMw: number,
  dtHours: number,
  emergencyShutdown: boolean,
  maintenanceMode: boolean
): GeneratorUnit[] {
  // Merit-order economic dispatch targets if EMS auto-dispatch is active
  const windGen = prevGens.find((g) => g.technology === 'wind');
  const windAvailMw = windGen ? computeWindPowerMw(weather.windSpeedMs, windGen.ratedCapacityMw) : 0;
  const residualDemandMw = Math.max(2, totalDemandMw + 1.5 - pvAcMw - windAvailMw - bess.powerKw / 1000);

  return prevGens.map((gen) => {
    if (maintenanceMode) {
      return {
        ...gen,
        activePowerMw: 0,
        reactivePowerMvar: 0,
        frequencyHz: 0,
        fuelOrWaterRate: 0,
        status: 'maintenance',
      };
    }

    if (emergencyShutdown || gen.faulted) {
      return {
        ...gen,
        activePowerMw: 0,
        reactivePowerMvar: 0,
        frequencyHz: 0,
        fuelOrWaterRate: 0,
        status: 'fault',
      };
    }

    // PV and BESS reflect their dedicated detailed subsystem physics
    if (gen.technology === 'solar_pv') {
      const online = gen.enabled && gen.breakerClosed && pvAcMw > 0.01;
      const pMw = online ? pvAcMw : 0;
      return {
        ...gen,
        ratedCapacityMw: installedPvMwp,
        availableCapacityMw: Number((installedPvMwp * clamp(weather.poaWm2 / 1000, 0, 1.05)).toFixed(2)),
        activePowerMw: Number(pMw.toFixed(2)),
        reactivePowerMvar: Number((pMw * 0.08).toFixed(2)),
        frequencyHz: online ? freqHz : 0,
        temperatureC: weather.moduleTempC,
        generatedEnergyMwh: Number((gen.generatedEnergyMwh + pMw * dtHours).toFixed(3)),
        status: !gen.enabled || !gen.breakerClosed ? 'stopped' : pMw > 0.01 ? 'running' : 'stopped',
      };
    }

    if (gen.technology === 'bess') {
      const pMw = Number((bess.powerKw / 1000).toFixed(2));
      return {
        ...gen,
        activePowerMw: pMw,
        reactivePowerMvar: Number((Math.abs(pMw) * 0.05).toFixed(2)),
        voltageKv: Number((bess.voltageV / 1000).toFixed(2)),
        frequencyHz: bess.breakerClosed ? freqHz : 0,
        temperatureC: bess.temperatureC,
        generatedEnergyMwh: Number((gen.generatedEnergyMwh + Math.max(0, pMw) * dtHours).toFixed(3)),
        status: bess.status,
      };
    }

    if (!gen.enabled || !gen.breakerClosed) {
      return {
        ...gen,
        activePowerMw: 0,
        reactivePowerMvar: 0,
        frequencyHz: 0,
        fuelOrWaterRate: 0,
        temperatureC: Number(Math.max(weather.ambientTempC, gen.temperatureC * 0.92 + weather.ambientTempC * 0.08).toFixed(1)),
        status: 'stopped',
      };
    }

    let availableMw = gen.ratedCapacityMw;
    let activeMw = gen.setpointMw;

    if (gen.technology === 'wind') {
      availableMw = windAvailMw;
      activeMw = Math.min(gen.setpointMw, windAvailMw);
    } else if (ems.economicDispatchEnabled) {
      if (gen.technology === 'hydro') {
        activeMw = clamp(residualDemandMw * 0.55, 6, gen.ratedCapacityMw * 0.92);
      } else if (gen.technology === 'thermal') {
        activeMw = clamp(residualDemandMw * 0.45, 8, gen.ratedCapacityMw * 0.9);
      } else if (gen.technology === 'diesel') {
        activeMw = residualDemandMw > 65 ? clamp(residualDemandMw - 65, 0, gen.ratedCapacityMw) : 0;
      }
    }

    activeMw = clamp(activeMw, 0, availableMw);
    const loadRatio = gen.ratedCapacityMw > 0 ? activeMw / gen.ratedCapacityMw : 0;
    const reactiveMvar = Number((activeMw * Math.tan(Math.acos(clamp(gen.powerFactor, 0.8, 1)))).toFixed(2));

    let fuelOrWaterRate = 0;
    let targetTempC = weather.ambientTempC + 25 + loadRatio * 35;

    if (gen.technology === 'hydro') {
      // Q = P / (rho * g * H * eta) for H = 140m head
      fuelOrWaterRate = Number(((activeMw * 1e6) / (1000 * 9.81 * 140 * 0.91)).toFixed(2));
      targetTempC = weather.ambientTempC + 18 + loadRatio * 24;
    } else if (gen.technology === 'thermal') {
      // ~0.22 t/MWh natural gas equivalent
      fuelOrWaterRate = Number((activeMw * 0.22).toFixed(2));
      targetTempC = 65 + loadRatio * 42;
    } else if (gen.technology === 'diesel') {
      // ~255 L/MWh diesel
      fuelOrWaterRate = Number((activeMw * 255).toFixed(1));
      targetTempC = 58 + loadRatio * 38;
    }

    const temperatureC = Number((gen.temperatureC + (targetTempC - gen.temperatureC) * 0.15).toFixed(1));

    return {
      ...gen,
      availableCapacityMw: Number(availableMw.toFixed(2)),
      activePowerMw: Number(activeMw.toFixed(2)),
      reactivePowerMvar: reactiveMvar,
      frequencyHz: freqHz,
      temperatureC,
      fuelOrWaterRate,
      generatedEnergyMwh: Number((gen.generatedEnergyMwh + activeMw * dtHours).toFixed(3)),
      status: loadRatio > 0.96 ? 'warning' : activeMw > 0.05 ? 'running' : 'stopped',
    };
  });
}

export function computeTransmissionLines(
  prevLines: TransmissionLine[],
  generators: GeneratorUnit[],
  totalDemandMw: number,
  topology: 'ring' | 'radial',
  emergencyShutdown: boolean,
  maintenanceMode: boolean
): TransmissionLine[] {
  const hydroMw = generators.find((g) => g.technology === 'hydro')?.activePowerMw ?? 0;
  const thermalMw = generators.find((g) => g.technology === 'thermal')?.activePowerMw ?? 0;
  const pvMw = generators.find((g) => g.technology === 'solar_pv')?.activePowerMw ?? 0;
  const windMw = generators.find((g) => g.technology === 'wind')?.activePowerMw ?? 0;
  const bessMw = generators.find((g) => g.technology === 'bess')?.activePowerMw ?? 0;

  return prevLines.map((line) => {
    if (maintenanceMode) {
      return {
        ...line,
        currentA: 0,
        activePowerMw: 0,
        reactivePowerMvar: 0,
        loadingPct: 0,
        lossesMw: 0,
        voltageDropPct: 0,
        voltageKv: 0,
        status: 'maintenance',
      };
    }
    if (emergencyShutdown || line.faulted || line.relayTripped || !line.breakerClosed || !line.disconnectorClosed) {
      return {
        ...line,
        currentA: 0,
        activePowerMw: 0,
        reactivePowerMvar: 0,
        loadingPct: 0,
        lossesMw: 0,
        voltageDropPct: 0,
        voltageKv: 0,
        status: line.faulted || line.relayTripped || emergencyShutdown ? 'fault' : 'stopped',
      };
    }

    let flowMw = 0;
    if (line.id === 'LINE-220-NORTH') flowMw = hydroMw + thermalMw;
    else if (line.id === 'LINE-110-SOLAR') flowMw = Math.abs(pvMw + windMw + bessMw);
    else if (line.id === 'LINE-66-RING') flowMw = topology === 'ring' ? totalDemandMw * 0.55 : totalDemandMw * 0.25;
    else flowMw = totalDemandMw * (topology === 'ring' ? 0.65 : 1.0);

    const reactiveMvar = Number((flowMw * 0.14).toFixed(2));
    const apparentMva = Math.hypot(flowMw, reactiveMvar);
    const currentA = Number(((apparentMva * 1000) / (Math.sqrt(3) * line.nominalVoltageKv)).toFixed(1));
    const totalR = line.resistanceOhmPerKm * line.lengthKm;
    const totalX = line.reactanceOhmPerKm * line.lengthKm;
    const lossesMw = Number(((3 * currentA * currentA * totalR) / 1e6).toFixed(3));
    const pf = apparentMva > 0.01 ? flowMw / apparentMva : 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - pf * pf));
    const voltageDropPct = Number(
      clamp(
        ((Math.sqrt(3) * currentA * (totalR * pf + totalX * sinPhi)) / (line.nominalVoltageKv * 1000)) * 100,
        0,
        15
      ).toFixed(2)
    );
    const voltageKv = Number((line.nominalVoltageKv * (1 - voltageDropPct / 100)).toFixed(2));
    const loadingPct = Number(((apparentMva / line.ratedMva) * 100).toFixed(1));

    return {
      ...line,
      currentA,
      activePowerMw: Number(flowMw.toFixed(2)),
      reactivePowerMvar: reactiveMvar,
      loadingPct,
      lossesMw,
      voltageDropPct,
      voltageKv,
      status: loadingPct > 90 ? 'warning' : 'running',
    };
  });
}

export function computeConsumers(
  prevConsumers: ConsumerNode[],
  timeOfDayHours: number,
  dtHours: number,
  availablePlantAcKw: number,
  gridConnected: boolean,
  ems: EMSState,
  topology: 'ring' | 'radial',
  emergencyShutdown: boolean
): { consumers: ConsumerNode[]; totalDistLossKw: number } {
  const hour = ((timeOfDayHours % 24) + 24) % 24;
  const drFactor = ems.demandResponseEnabled
    ? 1 - clamp(ems.demandResponseCurtailmentPct / 100, 0, 0.35)
    : 1;

  const rawDemands = prevConsumers.map((c) => {
    let profileFactor = 0.6;
    switch (c.category) {
      case 'Industrial':
        profileFactor =
          hour >= 7 && hour <= 19
            ? 0.82 + 0.12 * Math.sin(((hour - 7) / 12) * Math.PI)
            : 0.42;
        break;
      case 'Commercial':
        profileFactor =
          hour >= 8 && hour <= 20
            ? 0.78 + 0.16 * Math.sin(((hour - 8) / 12) * Math.PI)
            : 0.22;
        break;
      case 'Residential':
        profileFactor =
          0.35 +
          0.32 * Math.exp(-Math.pow((hour - 8) / 1.8, 2)) +
          0.55 * Math.exp(-Math.pow((hour - 19.5) / 2.2, 2));
        break;
      case 'Hospital':
        profileFactor = 0.78 + 0.15 * Math.sin(((hour - 6) / 12) * Math.PI) * (hour >= 6 && hour <= 18 ? 1 : 0);
        break;
      case 'Water Treatment':
        profileFactor = hour >= 1 && hour <= 6 ? 0.88 : 0.72;
        break;
      case 'Public Infrastructure':
        profileFactor = hour >= 18 || hour <= 6 ? 0.85 : 0.52;
        break;
    }
    const curtailment = c.priority === 1 ? 1 : drFactor;
    return c.connected
      ? Number((c.contractedKw * clamp(profileFactor * curtailment, 0.15, 1.15)).toFixed(1))
      : 0;
  });

  let remainingIslandSupplyKw = Math.max(0, availablePlantAcKw);
  const allocations = new Array<number>(prevConsumers.length).fill(0);
  const shedFlags = new Array<boolean>(prevConsumers.length).fill(false);

  if (emergencyShutdown) {
    // blackout
  } else if (gridConnected) {
    for (let i = 0; i < prevConsumers.length; i++) {
      allocations[i] = prevConsumers[i].loadSheddingActive ? 0 : rawDemands[i];
      shedFlags[i] = prevConsumers[i].loadSheddingActive;
    }
  } else {
    const indicesByPriority = prevConsumers
      .map((c, idx) => ({ idx, priority: c.priority }))
      .sort((a, b) => a.priority - b.priority)
      .map((item) => item.idx);

    for (const idx of indicesByPriority) {
      const req = rawDemands[idx];
      if (!prevConsumers[idx].connected || req <= 0) {
        allocations[idx] = 0;
      } else if (remainingIslandSupplyKw >= req) {
        allocations[idx] = req;
        remainingIslandSupplyKw -= req;
      } else if (remainingIslandSupplyKw > req * 0.35) {
        allocations[idx] = Number(remainingIslandSupplyKw.toFixed(1));
        shedFlags[idx] = true;
        remainingIslandSupplyKw = 0;
      } else {
        allocations[idx] = 0;
        shedFlags[idx] = true;
      }
    }
  }

  let totalDistLossKw = 0;
  const topologyLossMult = topology === 'ring' ? 0.72 : 1.0;

  const consumers = prevConsumers.map((c, idx) => {
    const demandKw = rawDemands[idx];
    const allocatedPowerKw = allocations[idx];
    const loadSheddingActive = shedFlags[idx] || (emergencyShutdown && c.connected);

    const loadRatio = c.contractedKw > 0 ? allocatedPowerKw / c.contractedKw : 0;
    const voltageDropPct =
      allocatedPowerKw > 0
        ? Number(((0.45 + loadRatio * 2.1) * topologyLossMult).toFixed(2))
        : 0;
    const feederLossKw = Number(
      (allocatedPowerKw * (0.008 + loadRatio * 0.014) * topologyLossMult).toFixed(2)
    );
    totalDistLossKw += feederLossKw;

    const deltaKwh = allocatedPowerKw * dtHours;

    let status: ConsumerNode['status'] = 'running';
    if (!c.connected) status = 'stopped';
    else if (loadSheddingActive) status = 'fault';
    else if (demandKw > c.contractedKw * 0.95 || voltageDropPct > 3.0) status = 'warning';

    return {
      ...c,
      realTimeDemandKw: demandKw,
      allocatedPowerKw,
      dailyConsumptionKwh: Number((c.dailyConsumptionKwh + deltaKwh).toFixed(2)),
      monthlyConsumptionKwh: Number((c.monthlyConsumptionKwh + deltaKwh).toFixed(2)),
      meterReadingKwh: Number((c.meterReadingKwh + deltaKwh).toFixed(2)),
      loadSheddingActive,
      voltageDropPct,
      feederLossKw,
      status,
    };
  });

  return {
    consumers,
    totalDistLossKw: Number(totalDistLossKw.toFixed(2)),
  };
}

export function computeTransformers(
  prevTransformers: TransformerUnit[],
  inverters: InverterUnit[],
  bess: BESSState,
  ambientTempC: number,
  emergencyShutdown: boolean,
  maintenanceMode: boolean
): TransformerUnit[] {
  const totalInvAcKw = inverters.reduce((s, inv) => s + inv.activePowerKw, 0);
  const totalAcBusKw = totalInvAcKw + bess.powerKw;

  const stepUpTxs = prevTransformers.filter((t) => t.stage === 'LV/MV Step-Up');
  const activeStepUps = stepUpTxs.filter(
    (t) => t.breakerClosed && t.disconnectorClosed && !t.relayTripped && !emergencyShutdown && !maintenanceMode
  );

  let mvSumKw = 0;

  return prevTransformers.map((tx) => {
    const disabled =
      emergencyShutdown ||
      maintenanceMode ||
      !tx.breakerClosed ||
      !tx.disconnectorClosed ||
      tx.earthingSwitchClosed ||
      tx.relayTripped;

    if (disabled) {
      return {
        ...tx,
        loadingPct: 0,
        primaryCurrentA: 0,
        secondaryCurrentA: 0,
        activePowerMw: 0,
        reactivePowerMvar: 0,
        lossesKw: 0,
        temperatureC: Number(Math.max(ambientTempC, tx.temperatureC * 0.92 + ambientTempC * 0.08).toFixed(1)),
        status: maintenanceMode
          ? ('maintenance' as const)
          : tx.relayTripped || emergencyShutdown
            ? ('fault' as const)
            : ('stopped' as const),
      };
    }

    let powerKw = 0;
    if (tx.stage === 'LV/MV Step-Up') {
      powerKw = activeStepUps.length > 0 ? totalAcBusKw / activeStepUps.length : 0;
    } else {
      powerKw = mvSumKw;
    }

    const absPowerMw = Math.abs(powerKw) / 1000;
    const reactivePowerMvar = Number((absPowerMw * 0.12).toFixed(3));
    const apparentMva = Math.hypot(absPowerMw, reactivePowerMvar);
    const loadingPct = Number(((apparentMva / tx.ratedMva) * 100).toFixed(1));

    const noLoadLossKw = tx.ratedMva * 1000 * 0.0015;
    const loadLossKw = tx.ratedMva * 1000 * 0.0075 * Math.pow(loadingPct / 100, 2);
    const lossesKw = Number((noLoadLossKw + loadLossKw).toFixed(2));

    if (tx.stage === 'LV/MV Step-Up') {
      mvSumKw += powerKw - Math.sign(powerKw || 1) * lossesKw;
    }

    const primaryCurrentA = Number(((apparentMva * 1000) / (Math.sqrt(3) * tx.primaryKv)).toFixed(1));
    const secondaryCurrentA = Number(((apparentMva * 1000) / (Math.sqrt(3) * tx.secondaryKv)).toFixed(1));

    const targetTempC = ambientTempC + 16 + Math.pow(loadingPct / 100, 1.6) * 54;
    const temperatureC = Number(
      clamp(tx.temperatureC + (targetTempC - tx.temperatureC) * 0.15, ambientTempC, 125).toFixed(1)
    );

    const relayTripped = tx.relayTripped || loadingPct > 125 || temperatureC > 112;
    let status: TransformerUnit['status'] = 'running';
    if (relayTripped) status = 'fault';
    else if (loadingPct > 90 || temperatureC > 85) status = 'warning';

    return {
      ...tx,
      loadingPct,
      temperatureC,
      primaryCurrentA,
      secondaryCurrentA,
      activePowerMw: Number((powerKw / 1000).toFixed(3)),
      reactivePowerMvar,
      lossesKw,
      relayTripped,
      status,
    };
  });
}

export function stepSimulation(
  state: SimulationState,
  dtSeconds: number
): SimulationState {
  const dtHours = dtSeconds / 3600;
  const nextTimeOfDay = (state.weather.timeOfDayHours + dtHours) % 24;

  const weather = computeSolarResource(
    { ...state.weather, timeOfDayHours: nextTimeOfDay },
    state.pvField
  );

  const { dcSystem, installedCapacityMwp } = computeDCSystem(
    weather,
    state.pvField,
    state.dcSystem,
    state.emergencyShutdown,
    state.maintenanceMode
  );

  const inverters = computeInverters(
    dcSystem,
    weather,
    state.grid,
    state.inverters,
    state.emergencyShutdown,
    state.maintenanceMode
  );
  const totalInvAcKw = inverters.reduce((s, inv) => s + inv.activePowerKw, 0);
  const pvAcMw = totalInvAcKw / 1000;

  const preliminaryDemandKw = state.consumers.reduce(
    (s, c) => s + (c.connected ? c.realTimeDemandKw : 0),
    0
  );

  // Peak shaving: if demand exceeds threshold, encourage BESS discharge in auto mode
  const effectiveDemandForBessKw =
    state.ems.peakShavingEnabled &&
    preliminaryDemandKw / 1000 > state.ems.peakShavingThresholdMw
      ? Math.max(preliminaryDemandKw, totalInvAcKw + (preliminaryDemandKw - state.ems.peakShavingThresholdMw * 1000))
      : preliminaryDemandKw;

  const bess = computeBESS(
    state.bess,
    totalInvAcKw,
    effectiveDemandForBessKw,
    state.grid.connected && !state.grid.gridFaultActive,
    weather.ambientTempC,
    dtHours,
    state.emergencyShutdown,
    state.maintenanceMode
  );

  const transformers = computeTransformers(
    state.transformers,
    inverters,
    bess,
    weather.ambientTempC,
    state.emergencyShutdown,
    state.maintenanceMode
  );
  const totalTxLossKw = transformers.reduce((s, t) => s + t.lossesKw, 0);

  // Compute all 6 generator units
  const generators = computeGenerators(
    state.generators,
    weather,
    pvAcMw,
    bess,
    installedCapacityMwp,
    state.grid.frequencyHz || 50.0,
    state.ems,
    preliminaryDemandKw / 1000,
    dtHours,
    state.emergencyShutdown,
    state.maintenanceMode
  );

  const dieselMw = generators.find((g) => g.technology === 'diesel')?.activePowerMw ?? 0;
  const microgridLocalAcKw = totalInvAcKw + bess.powerKw + dieselMw * 1000 - totalTxLossKw;
  const gridEffectivelyConnected =
    state.grid.connected &&
    !state.grid.gridFaultActive &&
    !state.emergencyShutdown &&
    state.microgrid.mode === 'grid_connected';

  const { consumers, totalDistLossKw } = computeConsumers(
    state.consumers,
    nextTimeOfDay,
    dtHours,
    Math.max(0, microgridLocalAcKw),
    gridEffectivelyConnected,
    state.ems,
    state.ems.distributionTopology,
    state.emergencyShutdown
  );

  const totalSuppliedKw = consumers.reduce((s, c) => s + c.allocatedPowerKw, 0);
  const totalDemandKw = consumers.reduce((s, c) => s + c.realTimeDemandKw, 0);

  const transmissionLines = computeTransmissionLines(
    state.transmissionLines,
    generators,
    totalSuppliedKw / 1000,
    state.ems.distributionTopology,
    state.emergencyShutdown,
    state.maintenanceMode
  );
  const totalTransmissionLossesMw = Number(
    transmissionLines.reduce((s, l) => s + l.lossesMw, 0).toFixed(3)
  );

  // Total Solar+BESS plant export balance (preserved for backward-compatible PV plant conservation checks)
  const netPlantGridKw = totalInvAcKw + bess.powerKw - totalTxLossKw - totalDistLossKw - totalSuppliedKw;
  const gridActivePowerMw = gridEffectivelyConnected ? Number((netPlantGridKw / 1000).toFixed(3)) : 0;

  // Whole-grid fleet generation sum (Hydro + Thermal + Wind + Solar PV + Diesel + BESS)
  const totalFleetGenerationMw = Number(
    generators.reduce((s, g) => s + g.activePowerMw, 0).toFixed(2)
  );
  const totalGridCapacityMw = Number(
    generators.reduce((s, g) => s + g.ratedCapacityMw, 0).toFixed(2)
  );

  const invReactiveKvar = inverters.reduce((s, inv) => s + inv.reactivePowerKvar, 0);
  const netReactiveKvar = gridEffectivelyConnected
    ? invReactiveKvar - state.grid.capacitorBankKvar + totalSuppliedKw * 0.25
    : 0;
  const gridReactiveMvar = Number((netReactiveKvar / 1000).toFixed(3));
  const apparentGridMva = Math.hypot(gridActivePowerMw, gridReactiveMvar);
  const powerFactor =
    apparentGridMva > 0.01
      ? Number(clamp(Math.abs(gridActivePowerMw) / apparentGridMva, 0.82, 1.0).toFixed(3))
      : 1.0;

  const freqDelta = state.grid.freqRegEnabled
    ? clamp(gridActivePowerMw * 0.004, -0.15, 0.15)
    : clamp(gridActivePowerMw * 0.012, -0.4, 0.4);
  const frequencyHz = state.grid.gridFaultActive
    ? 0
    : gridEffectivelyConnected
      ? Number((50.0 + freqDelta).toFixed(3))
      : microgridLocalAcKw > 50
        ? 50.0
        : 0;

  const voltageKv = state.grid.gridFaultActive
    ? 0
    : gridEffectivelyConnected
      ? Number(
          clamp(
            state.grid.nominalVoltageKv *
              (state.grid.voltageRegEnabled ? 1 + gridActivePowerMw * 0.0005 : 1 + gridActivePowerMw * 0.002),
            state.grid.nominalVoltageKv * 0.9,
            state.grid.nominalVoltageKv * 1.1
          ).toFixed(2)
        )
      : 0;

  const exportDeltaMwh = gridActivePowerMw > 0 ? gridActivePowerMw * dtHours : 0;
  const importDeltaMwh = gridActivePowerMw < 0 ? Math.abs(gridActivePowerMw) * dtHours : 0;

  const grid: GridState = {
    ...state.grid,
    frequencyHz,
    voltageKv,
    activePowerMw: gridActivePowerMw,
    reactivePowerMvar: gridReactiveMvar,
    powerFactor,
    energyExportedMwh: Number((state.grid.energyExportedMwh + exportDeltaMwh).toFixed(3)),
    energyImportedMwh: Number((state.grid.energyImportedMwh + importDeltaMwh).toFixed(3)),
    syncAngleDeg: gridEffectivelyConnected ? Number(clamp(gridActivePowerMw * 0.45, -18, 18).toFixed(2)) : 0,
    status: state.grid.gridFaultActive
      ? 'fault'
      : state.grid.connected
        ? Math.abs(frequencyHz - 50) > 0.25
          ? 'warning'
          : 'running'
        : 'stopped',
  };

  // Substation busbar sync
  const substations: SubstationNode[] = state.substations.map((sub) => ({
    ...sub,
    status: !sub.rtuConnected ? 'warning' : state.emergencyShutdown ? 'fault' : state.maintenanceMode ? 'maintenance' : 'running',
    busbars: sub.busbars.map((b) => ({
      ...b,
      energized: !state.emergencyShutdown && !state.maintenanceMode && (b.voltageKv < 100 || grid.connected || totalFleetGenerationMw > 1),
      frequencyHz: !state.emergencyShutdown && !state.maintenanceMode ? frequencyHz || 50.0 : 0,
    })),
  }));

  // EMS KPIs
  const availableCapMw = generators.reduce((s, g) => s + (g.enabled && !g.faulted ? g.availableCapacityMw : 0), 0);
  const renewableMw = generators
    .filter((g) => g.technology === 'hydro' || g.technology === 'solar_pv' || g.technology === 'wind')
    .reduce((s, g) => s + Math.max(0, g.activePowerMw), 0);
  const thermalMw = generators.find((g) => g.technology === 'thermal')?.activePowerMw ?? 0;

  const ems: EMSState = {
    ...state.ems,
    spinningReserveMw: Number(Math.max(0, availableCapMw - totalFleetGenerationMw).toFixed(2)),
    totalGenerationCostUsdPerHr: Number((thermalMw * 52 + dieselMw * 185 + renewableMw * 4).toFixed(0)),
    renewablePenetrationPct:
      totalFleetGenerationMw > 0.1
        ? Number(clamp((renewableMw / totalFleetGenerationMw) * 100, 0, 100).toFixed(1))
        : 0,
  };

  const criticalLoadMw = Number(
    (consumers.filter((c) => c.priority === 1).reduce((s, c) => s + c.allocatedPowerKw, 0) / 1000).toFixed(2)
  );
  const nonCriticalLoadMw = Number(
    (consumers.filter((c) => c.priority > 1).reduce((s, c) => s + c.allocatedPowerKw, 0) / 1000).toFixed(2)
  );
  const microgrid: MicrogridState = {
    ...state.microgrid,
    pccBreakerClosed: gridEffectivelyConnected,
    islandingDetected: !gridEffectivelyConnected,
    criticalLoadMw,
    nonCriticalLoadMw,
    localGenerationMw: Number(Math.max(0, pvAcMw + dieselMw + bess.powerKw / 1000).toFixed(2)),
  };

  const totalAcPowerMw = Number(pvAcMw.toFixed(3));
  const totalDcPowerMw = Number((dcSystem.dcPowerKw / 1000).toFixed(3));
  const prodDeltaMwh = totalAcPowerMw * dtHours;
  const consDeltaMwh = (totalSuppliedKw / 1000) * dtHours;

  const dailyEnergyMwh = Number((state.kpis.dailyEnergyMwh + prodDeltaMwh).toFixed(3));
  const totalEnergyMwh = Number((state.kpis.totalEnergyMwh + prodDeltaMwh).toFixed(3));
  const dailyConsumptionMwh = Number((state.kpis.dailyConsumptionMwh + consDeltaMwh).toFixed(3));

  const referencePowerMw = installedCapacityMwp * (weather.poaWm2 / 1000);
  const performanceRatioPct =
    weather.poaWm2 > 25 && referencePowerMw > 0.05
      ? Number(clamp((totalAcPowerMw / referencePowerMw) * 100, 0, 99.5).toFixed(1))
      : 0;

  const capacityFactorPct =
    installedCapacityMwp > 0
      ? Number(clamp((totalAcPowerMw / installedCapacityMwp) * 100, 0, 105).toFixed(1))
      : 0;

  const totalAssets = inverters.length + transformers.length + generators.length;
  const healthyAssets =
    inverters.filter((i) => i.status === 'running' || i.status === 'stopped').length +
    transformers.filter((t) => t.status === 'running' || t.status === 'stopped').length +
    generators.filter((g) => g.status !== 'fault').length;
  const systemAvailabilityPct = Number(((healthyAssets / totalAssets) * 100).toFixed(1));

  const co2AvoidedTonnes = Number(
    ((totalEnergyMwh * 1000 * state.analysisConfig.co2EmissionFactorKgPerKwh) / 1000).toFixed(2)
  );

  const inverterOverallEfficiencyPct =
    dcSystem.dcPowerKw > 10
      ? Number(clamp((totalInvAcKw / dcSystem.dcPowerKw) * 100, 0, 99).toFixed(2))
      : 0;

  const kpis: PlantKPIs = {
    installedCapacityMwp,
    totalGridCapacityMw,
    totalFleetGenerationMw,
    totalDcPowerMw,
    totalAcPowerMw,
    totalTransformerLossesKw: Number(totalTxLossKw.toFixed(2)),
    totalTransmissionLossesMw,
    totalDistributionLossesKw: totalDistLossKw,
    totalConsumerDemandMw: Number((totalDemandKw / 1000).toFixed(3)),
    totalSuppliedLoadMw: Number((totalSuppliedKw / 1000).toFixed(3)),
    dailyEnergyMwh,
    totalEnergyMwh,
    dailyConsumptionMwh,
    performanceRatioPct,
    capacityFactorPct,
    systemAvailabilityPct,
    co2AvoidedTonnes,
    inverterOverallEfficiencyPct,
    netGridBalanceMw: gridActivePowerMw,
    unmetDemandMw: Number(Math.max(0, (totalDemandKw - totalSuppliedKw) / 1000).toFixed(3)),
  };

  return {
    ...state,
    weather,
    pvField: { ...state.pvField, installedCapacityMwp },
    dcSystem,
    inverters,
    bess,
    generators,
    transmissionLines,
    substations,
    ems,
    microgrid,
    transformers,
    grid,
    consumers,
    kpis,
    tickCount: state.tickCount + 1,
  };
}

export function computeEngineeringBreakdown(
  state: SimulationState,
  config: EngineeringAnalysisConfig
) {
  const { dcSystem, inverters, transformers, bess, kpis, weather, pvField } = state;
  const referencePowerKw = pvField.installedCapacityMwp * 1000 * (weather.poaWm2 / 1000);
  const dcGrossKw = dcSystem.dcPowerKw + dcSystem.dcBusLossKw;
  const invAcKw = inverters.reduce((s, i) => s + i.activePowerKw, 0);
  const invLossKw = Math.max(0, dcSystem.dcPowerKw - invAcKw);
  const txLossKw = transformers.reduce((s, t) => s + t.lossesKw, 0);
  const revenueUsdPerHour = kpis.totalAcPowerMw * 1000 * config.electricityTariffUsdPerKwh;
  const co2KgPerHour = kpis.totalAcPowerMw * 1000 * config.co2EmissionFactorKgPerKwh;

  return {
    referencePowerKw: Number(referencePowerKw.toFixed(1)),
    dcGrossKw: Number(dcGrossKw.toFixed(1)),
    dcCableLossKw: dcSystem.dcBusLossKw,
    inverterLossKw: Number(invLossKw.toFixed(1)),
    inverterEfficiencyPct: kpis.inverterOverallEfficiencyPct,
    transformerLossKw: Number(txLossKw.toFixed(1)),
    distributionLossKw: kpis.totalDistributionLossesKw,
    bessRoundTripEffPct: bess.roundTripEfficiencyPct,
    performanceRatioPct: kpis.performanceRatioPct,
    capacityFactorPct: kpis.capacityFactorPct,
    systemAvailabilityPct: kpis.systemAvailabilityPct,
    co2KgPerHour: Number(co2KgPerHour.toFixed(1)),
    revenueUsdPerHour: Number(revenueUsdPerHour.toFixed(2)),
  };
}
