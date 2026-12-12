export type EquipmentStatus = 'running' | 'warning' | 'fault' | 'stopped' | 'maintenance';

export type AlarmPriority = 'critical' | 'high' | 'medium' | 'low';

export type UserExperienceMode = 'operator' | 'engineering' | 'student';

export type OperatingMode =
  | 'normal_operation'
  | 'high_irradiation'
  | 'cloudy_weather'
  | 'night_operation'
  | 'battery_charging'
  | 'battery_discharging'
  | 'grid_failure'
  | 'inverter_failure'
  | 'transformer_overload'
  | 'consumer_overload'
  | 'emergency_shutdown'
  | 'maintenance_mode';

export type NavigationModule =
  | 'scada_dashboard'
  | 'single_line_diagram'
  | 'power_generation'
  | 'transmission_network'
  | 'substations'
  | 'distribution_consumers'
  | 'ems_smartgrid'
  | 'protection_faults'
  | 'microgrid'
  | 'solar_weather'
  | 'pv_field'
  | 'dc_system'
  | 'inverters'
  | 'bess'
  | 'grid_transmission'
  | 'scada_alarms'
  | 'engineering_analysis'
  | 'reports_history'
  | 'digital_twin_3d'
  | 'learning_center'
  | 'virtual_lab'
  | 'assessments';

export type GeneratorTechnology = 'hydro' | 'thermal' | 'solar_pv' | 'wind' | 'diesel' | 'bess';

export interface GeneratorUnit {
  id: string;
  name: string;
  technology: GeneratorTechnology;
  ratedCapacityMw: number;
  availableCapacityMw: number;
  setpointMw: number;
  activePowerMw: number;
  reactivePowerMvar: number;
  voltageKv: number;
  frequencyHz: number;
  powerFactor: number;
  efficiencyPct: number;
  temperatureC: number;
  fuelOrWaterRate: number; // m3/s for hydro, t/h for thermal, L/h for diesel, 0 for PV/Wind/BESS
  fuelOrWaterUnit: string;
  generatedEnergyMwh: number;
  enabled: boolean;
  breakerClosed: boolean;
  faulted: boolean;
  status: EquipmentStatus;
}

export interface TransmissionLine {
  id: string;
  name: string;
  fromSubstation: string;
  toSubstation: string;
  voltageKv: number;
  nominalVoltageKv: number;
  lengthKm: number;
  resistanceOhmPerKm: number;
  reactanceOhmPerKm: number;
  ratedMva: number;
  currentA: number;
  activePowerMw: number;
  reactivePowerMvar: number;
  loadingPct: number;
  lossesMw: number;
  voltageDropPct: number;
  breakerClosed: boolean;
  disconnectorClosed: boolean;
  relayTripped: boolean;
  relayType: string;
  faulted: boolean;
  status: EquipmentStatus;
}

export interface SubstationBusbar {
  id: string;
  name: string;
  voltageKv: number;
  energized: boolean;
  frequencyHz: number;
  couplerClosed: boolean;
}

export interface SubstationNode {
  id: string;
  name: string;
  voltageLevels: string;
  busbars: SubstationBusbar[];
  incomingFeeders: string[];
  outgoingFeeders: string[];
  ctRatio: string;
  vtRatio: string;
  surgeArresterOk: boolean;
  protectionScheme: string;
  rtuConnected: boolean;
  status: EquipmentStatus;
}

export type FaultType =
  | 'phase_to_ground'
  | 'phase_to_phase'
  | 'three_phase_short_circuit'
  | 'transformer_overload'
  | 'line_overload'
  | 'voltage_drop'
  | 'overvoltage'
  | 'underfrequency'
  | 'overfrequency'
  | 'generator_failure'
  | 'communication_failure';

export interface ActiveFaultRecord {
  id: string;
  faultType: FaultType;
  targetId: string;
  targetName: string;
  faultCurrentKa: number;
  relayTriggered: string;
  breakersOpened: string[];
  isolatedSection: string;
  timestamp: string;
  sequenceStepsEn: string[];
  sequenceStepsFr: string[];
  cleared: boolean;
}

export interface EMSState {
  economicDispatchEnabled: boolean;
  autoLoadBalancing: boolean;
  peakShavingEnabled: boolean;
  peakShavingThresholdMw: number;
  demandResponseEnabled: boolean;
  demandResponseCurtailmentPct: number;
  spinningReserveMw: number;
  totalGenerationCostUsdPerHr: number;
  renewablePenetrationPct: number;
  distributionTopology: 'ring' | 'radial';
}

export interface MicrogridState {
  mode: 'grid_connected' | 'islanded' | 'synchronizing' | 'black_start';
  pccBreakerClosed: boolean;
  islandingDetected: boolean;
  syncVoltageDiffPct: number;
  syncFreqDiffHz: number;
  syncPhaseAngleDeg: number;
  blackStartStep: 0 | 1 | 2 | 3 | 4 | 5;
  criticalLoadMw: number;
  nonCriticalLoadMw: number;
  localGenerationMw: number;
  autoLoadSheddingEnabled: boolean;
}

export interface SolarWeatherState {
  latitudeDeg: number;
  dayOfYear: number;
  timeOfDayHours: number; // 0 - 24
  ghiWm2: number;
  dniWm2: number;
  dhiWm2: number;
  poaWm2: number;
  ambientTempC: number;
  moduleTempC: number;
  windSpeedMs: number;
  cloudCoverPct: number;
  humidityPct: number;
  solarElevationDeg: number;
  solarAzimuthDeg: number;
  manualOverride: boolean;
  manualGhiWm2: number;
}

export interface PVFieldConfig {
  moduleRatedPowerWp: number;
  modulesPerString: number;
  stringsPerArray: number;
  arrayCount: number;
  moduleEfficiencyPct: number;
  tempCoeffPctPerC: number;
  noctC: number;
  shadingLossPct: number;
  soilingLossPct: number;
  dcCableLossPct: number;
  mountingType: 'tracker' | 'fixed';
  fixedTiltDeg: number;
  installedCapacityMwp: number;
}

export interface ArrayTelemetry {
  id: string;
  name: string;
  stringsActive: number;
  totalStrings: number;
  dcVoltageV: number;
  dcCurrentA: number;
  dcPowerKw: number;
  combinerTempC: number;
  isolatorClosed: boolean;
  status: EquipmentStatus;
}

export interface DCSystemState {
  dcVoltageV: number;
  dcCurrentA: number;
  dcPowerKw: number;
  stringCurrentA: number;
  insulationResistanceMOhm: number;
  dcBreakerClosed: boolean;
  groundFaultActive: boolean;
  dcBusLossKw: number;
  arrays: ArrayTelemetry[];
}

export interface InverterUnit {
  id: string;
  name: string;
  type: 'Central' | 'String';
  ratedPowerKw: number;
  status: EquipmentStatus;
  dcInputVoltageV: number;
  dcInputCurrentA: number;
  acOutputVoltageV: number;
  acOutputCurrentA: number;
  activePowerKw: number;
  reactivePowerKvar: number;
  frequencyHz: number;
  efficiencyPct: number;
  temperatureC: number;
  coolingActive: boolean;
  mpptTracking: boolean;
  antiIslandingTrip: boolean;
  overvoltageTrip: boolean;
  overcurrentTrip: boolean;
  manualEnabled: boolean;
}

export type BESSMode = 'auto' | 'charge' | 'discharge';

export interface BESSState {
  capacityKwh: number;
  maxChargeKw: number;
  maxDischargeKw: number;
  socPct: number;
  sohPct: number;
  mode: BESSMode;
  targetPowerKw: number;
  powerKw: number;
  voltageV: number;
  currentA: number;
  temperatureC: number;
  roundTripEfficiencyPct: number;
  racksOnline: number;
  totalRacks: number;
  coolingActive: boolean;
  fireAlarmActive: boolean;
  bmsFault: boolean;
  breakerClosed: boolean;
  status: EquipmentStatus;
}

export interface TransformerUnit {
  id: string;
  name: string;
  stage: 'LV/MV Step-Up' | 'MV/HV Substation' | 'HV/EHV Grid';
  primaryKv: number;
  secondaryKv: number;
  ratedMva: number;
  loadingPct: number;
  temperatureC: number;
  primaryCurrentA: number;
  secondaryCurrentA: number;
  activePowerMw: number;
  reactivePowerMvar: number;
  lossesKw: number;
  breakerClosed: boolean;
  disconnectorClosed: boolean;
  earthingSwitchClosed: boolean;
  surgeArresterOk: boolean;
  relayTripped: boolean;
  status: EquipmentStatus;
}

export interface GridState {
  connected: boolean;
  frequencyHz: number;
  voltageKv: number;
  nominalVoltageKv: number;
  activePowerMw: number; // + exporting to external grid, - importing
  reactivePowerMvar: number;
  powerFactor: number;
  energyExportedMwh: number;
  energyImportedMwh: number;
  syncAngleDeg: number;
  voltageRegEnabled: boolean;
  freqRegEnabled: boolean;
  capacitorBankKvar: number;
  gridFaultActive: boolean;
  communicationOk: boolean;
  status: EquipmentStatus;
}

export type ConsumerCategory =
  | 'Industrial'
  | 'Commercial'
  | 'Residential'
  | 'Public Infrastructure'
  | 'Hospital'
  | 'Water Treatment';

export interface ConsumerNode {
  id: string;
  name: string;
  category: ConsumerCategory;
  feederName: string;
  connectedVoltageKv: number; // e.g. 33, 11, 0.4, 0.23
  contractedKw: number;
  realTimeDemandKw: number;
  allocatedPowerKw: number;
  dailyConsumptionKwh: number;
  monthlyConsumptionKwh: number;
  meterReadingKwh: number;
  connected: boolean;
  loadSheddingActive: boolean;
  priority: 1 | 2 | 3;
  voltageDropPct: number;
  feederLossKw: number;
  status: EquipmentStatus;
}

export interface AlarmItem {
  id: string;
  timestamp: string;
  simTimeHours: number;
  equipmentId: string;
  equipmentName: string;
  priority: AlarmPriority;
  message: string;
  acknowledged: boolean;
  active: boolean;
}

export interface EventLogItem {
  id: string;
  timestamp: string;
  simTimeHours: number;
  category: 'operator' | 'protection' | 'scenario' | 'system';
  message: string;
}

export interface TelemetryPoint {
  timeLabel: string;
  simTimeHours: number;
  ghiWm2: number;
  dcPowerMw: number;
  acPowerMw: number;
  totalGenerationMw: number;
  hydroMw: number;
  thermalMw: number;
  windMw: number;
  dieselMw: number;
  bessPowerMw: number;
  bessSocPct: number;
  gridExportMw: number;
  consumerDemandMw: number;
  moduleTempC: number;
  performanceRatioPct: number;
  frequencyHz: number;
}

export interface EngineeringAnalysisConfig {
  co2EmissionFactorKgPerKwh: number;
  electricityTariffUsdPerKwh: number;
  nominalSystemAvailabilityPct: number;
  energyUnit: 'kWh' | 'MWh';
  powerUnit: 'kW' | 'MW';
}

export interface PlantKPIs {
  installedCapacityMwp: number;
  totalGridCapacityMw: number;
  totalFleetGenerationMw: number;
  totalDcPowerMw: number;
  totalAcPowerMw: number;
  totalTransformerLossesKw: number;
  totalTransmissionLossesMw: number;
  totalDistributionLossesKw: number;
  totalConsumerDemandMw: number;
  totalSuppliedLoadMw: number;
  dailyEnergyMwh: number;
  totalEnergyMwh: number;
  dailyConsumptionMwh: number;
  performanceRatioPct: number;
  capacityFactorPct: number;
  systemAvailabilityPct: number;
  co2AvoidedTonnes: number;
  inverterOverallEfficiencyPct: number;
  netGridBalanceMw: number;
  unmetDemandMw: number;
}

export interface SimulationState {
  running: boolean;
  simulationSpeed: 1 | 5 | 15 | 60 | 300;
  operatingMode: OperatingMode;
  emergencyShutdown: boolean;
  maintenanceMode: boolean;
  selectedEquipmentId: string | null;
  weather: SolarWeatherState;
  pvField: PVFieldConfig;
  dcSystem: DCSystemState;
  inverters: InverterUnit[];
  bess: BESSState;
  generators: GeneratorUnit[];
  transmissionLines: TransmissionLine[];
  substations: SubstationNode[];
  ems: EMSState;
  microgrid: MicrogridState;
  activeFaults: ActiveFaultRecord[];
  transformers: TransformerUnit[];
  grid: GridState;
  consumers: ConsumerNode[];
  kpis: PlantKPIs;
  alarms: AlarmItem[];
  events: EventLogItem[];
  history: TelemetryPoint[];
  analysisConfig: EngineeringAnalysisConfig;
  tickCount: number;
}
