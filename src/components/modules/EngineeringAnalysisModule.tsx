import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeEngineeringBreakdown } from '../../engine/physics';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel } from '../ui/ScadaPrimitives';

export const EngineeringAnalysisModule: React.FC = () => {
  const state = useSimulationStore((s) => s);
  const updateAnalysisConfig = useSimulationStore((s) => s.updateAnalysisConfig);
  const breakdown = computeEngineeringBreakdown(state, state.analysisConfig);

  const unitMult = state.analysisConfig.powerUnit === 'MW' ? 0.001 : 1;
  const pUnit = state.analysisConfig.powerUnit;

  const waterfallData = [
    { stage: 'STC Ref', value: Number((breakdown.referencePowerKw * unitMult).toFixed(2)) },
    { stage: 'DC Gross', value: Number((breakdown.dcGrossKw * unitMult).toFixed(2)) },
    { stage: 'DC Net', value: Number((state.dcSystem.dcPowerKw * unitMult).toFixed(2)) },
    { stage: 'AC Inv', value: Number((state.kpis.totalAcPowerMw * (pUnit === 'kW' ? 1000 : 1)).toFixed(2)) },
    {
      stage: 'Post-Tx',
      value: Number(
        (
          Math.max(0, state.kpis.totalAcPowerMw * 1000 - breakdown.transformerLossKw) *
          unitMult
        ).toFixed(2)
      ),
    },
    {
      stage: 'Served Load',
      value: Number((state.kpis.totalSuppliedLoadMw * (pUnit === 'kW' ? 1000 : 1)).toFixed(2)),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile
          label="Performance Ratio (PR)"
          value={breakdown.performanceRatioPct.toFixed(1)}
          unit="%"
          tone={breakdown.performanceRatioPct >= 75 ? 'running' : 'neutral'}
        />
        <KpiTile
          label="Capacity Factor"
          value={breakdown.capacityFactorPct.toFixed(1)}
          unit="%"
        />
        <KpiTile
          label="Inverter Efficiency"
          value={breakdown.inverterEfficiencyPct.toFixed(2)}
          unit="%"
          tone="running"
        />
        <KpiTile
          label="BESS Round-Trip Eff."
          value={breakdown.bessRoundTripEffPct.toFixed(1)}
          unit="%"
        />
        <KpiTile
          label="Plant Availability"
          value={breakdown.systemAvailabilityPct.toFixed(1)}
          unit="%"
        />
        <KpiTile
          label="CO₂ Avoided Rate"
          value={breakdown.co2KgPerHour.toFixed(0)}
          unit="kg/h"
          tone="running"
          subtext={`Rev: $${breakdown.revenueUsdPerHour.toFixed(0)}/hr`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ScadaPanel
          title={`Energy Conversion Chain & Losses (${pUnit})`}
          subtitle="Deterministic power balance from STC optical reference to final consumer bus"
          className="lg:col-span-7"
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={waterfallData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="stage" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 11 }} stroke="#64748b" unit={` ${pUnit}`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 6,
                    fontSize: 12,
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="value" name={`Power (${pUnit})`} fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs font-mono tabular-nums">
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <span className="text-slate-500 block">DC Cable Loss</span>
              <span className="font-semibold">{breakdown.dcCableLossKw.toFixed(1)} kW</span>
            </div>
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <span className="text-slate-500 block">Inverter DC/AC Loss</span>
              <span className="font-semibold">{breakdown.inverterLossKw.toFixed(1)} kW</span>
            </div>
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <span className="text-slate-500 block">Transformer Loss</span>
              <span className="font-semibold">{breakdown.transformerLossKw.toFixed(1)} kW</span>
            </div>
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <span className="text-slate-500 block">Feeder Dist Loss</span>
              <span className="font-semibold">{breakdown.distributionLossKw.toFixed(1)} kW</span>
            </div>
          </div>
        </ScadaPanel>

        <ScadaPanel
          title="Engineering Assumptions & Units"
          subtitle="Configure emission factors, tariffs, and telemetry display units"
          className="lg:col-span-5"
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-medium mb-1">
                Grid CO₂ Emission Factor (kg CO₂ / kWh)
              </label>
              <input
                type="number"
                min={0.05}
                max={1.2}
                step={0.01}
                value={state.analysisConfig.co2EmissionFactorKgPerKwh}
                onChange={(e) =>
                  updateAnalysisConfig({
                    co2EmissionFactorKgPerKwh: Math.max(0.01, Number(e.target.value)),
                  })
                }
                className="w-full px-3 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">
                Electricity Export Tariff (USD / kWh)
              </label>
              <input
                type="number"
                min={0.01}
                max={1.0}
                step={0.005}
                value={state.analysisConfig.electricityTariffUsdPerKwh}
                onChange={(e) =>
                  updateAnalysisConfig({
                    electricityTariffUsdPerKwh: Math.max(0.01, Number(e.target.value)),
                  })
                }
                className="w-full px-3 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="font-medium">Analysis Power Unit</span>
              <div className="flex items-center gap-1 p-0.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                {(['MW', 'kW'] as const).map((u) => (
                  <button
                    key={u}
                    onClick={() => updateAnalysisConfig({ powerUnit: u })}
                    className={`px-3 py-1 rounded text-xs font-mono ${
                      state.analysisConfig.powerUnit === u
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] space-y-1.5 font-mono text-[11px]">
              <div className="font-sans font-semibold text-slate-900 dark:text-slate-100">
                Active Governing Equations
              </div>
              <div>P_dc = N_mod · P_wp · (G_POA / 1000) · [1 + γ(T_mod - 25)] · η_opt</div>
              <div>P_ac = P_dc · η_inv(Load%, T_inv)</div>
              <div>PR = P_ac / [P_installed · (G_POA / 1000)]</div>
              <div>P_grid = P_ac + P_bess - L_tx - L_dist - P_load</div>
            </div>
          </div>
        </ScadaPanel>
      </div>
    </div>
  );
};
