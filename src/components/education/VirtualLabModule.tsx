import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Zap,
} from 'lucide-react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel } from '../ui/ScadaPrimitives';

interface LabGenerator {
  id: string;
  name: string;
  tech: 'Hydro' | 'Thermal' | 'Solar PV' | 'Wind' | 'Diesel';
  outputMw: number;
  maxMw: number;
  enabled: boolean;
}

interface LabLoad {
  id: string;
  name: string;
  demandMw: number;
  powerFactor: number;
  connected: boolean;
}

interface LabWorkbenchState {
  generators: LabGenerator[];
  txPrimaryKv: number;
  txSecondaryKv: number;
  txRatedMva: number;
  lineKv: number;
  lineKm: number;
  lineResistancePerKm: number;
  lineRatedMva: number;
  lineBreakerClosed: boolean;
  lineDisconnectorClosed: boolean;
  relayTripped: boolean;
  faultActive: boolean;
  loads: LabLoad[];
}

const INITIAL_LAB: LabWorkbenchState = {
  generators: [
    { id: 'G1', name: 'Hydro Unit 1', tech: 'Hydro', outputMw: 20, maxMw: 35, enabled: true },
    { id: 'G2', name: 'Solar PV Array', tech: 'Solar PV', outputMw: 15, maxMw: 25, enabled: true },
  ],
  txPrimaryKv: 11,
  txSecondaryKv: 110,
  txRatedMva: 50,
  lineKv: 110,
  lineKm: 45,
  lineResistancePerKm: 0.12,
  lineRatedMva: 60,
  lineBreakerClosed: true,
  lineDisconnectorClosed: true,
  relayTripped: false,
  faultActive: false,
  loads: [
    { id: 'L1', name: 'Industrial Feeder', demandMw: 18, powerFactor: 0.9, connected: true },
    { id: 'L2', name: 'Municipal Bus', demandMw: 14, powerFactor: 0.95, connected: true },
  ],
};

interface GuidedChallenge {
  id: string;
  titleEn: string;
  titleFr: string;
  goalEn: string;
  goalFr: string;
  check: (s: LabWorkbenchState, m: LabMetrics) => boolean;
}

interface LabMetrics {
  totalGenMw: number;
  totalLoadMw: number;
  effectivePf: number;
  apparentMva: number;
  lineCurrentA: number;
  lineLossMw: number;
  voltageDropPct: number;
  txLoadingPct: number;
  lineLoadingPct: number;
  frequencyHz: number;
  interlockMessage: string | null;
}

const GUIDED_CHALLENGES: GuidedChallenge[] = [
  {
    id: 'C1',
    titleEn: '1. Cut Line Losses Below 1.5% via High Voltage',
    titleFr: '1. Réduire les Pertes < 1,5 % en Haute Tension',
    goalEn: 'Transmit >= 30 MW of load with line voltage drop under 1.5% by stepping up line voltage (110 kV or 220 kV).',
    goalFr: 'Transporter >= 30 MW avec une chute de tension < 1,5 % en élevant la tension (110 kV ou 220 kV).',
    check: (s, m) => s.lineBreakerClosed && m.totalLoadMw >= 30 && m.voltageDropPct < 1.5 && !s.faultActive,
  },
  {
    id: 'C2',
    titleEn: '2. Balance Grid Frequency Within 50.00 ± 0.08 Hz',
    titleFr: '2. Équilibrer la Fréquence à 50,00 ± 0,08 Hz',
    goalEn: 'Adjust active generator outputs so generation closely matches connected load + losses (49.92–50.08 Hz).',
    goalFr: 'Ajustez les groupes pour que la production égale charge + pertes (49,92–50,08 Hz).',
    check: (s, m) => s.lineBreakerClosed && m.totalLoadMw > 5 && Math.abs(m.frequencyHz - 50) <= 0.08,
  },
  {
    id: 'C3',
    titleEn: '3. Safe Interlocked Line Isolation',
    titleFr: '3. Consignation Sécurisée avec Verrouillage',
    goalEn: 'Open Circuit Breaker CB first, then open Disconnector DS to physically isolate the transmission line.',
    goalFr: 'Ouvrez d’abord le Disjoncteur CB, puis le Sectionneur DS pour isoler la ligne.',
    check: (s) => !s.lineBreakerClosed && !s.lineDisconnectorClosed,
  },
  {
    id: 'C4',
    titleEn: '4. Fault Diagnosis & Supply Restoration',
    titleFr: '4. Diagnostic de Défaut & Rétablissement',
    goalEn: 'Inject a fault (if not already), clear & reset the protection relay, reclose DS/CB, and energize >= 20 MW.',
    goalFr: 'Effacez le défaut, réarmez le relais de protection, refermez DS puis CB avec >= 20 MW.',
    check: (s, m) => !s.faultActive && !s.relayTripped && s.lineBreakerClosed && s.lineDisconnectorClosed && m.totalLoadMw >= 20,
  },
];

export const VirtualLabModule: React.FC = () => {
  const language = useSimulationStore((s) => s.language);
  const [lab, setLab] = useState<LabWorkbenchState>(INITIAL_LAB);
  const [labMode, setLabMode] = useState<'guided' | 'free'>('guided');
  const [interlockAlert, setInterlockAlert] = useState<string | null>(null);
  const [diagnosisLog, setDiagnosisLog] = useState<string[]>(() => [
    'Lab bench energized at nominal 110 kV.',
  ]);

  const appendLog = (msg: string) => {
    setDiagnosisLog((prev) => [msg, ...prev].slice(0, 12));
  };

  const metrics: LabMetrics = useMemo(() => {
    const energized = lab.lineBreakerClosed && lab.lineDisconnectorClosed && !lab.relayTripped && !lab.faultActive;
    const totalGenMw = energized
      ? lab.generators.filter((g) => g.enabled).reduce((sum, g) => sum + g.outputMw, 0)
      : 0;
    const activeLoads = lab.loads.filter((l) => l.connected);
    const totalLoadMw = energized ? activeLoads.reduce((sum, l) => sum + l.demandMw, 0) : 0;
    const weightedPf =
      totalLoadMw > 0
        ? activeLoads.reduce((sum, l) => sum + l.demandMw * l.powerFactor, 0) / totalLoadMw
        : 0.95;

    const apparentMva = totalLoadMw / Math.max(0.5, weightedPf);
    const lineCurrentA = energized
      ? (apparentMva * 1e6) / (Math.sqrt(3) * lab.lineKv * 1e3)
      : lab.faultActive
        ? 4850
        : 0;

    const rTotal = lab.lineKm * lab.lineResistancePerKm;
    const lineLossMw = energized ? (3 * lineCurrentA * lineCurrentA * rTotal) / 1e6 : 0;
    const voltageDropPct =
      energized && totalLoadMw > 0
        ? Math.min(45, (lineLossMw / Math.max(0.1, totalLoadMw)) * 100 + (lab.lineKm * apparentMva) / (lab.lineKv * lab.lineKv * 0.45))
        : 0;

    const txLoadingPct = (apparentMva / Math.max(1, lab.txRatedMva)) * 100;
    const lineLoadingPct = (apparentMva / Math.max(1, lab.lineRatedMva)) * 100;
    const imbalanceMw = totalGenMw - (totalLoadMw + lineLossMw);
    const frequencyHz = energized
      ? Math.max(47.5, Math.min(52.5, 50.0 + imbalanceMw * 0.04))
      : 0;

    return {
      totalGenMw,
      totalLoadMw,
      effectivePf: weightedPf,
      apparentMva,
      lineCurrentA,
      lineLossMw,
      voltageDropPct,
      txLoadingPct,
      lineLoadingPct,
      frequencyHz,
      interlockMessage: interlockAlert,
    };
  }, [lab, interlockAlert]);

  const handleToggleBreaker = () => {
    if (!lab.lineBreakerClosed && !lab.lineDisconnectorClosed) {
      const msg =
        language === 'fr'
          ? 'AVERTISSEMENT : Fermez le sectionneur DS à vide avant de fermer le disjoncteur CB.'
          : 'SWITCHING ORDER: Close Disconnector DS under no-load before closing Circuit Breaker CB.';
      setInterlockAlert(msg);
      appendLog(msg);
      return;
    }
    if (!lab.lineBreakerClosed && lab.relayTripped) {
      const msg =
        language === 'fr'
          ? 'VERROUILLAGE RELAIS : Réarmez le relais de protection ANSI 50/51 avant de refermer CB.'
          : 'RELAY LOCKOUT: Clear fault and reset ANSI 50/51 protection relay before reclosing CB.';
      setInterlockAlert(msg);
      appendLog(msg);
      return;
    }
    setInterlockAlert(null);
    const next = !lab.lineBreakerClosed;
    setLab((prev) => ({ ...prev, lineBreakerClosed: next }));
    appendLog(`Circuit Breaker CB ${next ? 'CLOSED' : 'OPENED'} by student.`);
  };

  const handleToggleDisconnector = () => {
    if (lab.lineBreakerClosed) {
      const msg =
        language === 'fr'
          ? 'VERROUILLAGE SÉCURITÉ BLOQUÉ : Ouvrez le Disjoncteur CB avant de manœuvrer le Sectionneur DS !'
          : 'SAFETY INTERLOCK BLOCKED: Cannot operate Disconnector DS while Circuit Breaker CB is CLOSED!';
      setInterlockAlert(msg);
      appendLog(msg);
      return;
    }
    setInterlockAlert(null);
    const next = !lab.lineDisconnectorClosed;
    setLab((prev) => ({ ...prev, lineDisconnectorClosed: next }));
    appendLog(`Disconnector DS ${next ? 'CLOSED' : 'OPENED'} safely under zero load.`);
  };

  const handleInjectLabFault = () => {
    setInterlockAlert(null);
    setLab((prev) => ({
      ...prev,
      faultActive: true,
      relayTripped: true,
      lineBreakerClosed: false,
    }));
    appendLog('FAULT INJECTED: 3-Phase Line Short-Circuit (4.85 kA). ANSI 50 tripped CB in 30 ms!');
  };

  const handleClearAndReset = () => {
    setInterlockAlert(null);
    setLab((prev) => ({
      ...prev,
      faultActive: false,
      relayTripped: false,
    }));
    appendLog('Fault cleared and ANSI 50/51 relay reset. Ready to close DS then CB.');
  };

  const addGenerator = () => {
    if (lab.generators.length >= 5) return;
    const nextIdx = lab.generators.length + 1;
    const techs: LabGenerator['tech'][] = ['Wind', 'Thermal', 'Diesel', 'Hydro', 'Solar PV'];
    const tech = techs[nextIdx % techs.length];
    setLab((prev) => ({
      ...prev,
      generators: [
        ...prev.generators,
        {
          id: `G${nextIdx}`,
          name: `${tech} Unit ${nextIdx}`,
          tech,
          outputMw: 10,
          maxMw: 25,
          enabled: true,
        },
      ],
    }));
    appendLog(`Added ${tech} Unit ${nextIdx} to generation bus.`);
  };

  const addLoad = () => {
    if (lab.loads.length >= 5) return;
    const nextIdx = lab.loads.length + 1;
    setLab((prev) => ({
      ...prev,
      loads: [
        ...prev.loads,
        {
          id: `L${nextIdx}`,
          name: `Feeder Load ${nextIdx}`,
          demandMw: 8,
          powerFactor: 0.92,
          connected: true,
        },
      ],
    }));
    appendLog(`Added Feeder Load ${nextIdx} to substation bus.`);
  };

  const energized = lab.lineBreakerClosed && lab.lineDisconnectorClosed && !lab.relayTripped && !lab.faultActive;

  return (
    <div className="space-y-5">
      {/* Header & Mode Switch */}
      <div className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-amber-500" />
            {language === 'fr'
              ? 'Laboratoire Virtuel de Génie Électrique'
              : 'Practical Virtual Power Engineering Laboratory'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'fr'
              ? 'Assemblez groupes, transformateurs, lignes HT et charges, calculez le flux de puissance et diagnostiquez les défauts.'
              : 'Build circuits with generators, transformers, HV lines & loads, run AC power-flow calculations, and clear faults.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded border border-slate-300 dark:border-slate-700 overflow-hidden text-xs">
            <button
              onClick={() => setLabMode('guided')}
              className={`px-3 py-1.5 font-semibold ${
                labMode === 'guided'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {language === 'fr' ? 'Mode Guidé' : 'Guided Lab'}
            </button>
            <button
              onClick={() => setLabMode('free')}
              className={`px-3 py-1.5 font-semibold ${
                labMode === 'free'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {language === 'fr' ? 'Expérimentation Libre' : 'Free Workbench'}
            </button>
          </div>

          <button
            onClick={() => {
              setLab(INITIAL_LAB);
              setInterlockAlert(null);
              appendLog('Workbench reset to initial 110 kV laboratory topology.');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{language === 'fr' ? 'Réinitialiser' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Guided Mode Challenges Bar */}
      {labMode === 'guided' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {GUIDED_CHALLENGES.map((ch) => {
            const passed = ch.check(lab, metrics);
            return (
              <div
                key={ch.id}
                className={`p-3 rounded border text-xs space-y-1 ${
                  passed
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span>{language === 'fr' ? ch.titleFr : ch.titleEn}</span>
                  {passed && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-snug">
                  {language === 'fr' ? ch.goalFr : ch.goalEn}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Workbench KPI Telemetry */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile
          label={language === 'fr' ? 'Production Totale' : 'Total Generation'}
          value={metrics.totalGenMw.toFixed(1)}
          unit="MW"
          tone={energized ? 'running' : 'neutral'}
        />
        <KpiTile
          label={language === 'fr' ? 'Demande Charges' : 'Connected Load'}
          value={metrics.totalLoadMw.toFixed(1)}
          unit="MW"
          subtext={`PF ${metrics.effectivePf.toFixed(2)}`}
        />
        <KpiTile
          label={language === 'fr' ? 'Courant Ligne' : 'Line Current'}
          value={metrics.lineCurrentA.toFixed(0)}
          unit="A"
          tone={lab.faultActive ? 'fault' : metrics.lineLoadingPct > 95 ? 'warning' : 'neutral'}
          subtext={`Line Load ${metrics.lineLoadingPct.toFixed(1)}%`}
        />
        <KpiTile
          label={language === 'fr' ? 'Pertes Ligne I²R' : 'I²R Line Losses'}
          value={metrics.lineLossMw.toFixed(2)}
          unit="MW"
          tone={metrics.voltageDropPct > 5 ? 'warning' : 'neutral'}
          subtext={`ΔV ${metrics.voltageDropPct.toFixed(2)}%`}
        />
        <KpiTile
          label={language === 'fr' ? 'Charge Transfo' : 'TX Loading'}
          value={metrics.txLoadingPct.toFixed(1)}
          unit="%"
          tone={metrics.txLoadingPct > 100 ? 'fault' : metrics.txLoadingPct > 85 ? 'warning' : 'running'}
          subtext={`${lab.txPrimaryKv}/${lab.txSecondaryKv} kV`}
        />
        <KpiTile
          label={language === 'fr' ? 'Fréquence Bus' : 'Bus Frequency'}
          value={energized ? metrics.frequencyHz.toFixed(2) : 'DEAD'}
          unit={energized ? 'Hz' : ''}
          tone={!energized ? 'fault' : Math.abs(metrics.frequencyHz - 50) > 0.25 ? 'warning' : 'running'}
        />
      </div>

      {/* Interlock / Fault Banner */}
      {interlockAlert && (
        <div className="p-3 rounded border border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{interlockAlert}</span>
        </div>
      )}

      {/* Interactive SVG Circuit Workbench */}
      <ScadaPanel
        title={language === 'fr' ? 'Banc Schéma Unifilaire du Laboratoire' : 'Live Lab Single-Line Circuit Workbench'}
        subtitle={`${lab.txPrimaryKv} kV Gen Bus → Step-Up TX (${lab.txRatedMva} MVA) → ${lab.lineKv} kV Line (${lab.lineKm} km) → Loads`}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleInjectLabFault}
              disabled={lab.faultActive}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-red-600 text-white hover:bg-red-500 disabled:opacity-40"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{language === 'fr' ? 'Injecter Court-Circuit' : 'Inject Line Fault'}</span>
            </button>
            <button
              onClick={handleClearAndReset}
              disabled={!lab.faultActive && !lab.relayTripped}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{language === 'fr' ? 'Effacer & Réarmer Relais' : 'Clear & Reset Relay'}</span>
            </button>
          </div>
        }
      >
        <svg viewBox="0 0 860 220" className="w-full h-56 bg-[#070b12] rounded border border-slate-800">
          {/* Generation Bus */}
          <line x1="90" y1="30" x2="90" y2="190" stroke="#f59e0b" strokeWidth="4" />
          <text x="90" y="20" textAnchor="middle" fill="#f59e0b" fontSize="11" fontFamily="monospace" fontWeight="bold">
            GEN BUS ({lab.txPrimaryKv} kV)
          </text>
          {lab.generators.map((g, idx) => {
            const y = 45 + idx * 34;
            return (
              <g key={g.id}>
                <circle
                  cx="40"
                  cy={y}
                  r="13"
                  fill="#0f172a"
                  stroke={g.enabled ? '#22c55e' : '#64748b'}
                  strokeWidth="2"
                />
                <text x="40" y={y + 4} textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="monospace">
                  {g.id}
                </text>
                <line
                  x1="53"
                  y1={y}
                  x2="90"
                  y2={y}
                  stroke={g.enabled ? '#22c55e' : '#475569'}
                  strokeWidth="2"
                />
              </g>
            );
          })}

          {/* Step-Up Transformer */}
          <line x1="90" y1="110" x2="180" y2="110" stroke="#f59e0b" strokeWidth="3" />
          <circle cx="200" cy="110" r="20" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
          <circle cx="226" cy="110" r="20" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
          <text x="213" y="148" textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="monospace">
            TX {lab.txPrimaryKv}/{lab.lineKv} kV
          </text>
          <text x="213" y="162" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            {metrics.txLoadingPct.toFixed(0)}% Load
          </text>

          {/* Disconnector DS (clickable) */}
          <line x1="246" y1="110" x2="310" y2="110" stroke={energized ? '#22c55e' : '#64748b'} strokeWidth="3" />
          <g onClick={handleToggleDisconnector} className="cursor-pointer">
            <rect x="310" y="88" width="52" height="44" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
            <text x="336" y="106" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontFamily="monospace">
              DS
            </text>
            <text
              x="336"
              y="122"
              textAnchor="middle"
              fill={lab.lineDisconnectorClosed ? '#22c55e' : '#f59e0b'}
              fontSize="10"
              fontFamily="monospace"
              fontWeight="bold"
            >
              {lab.lineDisconnectorClosed ? 'CLOSED' : 'OPEN'}
            </text>
          </g>

          {/* Circuit Breaker CB (clickable) */}
          <line x1="362" y1="110" x2="402" y2="110" stroke={energized ? '#22c55e' : '#64748b'} strokeWidth="3" />
          <g onClick={handleToggleBreaker} className="cursor-pointer">
            <rect
              x="402"
              y="88"
              width="62"
              height="44"
              rx="4"
              fill="#0f172a"
              stroke={lab.relayTripped ? '#ef4444' : lab.lineBreakerClosed ? '#22c55e' : '#f59e0b'}
              strokeWidth="2.2"
            />
            <text x="433" y="106" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="monospace">
              CB (50/51)
            </text>
            <text
              x="433"
              y="122"
              textAnchor="middle"
              fill={lab.relayTripped ? '#ef4444' : lab.lineBreakerClosed ? '#22c55e' : '#f59e0b'}
              fontSize="10"
              fontFamily="monospace"
              fontWeight="bold"
            >
              {lab.relayTripped ? 'TRIPPED' : lab.lineBreakerClosed ? 'CLOSED' : 'OPEN'}
            </text>
          </g>

          {/* Transmission Line */}
          <line
            x1="464"
            y1="110"
            x2="680"
            y2="110"
            stroke={lab.faultActive ? '#ef4444' : energized ? '#22c55e' : '#475569'}
            strokeWidth="3.5"
            strokeDasharray={lab.faultActive ? '6 4' : undefined}
          />
          <text x="572" y="96" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontFamily="monospace">
            {lab.lineKv} kV · {lab.lineKm} km · {metrics.lineCurrentA.toFixed(0)} A
          </text>
          <text x="572" y="130" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            Loss: {metrics.lineLossMw.toFixed(2)} MW (ΔV {metrics.voltageDropPct.toFixed(2)}%)
          </text>
          {lab.faultActive && (
            <text x="572" y="68" textAnchor="middle" fill="#ef4444" fontSize="12" fontFamily="monospace" fontWeight="bold">
              ⚡ SHORT-CIRCUIT FAULT (4.85 kA)
            </text>
          )}

          {/* Load Bus */}
          <line x1="680" y1="30" x2="680" y2="190" stroke={energized ? '#38bdf8' : '#475569'} strokeWidth="4" />
          <text x="680" y="20" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace" fontWeight="bold">
            LOAD BUS
          </text>
          {lab.loads.map((ld, idx) => {
            const y = 45 + idx * 34;
            return (
              <g key={ld.id}>
                <line
                  x1="680"
                  y1={y}
                  x2="730"
                  y2={y}
                  stroke={energized && ld.connected ? '#38bdf8' : '#475569'}
                  strokeWidth="2"
                />
                <rect
                  x="730"
                  y={y - 11}
                  width="96"
                  height="22"
                  rx="3"
                  fill="#0f172a"
                  stroke={ld.connected ? '#38bdf8' : '#475569'}
                  strokeWidth="1.5"
                />
                <text x="778" y={y + 4} textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="monospace">
                  {ld.id}: {ld.demandMw} MW
                </text>
              </g>
            );
          })}
        </svg>
      </ScadaPanel>

      {/* Parameter Editing Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Generators Builder */}
        <ScadaPanel
          title={language === 'fr' ? '1. Groupes de Production' : '1. Generation Units'}
          actions={
            <button
              onClick={addGenerator}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400"
            >
              <Plus className="w-3 h-3" />
              <span>{language === 'fr' ? 'Ajouter' : 'Add Unit'}</span>
            </button>
          }
        >
          <div className="space-y-3 text-xs">
            {lab.generators.map((g) => (
              <div
                key={g.id}
                className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {g.id} · {g.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        setLab((prev) => ({
                          ...prev,
                          generators: prev.generators.map((x) =>
                            x.id === g.id ? { ...x, enabled: !x.enabled } : x
                          ),
                        }))
                      }
                      className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${
                        g.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-600 text-white'
                      }`}
                    >
                      {g.enabled ? 'ON' : 'OFF'}
                    </button>
                    {lab.generators.length > 1 && (
                      <button
                        onClick={() =>
                          setLab((prev) => ({
                            ...prev,
                            generators: prev.generators.filter((x) => x.id !== g.id),
                          }))
                        }
                        className="p-1 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <label className="block space-y-1">
                  <span className="flex justify-between font-mono text-[11px]">
                    <span>Setpoint</span>
                    <span>
                      {g.outputMw} / {g.maxMw} MW
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={g.maxMw}
                    step={1}
                    value={g.outputMw}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setLab((prev) => ({
                        ...prev,
                        generators: prev.generators.map((x) =>
                          x.id === g.id ? { ...x, outputMw: val } : x
                        ),
                      }));
                    }}
                    className="w-full accent-amber-500"
                  />
                </label>
              </div>
            ))}
          </div>
        </ScadaPanel>

        {/* Transformer & Line Parameters */}
        <ScadaPanel title={language === 'fr' ? '2. Transformateur & Ligne HT' : '2. Transformer & HV Line'}>
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-mono text-[11px] block">
                {language === 'fr' ? 'Tension Ligne / Secondaire (kV)' : 'Transmission Voltage Level (kV)'}
              </span>
              <select
                value={lab.lineKv}
                onChange={(e) => {
                  const kv = Number(e.target.value);
                  setLab((prev) => ({ ...prev, lineKv: kv, txSecondaryKv: kv }));
                }}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              >
                <option value={11}>11 kV (Distribution)</option>
                <option value={33}>33 kV (Sub-Transmission)</option>
                <option value={66}>66 kV (HV)</option>
                <option value={110}>110 kV (HV)</option>
                <option value={220}>220 kV (EHV Transmission)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="flex justify-between font-mono text-[11px]">
                <span>{language === 'fr' ? 'Longueur Ligne' : 'Line Length'}</span>
                <span>{lab.lineKm} km</span>
              </span>
              <input
                type="range"
                min={5}
                max={150}
                step={5}
                value={lab.lineKm}
                onChange={(e) => setLab({ ...lab, lineKm: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="flex justify-between font-mono text-[11px]">
                <span>{language === 'fr' ? 'Puissance Nominale Transfo' : 'Transformer Rating (MVA)'}</span>
                <span>{lab.txRatedMva} MVA</span>
              </span>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={lab.txRatedMva}
                onChange={(e) => setLab({ ...lab, txRatedMva: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={handleToggleBreaker}
                className={`py-2 rounded font-semibold ${
                  lab.lineBreakerClosed
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                }`}
              >
                CB: {lab.lineBreakerClosed ? 'CLOSE' : 'OPEN'}
              </button>
              <button
                onClick={handleToggleDisconnector}
                className={`py-2 rounded font-semibold ${
                  lab.lineDisconnectorClosed
                    ? 'bg-sky-600 text-white hover:bg-sky-500'
                    : 'bg-slate-600 text-white hover:bg-slate-500'
                }`}
              >
                DS: {lab.lineDisconnectorClosed ? 'CLOSE' : 'OPEN'}
              </button>
            </div>
          </div>
        </ScadaPanel>

        {/* Loads & Lab Log */}
        <ScadaPanel
          title={language === 'fr' ? '3. Charges & Journal Banc' : '3. Consumer Loads & Log'}
          actions={
            <button
              onClick={addLoad}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded bg-sky-600 text-white font-semibold hover:bg-sky-500"
            >
              <Plus className="w-3 h-3" />
              <span>{language === 'fr' ? 'Ajouter' : 'Add Load'}</span>
            </button>
          }
        >
          <div className="space-y-2.5 text-xs">
            {lab.loads.map((ld) => (
              <div
                key={ld.id}
                className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {ld.id} · {ld.name}
                  </span>
                  <button
                    onClick={() =>
                      setLab((prev) => ({
                        ...prev,
                        loads: prev.loads.map((x) =>
                          x.id === ld.id ? { ...x, connected: !x.connected } : x
                        ),
                      }))
                    }
                    className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${
                      ld.connected ? 'bg-sky-600 text-white' : 'bg-slate-600 text-white'
                    }`}
                  >
                    {ld.connected ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={1}
                    max={30}
                    step={1}
                    value={ld.demandMw}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setLab((prev) => ({
                        ...prev,
                        loads: prev.loads.map((x) =>
                          x.id === ld.id ? { ...x, demandMw: val } : x
                        ),
                      }));
                    }}
                    className="flex-1 accent-sky-500"
                  />
                  <span className="font-mono w-14 text-right">{ld.demandMw} MW</span>
                </div>
              </div>
            ))}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
                {language === 'fr' ? 'Journal Opérations Labo' : 'Lab Operation Log'}
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                {diagnosisLog.map((entry, idx) => (
                  <div key={idx} className="truncate">
                    • {entry}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ScadaPanel>
      </div>
    </div>
  );
};
