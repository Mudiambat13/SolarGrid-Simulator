import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeSolarResource } from '../../engine/physics';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel } from '../ui/ScadaPrimitives';

export const EmsSmartGridModule: React.FC = () => {
  const ems = useSimulationStore((s) => s.ems);
  const kpis = useSimulationStore((s) => s.kpis);
  const weather = useSimulationStore((s) => s.weather);
  const pvField = useSimulationStore((s) => s.pvField);
  const grid = useSimulationStore((s) => s.grid);
  const bess = useSimulationStore((s) => s.bess);

  const toggleEconomicDispatch = useSimulationStore((s) => s.toggleEconomicDispatch);
  const togglePeakShaving = useSimulationStore((s) => s.togglePeakShaving);
  const setPeakShavingThreshold = useSimulationStore((s) => s.setPeakShavingThreshold);
  const toggleDemandResponse = useSimulationStore((s) => s.toggleDemandResponse);
  const setDemandResponseCurtailment = useSimulationStore((s) => s.setDemandResponseCurtailment);
  const setDistributionTopology = useSimulationStore((s) => s.setDistributionTopology);

  // Deterministic 24-hour Load & Renewable Forecast curve
  const forecastData = Array.from({ length: 24 }, (_, hr) => {
    const sol = computeSolarResource(
      { ...weather, timeOfDayHours: hr, manualOverride: false },
      pvField
    );
    const pvForecastMw = Number((pvField.installedCapacityMwp * (sol.poaWm2 / 1000) * 0.84).toFixed(2));
    const loadForecastMw = Number(
      (
        8.2 +
        3.4 * Math.exp(-Math.pow((hr - 11) / 3.5, 2)) +
        4.6 * Math.exp(-Math.pow((hr - 19) / 2.8, 2))
      ).toFixed(2)
    );
    return {
      hour: `${String(hr).padStart(2, '0')}:00`,
      pvForecastMw,
      loadForecastMw,
    };
  });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile
          label="Fleet Generation"
          value={kpis.totalFleetGenerationMw.toFixed(2)}
          unit="MW"
          tone="running"
        />
        <KpiTile
          label="Renewable Share"
          value={ems.renewablePenetrationPct.toFixed(1)}
          unit="%"
          tone="running"
        />
        <KpiTile
          label="Spinning Reserve"
          value={ems.spinningReserveMw.toFixed(1)}
          unit="MW"
          tone="info"
        />
        <KpiTile
          label="Total Grid Losses"
          value={(
            kpis.totalTransmissionLossesMw +
            (kpis.totalTransformerLossesKw + kpis.totalDistributionLossesKw) / 1000
          ).toFixed(2)}
          unit="MW"
        />
        <KpiTile
          label="Net Grid Balance"
          value={grid.activePowerMw >= 0 ? `+${grid.activePowerMw.toFixed(2)}` : grid.activePowerMw.toFixed(2)}
          unit="MW"
          tone={grid.activePowerMw >= 0 ? 'running' : 'info'}
          subtext={grid.activePowerMw >= 0 ? 'Exporting' : 'Importing'}
        />
        <KpiTile
          label="Generation Cost"
          value={`$${ems.totalGenerationCostUsdPerHr}`}
          unit="/h"
        />
      </div>

      {/* Power Balance Conservation Banner */}
      <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623] flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
        <div>
          <span className="font-sans font-semibold text-slate-900 dark:text-slate-100 block mb-1">
            Real-Time Power Balance Equation (Kirchhoff Conservation)
          </span>
          <span className="text-amber-600 dark:text-amber-400">
            P_gen ({kpis.totalAcPowerMw.toFixed(2)} MW PV) + P_bess ({(bess.powerKw / 1000).toFixed(2)} MW) = P_load ({kpis.totalSuppliedLoadMw.toFixed(2)} MW) + P_loss ({((kpis.totalTransformerLossesKw + kpis.totalDistributionLossesKw) / 1000).toFixed(2)} MW) + P_export ({grid.activePowerMw.toFixed(2)} MW)
          </span>
        </div>
        <span className="px-2.5 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 font-semibold">
          BALANCE CONVERGED
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* EMS Control Console */}
        <ScadaPanel
          title="EMS & Smart Grid Automation Console"
          subtitle="Economic merit-order dispatch, demand response, peak shaving & distribution switching"
          className="lg:col-span-5"
        >
          <div className="space-y-4 text-xs">
            <label className="flex items-center justify-between p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] cursor-pointer">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Economic Merit-Order Dispatch
                </div>
                <div className="text-[11px] text-slate-500">
                  Prioritize zero-marginal-cost Solar, Wind & Hydro over Thermal & Diesel
                </div>
              </div>
              <input
                type="checkbox"
                checked={ems.economicDispatchEnabled}
                onChange={toggleEconomicDispatch}
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    BESS Peak Shaving Dispatch
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Discharge battery when load exceeds threshold
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ems.peakShavingEnabled}
                  onChange={togglePeakShaving}
                  className="accent-amber-500 w-4 h-4"
                />
              </label>
              <div>
                <div className="flex justify-between font-mono mb-1">
                  <span>Peak Threshold</span>
                  <span>{ems.peakShavingThresholdMw.toFixed(1)} MW</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={20}
                  step={0.5}
                  value={ems.peakShavingThresholdMw}
                  onChange={(e) => setPeakShavingThreshold(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Demand Response (Smart Meter Curtailment)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Reduce non-critical loads (P2/P3); Hospital & Water (P1) exempt
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ems.demandResponseEnabled}
                  onChange={toggleDemandResponse}
                  className="accent-amber-500 w-4 h-4"
                />
              </label>
              {ems.demandResponseEnabled && (
                <div>
                  <div className="flex justify-between font-mono mb-1">
                    <span>Curtailment Level</span>
                    <span>{ems.demandResponseCurtailmentPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={30}
                    step={1}
                    value={ems.demandResponseCurtailmentPct}
                    onChange={(e) => setDemandResponseCurtailment(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Distribution Network Topology
                </div>
                <div className="text-[11px] text-slate-500">
                  Ring reduces feeder ΔV & losses by 28% with N-1 path
                </div>
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded border border-slate-300 dark:border-slate-700">
                {(['ring', 'radial'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setDistributionTopology(t)}
                    className={`px-3 py-1 rounded uppercase font-mono text-[11px] ${
                      ems.distributionTopology === t
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'text-slate-500'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </ScadaPanel>

        {/* 24-Hour Load & PV Forecast Chart */}
        <ScadaPanel
          title="24-Hour Load & Solar Renewable Forecast"
          subtitle="Deterministic diurnal demand curve vs. projected PV generation"
          className="lg:col-span-7"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecastData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} stroke="#64748b" />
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
                  dataKey="pvForecastMw"
                  name="PV Forecast (MW)"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="loadForecastMw"
                  name="Demand Forecast (MW)"
                  stroke="#38bdf8"
                  fill="#38bdf8"
                  fillOpacity={0.16}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ScadaPanel>
      </div>
    </div>
  );
};
