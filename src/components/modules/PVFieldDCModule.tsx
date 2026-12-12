import React from 'react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel, ScadaStatusTag } from '../ui/ScadaPrimitives';

export const PVFieldDCModule: React.FC = () => {
  const pvField = useSimulationStore((s) => s.pvField);
  const dcSystem = useSimulationStore((s) => s.dcSystem);
  const weather = useSimulationStore((s) => s.weather);
  const updatePVField = useSimulationStore((s) => s.updatePVField);
  const toggleDCBreaker = useSimulationStore((s) => s.toggleDCBreaker);
  const toggleArrayIsolator = useSimulationStore((s) => s.toggleArrayIsolator);
  const toggleGroundFaultInjection = useSimulationStore((s) => s.toggleGroundFaultInjection);

  const totalModules = pvField.modulesPerString * pvField.stringsPerArray * pvField.arrayCount;
  const totalStrings = pvField.stringsPerArray * pvField.arrayCount;

  return (
    <div className="space-y-5">
      {/* DC & Field KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile
          label="Installed PV Capacity"
          value={pvField.installedCapacityMwp.toFixed(2)}
          unit="MWp"
          subtext={`${totalModules.toLocaleString()} Modules`}
        />
        <KpiTile
          label="Total DC Power"
          value={(dcSystem.dcPowerKw / 1000).toFixed(2)}
          unit="MW"
          tone={dcSystem.dcPowerKw > 10 ? 'running' : 'neutral'}
          subtext={`Cable Loss: ${dcSystem.dcBusLossKw} kW`}
        />
        <KpiTile
          label="DC Bus Voltage"
          value={dcSystem.dcVoltageV.toFixed(0)}
          unit="V"
          subtext={`${pvField.modulesPerString} Mod/String`}
        />
        <KpiTile
          label="Total DC Current"
          value={dcSystem.dcCurrentA.toFixed(0)}
          unit="A"
          subtext={`String: ${dcSystem.stringCurrentA.toFixed(2)} A`}
        />
        <KpiTile
          label="Insulation Resistance"
          value={dcSystem.insulationResistanceMOhm.toFixed(1)}
          unit="MΩ"
          tone={dcSystem.groundFaultActive ? 'fault' : 'running'}
          subtext={dcSystem.groundFaultActive ? 'GROUND FAULT' : 'ISO Nominal'}
        />
        <KpiTile
          label="Main DC Breaker"
          value={dcSystem.dcBreakerClosed ? 'CLOSED' : 'OPEN'}
          tone={dcSystem.dcBreakerClosed ? 'running' : 'fault'}
          subtext={`Tmod: ${weather.moduleTempC.toFixed(1)} °C`}
        />
      </div>

      {/* DC Architecture Diagram SVG */}
      <ScadaPanel
        title="DC Electrical Architecture (1500 V Class)"
        subtitle="PV Modules → PV Strings → Combiner Boxes → DC Protection & Isolators → Central Inverters"
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={toggleDCBreaker}
              className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              {dcSystem.dcBreakerClosed ? 'Open Main DC Breaker' : 'Close Main DC Breaker'}
            </button>
            <button
              onClick={toggleGroundFaultInjection}
              className={`px-3 py-1.5 text-xs font-medium rounded border whitespace-nowrap ${
                dcSystem.groundFaultActive
                  ? 'bg-red-600 text-white border-red-600'
                  : 'border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10'
              }`}
            >
              {dcSystem.groundFaultActive ? 'Clear Ground Fault' : 'Inject Ground Fault'}
            </button>
          </div>
        }
      >
        <div className="w-full overflow-x-auto">
          <svg viewBox="0 0 980 180" className="w-full min-w-[740px] h-44 bg-slate-50 dark:bg-[#080c14] rounded border border-slate-200 dark:border-slate-800">
            {[
              { x: 25, title: 'PV MODULES', line1: `${totalModules.toLocaleString()} Units`, line2: `${pvField.moduleRatedPowerWp} Wp · ${pvField.mountingType.toUpperCase()}` },
              { x: 215, title: 'PV STRINGS', line1: `${totalStrings.toLocaleString()} Strings`, line2: `${dcSystem.stringCurrentA.toFixed(2)} A / str` },
              { x: 405, title: 'COMBINER BOXES', line1: `${pvField.arrayCount} Zones`, line2: `${dcSystem.dcVoltageV.toFixed(0)} V DC` },
              { x: 595, title: 'DC PROTECTION', line1: dcSystem.dcBreakerClosed ? 'CB CLOSED' : 'CB OPEN', line2: `ISO ${dcSystem.insulationResistanceMOhm} MΩ` },
              { x: 785, title: 'INVERTER INPUT', line1: `${(dcSystem.dcPowerKw / 1000).toFixed(2)} MW`, line2: `${dcSystem.dcCurrentA.toFixed(0)} A DC` },
            ].map((stage, idx) => (
              <g key={stage.title}>
                {idx < 4 && (
                  <line
                    x1={stage.x + 150}
                    y1="90"
                    x2={stage.x + 190}
                    y2="90"
                    stroke={dcSystem.dcPowerKw > 10 && dcSystem.dcBreakerClosed && !dcSystem.groundFaultActive ? '#22c55e' : '#64748b'}
                    strokeWidth="2.5"
                    className={dcSystem.dcPowerKw > 10 && dcSystem.dcBreakerClosed && !dcSystem.groundFaultActive ? 'svg-flow-active' : ''}
                  />
                )}
                <rect
                  x={stage.x}
                  y="36"
                  width="150"
                  height="108"
                  rx="6"
                  className="fill-white dark:fill-[#101827]"
                  stroke={
                    idx === 3 && dcSystem.groundFaultActive
                      ? '#ef4444'
                      : dcSystem.dcPowerKw > 10 && dcSystem.dcBreakerClosed
                        ? '#22c55e'
                        : '#64748b'
                  }
                  strokeWidth="1.6"
                />
                <text x={stage.x + 75} y="62" textAnchor="middle" className="text-[10px] font-mono font-bold fill-slate-500 dark:fill-slate-400">
                  {stage.title}
                </text>
                <text x={stage.x + 75} y="92" textAnchor="middle" className="text-[13px] font-mono font-bold fill-slate-900 dark:fill-slate-100">
                  {stage.line1}
                </text>
                <text x={stage.x + 75} y="116" textAnchor="middle" className="text-[10.5px] font-mono fill-amber-600 dark:fill-amber-400">
                  {stage.line2}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </ScadaPanel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* PV Field Engineering Configurator */}
        <ScadaPanel
          title="Photovoltaic Field Configuration"
          subtitle="Modify plant array sizing, mounting tracker, and optical/thermal loss factors"
          className="lg:col-span-5"
        >
          <div className="space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Module Power (Wp)</label>
                <input
                  type="number"
                  min={250}
                  max={800}
                  step={10}
                  value={pvField.moduleRatedPowerWp}
                  onChange={(e) => updatePVField({ moduleRatedPowerWp: Math.max(100, Number(e.target.value)) })}
                  className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Module Efficiency (%)</label>
                <input
                  type="number"
                  min={14}
                  max={26}
                  step={0.1}
                  value={pvField.moduleEfficiencyPct}
                  onChange={(e) => updatePVField({ moduleEfficiencyPct: Math.max(10, Number(e.target.value)) })}
                  className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Modules / String</label>
                <input
                  type="number"
                  min={12}
                  max={36}
                  value={pvField.modulesPerString}
                  onChange={(e) => updatePVField({ modulesPerString: Math.max(6, Math.min(36, Number(e.target.value))) })}
                  className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Strings / Array</label>
                <input
                  type="number"
                  min={20}
                  max={500}
                  value={pvField.stringsPerArray}
                  onChange={(e) => updatePVField({ stringsPerArray: Math.max(10, Number(e.target.value)) })}
                  className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Active PV Arrays</span>
                <span className="font-mono tabular-nums">{pvField.arrayCount} Arrays</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={pvField.arrayCount}
                onChange={(e) => updatePVField({ arrayCount: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="font-medium">Mounting Structure</span>
              <div className="flex items-center gap-1 p-0.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                {(['tracker', 'fixed'] as const).map((mt) => (
                  <button
                    key={mt}
                    onClick={() => updatePVField({ mountingType: mt })}
                    className={`px-3 py-1 text-xs rounded transition-colors capitalize ${
                      pvField.mountingType === mt
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {mt === 'tracker' ? 'Solar Tracker' : 'Fixed Tilt'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Shading Losses</span>
                <span className="font-mono tabular-nums">{pvField.shadingLossPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={0.5}
                value={pvField.shadingLossPct}
                onChange={(e) => updatePVField({ shadingLossPct: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Soiling Losses</span>
                <span className="font-mono tabular-nums">{pvField.soilingLossPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={25}
                step={0.5}
                value={pvField.soilingLossPct}
                onChange={(e) => updatePVField({ soilingLossPct: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>
          </div>
        </ScadaPanel>

        {/* Array Combiner Monitoring Table */}
        <ScadaPanel
          title="Combiner Box & String Monitoring"
          subtitle="Per-array DC isolation, voltage, current, and thermal telemetry"
          className="lg:col-span-7"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Array Zone</th>
                  <th className="py-2 px-3 font-medium text-right">Strings</th>
                  <th className="py-2 px-3 font-medium text-right">DC V</th>
                  <th className="py-2 px-3 font-medium text-right">DC A</th>
                  <th className="py-2 px-3 font-medium text-right">Power</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 pl-3 font-medium text-right">DC Isolator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                {dcSystem.arrays.slice(0, pvField.arrayCount).map((arr) => (
                  <tr key={arr.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 font-sans font-medium text-slate-900 dark:text-slate-100">
                      {arr.id}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {arr.stringsActive}/{arr.totalStrings}
                    </td>
                    <td className="py-2.5 px-3 text-right">{arr.dcVoltageV.toFixed(0)} V</td>
                    <td className="py-2.5 px-3 text-right">{arr.dcCurrentA.toFixed(0)} A</td>
                    <td className="py-2.5 px-3 text-right font-semibold">
                      {(arr.dcPowerKw / 1000).toFixed(2)} MW
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      <ScadaStatusTag status={arr.status} />
                    </td>
                    <td className="py-2.5 pl-3 text-right font-sans">
                      <button
                        onClick={() => toggleArrayIsolator(arr.id)}
                        className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {arr.isolatorClosed ? 'Open' : 'Close'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ScadaPanel>
      </div>
    </div>
  );
};
