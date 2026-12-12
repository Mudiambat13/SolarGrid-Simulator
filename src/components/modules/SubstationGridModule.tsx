import React from 'react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel, ScadaStatusTag } from '../ui/ScadaPrimitives';

export const SubstationGridModule: React.FC<{ focus?: 'substations' | 'grid' | 'transmission' }> = ({
  focus = 'substations',
}) => {
  const transformers = useSimulationStore((s) => s.transformers);
  const transmissionLines = useSimulationStore((s) => s.transmissionLines);
  const substations = useSimulationStore((s) => s.substations);
  const grid = useSimulationStore((s) => s.grid);
  const kpis = useSimulationStore((s) => s.kpis);

  const toggleTransformerBreaker = useSimulationStore((s) => s.toggleTransformerBreaker);
  const toggleTransformerDisconnector = useSimulationStore((s) => s.toggleTransformerDisconnector);
  const toggleTransformerEarthing = useSimulationStore((s) => s.toggleTransformerEarthing);
  const resetTransformerRelay = useSimulationStore((s) => s.resetTransformerRelay);

  const toggleLineBreaker = useSimulationStore((s) => s.toggleLineBreaker);
  const toggleLineDisconnector = useSimulationStore((s) => s.toggleLineDisconnector);
  const resetLineRelay = useSimulationStore((s) => s.resetLineRelay);
  const toggleSubstationCoupler = useSimulationStore((s) => s.toggleSubstationCoupler);

  const toggleGridConnection = useSimulationStore((s) => s.toggleGridConnection);
  const toggleGridFaultInjection = useSimulationStore((s) => s.toggleGridFaultInjection);
  const toggleGridVoltageReg = useSimulationStore((s) => s.toggleGridVoltageReg);
  const toggleGridFreqReg = useSimulationStore((s) => s.toggleGridFreqReg);
  const setCapacitorBankKvar = useSimulationStore((s) => s.setCapacitorBankKvar);

  const renderTransmissionLinesSection = () => (
    <ScadaPanel
      title="High-Voltage Transmission Network (220 kV · 110 kV · 66 kV · 33 kV)"
      subtitle={`Line Impedance, Loading %, I²R Losses (${kpis.totalTransmissionLossesMw.toFixed(2)} MW) & Interlocked Breaker/Disconnector Switching`}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <th className="py-2 pr-3 font-medium">Corridor</th>
              <th className="py-2 px-3 font-medium text-right">Voltage / Len</th>
              <th className="py-2 px-3 font-medium text-right">Current (A)</th>
              <th className="py-2 px-3 font-medium text-right">Active / MVA</th>
              <th className="py-2 px-3 font-medium text-right">Losses / ΔV</th>
              <th className="py-2 px-3 font-medium">Protection Relay</th>
              <th className="py-2 px-3 font-medium">Status</th>
              <th className="py-2 pl-3 font-medium text-right">Switchgear (Interlocked)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
            {transmissionLines.map((line) => (
              <tr key={line.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-2.5 pr-3 font-sans">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{line.name}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {line.fromSubstation} → {line.toSubstation}
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <div>{line.voltageKv} kV</div>
                  <div className="text-[11px] text-slate-500">{line.lengthKm} km</div>
                </td>
                <td className="py-2.5 px-3 text-right">{line.currentA} A</td>
                <td className="py-2.5 px-3 text-right">
                  <div className="font-semibold">{line.activePowerMw} MW</div>
                  <div className={`text-[11px] ${line.loadingPct > 85 ? 'text-amber-500' : 'text-slate-500'}`}>
                    {line.loadingPct}% of {line.ratedMva} MVA
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <div>{line.lossesMw} MW</div>
                  <div className="text-[11px] text-slate-500">ΔV {line.voltageDropPct}%</div>
                </td>
                <td className="py-2.5 px-3 font-sans text-[11px] text-slate-600 dark:text-slate-300">
                  {line.relayType}
                </td>
                <td className="py-2.5 px-3 font-sans">
                  <ScadaStatusTag status={line.status} />
                </td>
                <td className="py-2.5 pl-3 text-right font-sans">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => toggleLineBreaker(line.id)}
                      className="px-2 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      CB: {line.breakerClosed ? 'Close→Open' : 'Open→Close'}
                    </button>
                    <button
                      onClick={() => toggleLineDisconnector(line.id)}
                      disabled={line.breakerClosed}
                      title={line.breakerClosed ? 'Interlock: Open Circuit Breaker before Disconnector' : 'Toggle Disconnector'}
                      className="px-2 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40"
                    >
                      DS: {line.disconnectorClosed ? 'CL' : 'OP'}
                    </button>
                    {line.relayTripped && (
                      <button
                        onClick={() => resetLineRelay(line.id)}
                        className="px-2 py-1 text-[11px] font-medium rounded bg-amber-600 text-white"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ScadaPanel>
  );

  const renderSubstationsDirectory = () => (
    <ScadaPanel
      title="Interactive Substations (Busbar Sections, Feeders, CTs/VTs & RTUs)"
      subtitle="Inspect incoming/outgoing feeders, bus-coupler switchgear, and protection schemes across all 3 grid substations"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {substations.map((sub) => (
          <div
            key={sub.id}
            className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131b2b] space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{sub.name}</div>
                <div className="text-xs font-mono text-slate-500 mt-0.5">{sub.voltageLevels}</div>
              </div>
              <ScadaStatusTag status={sub.status} />
            </div>

            <div className="space-y-1.5">
              {sub.busbars.map((bus) => (
                <div
                  key={bus.id}
                  className="flex items-center justify-between gap-2 p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800 text-xs font-mono"
                >
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{bus.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {bus.energized ? `${bus.voltageKv} kV · ${bus.frequencyHz.toFixed(2)} Hz` : 'DE-ENERGIZED'}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleSubstationCoupler(sub.id, bus.id)}
                    className="px-2 py-1 text-[11px] font-sans font-medium rounded border border-slate-300 dark:border-slate-700"
                  >
                    Coupler: {bus.couplerClosed ? 'CLOSED' : 'OPEN'}
                  </button>
                </div>
              ))}
            </div>

            <div className="text-xs space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <span className="font-semibold text-slate-700 dark:text-slate-300">In:</span>{' '}
                <span className="font-mono text-[11px] text-slate-500">{sub.incomingFeeders.join(' · ')}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-700 dark:text-slate-300">Out:</span>{' '}
                <span className="font-mono text-[11px] text-slate-500">{sub.outgoingFeeders.join(' · ')}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-500 pt-1">
                CT {sub.ctRatio} · VT {sub.vtRatio} · RTU {sub.rtuConnected ? 'OK' : 'OFFLINE'}
              </div>
              <div className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                {sub.protectionScheme}
              </div>
            </div>
          </div>
        ))}
      </div>
    </ScadaPanel>
  );

  const renderGridSection = () => (
    <ScadaPanel
      title="110 / 220 kV Utility Grid Point of Interconnection (POI)"
      subtitle="Synchrocheck · Frequency & Voltage Droop Regulation · Reactive Power Compensation"
      actions={<ScadaStatusTag status={grid.status} />}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-4">
        <KpiTile
          label="Grid Frequency"
          value={grid.frequencyHz.toFixed(3)}
          unit="Hz"
          tone={grid.gridFaultActive ? 'fault' : Math.abs(grid.frequencyHz - 50) > 0.2 ? 'warning' : 'running'}
        />
        <KpiTile
          label="Line Voltage"
          value={grid.voltageKv.toFixed(2)}
          unit="kV"
          subtext={`Nom: ${grid.nominalVoltageKv} kV`}
        />
        <KpiTile
          label="Active Power Flow"
          value={grid.activePowerMw >= 0 ? `+${grid.activePowerMw.toFixed(2)}` : grid.activePowerMw.toFixed(2)}
          unit="MW"
          tone={grid.activePowerMw >= 0 ? 'running' : 'info'}
          subtext={grid.activePowerMw >= 0 ? 'Exporting' : 'Importing'}
        />
        <KpiTile
          label="Reactive Power"
          value={grid.reactivePowerMvar.toFixed(2)}
          unit="MVAR"
          subtext={`Cap Bank: ${grid.capacitorBankKvar} kVAR`}
        />
        <KpiTile label="Power Factor" value={grid.powerFactor.toFixed(3)} subtext={`Sync Δδ: ${grid.syncAngleDeg}°`} />
        <KpiTile label="Energy Exported" value={grid.energyExportedMwh.toFixed(2)} unit="MWh" tone="running" />
        <KpiTile label="Energy Imported" value={grid.energyImportedMwh.toFixed(2)} unit="MWh" tone="info" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131b2b] text-xs">
        <div className="space-y-2.5">
          <div className="font-semibold text-slate-900 dark:text-slate-100">POI Breaker & Fault Testing</div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={toggleGridConnection}
              className="px-3 py-1.5 font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {grid.connected ? 'Open Tie Breaker' : 'Synchronize & Close Tie'}
            </button>
            <button
              onClick={toggleGridFaultInjection}
              className={`px-3 py-1.5 font-medium rounded border ${
                grid.gridFaultActive
                  ? 'bg-red-600 text-white border-red-600'
                  : 'border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10'
              }`}
            >
              {grid.gridFaultActive ? 'Clear Grid Fault' : 'Inject Grid Fault'}
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="font-semibold text-slate-900 dark:text-slate-100">Automatic Grid Support</div>
          <div className="flex flex-col gap-2">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Automatic Voltage Regulation (AVR)</span>
              <input
                type="checkbox"
                checked={grid.voltageRegEnabled}
                onChange={toggleGridVoltageReg}
                className="accent-amber-500 w-4 h-4"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Frequency Droop Control (50 Hz)</span>
              <input
                type="checkbox"
                checked={grid.freqRegEnabled}
                onChange={toggleGridFreqReg}
                className="accent-amber-500 w-4 h-4"
              />
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100">
            <span>Capacitor Bank Compensation</span>
            <span className="font-mono tabular-nums">{grid.capacitorBankKvar} kVAR</span>
          </div>
          <input
            type="range"
            min={0}
            max={3600}
            step={300}
            value={grid.capacitorBankKvar}
            onChange={(e) => setCapacitorBankKvar(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Switched 33 kV reactive VAR bank stages
          </div>
        </div>
      </div>
    </ScadaPanel>
  );

  const renderTransformersSection = () => (
    <ScadaPanel
      title="Power Transformers & Switchgear Interlocks"
      subtitle="LV/MV Step-Up (0.69/33 kV) & Main Substation (33/110 kV) · Breakers, Disconnectors, Earthing & Protection Relays"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {transformers.map((tx) => (
          <div
            key={tx.id}
            className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131b2b] space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{tx.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {tx.stage} · {tx.ratedMva} MVA Rated
                </div>
              </div>
              <ScadaStatusTag status={tx.status} />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 block">MVA Loading</span>
                <span className="font-semibold">{tx.loadingPct}% ({tx.activePowerMw.toFixed(2)} MW)</span>
              </div>
              <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 block">Winding / Oil Temp</span>
                <span className="font-semibold">{tx.temperatureC} °C</span>
              </div>
              <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 block">Primary / Sec Current</span>
                <span className="font-semibold">{tx.primaryCurrentA} / {tx.secondaryCurrentA} A</span>
              </div>
              <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 block">Core & Copper Losses</span>
                <span className="font-semibold">{tx.lossesKw} kW</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => toggleTransformerBreaker(tx.id)}
                className="px-2.5 py-1 font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {tx.breakerClosed ? 'Open CB' : 'Close CB'}
              </button>
              <button
                onClick={() => toggleTransformerDisconnector(tx.id)}
                disabled={tx.breakerClosed}
                title={tx.breakerClosed ? 'Interlock: Open CB before Disconnector' : 'Operate Disconnector'}
                className="px-2.5 py-1 font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
              >
                {tx.disconnectorClosed ? 'Open DS' : 'Close DS'}
              </button>
              <button
                onClick={() => toggleTransformerEarthing(tx.id)}
                disabled={tx.breakerClosed}
                className="px-2.5 py-1 font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
              >
                {tx.earthingSwitchClosed ? 'Open Earth' : 'Close Earth'}
              </button>
              {tx.relayTripped && (
                <button
                  onClick={() => resetTransformerRelay(tx.id)}
                  className="px-2.5 py-1 font-medium rounded bg-amber-600 text-white hover:bg-amber-500"
                >
                  Reset Relay
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </ScadaPanel>
  );

  return (
    <div className="space-y-5">
      {focus === 'transmission' ? (
        <>
          {renderTransmissionLinesSection()}
          {renderGridSection()}
          {renderSubstationsDirectory()}
        </>
      ) : focus === 'grid' ? (
        <>
          {renderGridSection()}
          {renderTransmissionLinesSection()}
          {renderTransformersSection()}
        </>
      ) : (
        <>
          {renderSubstationsDirectory()}
          {renderTransformersSection()}
          {renderTransmissionLinesSection()}
        </>
      )}
    </div>
  );
};
