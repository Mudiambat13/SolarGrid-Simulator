import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createBaseSimulationState } from '../engine/initialState';
import { formatSimTime, stepSimulation } from '../engine/physics';
import { clearFaultRecord, executeFaultProtection } from '../engine/protection';
import { applyOperatingScenario, evaluateAlarms } from '../engine/scenarios';
import type { Language } from '../i18n/translations';
import type {
  BESSMode,
  EngineeringAnalysisConfig,
  FaultType,
  MicrogridState,
  NavigationModule,
  OperatingMode,
  PVFieldConfig,
  SimulationState,
  SolarWeatherState,
  UserExperienceMode,
} from '../types/simulation';

interface UIState {
  activeModule: NavigationModule;
  userMode: UserExperienceMode;
  language: Language;
  theme: 'dark' | 'light';
  sidebarCollapsed: boolean;
}

interface SimulationActions {
  setActiveModule: (module: NavigationModule) => void;
  setUserMode: (mode: UserExperienceMode) => void;
  setLanguage: (lang: Language) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setSelectedEquipment: (id: string | null) => void;

  // Simulation playback
  toggleRunning: () => void;
  stepOnce: () => void;
  setSimulationSpeed: (speed: SimulationState['simulationSpeed']) => void;
  tick: () => void;
  resetSimulation: () => void;

  // Scenario & plant-wide safety
  activateScenario: (mode: OperatingMode) => void;
  toggleEmergencyShutdown: () => void;
  toggleMaintenanceMode: () => void;

  // Multi-source Power Generation controls
  toggleGeneratorEnable: (genId: string) => void;
  toggleGeneratorBreaker: (genId: string) => void;
  setGeneratorSetpoint: (genId: string, setpointMw: number) => void;
  setGeneratorPowerFactor: (genId: string, pf: number) => void;

  // Transmission Lines & Substations
  toggleLineBreaker: (lineId: string) => void;
  toggleLineDisconnector: (lineId: string) => void;
  resetLineRelay: (lineId: string) => void;
  toggleSubstationCoupler: (subId: string, busId: string) => void;

  // EMS & Smart Grid
  toggleEconomicDispatch: () => void;
  togglePeakShaving: () => void;
  setPeakShavingThreshold: (mw: number) => void;
  toggleDemandResponse: () => void;
  setDemandResponseCurtailment: (pct: number) => void;
  setDistributionTopology: (topology: 'ring' | 'radial') => void;

  // Protection & Fault Simulation
  injectFault: (faultType: FaultType, targetId: string) => void;
  clearFault: (faultId: string) => void;

  // Microgrid Controller
  setMicrogridMode: (mode: MicrogridState['mode']) => void;
  advanceBlackStartStep: () => void;
  synchronizeAndReconnectMicrogrid: () => void;

  // Weather & PV Field
  updateWeather: (patch: Partial<SolarWeatherState>) => void;
  updatePVField: (patch: Partial<PVFieldConfig>) => void;
  updateAnalysisConfig: (patch: Partial<EngineeringAnalysisConfig>) => void;

  // DC System controls
  toggleDCBreaker: () => void;
  toggleArrayIsolator: (arrayId: string) => void;
  toggleGroundFaultInjection: () => void;

  // Inverter controls
  toggleInverterEnable: (inverterId: string) => void;
  resetInverterFault: (inverterId: string) => void;
  injectInverterFault: (inverterId: string) => void;

  // BESS controls
  setBESSMode: (mode: BESSMode) => void;
  setBESSTargetPower: (kw: number) => void;
  toggleBESSBreaker: () => void;
  toggleBESSFireFault: () => void;
  resetBESSFaults: () => void;

  // Transformer & Substation controls
  toggleTransformerBreaker: (txId: string) => void;
  toggleTransformerDisconnector: (txId: string) => void;
  toggleTransformerEarthing: (txId: string) => void;
  resetTransformerRelay: (txId: string) => void;

  // Grid controls
  toggleGridConnection: () => void;
  toggleGridFaultInjection: () => void;
  toggleGridVoltageReg: () => void;
  toggleGridFreqReg: () => void;
  setCapacitorBankKvar: (kvar: number) => void;

  // Consumer controls
  toggleConsumerConnection: (consumerId: string) => void;
  setConsumerContractedKw: (consumerId: string, kw: number) => void;

  // Alarm controls
  acknowledgeAlarm: (alarmId: string) => void;
  acknowledgeAllAlarms: () => void;
  clearInactiveAlarms: () => void;
}

export type SimulationStore = SimulationState & UIState & SimulationActions;

function addEvent(
  state: SimulationState,
  category: 'operator' | 'protection' | 'scenario' | 'system',
  message: string
): SimulationState['events'] {
  const newEvt = {
    id: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: formatSimTime(state.weather.timeOfDayHours),
    simTimeHours: state.weather.timeOfDayHours,
    category,
    message,
  };
  return [newEvt, ...state.events].slice(0, 100);
}

function advanceAndRecord(state: SimulationState, dtSeconds: number): SimulationState {
  const stepped = stepSimulation(state, dtSeconds);
  const withAlarms = evaluateAlarms(stepped, state.alarms);

  const lastHist = state.history[state.history.length - 1];
  const prevHour = lastHist ? lastHist.simTimeHours : -1;
  const curHour = withAlarms.weather.timeOfDayHours;
  const wrappedDay = curHour < prevHour;
  const timeDelta = wrappedDay ? curHour + 24 - prevHour : curHour - prevHour;

  let history = state.history;
  if (!lastHist || timeDelta >= 0.25) {
    const point = {
      timeLabel: formatSimTime(curHour),
      simTimeHours: Number(curHour.toFixed(2)),
      ghiWm2: withAlarms.weather.ghiWm2,
      dcPowerMw: withAlarms.kpis.totalDcPowerMw,
      acPowerMw: withAlarms.kpis.totalAcPowerMw,
      totalGenerationMw: withAlarms.kpis.totalFleetGenerationMw,
      hydroMw: withAlarms.generators.find((g) => g.technology === 'hydro')?.activePowerMw ?? 0,
      thermalMw: withAlarms.generators.find((g) => g.technology === 'thermal')?.activePowerMw ?? 0,
      windMw: withAlarms.generators.find((g) => g.technology === 'wind')?.activePowerMw ?? 0,
      dieselMw: withAlarms.generators.find((g) => g.technology === 'diesel')?.activePowerMw ?? 0,
      bessPowerMw: Number((withAlarms.bess.powerKw / 1000).toFixed(3)),
      bessSocPct: withAlarms.bess.socPct,
      gridExportMw: withAlarms.grid.activePowerMw,
      consumerDemandMw: withAlarms.kpis.totalConsumerDemandMw,
      moduleTempC: withAlarms.weather.moduleTempC,
      performanceRatioPct: withAlarms.kpis.performanceRatioPct,
      frequencyHz: withAlarms.grid.frequencyHz,
    };
    history = [...state.history, point].slice(-96);
  }

  return {
    ...withAlarms,
    history,
  };
}

export const useSimulationStore = create<SimulationStore>()(
  persist(
    (set) => ({
      ...createBaseSimulationState(),
      activeModule: 'scada_dashboard',
      userMode: 'operator',
      language: 'en',
      theme: 'dark',
      sidebarCollapsed: false,

      setActiveModule: (activeModule) => set({ activeModule }),

      setUserMode: (userMode) =>
        set((state) => {
          let nextMod = state.activeModule;
          if (userMode === 'student' && (state.activeModule === 'scada_dashboard' || state.activeModule === 'engineering_analysis')) {
            nextMod = 'learning_center';
          } else if (userMode === 'engineering' && state.activeModule === 'learning_center') {
            nextMod = 'single_line_diagram';
          } else if (userMode === 'operator' && (state.activeModule === 'learning_center' || state.activeModule === 'virtual_lab' || state.activeModule === 'assessments')) {
            nextMod = 'scada_dashboard';
          }
          return { userMode, activeModule: nextMod };
        }),

      setLanguage: (language) => set({ language }),

      toggleTheme: () =>
        set((state) => {
          const next = state.theme === 'dark' ? 'light' : 'dark';
          if (typeof document !== 'undefined') {
            document.documentElement.classList.toggle('dark', next === 'dark');
          }
          return { theme: next };
        }),

      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setSelectedEquipment: (selectedEquipmentId) => set({ selectedEquipmentId }),

      toggleRunning: () =>
        set((state) => ({
          running: !state.running,
          events: addEvent(
            state,
            'operator',
            !state.running ? 'Simulation resumed.' : 'Simulation paused by operator.'
          ),
        })),

      stepOnce: () =>
        set((state) => advanceAndRecord({ ...state, running: false }, 300)), // 5-minute deterministic step

      setSimulationSpeed: (simulationSpeed) => set({ simulationSpeed }),

      tick: () =>
        set((state) => {
          if (!state.running) return state;
          return advanceAndRecord(state, state.simulationSpeed);
        }),

      resetSimulation: () =>
        set((state) => {
          const fresh = createBaseSimulationState();
          return {
            ...fresh,
            theme: state.theme,
            language: state.language,
            userMode: state.userMode,
            activeModule: state.activeModule,
          };
        }),

      activateScenario: (mode) =>
        set((state) => {
          const updated = applyOperatingScenario(state, mode);
          return {
            ...updated,
            events: addEvent(updated, 'scenario', `Scenario activated: ${mode.replace(/_/g, ' ')}.`),
          };
        }),

      toggleEmergencyShutdown: () =>
        set((state) => {
          const nextEsd = !state.emergencyShutdown;
          const updated = nextEsd
            ? applyOperatingScenario(state, 'emergency_shutdown')
            : applyOperatingScenario(state, 'normal_operation');
          return {
            ...updated,
            events: addEvent(
              updated,
              'protection',
              nextEsd ? 'EMERGENCY SHUTDOWN triggered by operator.' : 'Emergency Shutdown cleared; plant restored.'
            ),
          };
        }),

      toggleMaintenanceMode: () =>
        set((state) => {
          const nextMaint = !state.maintenanceMode;
          const updated = nextMaint
            ? applyOperatingScenario(state, 'maintenance_mode')
            : applyOperatingScenario(state, 'normal_operation');
          return {
            ...updated,
            events: addEvent(
              updated,
              'operator',
              nextMaint ? 'Maintenance LOTO mode engaged.' : 'Maintenance LOTO mode cleared.'
            ),
          };
        }),

      // Multi-source Power Generation controls
      toggleGeneratorEnable: (genId) =>
        set((state) => {
          const generators = state.generators.map((g) =>
            g.id === genId ? { ...g, enabled: !g.enabled, breakerClosed: !g.enabled } : g
          );
          const merged = { ...state, generators };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Generator ${genId} toggled.`),
          };
        }),

      toggleGeneratorBreaker: (genId) =>
        set((state) => {
          const generators = state.generators.map((g) =>
            g.id === genId ? { ...g, breakerClosed: !g.breakerClosed } : g
          );
          const merged = { ...state, generators };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Generator breaker GCB-${genId} switched.`),
          };
        }),

      setGeneratorSetpoint: (genId, setpointMw) =>
        set((state) => {
          const generators = state.generators.map((g) =>
            g.id === genId ? { ...g, setpointMw } : g
          );
          return evaluateAlarms(stepSimulation({ ...state, generators }, 0), state.alarms);
        }),

      setGeneratorPowerFactor: (genId, powerFactor) =>
        set((state) => {
          const generators = state.generators.map((g) =>
            g.id === genId ? { ...g, powerFactor } : g
          );
          return evaluateAlarms(stepSimulation({ ...state, generators }, 0), state.alarms);
        }),

      // Transmission Lines & Substations (with electrical interlocking!)
      toggleLineBreaker: (lineId) =>
        set((state) => {
          const transmissionLines = state.transmissionLines.map((l) => {
            if (l.id !== lineId) return l;
            if (!l.breakerClosed && !l.disconnectorClosed) return l; // must close disconnector first or allow closing
            return { ...l, breakerClosed: !l.breakerClosed };
          });
          const stepped = evaluateAlarms(stepSimulation({ ...state, transmissionLines }, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Transmission breaker CB-${lineId} operated.`),
          };
        }),

      toggleLineDisconnector: (lineId) =>
        set((state) => {
          const target = state.transmissionLines.find((l) => l.id === lineId);
          // Electrical Interlock: Cannot open/close disconnector while circuit breaker is CLOSED!
          if (target && target.breakerClosed) {
            return {
              ...state,
              events: addEvent(
                state,
                'protection',
                `INTERLOCK BLOCKED: Open CB-${lineId} before operating Disconnector DS-${lineId}.`
              ),
            };
          }
          const transmissionLines = state.transmissionLines.map((l) =>
            l.id === lineId ? { ...l, disconnectorClosed: !l.disconnectorClosed } : l
          );
          const stepped = evaluateAlarms(stepSimulation({ ...state, transmissionLines }, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Disconnector DS-${lineId} operated.`),
          };
        }),

      resetLineRelay: (lineId) =>
        set((state) => {
          const transmissionLines = state.transmissionLines.map((l) =>
            l.id === lineId ? { ...l, faulted: false, relayTripped: false, breakerClosed: true } : l
          );
          const stepped = evaluateAlarms(stepSimulation({ ...state, transmissionLines }, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Protection relay reset and ${lineId} reclosed.`),
          };
        }),

      toggleSubstationCoupler: (subId, busId) =>
        set((state) => {
          const substations = state.substations.map((s) =>
            s.id === subId
              ? {
                  ...s,
                  busbars: s.busbars.map((b) =>
                    b.id === busId ? { ...b, couplerClosed: !b.couplerClosed } : b
                  ),
                }
              : s
          );
          return {
            ...state,
            substations,
            events: addEvent(state, 'operator', `Substation ${subId} bus coupler ${busId} switched.`),
          };
        }),

      // EMS & Smart Grid controls
      toggleEconomicDispatch: () =>
        set((state) => {
          const nextEms = {
            ...state.ems,
            economicDispatchEnabled: !state.ems.economicDispatchEnabled,
          };
          const stepped = stepSimulation({ ...state, ems: nextEms }, 0);
          return {
            ...stepped,
            events: addEvent(
              stepped,
              'operator',
              `EMS Economic Merit-Order Dispatch ${nextEms.economicDispatchEnabled ? 'ENABLED' : 'DISABLED'}.`
            ),
          };
        }),

      togglePeakShaving: () =>
        set((state) => ({
          ems: { ...state.ems, peakShavingEnabled: !state.ems.peakShavingEnabled },
        })),

      setPeakShavingThreshold: (peakShavingThresholdMw) =>
        set((state) => ({
          ems: { ...state.ems, peakShavingThresholdMw },
        })),

      toggleDemandResponse: () =>
        set((state) => {
          const nextEms = {
            ...state.ems,
            demandResponseEnabled: !state.ems.demandResponseEnabled,
          };
          const stepped = stepSimulation({ ...state, ems: nextEms }, 0);
          return {
            ...stepped,
            events: addEvent(
              stepped,
              'operator',
              `Smart Grid Demand Response ${nextEms.demandResponseEnabled ? 'ACTIVATED' : 'DEACTIVATED'}.`
            ),
          };
        }),

      setDemandResponseCurtailment: (demandResponseCurtailmentPct) =>
        set((state) => {
          const nextEms = { ...state.ems, demandResponseCurtailmentPct };
          return stepSimulation({ ...state, ems: nextEms }, 0);
        }),

      setDistributionTopology: (distributionTopology) =>
        set((state) => {
          const nextEms = { ...state.ems, distributionTopology };
          const stepped = stepSimulation({ ...state, ems: nextEms }, 0);
          return {
            ...stepped,
            events: addEvent(
              stepped,
              'operator',
              `Distribution network reconfigured to ${distributionTopology.toUpperCase()} topology.`
            ),
          };
        }),

      // Protection & Fault Simulation
      injectFault: (faultType, targetId) =>
        set((state) => {
          const faulted = executeFaultProtection(state, faultType, targetId);
          const stepped = evaluateAlarms(stepSimulation(faulted, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(
              stepped,
              'protection',
              `FAULT INJECTED: ${faultType.replace(/_/g, ' ')} on ${targetId}. Relay tripped.`
            ),
          };
        }),

      clearFault: (faultId) =>
        set((state) => {
          const cleared = clearFaultRecord(state, faultId);
          const stepped = evaluateAlarms(stepSimulation(cleared, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Fault ${faultId} cleared & protection restored.`),
          };
        }),

      // Microgrid Controller
      setMicrogridMode: (mode) =>
        set((state) => {
          const isIsland = mode === 'islanded' || mode === 'black_start';
          let generators = state.generators;
          if (mode === 'islanded') {
            // Enable diesel backup if needed in islanded mode
            generators = state.generators.map((g) =>
              g.technology === 'diesel' ? { ...g, enabled: true, breakerClosed: true } : g
            );
          }
          if (mode === 'black_start') {
            generators = state.generators.map((g) => ({
              ...g,
              enabled: false,
              breakerClosed: false,
            }));
          }
          const merged: SimulationState = {
            ...state,
            generators,
            grid: { ...state.grid, connected: !isIsland },
            microgrid: {
              ...state.microgrid,
              mode,
              blackStartStep: mode === 'black_start' ? 1 : 0,
            },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Microgrid mode switched to ${mode.toUpperCase()}.`),
          };
        }),

      advanceBlackStartStep: () =>
        set((state) => {
          const curStep = state.microgrid.blackStartStep;
          const nextStep = (curStep < 5 ? curStep + 1 : 5) as 0 | 1 | 2 | 3 | 4 | 5;
          let next = { ...state };
          let msg = '';
          if (nextStep === 2) {
            next.bess = { ...next.bess, breakerClosed: true, mode: 'discharge', targetPowerKw: 3500 };
            msg = 'Black Start Step 2: BESS Grid-Forming Inverter energized 690V/11kV bus.';
          } else if (nextStep === 3) {
            next.generators = next.generators.map((g) =>
              g.technology === 'diesel' ? { ...g, enabled: true, breakerClosed: true } : g
            );
            msg = 'Black Start Step 3: Diesel Black-Start unit synchronized to microgrid bus.';
          } else if (nextStep === 4) {
            next.consumers = next.consumers.map((c) =>
              c.priority === 1 ? { ...c, connected: true, loadSheddingActive: false } : c
            );
            msg = 'Black Start Step 4: Critical Hospital & Water Treatment feeders energized.';
          } else if (nextStep === 5) {
            next.generators = next.generators.map((g) => ({ ...g, enabled: true, breakerClosed: true }));
            next.grid = { ...next.grid, connected: true };
            next.microgrid = { ...next.microgrid, mode: 'grid_connected', blackStartStep: 5 };
            msg = 'Black Start Step 5: PV & Main Grid resynchronized via Synchrocheck.';
          } else {
            msg = 'Black Start Step 1: PCC Breaker opened; dead-bus confirmed.';
          }

          next.microgrid = { ...next.microgrid, blackStartStep: nextStep };
          const stepped = evaluateAlarms(stepSimulation(next, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'system', msg),
          };
        }),

      synchronizeAndReconnectMicrogrid: () =>
        set((state) => {
          const merged: SimulationState = {
            ...state,
            grid: { ...state.grid, connected: true, gridFaultActive: false },
            microgrid: { ...state.microgrid, mode: 'grid_connected', blackStartStep: 0 },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', 'Microgrid synchronized and reconnected to 110 kV Grid.'),
          };
        }),

      updateWeather: (patch) =>
        set((state) => {
          const merged: SimulationState = {
            ...state,
            weather: { ...state.weather, ...patch },
          };
          return evaluateAlarms(stepSimulation(merged, 0), state.alarms);
        }),

      updatePVField: (patch) =>
        set((state) => {
          const merged: SimulationState = {
            ...state,
            pvField: { ...state.pvField, ...patch },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', 'PV Field engineering parameters updated.'),
          };
        }),

      updateAnalysisConfig: (patch) =>
        set((state) => ({
          analysisConfig: { ...state.analysisConfig, ...patch },
        })),

      toggleDCBreaker: () =>
        set((state) => {
          const closed = !state.dcSystem.dcBreakerClosed;
          const merged: SimulationState = {
            ...state,
            dcSystem: { ...state.dcSystem, dcBreakerClosed: closed },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Main DC breaker ${closed ? 'CLOSED' : 'OPENED'}.`),
          };
        }),

      toggleArrayIsolator: (arrayId) =>
        set((state) => {
          const arrays = state.dcSystem.arrays.map((a) =>
            a.id === arrayId ? { ...a, isolatorClosed: !a.isolatorClosed } : a
          );
          const merged: SimulationState = {
            ...state,
            dcSystem: { ...state.dcSystem, arrays },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `DC isolator toggled on ${arrayId}.`),
          };
        }),

      toggleGroundFaultInjection: () =>
        set((state) => {
          const groundFaultActive = !state.dcSystem.groundFaultActive;
          const merged: SimulationState = {
            ...state,
            dcSystem: { ...state.dcSystem, groundFaultActive },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(
              stepped,
              'protection',
              groundFaultActive ? 'DC Ground Fault injected.' : 'DC Ground Fault cleared.'
            ),
          };
        }),

      toggleInverterEnable: (inverterId) =>
        set((state) => {
          const inverters = state.inverters.map((inv) =>
            inv.id === inverterId ? { ...inv, manualEnabled: !inv.manualEnabled } : inv
          );
          const merged: SimulationState = { ...state, inverters };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Inverter ${inverterId} start/stop toggled.`),
          };
        }),

      resetInverterFault: (inverterId) =>
        set((state) => {
          const inverters = state.inverters.map((inv) =>
            inv.id === inverterId
              ? {
                  ...inv,
                  antiIslandingTrip: false,
                  overvoltageTrip: false,
                  overcurrentTrip: false,
                }
              : inv
          );
          const merged: SimulationState = { ...state, inverters };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Inverter ${inverterId} protection faults reset.`),
          };
        }),

      injectInverterFault: (inverterId) =>
        set((state) => {
          const inverters = state.inverters.map((inv) =>
            inv.id === inverterId ? { ...inv, overcurrentTrip: true } : inv
          );
          const merged: SimulationState = { ...state, inverters };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'protection', `Fault injected on ${inverterId} (Overcurrent Trip).`),
          };
        }),

      setBESSMode: (mode) =>
        set((state) => {
          const merged: SimulationState = {
            ...state,
            bess: { ...state.bess, mode },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `BESS operating mode changed to ${mode.toUpperCase()}.`),
          };
        }),

      setBESSTargetPower: (targetPowerKw) =>
        set((state) => {
          const merged: SimulationState = {
            ...state,
            bess: { ...state.bess, targetPowerKw },
          };
          return evaluateAlarms(stepSimulation(merged, 0), state.alarms);
        }),

      toggleBESSBreaker: () =>
        set((state) => {
          const closed = !state.bess.breakerClosed;
          const merged: SimulationState = {
            ...state,
            bess: { ...state.bess, breakerClosed: closed },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `BESS DC/PCS breaker ${closed ? 'CLOSED' : 'OPENED'}.`),
          };
        }),

      toggleBESSFireFault: () =>
        set((state) => {
          const fireAlarmActive = !state.bess.fireAlarmActive;
          const merged: SimulationState = {
            ...state,
            bess: { ...state.bess, fireAlarmActive },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(
              stepped,
              'protection',
              fireAlarmActive ? 'BESS Fire Detection interlock tripped.' : 'BESS Fire interlock cleared.'
            ),
          };
        }),

      resetBESSFaults: () =>
        set((state) => {
          const merged: SimulationState = {
            ...state,
            bess: { ...state.bess, fireAlarmActive: false, bmsFault: false },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', 'BESS interlocks and BMS faults reset.'),
          };
        }),

      toggleTransformerBreaker: (txId) =>
        set((state) => {
          const transformers = state.transformers.map((tx) =>
            tx.id === txId ? { ...tx, breakerClosed: !tx.breakerClosed } : tx
          );
          const merged: SimulationState = { ...state, transformers };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Circuit breaker toggled on ${txId}.`),
          };
        }),

      toggleTransformerDisconnector: (txId) =>
        set((state) => {
          const target = state.transformers.find((tx) => tx.id === txId);
          if (target && target.breakerClosed) {
            return {
              ...state,
              events: addEvent(
                state,
                'protection',
                `INTERLOCK BLOCKED: Open CB on ${txId} before operating Disconnector.`
              ),
            };
          }
          const transformers = state.transformers.map((tx) =>
            tx.id === txId ? { ...tx, disconnectorClosed: !tx.disconnectorClosed } : tx
          );
          const merged: SimulationState = { ...state, transformers };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Disconnector toggled on ${txId}.`),
          };
        }),

      toggleTransformerEarthing: (txId) =>
        set((state) => {
          const transformers = state.transformers.map((tx) => {
            if (tx.id !== txId) return tx;
            if (!tx.earthingSwitchClosed && tx.breakerClosed) return tx;
            return { ...tx, earthingSwitchClosed: !tx.earthingSwitchClosed };
          });
          const merged: SimulationState = { ...state, transformers };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Earthing switch toggled on ${txId}.`),
          };
        }),

      resetTransformerRelay: (txId) =>
        set((state) => {
          const transformers = state.transformers.map((tx) =>
            tx.id === txId ? { ...tx, relayTripped: false } : tx
          );
          const merged: SimulationState = { ...state, transformers };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Protection relay reset on ${txId}.`),
          };
        }),

      toggleGridConnection: () =>
        set((state) => {
          const connected = !state.grid.connected;
          const merged: SimulationState = {
            ...state,
            grid: { ...state.grid, connected },
            microgrid: {
              ...state.microgrid,
              mode: connected ? 'grid_connected' : 'islanded',
            },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(
              stepped,
              'operator',
              connected ? '110 kV Grid Intertie synchronized & CLOSED.' : '110 kV Grid Intertie OPENED (Islanded).'
            ),
          };
        }),

      toggleGridFaultInjection: () =>
        set((state) => {
          const gridFaultActive = !state.grid.gridFaultActive;
          const merged: SimulationState = {
            ...state,
            grid: {
              ...state.grid,
              gridFaultActive,
              connected: gridFaultActive ? false : true,
            },
          };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(
              stepped,
              'protection',
              gridFaultActive ? '110 kV Grid Fault injected.' : '110 kV Grid Fault cleared.'
            ),
          };
        }),

      toggleGridVoltageReg: () =>
        set((state) => ({
          grid: { ...state.grid, voltageRegEnabled: !state.grid.voltageRegEnabled },
        })),

      toggleGridFreqReg: () =>
        set((state) => ({
          grid: { ...state.grid, freqRegEnabled: !state.grid.freqRegEnabled },
        })),

      setCapacitorBankKvar: (capacitorBankKvar) =>
        set((state) => {
          const merged: SimulationState = {
            ...state,
            grid: { ...state.grid, capacitorBankKvar },
          };
          return stepSimulation(merged, 0);
        }),

      toggleConsumerConnection: (consumerId) =>
        set((state) => {
          const consumers = state.consumers.map((c) =>
            c.id === consumerId ? { ...c, connected: !c.connected } : c
          );
          const merged: SimulationState = { ...state, consumers };
          const stepped = evaluateAlarms(stepSimulation(merged, 0), state.alarms);
          return {
            ...stepped,
            events: addEvent(stepped, 'operator', `Consumer feeder ${consumerId} switched.`),
          };
        }),

      setConsumerContractedKw: (consumerId, contractedKw) =>
        set((state) => {
          const consumers = state.consumers.map((c) =>
            c.id === consumerId ? { ...c, contractedKw } : c
          );
          const merged: SimulationState = { ...state, consumers };
          return evaluateAlarms(stepSimulation(merged, 0), state.alarms);
        }),

      acknowledgeAlarm: (alarmId) =>
        set((state) => ({
          alarms: state.alarms.map((a) =>
            a.id === alarmId ? { ...a, acknowledged: true } : a
          ),
        })),

      acknowledgeAllAlarms: () =>
        set((state) => ({
          alarms: state.alarms.map((a) => ({ ...a, acknowledged: true })),
        })),

      clearInactiveAlarms: () =>
        set((state) => ({
          alarms: state.alarms.filter((a) => a.active),
        })),
    }),
    {
      name: 'smartgrid-simulator-v2',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        language: state.language,
        userMode: state.userMode,
        activeModule: state.activeModule,
        simulationSpeed: state.simulationSpeed,
        pvField: state.pvField,
        analysisConfig: state.analysisConfig,
      }),
    }
  )
);
