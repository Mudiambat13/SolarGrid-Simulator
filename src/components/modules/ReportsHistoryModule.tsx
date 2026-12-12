import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, FileText } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatSimTime } from '../../engine/physics';
import { useSimulationStore } from '../../store/useSimulationStore';
import { ScadaPanel } from '../ui/ScadaPrimitives';

type ReportCategory =
  | 'daily_production'
  | 'monthly_energy'
  | 'equipment_performance'
  | 'battery_bess'
  | 'alarms_faults'
  | 'grid_export'
  | 'consumer_consumption';

const REPORT_TYPES: Array<{ id: ReportCategory; title: string; subtitle: string }> = [
  {
    id: 'daily_production',
    title: 'Daily Production Report',
    subtitle: '15-minute irradiance, DC/AC power, and Performance Ratio log',
  },
  {
    id: 'monthly_energy',
    title: 'Monthly Energy Report',
    subtitle: 'Projected monthly generation, capacity factor, and CO₂ offset',
  },
  {
    id: 'equipment_performance',
    title: 'Equipment Performance Report',
    subtitle: 'Inverter conversion efficiency, thermal status, and transformer losses',
  },
  {
    id: 'battery_bess',
    title: 'Battery Storage (BESS) Report',
    subtitle: 'SOC, SOH, rack health, charge/discharge power, and round-trip efficiency',
  },
  {
    id: 'alarms_faults',
    title: 'Alarm & Protection Report',
    subtitle: 'Active and historical SCADA alarms by priority and acknowledgement state',
  },
  {
    id: 'grid_export',
    title: 'Grid Export / Import Report',
    subtitle: '110 kV POI synchronization, frequency, voltage, and energy balance',
  },
  {
    id: 'consumer_consumption',
    title: 'Energy Consumption Report',
    subtitle: 'Feeder smart meters, voltage drops, and contracted vs. served load',
  },
];

export const ReportsHistoryModule: React.FC = () => {
  const state = useSimulationStore((s) => s);
  const [selectedReport, setSelectedReport] = useState<ReportCategory>('daily_production');
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const buildReportRows = (type: ReportCategory): { headers: string[]; rows: string[][] } => {
    switch (type) {
      case 'daily_production':
        return {
          headers: ['Time', 'GHI (W/m2)', 'DC (MW)', 'AC (MW)', 'Load (MW)', 'PR (%)', 'Tmod (C)'],
          rows: state.history.map((h) => [
            h.timeLabel,
            h.ghiWm2.toFixed(1),
            h.dcPowerMw.toFixed(3),
            h.acPowerMw.toFixed(3),
            h.consumerDemandMw.toFixed(3),
            h.performanceRatioPct.toFixed(1),
            h.moduleTempC.toFixed(1),
          ]),
        };
      case 'monthly_energy':
        return {
          headers: ['Metric', 'Current Value', 'Unit', 'Notes'],
          rows: [
            ['Installed Capacity', state.kpis.installedCapacityMwp.toFixed(2), 'MWp', 'PV Field'],
            ['Daily Energy Produced', state.kpis.dailyEnergyMwh.toFixed(2), 'MWh', '24h accumulator'],
            ['Est. Monthly Yield (30d)', (state.kpis.dailyEnergyMwh * 30).toFixed(1), 'MWh', 'Linear projection'],
            ['Cumulative Total Energy', state.kpis.totalEnergyMwh.toFixed(1), 'MWh', 'Plant lifetime'],
            ['Capacity Factor', state.kpis.capacityFactorPct.toFixed(1), '%', 'Instantaneous'],
            ['CO2 Emissions Avoided', state.kpis.co2AvoidedTonnes.toFixed(2), 'tCO2', `${state.analysisConfig.co2EmissionFactorKgPerKwh} kg/kWh`],
          ],
        };
      case 'equipment_performance':
        return {
          headers: ['Asset ID', 'Type / Stage', 'Power (MW)', 'Eff / Load (%)', 'Temp (C)', 'Status'],
          rows: [
            ...state.inverters.map((inv) => [
              inv.id,
              inv.type,
              (inv.activePowerKw / 1000).toFixed(3),
              `${inv.efficiencyPct.toFixed(2)}%`,
              inv.temperatureC.toFixed(1),
              inv.status.toUpperCase(),
            ]),
            ...state.transformers.map((tx) => [
              tx.id,
              tx.stage,
              tx.activePowerMw.toFixed(3),
              `${tx.loadingPct.toFixed(1)}%`,
              tx.temperatureC.toFixed(1),
              tx.status.toUpperCase(),
            ]),
          ],
        };
      case 'battery_bess':
        return {
          headers: ['Parameter', 'Value', 'Unit'],
          rows: [
            ['Operating Mode', state.bess.mode.toUpperCase(), '-'],
            ['State of Charge (SOC)', state.bess.socPct.toFixed(2), '%'],
            ['State of Health (SOH)', state.bess.sohPct.toFixed(1), '%'],
            ['PCS Active Power', (state.bess.powerKw / 1000).toFixed(3), 'MW'],
            ['DC Bus Voltage', state.bess.voltageV.toFixed(1), 'V'],
            ['DC Current', state.bess.currentA.toFixed(1), 'A'],
            ['Cell Rack Temp', state.bess.temperatureC.toFixed(1), 'C'],
            ['Round-Trip Efficiency', state.bess.roundTripEfficiencyPct.toFixed(1), '%'],
            ['Racks Online', `${state.bess.racksOnline}/${state.bess.totalRacks}`, 'Racks'],
          ],
        };
      case 'alarms_faults':
        return {
          headers: ['Time', 'Priority', 'Equipment', 'State', 'Acked', 'Message'],
          rows:
            state.alarms.length > 0
              ? state.alarms.map((a) => [
                  a.timestamp,
                  a.priority.toUpperCase(),
                  a.equipmentId,
                  a.active ? 'ACTIVE' : 'CLEARED',
                  a.acknowledged ? 'YES' : 'NO',
                  a.message,
                ])
              : [['-', 'INFO', 'PLANT', 'NOMINAL', 'YES', 'No alarms recorded']],
        };
      case 'grid_export':
        return {
          headers: ['Parameter', 'Value', 'Unit'],
          rows: [
            ['Connection Status', state.grid.connected ? 'SYNCHRONIZED' : 'ISLANDED', '-'],
            ['Grid Voltage', state.grid.voltageKv.toFixed(2), 'kV'],
            ['Grid Frequency', state.grid.frequencyHz.toFixed(3), 'Hz'],
            ['Net Active Power', state.grid.activePowerMw.toFixed(3), 'MW'],
            ['Reactive Power', state.grid.reactivePowerMvar.toFixed(3), 'MVAR'],
            ['Power Factor', state.grid.powerFactor.toFixed(3), '-'],
            ['Energy Exported', state.grid.energyExportedMwh.toFixed(3), 'MWh'],
            ['Energy Imported', state.grid.energyImportedMwh.toFixed(3), 'MWh'],
          ],
        };
      case 'consumer_consumption':
        return {
          headers: ['ID', 'Consumer', 'Category', 'Contracted (kW)', 'Served (kW)', 'Daily (MWh)', 'Status'],
          rows: state.consumers.map((c) => [
            c.id,
            c.name,
            c.category,
            c.contractedKw.toString(),
            c.allocatedPowerKw.toFixed(1),
            (c.dailyConsumptionKwh / 1000).toFixed(2),
            c.status.toUpperCase(),
          ]),
        };
    }
  };

  const handleExportCSV = () => {
    const { headers, rows } = buildReportRows(selectedReport);
    const csvContent = [
      headers.join(','),
      ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `solargrid_${selectedReport}_${formatSimTime(state.weather.timeOfDayHours).replace(':', '')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportStatus(`CSV exported for ${selectedReport.replace(/_/g, ' ')}.`);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const meta = REPORT_TYPES.find((r) => r.id === selectedReport);
    const { headers, rows } = buildReportRows(selectedReport);

    doc.setFontSize(16);
    doc.text('SolarGrid Simulator — Engineering SCADA Report', 40, 42);
    doc.setFontSize(11);
    doc.text(`${meta?.title ?? selectedReport} · Sim Time ${formatSimTime(state.weather.timeOfDayHours)} · Mode: ${state.operatingMode.replace(/_/g, ' ')}`, 40, 62);
    doc.setFontSize(9);
    doc.text(`Installed Capacity: ${state.kpis.installedCapacityMwp} MWp | Active AC: ${state.kpis.totalAcPowerMw.toFixed(2)} MW | PR: ${state.kpis.performanceRatioPct}% | BESS SOC: ${state.bess.socPct.toFixed(1)}%`, 40, 78);

    let y = 106;
    const colWidth = Math.min(130, 740 / Math.max(1, headers.length));
    doc.setFont('helvetica', 'bold');
    headers.forEach((h, i) => {
      doc.text(h.slice(0, 18), 40 + i * colWidth, y);
    });
    y += 16;
    doc.setFont('helvetica', 'normal');

    rows.slice(0, 24).forEach((row) => {
      if (y > 540) return;
      row.forEach((cell, i) => {
        doc.text(String(cell).slice(0, 22), 40 + i * colWidth, y);
      });
      y += 15;
    });

    doc.save(`solargrid_${selectedReport}.pdf`);
    setExportStatus(`PDF report generated for ${meta?.title ?? selectedReport}.`);
  };

  const previewData = buildReportRows(selectedReport);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Report Selector */}
        <ScadaPanel
          title="Engineering & Compliance Reports"
          subtitle="Select report module to preview, export CSV, or generate PDF"
          className="lg:col-span-4"
        >
          <div className="space-y-1.5">
            {REPORT_TYPES.map((rep) => (
              <button
                key={rep.id}
                onClick={() => setSelectedReport(rep.id)}
                className={`w-full text-left p-2.5 rounded border transition-colors ${
                  selectedReport === rep.id
                    ? 'bg-amber-500/15 border-amber-500 text-slate-900 dark:text-slate-100'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="text-xs font-semibold">{rep.title}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {rep.subtitle}
                </div>
              </button>
            ))}
          </div>
        </ScadaPanel>

        {/* Preview & Export */}
        <ScadaPanel
          title={REPORT_TYPES.find((r) => r.id === selectedReport)?.title ?? 'Report Preview'}
          subtitle={`Live simulation snapshot at ${formatSimTime(state.weather.timeOfDayHours)}`}
          className="lg:col-span-8"
          actions={
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                onClick={handleExportPDF}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-amber-500 text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                Generate PDF
              </button>
            </div>
          }
        >
          {exportStatus && (
            <div className="mb-3 px-3 py-2 text-xs font-mono rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              {exportStatus}
            </div>
          )}

          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-slate-50 dark:bg-[#131b2b]">
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  {previewData.headers.map((h) => (
                    <th key={h} className="py-2 px-3 font-medium whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                {previewData.rows.slice(-24).map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2 px-3 whitespace-nowrap">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ScadaPanel>
      </div>

      {/* Historical Performance Ratio & Grid Export Chart */}
      <ScadaPanel
        title="Historical Plant Performance Ratio & Power Trajectory"
        subtitle="24-hour rolling SCADA telemetry buffer (15-minute intervals)"
      >
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={state.history} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
              <XAxis dataKey="timeLabel" tick={{ fontSize: 11 }} stroke="#64748b" />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="#64748b" unit=" MW" />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="#64748b" domain={[0, 100]} unit="%" />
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
                dataKey="dcPowerMw"
                name="DC Power (MW)"
                stroke="#f59e0b"
                dot={false}
                strokeWidth={2}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="acPowerMw"
                name="AC Power (MW)"
                stroke="#22c55e"
                dot={false}
                strokeWidth={2}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="performanceRatioPct"
                name="PR (%)"
                stroke="#38bdf8"
                dot={false}
                strokeWidth={1.6}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ScadaPanel>
    </div>
  );
};
