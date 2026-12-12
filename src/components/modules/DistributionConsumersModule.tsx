import React from 'react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel, ScadaStatusTag } from '../ui/ScadaPrimitives';

export const DistributionConsumersModule: React.FC = () => {
  const consumers = useSimulationStore((s) => s.consumers);
  const kpis = useSimulationStore((s) => s.kpis);
  const grid = useSimulationStore((s) => s.grid);
  const toggleConsumerConnection = useSimulationStore((s) => s.toggleConsumerConnection);
  const setConsumerContractedKw = useSimulationStore((s) => s.setConsumerContractedKw);

  const shedCount = consumers.filter((c) => c.loadSheddingActive).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiTile
          label="Total Consumer Demand"
          value={kpis.totalConsumerDemandMw.toFixed(2)}
          unit="MW"
        />
        <KpiTile
          label="Power Supplied"
          value={kpis.totalSuppliedLoadMw.toFixed(2)}
          unit="MW"
          tone={kpis.unmetDemandMw > 0.05 ? 'warning' : 'running'}
          subtext={kpis.unmetDemandMw > 0.05 ? `Unmet: ${kpis.unmetDemandMw.toFixed(2)} MW` : '100% Served'}
        />
        <KpiTile
          label="Distribution Losses"
          value={kpis.totalDistributionLossesKw.toFixed(1)}
          unit="kW"
          subtext="Feeder I²R & MV/LV Tx"
        />
        <KpiTile
          label="Daily Consumption"
          value={kpis.dailyConsumptionMwh.toFixed(2)}
          unit="MWh"
        />
        <KpiTile
          label="Load Shedding Status"
          value={shedCount > 0 ? `${shedCount} SHED` : 'NONE'}
          tone={shedCount > 0 ? 'fault' : 'running'}
          subtext={grid.connected ? 'Grid Backed' : 'Islanded Priority Dispatch'}
        />
      </div>

      <ScadaPanel
        title="Distribution Network Feeders & Final Consumer Smart Meters"
        subtitle="33 kV / 11 kV / 0.4 kV distribution transformers, automated priority load-shedding, and consumer breaker switching"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Consumer ID & Name</th>
                <th className="py-2.5 px-3 font-medium">Category / Feeder</th>
                <th className="py-2.5 px-3 font-medium text-right">Voltage</th>
                <th className="py-2.5 px-3 font-medium text-right">Contracted (kW)</th>
                <th className="py-2.5 px-3 font-medium text-right">Demand / Served</th>
                <th className="py-2.5 px-3 font-medium text-right">V-Drop / Loss</th>
                <th className="py-2.5 px-3 font-medium text-right">Daily / Meter</th>
                <th className="py-2.5 px-3 font-medium">Supply Status</th>
                <th className="py-2.5 pl-3 font-medium text-right">Feeder CB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {consumers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {c.id} · Priority P{c.priority}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-800 dark:text-slate-200">{c.category}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.feederName}</div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {c.connectedVoltageKv} kV
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <input
                      type="number"
                      min={200}
                      max={12000}
                      step={100}
                      value={c.contractedKw}
                      onChange={(e) =>
                        setConsumerContractedKw(c.id, Math.max(100, Number(e.target.value)))
                      }
                      className="w-20 px-2 py-1 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {c.allocatedPowerKw.toFixed(0)} kW
                    </div>
                    <div className="text-[11px] text-slate-500">Req: {c.realTimeDemandKw.toFixed(0)} kW</div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <div className={c.voltageDropPct > 3 ? 'text-amber-500 font-semibold' : ''}>
                      -{c.voltageDropPct.toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-slate-500">{c.feederLossKw.toFixed(1)} kW</div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <div>{(c.dailyConsumptionKwh / 1000).toFixed(2)} MWh</div>
                    <div className="text-[11px] text-slate-500">
                      {(c.meterReadingKwh / 1000).toFixed(0)} MWh tot
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <ScadaStatusTag status={c.status} />
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      onClick={() => toggleConsumerConnection(c.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                        c.connected
                          ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {c.connected ? 'Disconnect' : 'Connect'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ScadaPanel>
    </div>
  );
};
