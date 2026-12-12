import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { FAULT_CATALOG } from '../../engine/protection';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { FaultType } from '../../types/simulation';
import { KpiTile, ScadaPanel } from '../ui/ScadaPrimitives';

export const ProtectionFaultsModule: React.FC = () => {
  const language = useSimulationStore((s) => s.language);
  const activeFaults = useSimulationStore((s) => s.activeFaults);
  const transmissionLines = useSimulationStore((s) => s.transmissionLines);
  const transformers = useSimulationStore((s) => s.transformers);
  const generators = useSimulationStore((s) => s.generators);
  const substations = useSimulationStore((s) => s.substations);

  const injectFault = useSimulationStore((s) => s.injectFault);
  const clearFault = useSimulationStore((s) => s.clearFault);

  const [selectedFault, setSelectedFault] = useState<FaultType>('three_phase_short_circuit');
  const [selectedTarget, setSelectedTarget] = useState<string>('LINE-220-NORTH');

  const handleSelectFaultType = (ft: FaultType) => {
    setSelectedFault(ft);
    const meta = FAULT_CATALOG.find((f) => f.type === ft);
    if (meta) setSelectedTarget(meta.defaultTarget);
  };

  const targetOptions = [
    ...transmissionLines.map((l) => ({ id: l.id, label: `${l.id} (${l.nominalVoltageKv} kV Line)` })),
    ...transformers.map((t) => ({ id: t.id, label: `${t.id} (${t.primaryKv}/${t.secondaryKv} kV Tx)` })),
    ...generators.filter((g) => g.technology !== 'bess').map((g) => ({ id: g.id, label: `${g.id} (${g.name})` })),
    ...substations.map((s) => ({ id: s.id, label: `${s.id} (${s.name})` })),
    { id: 'GRID-110KV', label: 'GRID-110KV (Utility Point of Interconnection)' },
  ];

  const openFaults = activeFaults.filter((f) => !f.cleared);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiTile
          label={language === 'fr' ? 'Défauts Actifs' : 'Active Network Faults'}
          value={openFaults.length}
          tone={openFaults.length > 0 ? 'fault' : 'running'}
        />
        <KpiTile
          label={language === 'fr' ? 'Relais Déclenchés' : 'Tripped Protection Relays'}
          value={
            transmissionLines.filter((l) => l.relayTripped).length +
            transformers.filter((t) => t.relayTripped).length
          }
          tone={openFaults.length > 0 ? 'warning' : 'neutral'}
        />
        <KpiTile
          label={language === 'fr' ? 'Dernier Courant de Défaut' : 'Latest Fault Current'}
          value={openFaults[0]?.faultCurrentKa ? `${openFaults[0].faultCurrentKa}` : '0.00'}
          unit="kA"
          tone={openFaults.length > 0 ? 'fault' : 'neutral'}
        />
        <KpiTile
          label={language === 'fr' ? 'État Télémesure RTU' : 'SCADA RTU Comms'}
          value={substations.every((s) => s.rtuConnected) ? 'NOMINAL' : 'DEGRADED'}
          tone={substations.every((s) => s.rtuConnected) ? 'running' : 'warning'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Fault Injection Panel */}
        <ScadaPanel
          title={
            language === 'fr'
              ? 'Simulateur de Défauts & Coordination de Protection'
              : 'Protection Relay & Electrical Fault Simulator'
          }
          subtitle="Select fault mechanism and target asset to trigger relay pickup, breaker trip, and topological isolation"
          className="lg:col-span-5"
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1.5">1. Fault Type</label>
              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                {FAULT_CATALOG.map((item) => (
                  <button
                    key={item.type}
                    onClick={() => handleSelectFaultType(item.type)}
                    className={`w-full text-left px-3 py-2 rounded border transition-colors ${
                      selectedFault === item.type
                        ? 'bg-red-500/15 border-red-500 text-red-600 dark:text-red-400 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div>{language === 'fr' ? item.labelFr : item.labelEn}</div>
                    <div className="font-mono text-[10.5px] text-slate-500 mt-0.5">{item.relay}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1.5">2. Target Equipment / Zone</label>
              <select
                value={selectedTarget}
                onChange={(e) => setSelectedTarget(e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {targetOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => injectFault(selectedFault, selectedTarget)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded bg-red-600 text-white hover:bg-red-500 transition-colors"
            >
              <ShieldAlert className="w-4 h-4" />
              {language === 'fr' ? 'Injecter le Défaut Électrique' : 'Inject Electrical Fault & Trigger Protection'}
            </button>
          </div>
        </ScadaPanel>

        {/* Step-by-Step Protection Sequence Explanation */}
        <ScadaPanel
          title={
            language === 'fr'
              ? 'Analyse Séquentielle de Protection & Isolement'
              : 'Protection Sequence Analysis & Fault Isolation Log'
          }
          subtitle="Real-time diagnostic trace of relay pickup, circuit breaker trip, and restoration procedure"
          className="lg:col-span-7"
        >
          {activeFaults.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No faults injected yet. Choose a fault type on the left to observe ANSI protection relay tripping, circuit breaker opening, and network isolation.
            </div>
          ) : (
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {activeFaults.map((flt) => (
                <div
                  key={flt.id}
                  className={`p-4 rounded-lg border text-xs space-y-3 ${
                    flt.cleared
                      ? 'border-slate-200 dark:border-slate-800 opacity-75'
                      : 'border-red-500/40 bg-red-500/5'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-red-600 dark:text-red-400">
                        {flt.cleared ? 'CLEARED' : 'ACTIVE FAULT'} · {flt.targetId}
                      </span>
                      <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                        {flt.relayTriggered}
                      </div>
                    </div>
                    {!flt.cleared && (
                      <button
                        onClick={() => clearFault(flt.id)}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-500"
                      >
                        {language === 'fr' ? 'Effacer Défaut & Réarmer' : 'Clear Fault & Restore Breaker'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                      <span className="text-slate-500 block">Fault Current</span>
                      <span className="font-bold text-red-500">{flt.faultCurrentKa} kA</span>
                    </div>
                    <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                      <span className="text-slate-500 block">Breakers Opened</span>
                      <span className="font-bold">{flt.breakersOpened.join(', ') || 'Watchdog'}</span>
                    </div>
                    <div className="p-2 rounded bg-white dark:bg-[#0b101b] border border-slate-200 dark:border-slate-800">
                      <span className="text-slate-500 block">Time</span>
                      <span className="font-bold">{flt.timestamp}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {(language === 'fr' ? flt.sequenceStepsFr : flt.sequenceStepsEn).map((step, i) => (
                      <div key={i} className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {step}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScadaPanel>
      </div>
    </div>
  );
};
