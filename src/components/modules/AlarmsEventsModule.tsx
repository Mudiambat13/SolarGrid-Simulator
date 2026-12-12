import React, { useState } from 'react';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { AlarmPriority } from '../../types/simulation';
import { PRIORITY_CONFIG, ScadaPanel } from '../ui/ScadaPrimitives';

export const AlarmsEventsModule: React.FC = () => {
  const alarms = useSimulationStore((s) => s.alarms);
  const events = useSimulationStore((s) => s.events);
  const emergencyShutdown = useSimulationStore((s) => s.emergencyShutdown);
  const maintenanceMode = useSimulationStore((s) => s.maintenanceMode);

  const acknowledgeAlarm = useSimulationStore((s) => s.acknowledgeAlarm);
  const acknowledgeAllAlarms = useSimulationStore((s) => s.acknowledgeAllAlarms);
  const clearInactiveAlarms = useSimulationStore((s) => s.clearInactiveAlarms);
  const toggleEmergencyShutdown = useSimulationStore((s) => s.toggleEmergencyShutdown);
  const toggleMaintenanceMode = useSimulationStore((s) => s.toggleMaintenanceMode);

  const [priorityFilter, setPriorityFilter] = useState<'all' | AlarmPriority>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'unacked'>('all');

  const filteredAlarms = alarms.filter((a) => {
    if (priorityFilter !== 'all' && a.priority !== priorityFilter) return false;
    if (statusFilter === 'active' && !a.active) return false;
    if (statusFilter === 'unacked' && a.acknowledged) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Plant Safety Interlock Command Bar */}
      <ScadaPanel
        title="SCADA Master Plant Safety & Protection Commands"
        subtitle="Direct operator overrides for Emergency Shutdown (ESD) and Lockout-Tagout (LOTO) Maintenance"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={toggleEmergencyShutdown}
              className={`px-4 py-2 text-xs font-semibold rounded border transition-colors whitespace-nowrap ${
                emergencyShutdown
                  ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500'
                  : 'bg-red-600 text-white border-red-600 hover:bg-red-500'
              }`}
            >
              {emergencyShutdown ? 'Clear Emergency Shutdown (ESD)' : 'Trigger Emergency Shutdown (ESD)'}
            </button>
            <button
              onClick={toggleMaintenanceMode}
              className={`px-4 py-2 text-xs font-semibold rounded border transition-colors whitespace-nowrap ${
                maintenanceMode
                  ? 'bg-sky-600 text-white border-sky-600 hover:bg-sky-500'
                  : 'border-sky-500/40 text-sky-600 dark:text-sky-400 hover:bg-sky-500/10'
              }`}
            >
              {maintenanceMode ? 'Exit Maintenance LOTO Mode' : 'Engage Maintenance LOTO Mode'}
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-500 dark:text-slate-400">
              Active Alarms: {alarms.filter((a) => a.active).length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-600 dark:text-amber-400">
              Unacknowledged: {alarms.filter((a) => !a.acknowledged).length}
            </span>
          </div>
        </div>
      </ScadaPanel>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Alarm Console */}
        <ScadaPanel
          title="SCADA Alarm Annunciator"
          subtitle="Filter by priority & acknowledgement state"
          className="xl:col-span-7"
          actions={
            <div className="flex items-center gap-2">
              <button
                onClick={acknowledgeAllAlarms}
                className="px-2.5 py-1 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Acknowledge All
              </button>
              <button
                onClick={clearInactiveAlarms}
                className="px-2.5 py-1 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Clear Resolved
              </button>
            </div>
          }
        >
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1 p-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              {(['all', 'critical', 'high', 'medium', 'low'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPriorityFilter(p)}
                  className={`px-2.5 py-1 rounded capitalize transition-colors ${
                    priorityFilter === p
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              {(['all', 'active', 'unacked'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded capitalize transition-colors ${
                    statusFilter === st
                      ? 'bg-slate-800 dark:bg-slate-700 text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st === 'unacked' ? 'Unacked' : st}
                </button>
              ))}
            </div>
          </div>

          {filteredAlarms.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No alarms matching current filter criteria.
            </div>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {filteredAlarms.map((alarm) => {
                const pCfg = PRIORITY_CONFIG[alarm.priority];
                return (
                  <div
                    key={alarm.id}
                    className={`p-3 rounded border text-xs flex flex-wrap items-center justify-between gap-3 ${
                      alarm.active
                        ? `${pCfg.borderClass} ${pCfg.bgClass}`
                        : 'border-slate-200 dark:border-slate-800 opacity-70'
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className={`font-bold ${pCfg.textClass}`}>{pCfg.label}</span>
                        <span>·</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {alarm.equipmentId}
                        </span>
                        <span>·</span>
                        <span className="text-slate-500 tabular-nums">{alarm.timestamp}</span>
                        <span>·</span>
                        <span className={alarm.active ? 'text-red-500 font-semibold' : 'text-emerald-500'}>
                          {alarm.active ? 'ACTIVE' : 'CLEARED'}
                        </span>
                      </div>
                      <p className="text-slate-800 dark:text-slate-200">{alarm.message}</p>
                    </div>
                    <div className="shrink-0">
                      {alarm.acknowledged ? (
                        <span className="text-[11px] font-mono text-slate-500">ACKED</span>
                      ) : (
                        <button
                          onClick={() => acknowledgeAlarm(alarm.id)}
                          className="px-2.5 py-1 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Acknowledge
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScadaPanel>

        {/* Event History Log */}
        <ScadaPanel
          title="Operator & Protection Event Log"
          subtitle="Chronological SCADA sequence-of-events recorder"
          className="xl:col-span-5"
        >
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[480px] overflow-y-auto text-xs">
            {events.map((evt) => (
              <div key={evt.id} className="py-2.5 flex items-start gap-3">
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0 mt-0.5">
                  {evt.timestamp}
                </span>
                <div className="min-w-0">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400 mr-2">
                    {evt.category}
                  </span>
                  <span className="text-slate-800 dark:text-slate-200">{evt.message}</span>
                </div>
              </div>
            ))}
          </div>
        </ScadaPanel>
      </div>
    </div>
  );
};
