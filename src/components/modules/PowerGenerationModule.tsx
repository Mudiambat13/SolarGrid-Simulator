import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel, ScadaStatusTag } from '../ui/ScadaPrimitives';

export const PowerGenerationModule: React.FC = () => {
  const generators = useSimulationStore((s) => s.generators);
  const kpis = useSimulationStore((s) => s.kpis);
  const ems = useSimulationStore((s) => s.ems);
  const language = useSimulationStore((s) => s.language);

  const toggleGeneratorEnable = useSimulationStore((s) => s.toggleGeneratorEnable);
  const toggleGeneratorBreaker = useSimulationStore((s) => s.toggleGeneratorBreaker);
  const setGeneratorSetpoint = useSimulationStore((s) => s.setGeneratorSetpoint);
  const setGeneratorPowerFactor = useSimulationStore((s) => s.setGeneratorPowerFactor);

  const chartData = generators.map((g) => ({
    name: g.technology.replace('_', ' ').toUpperCase(),
    ratedMw: g.ratedCapacityMw,
    availableMw: g.availableCapacityMw,
    activeMw: Math.max(0, g.activePowerMw),
    efficiencyPct: g.efficiencyPct,
  }));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiTile
          label={language === 'fr' ? 'Capacité Totale du Parc' : 'Total Fleet Capacity'}
          value={kpis.totalGridCapacityMw.toFixed(1)}
          unit="MW"
          subtext="6 Generation Technologies"
        />
        <KpiTile
          label={language === 'fr' ? 'Production Active Totale' : 'Total Active Generation'}
          value={kpis.totalFleetGenerationMw.toFixed(2)}
          unit="MW"
          tone="running"
          subtext={`Renewable: ${ems.renewablePenetrationPct}%`}
        />
        <KpiTile
          label={language === 'fr' ? 'Réserve Tournante' : 'Spinning Reserve'}
          value={ems.spinningReserveMw.toFixed(1)}
          unit="MW"
          tone="info"
        />
        <KpiTile
          label={language === 'fr' ? 'Coût de Production' : 'Generation Cost Rate'}
          value={`$${ems.totalGenerationCostUsdPerHr.toLocaleString()}`}
          unit="/hr"
          subtext={ems.economicDispatchEnabled ? 'Merit Order Active' : 'Manual Dispatch'}
        />
      </div>

      {/* 6 Generator Units Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {generators.map((gen) => {
          const isManagedSubsystem = gen.technology === 'solar_pv' || gen.technology === 'bess';
          return (
            <div
              key={gen.id}
              className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623] space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {gen.name}
                  </div>
                  <div className="text-xs font-mono text-slate-500 mt-0.5">
                    {gen.id} · Rated {gen.ratedCapacityMw} MW · Avail {gen.availableCapacityMw} MW
                  </div>
                </div>
                <ScadaStatusTag status={gen.status} />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2 rounded bg-slate-50 dark:bg-[#131b2b] border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Active / Reactive</span>
                  <span className="font-semibold">{gen.activePowerMw.toFixed(2)} MW</span>
                  <span className="block text-[10px] text-slate-400">{gen.reactivePowerMvar.toFixed(2)} MVAr</span>
                </div>
                <div className="p-2 rounded bg-slate-50 dark:bg-[#131b2b] border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Voltage / Freq</span>
                  <span className="font-semibold">{gen.voltageKv} kV</span>
                  <span className="block text-[10px] text-slate-400">{gen.frequencyHz.toFixed(2)} Hz · PF {gen.powerFactor}</span>
                </div>
                <div className="p-2 rounded bg-slate-50 dark:bg-[#131b2b] border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Eff / Temp</span>
                  <span className="font-semibold">{gen.efficiencyPct}%</span>
                  <span className="block text-[10px] text-slate-400">{gen.temperatureC.toFixed(1)} °C</span>
                </div>
              </div>

              <div className="flex justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                <span>Energy: {gen.generatedEnergyMwh.toFixed(1)} MWh</span>
                <span>
                  {gen.fuelOrWaterUnit !== '-'
                    ? `Rate: ${gen.fuelOrWaterRate} ${gen.fuelOrWaterUnit}`
                    : 'Zero Fuel Resource'}
                </span>
              </div>

              {/* Controls */}
              {!isManagedSubsystem && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Active Power Setpoint</span>
                      <span className="font-mono tabular-nums">{gen.setpointMw.toFixed(1)} MW</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={gen.ratedCapacityMw}
                      step={0.5}
                      value={gen.setpointMw}
                      disabled={ems.economicDispatchEnabled}
                      onChange={(e) => setGeneratorSetpoint(gen.id, Number(e.target.value))}
                      className="w-full accent-amber-500 disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Excitation Power Factor</span>
                      <span className="font-mono tabular-nums">{gen.powerFactor.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.82}
                      max={1.0}
                      step={0.01}
                      value={gen.powerFactor}
                      onChange={(e) => setGeneratorPowerFactor(gen.id, Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => toggleGeneratorEnable(gen.id)}
                  className="flex-1 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {gen.enabled ? 'Stop Unit' : 'Start Unit'}
                </button>
                <button
                  onClick={() => toggleGeneratorBreaker(gen.id)}
                  className="flex-1 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  GCB: {gen.breakerClosed ? 'CLOSED' : 'OPEN'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Technology Comparison Chart */}
      <ScadaPanel
        title="Generation Technology Comparison (Rated vs. Available vs. Dispatched MW)"
        subtitle="Compare hydro, thermal, solar PV, wind, diesel, and BESS capacity and efficiency"
      >
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#64748b" />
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
              <Bar dataKey="ratedMw" name="Rated (MW)" fill="#475569" radius={[3, 3, 0, 0]} />
              <Bar dataKey="availableMw" name="Available (MW)" fill="#38bdf8" radius={[3, 3, 0, 0]} />
              <Bar dataKey="activeMw" name="Dispatched (MW)" fill="#22c55e" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ScadaPanel>
    </div>
  );
};
