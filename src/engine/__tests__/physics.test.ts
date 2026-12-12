import { describe, expect, it } from 'vitest';
import { createBaseSimulationState } from '../initialState';
import {
  computeBESS,
  computeDCSystem,
  computeGenerators,
  computeInverterEfficiency,
  computeSolarResource,
  computeTransmissionLines,
  computeWindPowerMw,
  stepSimulation,
} from '../physics';
import { clearFaultRecord, executeFaultProtection } from '../protection';
import { applyOperatingScenario } from '../scenarios';

describe('SmartGrid & SolarGrid Deterministic Physics Engine', () => {
  it('computes zero solar irradiance at night and peak clear-sky irradiance near solar noon', () => {
    const base = createBaseSimulationState();

    const nightWeather = computeSolarResource(
      { ...base.weather, timeOfDayHours: 23.0, manualOverride: false },
      base.pvField
    );
    expect(nightWeather.solarElevationDeg).toBeLessThan(0);
    expect(nightWeather.ghiWm2).toBe(0);
    expect(nightWeather.poaWm2).toBe(0);

    const noonClear = computeSolarResource(
      { ...base.weather, timeOfDayHours: 12.0, cloudCoverPct: 0, manualOverride: false },
      base.pvField
    );
    const noonCloudy = computeSolarResource(
      { ...base.weather, timeOfDayHours: 12.0, cloudCoverPct: 85, manualOverride: false },
      base.pvField
    );

    expect(noonClear.ghiWm2).toBeGreaterThan(850);
    expect(noonClear.poaWm2).toBeGreaterThanOrEqual(noonClear.ghiWm2);
    expect(noonCloudy.ghiWm2).toBeLessThan(noonClear.ghiWm2 * 0.65);
  });

  it('calculates DC PV power proportionally to irradiance and enforces ground fault isolation', () => {
    const base = createBaseSimulationState();
    const weather1000 = {
      ...base.weather,
      poaWm2: 1000,
      moduleTempC: 25,
      humidityPct: 40,
    };

    const { dcSystem, installedCapacityMwp } = computeDCSystem(
      weather1000,
      base.pvField,
      base.dcSystem,
      false,
      false
    );

    expect(installedCapacityMwp).toBeCloseTo(24.55, 1);
    expect(dcSystem.dcPowerKw).toBeGreaterThan(22500);
    expect(dcSystem.dcPowerKw).toBeLessThan(24550);

    const { dcSystem: faultedDc } = computeDCSystem(
      weather1000,
      base.pvField,
      { ...base.dcSystem, groundFaultActive: true },
      false,
      false
    );
    expect(faultedDc.insulationResistanceMOhm).toBeLessThan(1);
    expect(faultedDc.dcPowerKw).toBe(0);
  });

  it('models inverter efficiency curve and thermal derating', () => {
    const effOptimal = computeInverterEfficiency(0.45, 42);
    const effLowLoad = computeInverterEfficiency(0.05, 42);
    const effOverheated = computeInverterEfficiency(0.45, 70);

    expect(effOptimal).toBeGreaterThan(98);
    expect(effOptimal).toBeGreaterThan(effLowLoad);
    expect(effOverheated).toBeLessThan(effOptimal);
    expect(computeInverterEfficiency(0, 30)).toBe(0);
  });

  it('enforces BESS energy conservation and fire alarm interlock', () => {
    const base = createBaseSimulationState();
    const chargingBess = computeBESS(
      { ...base.bess, mode: 'charge', targetPowerKw: 4000, socPct: 50 },
      10000,
      5000,
      true,
      25,
      0.5,
      false,
      false
    );

    expect(chargingBess.powerKw).toBeCloseTo(-4000, 0);
    expect(chargingBess.socPct).toBeGreaterThan(50);

    const lockedBess = computeBESS(
      { ...base.bess, fireAlarmActive: true },
      10000,
      5000,
      true,
      25,
      0.5,
      false,
      false
    );
    expect(lockedBess.powerKw).toBe(0);
    expect(lockedBess.status).toBe('fault');
  });

  it('conserves active power across PV plant generation, BESS, losses, loads, and grid export', () => {
    const base = createBaseSimulationState();
    const stepped = stepSimulation(base, 60);

    const lhsMw =
      stepped.kpis.totalAcPowerMw +
      stepped.bess.powerKw / 1000 -
      stepped.kpis.totalTransformerLossesKw / 1000 -
      stepped.kpis.totalDistributionLossesKw / 1000 -
      stepped.kpis.totalSuppliedLoadMw;

    expect(stepped.grid.activePowerMw).toBeCloseTo(lhsMw, 2);
  });

  it('triggers anti-islanding and priority load shedding on Grid Failure scenario', () => {
    const base = createBaseSimulationState();
    const gridFaultState = applyOperatingScenario(base, 'grid_failure');

    expect(gridFaultState.grid.connected).toBe(false);
    expect(gridFaultState.grid.gridFaultActive).toBe(true);
    expect(gridFaultState.inverters.every((i) => i.antiIslandingTrip)).toBe(true);
    expect(gridFaultState.alarms.some((a) => a.priority === 'critical' && a.active)).toBe(true);
  });

  it('triggers overload warning/fault when Transformer Overload scenario is active', () => {
    const base = createBaseSimulationState();
    const txOverload = applyOperatingScenario(base, 'transformer_overload');
    const tx2 = txOverload.transformers.find((t) => t.id === 'TX-MV-02');

    expect(tx2).toBeDefined();
    expect(tx2!.loadingPct).toBeGreaterThan(100);
    expect(txOverload.alarms.some((a) => a.equipmentId === 'TX-MV-02')).toBe(true);
  });

  it('models wind turbine cut-in, rated speed, cut-out, and multi-source generator fleet', () => {
    expect(computeWindPowerMw(2.0, 15)).toBe(0);
    expect(computeWindPowerMw(26.0, 15)).toBe(0);
    expect(computeWindPowerMw(13.0, 15)).toBe(15);
    expect(computeWindPowerMw(7.5, 15)).toBeGreaterThan(2);

    const base = createBaseSimulationState();
    const gens = computeGenerators(
      base.generators,
      { ...base.weather, windSpeedMs: 12 },
      18,
      base.bess,
      24.55,
      50,
      base.ems,
      40,
      0.1,
      false,
      false
    );
    const hydro = gens.find((g) => g.technology === 'hydro')!;
    const thermal = gens.find((g) => g.technology === 'thermal')!;
    const wind = gens.find((g) => g.technology === 'wind')!;

    expect(hydro.fuelOrWaterRate).toBeGreaterThan(0);
    expect(thermal.fuelOrWaterRate).toBeGreaterThan(0);
    expect(wind.activePowerMw).toBeGreaterThan(10);
  });

  it('computes 220–33 kV transmission line currents, losses, and ring vs radial distribution loss savings', () => {
    const base = createBaseSimulationState();
    const lines = computeTransmissionLines(
      base.transmissionLines,
      base.generators,
      25,
      'ring',
      false,
      false
    );
    const line220 = lines.find((l) => l.id === 'LINE-220-NORTH')!;
    expect(line220.currentA).toBeGreaterThan(0);
    expect(line220.lossesMw).toBeGreaterThan(0);
    expect(line220.voltageDropPct).toBeGreaterThanOrEqual(0);

    const ringStep = stepSimulation(
      { ...base, ems: { ...base.ems, distributionTopology: 'ring' } },
      60
    );
    const radialStep = stepSimulation(
      { ...base, ems: { ...base.ems, distributionTopology: 'radial' } },
      60
    );
    expect(ringStep.kpis.totalDistributionLossesKw).toBeLessThan(
      radialStep.kpis.totalDistributionLossesKw
    );
  });

  it('executes protection relay trips on fault injection and restores supply on fault clearance', () => {
    const base = createBaseSimulationState();
    const faulted = executeFaultProtection(base, 'three_phase_short_circuit', 'LINE-220-NORTH');
    const trippedLine = faulted.transmissionLines.find((l) => l.id === 'LINE-220-NORTH')!;

    expect(trippedLine.faulted).toBe(true);
    expect(trippedLine.relayTripped).toBe(true);
    expect(trippedLine.breakerClosed).toBe(false);
    expect(faulted.activeFaults.length).toBeGreaterThan(0);
    expect(faulted.activeFaults[0].sequenceStepsEn.length).toBe(6);
    expect(faulted.activeFaults[0].sequenceStepsFr.length).toBe(6);

    const faultId = faulted.activeFaults[0].id;
    const cleared = clearFaultRecord(faulted, faultId);
    const restoredLine = cleared.transmissionLines.find((l) => l.id === 'LINE-220-NORTH')!;
    expect(restoredLine.faulted).toBe(false);
    expect(restoredLine.relayTripped).toBe(false);
    expect(restoredLine.breakerClosed).toBe(true);
    expect(cleared.activeFaults[0].cleared).toBe(true);
  });
});
