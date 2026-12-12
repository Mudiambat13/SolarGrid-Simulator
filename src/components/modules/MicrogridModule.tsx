import React from 'react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel, ScadaStatusTag } from '../ui/ScadaPrimitives';

const BLACK_START_STEPS = [
  'Step 1: Open PCC Tie Breaker & confirm dead microgrid bus.',
  'Step 2: Energize 690V/11kV bus using BESS Grid-Forming Inverter (V/f reference).',
  'Step 3: Start & synchronize 8 MW Diesel Black-Start Generator.',
  'Step 4: Reclose critical Hospital & Municipal Water feeders (Priority P1).',
  'Step 5: Ramp Solar PV inverters & synchronize to 110 kV Main Grid via Synchrocheck.',
];

export const MicrogridModule: React.FC = () => {
  const microgrid = useSimulationStore((s) => s.microgrid);
  const grid = useSimulationStore((s) => s.grid);
  const bess = useSimulationStore((s) => s.bess);
  const generators = useSimulationStore((s) => s.generators);
  const consumers = useSimulationStore((s) => s.consumers);

  const setMicrogridMode = useSimulationStore((s) => s.setMicrogridMode);
  const advanceBlackStartStep = useSimulationStore((s) => s.advanceBlackStartStep);
  const synchronizeAndReconnectMicrogrid = useSimulationStore((s) => s.synchronizeAndReconnectMicrogrid);

  const diesel = generators.find((g) => g.technology === 'diesel');
  const pv = generators.find((g) => g.technology === 'solar_pv');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile
          label="Microgrid Mode"
          value={microgrid.mode.replace('_', ' ').toUpperCase()}
          tone={microgrid.mode === 'grid_connected' ? 'running' : microgrid.mode === 'black_start' ? 'fault' : 'warning'}
        />
        <KpiTile
          label="PCC Tie Breaker"
          value={microgrid.pccBreakerClosed ? 'CLOSED' : 'ISLANDED'}
          tone={microgrid.pccBreakerClosed ? 'running' : 'warning'}
        />
        <KpiTile
          label="Local Generation"
          value={microgrid.localGenerationMw.toFixed(2)}
          unit="MW"
          subtext={`PV ${pv?.activePowerMw.toFixed(1)} · Diesel ${diesel?.activePowerMw.toFixed(1)}`}
        />
        <KpiTile
          label="Critical Load (P1)"
          value={microgrid.criticalLoadMw.toFixed(2)}
          unit="MW"
          tone="running"
        />
        <KpiTile
          label="Non-Critical Load"
          value={microgrid.nonCriticalLoadMw.toFixed(2)}
          unit="MW"
        />
        <KpiTile
          label="BESS Reserve"
          value={bess.socPct.toFixed(1)}
          unit="%"
          tone="info"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ScadaPanel
          title="Microgrid Mode & Islanding Controller"
          subtitle="Grid-connected, Islanded, Automatic Synchronization & Load Shedding"
          className="lg:col-span-6"
          actions={
            <ScadaStatusTag status={microgrid.pccBreakerClosed ? 'running' : 'warning'} />
          }
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['grid_connected', 'islanded', 'synchronizing', 'black_start'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMicrogridMode(m)}
                  className={`px-3 py-2 rounded border font-medium capitalize transition-colors ${
                    microgrid.mode === m
                      ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                      : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.replace('_', ' ')}
                </button>
              ))}
            </div>

            {/* Synchrocheck Panel */}
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  ANSI 25 Synchrocheck Monitor
                </span>
                <span className="font-mono text-[11px] text-emerald-500">
                  {grid.connected ? 'SYNCHRONIZED' : 'READY TO SYNC'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-500 block">ΔVoltage</span>
                  <span className="font-semibold">{microgrid.syncVoltageDiffPct}%</span>
                </div>
                <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-500 block">ΔFrequency</span>
                  <span className="font-semibold">{microgrid.syncFreqDiffHz} Hz</span>
                </div>
                <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Phase Angle Δδ</span>
                  <span className="font-semibold">{microgrid.syncPhaseAngleDeg}°</span>
                </div>
              </div>
              {!grid.connected && (
                <button
                  onClick={synchronizeAndReconnectMicrogrid}
                  className="w-full px-4 py-2 font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-500"
                >
                  Synchronize & Reconnect to Main 110 kV Grid
                </button>
              )}
            </div>

            {/* Consumer Priority Summary */}
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Microgrid Feeder Priority & Shedding Status
              </div>
              {consumers.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between py-1.5 px-2.5 rounded border border-slate-200 dark:border-slate-800 font-mono text-[11px]"
                >
                  <span>
                    P{c.priority} · {c.name}
                  </span>
                  <span className={c.loadSheddingActive ? 'text-red-500 font-bold' : 'text-emerald-500'}>
                    {c.loadSheddingActive ? 'SHED' : `${(c.allocatedPowerKw / 1000).toFixed(2)} MW`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ScadaPanel>

        {/* Guided Educational Black Start Sequence */}
        <ScadaPanel
          title="Educational Black Start Restoration Sequence"
          subtitle="Step-by-step cold-start restoration of an islanded microgrid without external grid voltage"
          className="lg:col-span-6"
        >
          <div className="space-y-3 text-xs">
            {BLACK_START_STEPS.map((label, idx) => {
              const stepNum = idx + 1;
              const completed = microgrid.blackStartStep >= stepNum;
              const current = microgrid.blackStartStep === idx;
              return (
                <div
                  key={stepNum}
                  className={`p-3 rounded border transition-colors ${
                    completed
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : current
                        ? 'border-amber-500 bg-amber-500/10 text-slate-900 dark:text-slate-100 font-medium'
                        : 'border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{label}</span>
                    <span className="font-mono text-[11px] shrink-0">
                      {completed ? 'DONE' : current ? 'NEXT' : 'PENDING'}
                    </span>
                  </div>
                </div>
              );
            })}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setMicrogridMode('black_start')}
                className="px-3.5 py-2 font-medium rounded border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10"
              >
                Simulate Blackout & Start Step 1
              </button>
              <button
                onClick={advanceBlackStartStep}
                disabled={microgrid.blackStartStep === 0 || microgrid.blackStartStep >= 5}
                className="flex-1 px-4 py-2 font-semibold rounded bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40"
              >
                Execute Next Black Start Step ({microgrid.blackStartStep}/5)
              </button>
            </div>
          </div>
        </ScadaPanel>
      </div>
    </div>
  );
};
