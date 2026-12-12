import React from 'react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel, ScadaStatusTag } from '../ui/ScadaPrimitives';

export const InvertersBessModule: React.FC<{ focus?: 'inverters' | 'bess' }> = ({
  focus = 'inverters',
}) => {
  const inverters = useSimulationStore((s) => s.inverters);
  const bess = useSimulationStore((s) => s.bess);
  const kpis = useSimulationStore((s) => s.kpis);

  const toggleInverterEnable = useSimulationStore((s) => s.toggleInverterEnable);
  const resetInverterFault = useSimulationStore((s) => s.resetInverterFault);
  const injectInverterFault = useSimulationStore((s) => s.injectInverterFault);

  const setBESSMode = useSimulationStore((s) => s.setBESSMode);
  const setBESSTargetPower = useSimulationStore((s) => s.setBESSTargetPower);
  const toggleBESSBreaker = useSimulationStore((s) => s.toggleBESSBreaker);
  const toggleBESSFireFault = useSimulationStore((s) => s.toggleBESSFireFault);
  const resetBESSFaults = useSimulationStore((s) => s.resetBESSFaults);

  const renderInvertersSection = () => (
    <ScadaPanel
      title="Solar Inverter Stations (Central & String)"
      subtitle={`MPPT Controllers · DC/AC Conversion · Anti-Islanding & Thermal Protection · Aggregate Eff: ${kpis.inverterOverallEfficiencyPct}%`}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {inverters.map((inv) => {
          const hasFault = inv.antiIslandingTrip || inv.overvoltageTrip || inv.overcurrentTrip;
          return (
            <div
              key={inv.id}
              className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131b2b] space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {inv.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {inv.id} · {inv.type} Inverter · Rated {(inv.ratedPowerKw / 1000).toFixed(1)} MW
                  </div>
                </div>
                <ScadaStatusTag status={inv.status} />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">DC Input</div>
                  <div className="font-semibold mt-0.5">{inv.dcInputVoltageV.toFixed(0)} V</div>
                  <div className="text-[11px] text-slate-400">{inv.dcInputCurrentA.toFixed(0)} A</div>
                </div>
                <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">AC Output</div>
                  <div className="font-semibold mt-0.5">{(inv.activePowerKw / 1000).toFixed(2)} MW</div>
                  <div className="text-[11px] text-slate-400">{inv.acOutputVoltageV}V · {inv.acOutputCurrentA.toFixed(0)}A</div>
                </div>
                <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Efficiency / Temp</div>
                  <div className="font-semibold mt-0.5">{inv.efficiencyPct.toFixed(1)}%</div>
                  <div className="text-[11px] text-slate-400">{inv.temperatureC} °C · {inv.coolingActive ? 'Fan ON' : 'Fan OFF'}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] font-mono">
                <div className="flex flex-wrap gap-3 text-slate-500 dark:text-slate-400">
                  <span>MPPT: {inv.mpptTracking ? 'LOCKED' : 'IDLE'}</span>
                  <span>Freq: {inv.frequencyHz.toFixed(2)} Hz</span>
                  <span>Q: {inv.reactivePowerKvar.toFixed(0)} kVAR</span>
                </div>
                <div className="flex items-center gap-1.5 font-sans">
                  <button
                    onClick={() => toggleInverterEnable(inv.id)}
                    className="px-2.5 py-1 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {inv.manualEnabled ? 'Stop' : 'Start'}
                  </button>
                  {hasFault ? (
                    <button
                      onClick={() => resetInverterFault(inv.id)}
                      className="px-2.5 py-1 text-xs font-medium rounded bg-amber-600 text-white hover:bg-amber-500"
                    >
                      Reset Fault
                    </button>
                  ) : (
                    <button
                      onClick={() => injectInverterFault(inv.id)}
                      className="px-2.5 py-1 text-xs font-medium rounded border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                    >
                      Test Trip
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ScadaPanel>
  );

  const renderBessSection = () => (
    <ScadaPanel
      title="Battery Energy Storage System (BESS · 12 MWh LFP / 5 MW PCS)"
      subtitle="Battery Management System (BMS), Power Conversion System (PCS), Thermal Cooling & Fire Interlocks"
      actions={<ScadaStatusTag status={bess.status} />}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mb-4">
        <KpiTile
          label="State of Charge (SOC)"
          value={bess.socPct.toFixed(1)}
          unit="%"
          tone={bess.socPct < 18 ? 'warning' : 'info'}
          subtext={`SOH: ${bess.sohPct}%`}
        />
        <KpiTile
          label="PCS Active Power"
          value={(bess.powerKw / 1000).toFixed(2)}
          unit="MW"
          tone={bess.powerKw > 5 ? 'running' : bess.powerKw < -5 ? 'info' : 'neutral'}
          subtext={bess.powerKw > 5 ? 'Discharging' : bess.powerKw < -5 ? 'Charging' : 'Standby'}
        />
        <KpiTile
          label="DC Bus Voltage"
          value={bess.voltageV.toFixed(0)}
          unit="V"
          subtext={`Current: ${bess.currentA.toFixed(0)} A`}
        />
        <KpiTile
          label="Rack Temperature"
          value={bess.temperatureC.toFixed(1)}
          unit="°C"
          tone={bess.temperatureC > 42 ? 'warning' : 'neutral'}
          subtext={`HVAC: ${bess.coolingActive ? 'ACTIVE' : 'STANDBY'}`}
        />
        <KpiTile
          label="Racks Online"
          value={`${bess.racksOnline}/${bess.totalRacks}`}
          subtext={`RTE: ${bess.roundTripEfficiencyPct}%`}
        />
        <KpiTile
          label="Fire & BMS Interlock"
          value={bess.fireAlarmActive || bess.bmsFault ? 'TRIPPED' : 'ARMED'}
          tone={bess.fireAlarmActive || bess.bmsFault ? 'fault' : 'running'}
          subtext={`CB: ${bess.breakerClosed ? 'CLOSED' : 'OPEN'}`}
        />
      </div>

      {/* SOC Progress Bar + Operating Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131b2b]">
        <div className="lg:col-span-5 space-y-2">
          <div className="flex justify-between text-xs font-medium">
            <span>Battery Bank Energy Reserve</span>
            <span className="font-mono tabular-nums">
              {((bess.socPct / 100) * bess.capacityKwh / 1000).toFixed(2)} / {(bess.capacityKwh / 1000).toFixed(1)} MWh
            </span>
          </div>
          <div className="w-full h-3.5 rounded bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                bess.socPct < 18 ? 'bg-red-500' : bess.powerKw < -5 ? 'bg-sky-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, bess.socPct))}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Min Reserve 10%</span>
            <span>Max Cap 98%</span>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-2">
          <div className="text-xs font-medium">Operating Mode</div>
          <div className="flex items-center gap-1.5">
            {(['auto', 'charge', 'discharge'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setBESSMode(m)}
                className={`flex-1 px-3 py-1.5 text-xs font-medium rounded border capitalize transition-colors ${
                  bess.mode === m
                    ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          {bess.mode !== 'auto' && (
            <div className="pt-1">
              <div className="flex justify-between text-[11px] font-mono mb-1">
                <span>Setpoint</span>
                <span>{(bess.targetPowerKw / 1000).toFixed(1)} MW</span>
              </div>
              <input
                type="range"
                min={500}
                max={5000}
                step={250}
                value={bess.targetPowerKw}
                onChange={(e) => setBESSTargetPower(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>
          )}
        </div>

        <div className="lg:col-span-3 flex flex-wrap lg:flex-col gap-2">
          <button
            onClick={toggleBESSBreaker}
            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {bess.breakerClosed ? 'Open PCS Breaker' : 'Close PCS Breaker'}
          </button>
          {bess.fireAlarmActive || bess.bmsFault ? (
            <button
              onClick={resetBESSFaults}
              className="px-3 py-1.5 text-xs font-medium rounded bg-amber-600 text-white hover:bg-amber-500"
            >
              Reset Fire / BMS Interlock
            </button>
          ) : (
            <button
              onClick={toggleBESSFireFault}
              className="px-3 py-1.5 text-xs font-medium rounded border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10"
            >
              Test Fire Interlock
            </button>
          )}
        </div>
      </div>
    </ScadaPanel>
  );

  return (
    <div className="space-y-5">
      {focus === 'bess' ? (
        <>
          {renderBessSection()}
          {renderInvertersSection()}
        </>
      ) : (
        <>
          {renderInvertersSection()}
          {renderBessSection()}
        </>
      )}
    </div>
  );
};
