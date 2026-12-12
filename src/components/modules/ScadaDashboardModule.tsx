import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulationStore } from '../../store/useSimulationStore';
import { getTranslation } from '../../i18n/translations';
import { OPERATING_SCENARIOS } from '../../engine/scenarios';
import { SingleLineDiagram } from '../diagrams/SingleLineDiagram';
import { KpiTile, PRIORITY_CONFIG, ScadaPanel, ScadaStatusTag } from '../ui/ScadaPrimitives';

export const ScadaDashboardModule: React.FC = () => {
  const language = useSimulationStore((s) => s.language);
  const t = getTranslation(language);
  const kpis = useSimulationStore((s) => s.kpis);
  const weather = useSimulationStore((s) => s.weather);
  const grid = useSimulationStore((s) => s.grid);
  const bess = useSimulationStore((s) => s.bess);
  const generators = useSimulationStore((s) => s.generators);
  const inverters = useSimulationStore((s) => s.inverters);
  const transformers = useSimulationStore((s) => s.transformers);
  const history = useSimulationStore((s) => s.history);
  const alarms = useSimulationStore((s) => s.alarms);
  const operatingMode = useSimulationStore((s) => s.operatingMode);
  const activateScenario = useSimulationStore((s) => s.activateScenario);
  const acknowledgeAlarm = useSimulationStore((s) => s.acknowledgeAlarm);
  const setActiveModule = useSimulationStore((s) => s.setActiveModule);

  const activeAlarms = alarms.filter((a) => a.active);
  const onlineGens = generators.filter((g) => g.status === 'running').length;

  return (
    <div className="space-y-5">
      {/* Primary Plant & Grid KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        <KpiTile
          label={language === 'fr' ? 'Production Totale Réseau' : 'Total Fleet Generation'}
          value={kpis.totalFleetGenerationMw.toFixed(2)}
          unit="MW"
          tone={kpis.totalFleetGenerationMw > 0.5 ? 'running' : 'neutral'}
          subtext={`${onlineGens}/${generators.length} ${language === 'fr' ? 'groupes actifs' : 'units online'} · Cap ${kpis.totalGridCapacityMw.toFixed(0)} MW`}
        />
        <KpiTile
          label={language === 'fr' ? 'Solaire PV Actif (AC)' : 'Solar PV Active AC'}
          value={kpis.totalAcPowerMw.toFixed(2)}
          unit="MW"
          tone={kpis.totalAcPowerMw > 0.1 ? 'running' : 'neutral'}
          subtext={`DC: ${kpis.totalDcPowerMw.toFixed(2)} MW · ${kpis.installedCapacityMwp.toFixed(1)} MWp`}
        />
        <KpiTile
          label={language === 'fr' ? 'Énergie Journalière PV' : 'Daily Solar Energy'}
          value={kpis.dailyEnergyMwh.toFixed(1)}
          unit="MWh"
          subtext={`Total: ${kpis.totalEnergyMwh.toFixed(0)} MWh`}
        />
        <KpiTile
          label={language === 'fr' ? 'Irradiation Solaire' : 'Solar Irradiation'}
          value={weather.ghiWm2.toFixed(0)}
          unit="W/m²"
          tone={weather.ghiWm2 > 600 ? 'warning' : 'neutral'}
          subtext={`POA: ${weather.poaWm2.toFixed(0)} W/m² · ${weather.moduleTempC.toFixed(1)} °C`}
        />
        <KpiTile
          label={language === 'fr' ? 'Fréquence / Liaison HTB' : 'Grid Tie (110 kV)'}
          value={grid.connected ? `${grid.frequencyHz.toFixed(2)}` : 'ISLAND'}
          unit={grid.connected ? 'Hz' : ''}
          tone={grid.gridFaultActive ? 'fault' : grid.connected ? 'running' : 'warning'}
          subtext={`${grid.voltageKv.toFixed(1)} kV · PF ${grid.powerFactor.toFixed(2)}`}
        />
        <KpiTile
          label={language === 'fr' ? 'Stockage BESS (SOC)' : 'BESS State of Charge'}
          value={bess.socPct.toFixed(1)}
          unit="%"
          tone={bess.status === 'fault' ? 'fault' : bess.socPct < 20 ? 'warning' : 'info'}
          subtext={
            bess.powerKw > 5
              ? `Disch +${(bess.powerKw / 1000).toFixed(2)} MW`
              : bess.powerKw < -5
                ? `Chg ${(bess.powerKw / 1000).toFixed(2)} MW`
                : 'Standby 0.00 MW'
          }
        />
        <KpiTile
          label={language === 'fr' ? 'Demande & Solde Réseau' : 'Load & Net Balance'}
          value={kpis.totalSuppliedLoadMw.toFixed(2)}
          unit="MW"
          subtext={`Grid: ${grid.activePowerMw >= 0 ? `+${grid.activePowerMw.toFixed(2)} Exp` : `${grid.activePowerMw.toFixed(2)} Imp`} MW`}
        />
      </div>

      {/* Secondary Engineering KPIs Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiTile
          label="Performance Ratio (PR)"
          value={kpis.performanceRatioPct.toFixed(1)}
          unit="%"
          tone={kpis.performanceRatioPct >= 75 ? 'running' : 'neutral'}
          subtext={`Capacity Factor: ${kpis.capacityFactorPct.toFixed(1)}%`}
        />
        <KpiTile
          label={language === 'fr' ? 'Disponibilité Système' : 'System Availability'}
          value={kpis.systemAvailabilityPct.toFixed(1)}
          unit="%"
          tone={kpis.systemAvailabilityPct < 90 ? 'warning' : 'running'}
          subtext={`${inverters.filter((i) => i.status === 'running').length}/${inverters.length} Inverters · ${t.nav.scada_dashboard}`}
        />
        <KpiTile
          label={language === 'fr' ? 'Pertes Réseau (HT+BT)' : 'Grid & TX Losses'}
          value={(kpis.totalTransmissionLossesMw + (kpis.totalTransformerLossesKw + kpis.totalDistributionLossesKw) / 1000).toFixed(2)}
          unit="MW"
          subtext={`Line: ${kpis.totalTransmissionLossesMw.toFixed(2)} MW · TX: ${kpis.totalTransformerLossesKw.toFixed(0)} kW`}
        />
        <KpiTile
          label={language === 'fr' ? 'Émissions CO₂ Évitées' : 'CO₂ Emissions Avoided'}
          value={kpis.co2AvoidedTonnes.toFixed(1)}
          unit="tCO₂"
          tone="running"
          subtext={language === 'fr' ? 'Cumul cycle de vie' : 'Cumulative plant lifecycle'}
        />
      </div>

      {/* Real-Time Generation & Load Curves */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ScadaPanel
          title={
            language === 'fr'
              ? 'Production Multi-Sources vs. Demande Réseau'
              : 'Real-Time Fleet Generation vs. Consumer Demand'
          }
          subtitle={
            language === 'fr'
              ? 'Production Totale, Solaire AC, Charge Réseau & Export (MW)'
              : 'Total Fleet MW, Solar AC Output, Aggregate Load & Net Export (MW)'
          }
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 11 }} stroke="#64748b" unit=" MW" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 6,
                    fontSize: 12,
                    color: '#f8fafc',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="totalGenerationMw"
                  name="Total Fleet Gen (MW)"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="acPowerMw"
                  name="Solar AC (MW)"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="consumerDemandMw"
                  name="Consumer Load (MW)"
                  stroke="#38bdf8"
                  fill="#38bdf8"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="gridExportMw"
                  name="Grid Net Export (MW)"
                  stroke="#a855f7"
                  dot={false}
                  strokeWidth={1.6}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ScadaPanel>

        <ScadaPanel
          title="Solar Irradiance, BESS SOC & Module Temperature"
          subtitle="Meteorological & Storage Telemetry Trend"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="#64748b" domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 6,
                    fontSize: 12,
                    color: '#f8fafc',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="ghiWm2"
                  name="GHI (W/m²)"
                  stroke="#f59e0b"
                  dot={false}
                  strokeWidth={2}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="bessSocPct"
                  name="BESS SOC (%)"
                  stroke="#22c55e"
                  dot={false}
                  strokeWidth={2}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="moduleTempC"
                  name="Module Temp (°C)"
                  stroke="#ef4444"
                  dot={false}
                  strokeWidth={1.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ScadaPanel>
      </div>

      {/* Interactive Single Line Diagram Preview */}
      <SingleLineDiagram compact />

      {/* Bottom Operational Triad: Equipment Matrix, Active Alarms, Scenario Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Equipment Availability */}
        <ScadaPanel
          title="Equipment Availability"
          subtitle="Live switchgear & conversion stations"
          actions={
            <button
              onClick={() => setActiveModule('inverters')}
              className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline whitespace-nowrap"
            >
              Manage Assets
            </button>
          }
        >
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {inverters.map((inv) => (
              <div key={inv.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {inv.id} · {inv.type}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {(inv.activePowerKw / 1000).toFixed(2)} MW · {inv.temperatureC} °C
                  </div>
                </div>
                <ScadaStatusTag status={inv.status} />
              </div>
            ))}
            {transformers.map((tx) => (
              <div key={tx.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {tx.id} ({tx.primaryKv}/{tx.secondaryKv} kV)
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Load {tx.loadingPct}% · {tx.temperatureC} °C
                  </div>
                </div>
                <ScadaStatusTag status={tx.status} />
              </div>
            ))}
          </div>
        </ScadaPanel>

        {/* Active SCADA Alarms */}
        <ScadaPanel
          title={`Active Alarms (${activeAlarms.length})`}
          subtitle="Priority fault & warning annunciator"
          actions={
            <button
              onClick={() => setActiveModule('scada_alarms')}
              className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline whitespace-nowrap"
            >
              Alarm Console
            </button>
          }
        >
          {activeAlarms.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              All plant protection relays and telemetry channels are within nominal operating limits.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {activeAlarms.map((alarm) => {
                const pCfg = PRIORITY_CONFIG[alarm.priority];
                return (
                  <div
                    key={alarm.id}
                    className={`p-2.5 rounded border ${pCfg.borderClass} ${pCfg.bgClass} text-xs space-y-1`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-mono font-bold text-[11px] ${pCfg.textClass}`}>
                        {pCfg.label} · {alarm.equipmentId}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {alarm.timestamp}
                      </span>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 leading-snug">{alarm.message}</p>
                    {!alarm.acknowledged && (
                      <button
                        onClick={() => acknowledgeAlarm(alarm.id)}
                        className="mt-1 px-2 py-0.5 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </ScadaPanel>

        {/* Scenario Manager (12 Operating Modes) */}
        <ScadaPanel
          title="Operating Scenario Manager"
          subtitle="12 deterministic plant & fault test modes"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {OPERATING_SCENARIOS.map((sc) => {
              const active = operatingMode === sc.id;
              return (
                <button
                  key={sc.id}
                  onClick={() => activateScenario(sc.id)}
                  title={sc.shortDescription}
                  className={`px-2.5 py-2 text-left text-xs rounded border transition-colors truncate ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] text-slate-700 dark:text-slate-300 hover:border-amber-500/50'
                  }`}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>
        </ScadaPanel>
      </div>
    </div>
  );
};
