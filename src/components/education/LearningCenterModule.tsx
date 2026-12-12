import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Play, RotateCcw, XCircle } from 'lucide-react';
import {
  CURRICULUM_LEVELS,
  LESSONS,
  getLocalizedText,
  type ExperimentModelType,
  type LessonDefinition,
} from '../../data/lessons';
import type { Language } from '../../i18n/translations';
import { useSimulationStore } from '../../store/useSimulationStore';
import { ScadaPanel } from '../ui/ScadaPrimitives';

interface LabParams {
  voltage: number;
  resistance: number;
  powerMw: number;
  hours: number;
  tariff: number;
  powerFactor: number;
  lineKv: number;
  lineKm: number;
  solarWindMw: number;
  hydroThermalMw: number;
  loadMw: number;
  txPrimaryKv: number;
  txSecondaryKv: number;
  txRatedMva: number;
  topology: 'ring' | 'radial';
  scadaPacketLossPct: number;
  faultCurrentMultiplier: number;
  pickup51Multiplier: number;
  pickup50Multiplier: number;
  syncDeltaV: number;
  syncDeltaF: number;
  syncDeltaDeg: number;
}

const DEFAULT_PARAMS: LabParams = {
  voltage: 400,
  resistance: 20,
  powerMw: 12,
  hours: 5,
  tariff: 0.12,
  powerFactor: 0.92,
  lineKv: 110,
  lineKm: 50,
  solarWindMw: 25,
  hydroThermalMw: 20,
  loadMw: 44,
  txPrimaryKv: 33,
  txSecondaryKv: 110,
  txRatedMva: 40,
  topology: 'ring',
  scadaPacketLossPct: 0,
  faultCurrentMultiplier: 1.0,
  pickup51Multiplier: 1.2,
  pickup50Multiplier: 5.0,
  syncDeltaV: 1.2,
  syncDeltaF: 0.04,
  syncDeltaDeg: 4,
};

function computeExperimentReadout(type: ExperimentModelType, p: LabParams) {
  switch (type) {
    case 'ohms_law': {
      const i = p.voltage / Math.max(1, p.resistance);
      const powerKw = (p.voltage * i) / 1000;
      return {
        primaryMetric: `${i.toFixed(2)} A`,
        secondaryMetric: `${powerKw.toFixed(2)} kW`,
        statusOk: i <= 100,
        metrics: [
          { label: 'Voltage (V)', val: `${p.voltage.toFixed(0)} V` },
          { label: 'Resistance (R)', val: `${p.resistance.toFixed(1)} Ω` },
          { label: 'Current I = V/R', val: `${i.toFixed(2)} A` },
          { label: 'Joule Power P = I²R', val: `${powerKw.toFixed(2)} kW` },
        ],
      };
    }
    case 'power_energy': {
      const energyMwh = p.powerMw * p.hours;
      const revenue = energyMwh * 1000 * p.tariff;
      return {
        primaryMetric: `${energyMwh.toFixed(1)} MWh`,
        secondaryMetric: `$${revenue.toFixed(0)}`,
        statusOk: true,
        metrics: [
          { label: 'Power (P)', val: `${p.powerMw.toFixed(1)} MW` },
          { label: 'Duration (t)', val: `${p.hours.toFixed(1)} h` },
          { label: 'Energy E = P×t', val: `${energyMwh.toFixed(1)} MWh` },
          { label: 'Generation Value', val: `$${revenue.toLocaleString()}` },
        ],
      };
    }
    case 'three_phase_ac':
    case 'power_factor': {
      const sMva = p.powerMw / Math.max(0.5, p.powerFactor);
      const qMvar = Math.sqrt(Math.max(0, sMva * sMva - p.powerMw * p.powerMw));
      const iAmps = (sMva * 1e6) / (Math.sqrt(3) * p.lineKv * 1e3);
      return {
        primaryMetric: `${sMva.toFixed(2)} MVA`,
        secondaryMetric: `${iAmps.toFixed(1)} A`,
        statusOk: p.powerFactor >= 0.85,
        metrics: [
          { label: 'Active Power (P)', val: `${p.powerMw.toFixed(1)} MW` },
          { label: 'Reactive Power (Q)', val: `${qMvar.toFixed(2)} MVAr` },
          { label: 'Apparent Power (S)', val: `${sMva.toFixed(2)} MVA` },
          { label: 'Line Current (I)', val: `${iAmps.toFixed(1)} A` },
        ],
      };
    }
    case 'generation_dispatch': {
      const totalGen = p.solarWindMw + p.hydroThermalMw;
      const netImbalance = totalGen - p.loadMw;
      const freq = Math.max(48.0, Math.min(52.0, 50.0 + netImbalance * 0.04));
      return {
        primaryMetric: `${freq.toFixed(2)} Hz`,
        secondaryMetric: `${netImbalance >= 0 ? '+' : ''}${netImbalance.toFixed(1)} MW`,
        statusOk: Math.abs(freq - 50.0) <= 0.15,
        metrics: [
          { label: 'Renewables (PV+Wind)', val: `${p.solarWindMw.toFixed(1)} MW` },
          { label: 'Dispatchable (Hydro+Th)', val: `${p.hydroThermalMw.toFixed(1)} MW` },
          { label: 'System Load', val: `${p.loadMw.toFixed(1)} MW` },
          { label: 'Frequency f', val: `${freq.toFixed(2)} Hz` },
        ],
      };
    }
    case 'line_losses': {
      const rTotal = p.lineKm * 0.12;
      const iAmps = (p.powerMw * 1e6) / (Math.sqrt(3) * p.lineKv * 1e3 * 0.95);
      const lossMw = (3 * iAmps * iAmps * rTotal) / 1e6;
      const dropPct = ((lossMw / Math.max(0.1, p.powerMw)) * 100);
      return {
        primaryMetric: `${lossMw.toFixed(2)} MW`,
        secondaryMetric: `${iAmps.toFixed(0)} A`,
        statusOk: dropPct < 5,
        metrics: [
          { label: 'Line Voltage', val: `${p.lineKv} kV` },
          { label: 'Line Current (I)', val: `${iAmps.toFixed(1)} A` },
          { label: 'I²R Loss (3·I²·R)', val: `${lossMw.toFixed(2)} MW` },
          { label: 'Efficiency', val: `${Math.max(0, 100 - dropPct).toFixed(1)} %` },
        ],
      };
    }
    case 'transformer_ratio': {
      const ratio = p.txSecondaryKv / Math.max(1, p.txPrimaryKv);
      const sMva = p.powerMw / 0.95;
      const loadingPct = (sMva / Math.max(1, p.txRatedMva)) * 100;
      const i1 = (sMva * 1e6) / (Math.sqrt(3) * p.txPrimaryKv * 1e3);
      const i2 = (sMva * 1e6) / (Math.sqrt(3) * p.txSecondaryKv * 1e3);
      return {
        primaryMetric: `${loadingPct.toFixed(1)} %`,
        secondaryMetric: `1 : ${ratio.toFixed(2)}`,
        statusOk: loadingPct <= 100,
        metrics: [
          { label: 'Turns Ratio V2/V1', val: `${ratio.toFixed(2)} : 1` },
          { label: 'Primary I1', val: `${i1.toFixed(1)} A` },
          { label: 'Secondary I2', val: `${i2.toFixed(1)} A` },
          { label: 'Transformer Load', val: `${loadingPct.toFixed(1)} %` },
        ],
      };
    }
    case 'ring_vs_radial': {
      const baseLossKw = (p.powerMw * p.powerMw) * 2.8;
      const lossKw = p.topology === 'ring' ? baseLossKw * 0.62 : baseLossKw;
      const dropPct = p.topology === 'ring' ? p.powerMw * 0.14 : p.powerMw * 0.28;
      return {
        primaryMetric: `${dropPct.toFixed(2)} % ΔV`,
        secondaryMetric: `${lossKw.toFixed(0)} kW`,
        statusOk: dropPct < 5,
        metrics: [
          { label: 'Topology', val: p.topology.toUpperCase() },
          { label: 'N-1 Redundancy', val: p.topology === 'ring' ? 'YES (Dual Path)' : 'NO (Single)' },
          { label: 'Voltage Drop ΔV', val: `${dropPct.toFixed(2)} %` },
          { label: 'Feeder Losses', val: `${lossKw.toFixed(0)} kW` },
        ],
      };
    }
    case 'scada_telemetry': {
      const commsOk = p.scadaPacketLossPct < 15;
      return {
        primaryMetric: commsOk ? 'IEC 61850 OK' : 'RTU TIMEOUT',
        secondaryMetric: `${(100 - p.scadaPacketLossPct).toFixed(0)} % Link`,
        statusOk: commsOk,
        metrics: [
          { label: 'Protocol', val: 'IEC 61850 / DNP3' },
          { label: 'Packet Loss', val: `${p.scadaPacketLossPct} %` },
          { label: 'Remote Control', val: commsOk ? 'ENABLED' : 'BLOCKED' },
          { label: 'Local Relay IED', val: 'ACTIVE AUTONOMOUS' },
        ],
      };
    }
    case 'relay_coordination': {
      const trip50 = p.faultCurrentMultiplier >= p.pickup50Multiplier;
      const trip51 = p.faultCurrentMultiplier >= p.pickup51Multiplier;
      const tripTimeMs = trip50
        ? 30
        : trip51
          ? Math.round(1800 / Math.max(0.2, p.faultCurrentMultiplier - p.pickup51Multiplier + 0.3))
          : 0;
      return {
        primaryMetric: trip50 ? 'ANSI 50 TRIP (30ms)' : trip51 ? `ANSI 51 TRIP (${tripTimeMs}ms)` : 'NORMAL CLOSED',
        secondaryMetric: `${p.faultCurrentMultiplier.toFixed(1)}× In`,
        statusOk: !trip50 && !trip51,
        metrics: [
          { label: 'Measured I/In', val: `${p.faultCurrentMultiplier.toFixed(1)}×` },
          { label: 'ANSI 51 Pickup', val: `${p.pickup51Multiplier.toFixed(1)}×` },
          { label: 'ANSI 50 Inst.', val: `${p.pickup50Multiplier.toFixed(1)}×` },
          { label: 'Breaker Action', val: trip50 || trip51 ? 'OPENED' : 'CLOSED' },
        ],
      };
    }
    case 'microgrid_balance': {
      const syncOk = p.syncDeltaV < 5 && p.syncDeltaF < 0.1 && p.syncDeltaDeg < 10;
      const shedNeeded = p.solarWindMw < p.loadMw * 0.6;
      return {
        primaryMetric: syncOk ? 'ANSI 25 SYNC OK' : 'SYNC BLOCKED',
        secondaryMetric: shedNeeded ? 'LOAD SHEDDING' : 'BALANCED',
        statusOk: syncOk && !shedNeeded,
        metrics: [
          { label: 'ΔV (Limit < 5%)', val: `${p.syncDeltaV.toFixed(1)} %` },
          { label: 'Δf (Limit < 0.1Hz)', val: `${p.syncDeltaF.toFixed(2)} Hz` },
          { label: 'Δθ (Limit < 10°)', val: `${p.syncDeltaDeg.toFixed(0)}°` },
          { label: 'PCC Reclose', val: syncOk ? 'PERMITTED' : 'INTERLOCKED' },
        ],
      };
    }
  }
}

const ExperimentSchematicSvg: React.FC<{
  type: ExperimentModelType;
  params: LabParams;
  statusOk: boolean;
  primaryMetric: string;
}> = ({ type, params, statusOk, primaryMetric }) => {
  const strokeMain = statusOk ? '#22c55e' : '#ef4444';
  return (
    <svg viewBox="0 0 600 180" className="w-full h-44 bg-[#070b12] rounded border border-slate-800">
      <defs>
        <pattern id="eduGrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="0.6" />
        </pattern>
      </defs>
      <rect width="600" height="180" fill="url(#eduGrid)" />

      {/* Left Source Symbol */}
      <circle cx="80" cy="90" r="28" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" />
      <path d="M 68 90 Q 74 78 80 90 T 92 90" fill="none" stroke="#f59e0b" strokeWidth="2" />
      <text x="80" y="136" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontFamily="monospace">
        {type === 'transformer_ratio'
          ? `${params.txPrimaryKv} kV`
          : type === 'line_losses'
            ? `${params.lineKv} kV`
            : type === 'ohms_law'
              ? `${params.voltage} V`
              : 'SOURCE'}
      </text>

      {/* Main Conductor */}
      <line x1="108" y1="90" x2="260" y2="90" stroke={strokeMain} strokeWidth="3" />

      {/* Center Apparatus (Breaker / Transformer / Topology) */}
      {type === 'transformer_ratio' ? (
        <g>
          <circle cx="285" cy="90" r="22" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
          <circle cx="315" cy="90" r="22" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
          <text x="300" y="132" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace">
            {params.txPrimaryKv}/{params.txSecondaryKv} kV ({params.txRatedMva} MVA)
          </text>
        </g>
      ) : type === 'ring_vs_radial' && params.topology === 'ring' ? (
        <g>
          <path d="M 260 90 L 290 50 L 350 50 L 380 90" fill="none" stroke="#22c55e" strokeWidth="2.5" />
          <path d="M 260 90 L 290 130 L 350 130 L 380 90" fill="none" stroke="#22c55e" strokeWidth="2.5" />
          <text x="320" y="94" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            DUAL RING PATH
          </text>
        </g>
      ) : (
        <g>
          <rect
            x="275"
            y="68"
            width="50"
            height="44"
            rx="4"
            fill="#0f172a"
            stroke={statusOk ? '#22c55e' : '#ef4444'}
            strokeWidth="2.2"
          />
          <text x="300" y="94" textAnchor="middle" fill={statusOk ? '#22c55e' : '#ef4444'} fontSize="11" fontFamily="monospace" fontWeight="bold">
            {statusOk ? 'CLOSED' : 'TRIP'}
          </text>
        </g>
      )}

      <line x1="340" y1="90" x2="490" y2="90" stroke={strokeMain} strokeWidth="3" />

      {/* Right Load / Bus */}
      <rect x="490" y="62" width="60" height="56" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.2" />
      <text x="520" y="88" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="monospace" fontWeight="bold">
        LOAD
      </text>
      <text x="520" y="104" textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="monospace">
        {primaryMetric}
      </text>

      {/* Top Live Status Banner */}
      <text x="300" y="26" textAnchor="middle" fill={statusOk ? '#22c55e' : '#ef4444'} fontSize="12" fontFamily="monospace" fontWeight="bold">
        LIVE CIRCUIT TELEMETRY: {primaryMetric}
      </text>
    </svg>
  );
};

export const LearningCenterModule: React.FC = () => {
  const language = useSimulationStore((s) => s.language);
  const setActiveModule = useSimulationStore((s) => s.setActiveModule);

  const [selectedLevel, setSelectedLevel] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const levelLessons = LESSONS.filter((l) => l.level === selectedLevel);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(LESSONS[0].id);
  const [params, setParams] = useState<LabParams>(DEFAULT_PARAMS);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizChecked, setQuizChecked] = useState(false);
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('smartgrid-completed-lessons');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const firstInLevel = LESSONS.find((l) => l.level === selectedLevel);
    if (firstInLevel && !LESSONS.some((l) => l.id === selectedLessonId && l.level === selectedLevel)) {
      setSelectedLessonId(firstInLevel.id);
      setSelectedOption(null);
      setQuizChecked(false);
    }
  }, [selectedLevel, selectedLessonId]);

  const lesson: LessonDefinition = LESSONS.find((l) => l.id === selectedLessonId) ?? LESSONS[0];
  const readout = computeExperimentReadout(lesson.experimentType, params);

  const markComplete = (id: string) => {
    if (completedIds.includes(id)) return;
    const next = [...completedIds, id];
    setCompletedIds(next);
    try {
      localStorage.setItem('smartgrid-completed-lessons', JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleCheckQuiz = () => {
    if (selectedOption === null) return;
    setQuizChecked(true);
    if (selectedOption === lesson.quiz.correctIndex) {
      markComplete(lesson.id);
    }
  };

  const progressPct = Math.round((completedIds.length / LESSONS.length) * 100);

  return (
    <div className="space-y-5">
      {/* Header & Progress Bar */}
      <div className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-500" />
            {language === 'fr'
              ? 'Centre d’Apprentissage Ingénierie Électrique (6 Niveaux)'
              : 'Power Engineering Learning Center (6 Levels)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'fr'
              ? 'Cours structurés avec schémas vectoriels, travaux pratiques interactifs et auto-évaluations.'
              : 'Structured engineering modules with vector schematics, live parameter experiments, and verified checks.'}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {language === 'fr' ? 'Progression Globale' : 'Curriculum Progress'}
            </div>
            <div className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {completedIds.length} / {LESSONS.length} ({progressPct}%)
            </div>
          </div>
          <div className="w-32 h-2 rounded bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      {/* 6 Level Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {CURRICULUM_LEVELS.map((lvl) => {
          const active = selectedLevel === lvl.level;
          const levelLessonIds = LESSONS.filter((l) => l.level === lvl.level).map((l) => l.id);
          const doneCount = levelLessonIds.filter((id) => completedIds.includes(id)).length;
          return (
            <button
              key={lvl.level}
              onClick={() => setSelectedLevel(lvl.level)}
              className={`p-2.5 rounded border text-left transition-colors ${
                active
                  ? 'bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-400'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623] text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span>LVL {lvl.level}</span>
                <span>
                  {doneCount}/{levelLessonIds.length}
                </span>
              </div>
              <div className="text-xs font-semibold mt-1 line-clamp-2">
                {getLocalizedText(lvl.title, language).replace(/^Level \d+:\s*|^Niveau \d+\s*:\s*/i, '')}
              </div>
            </button>
          );
        })}
      </div>

      {/* Lesson Selector Strip inside Active Level */}
      <div className="flex flex-wrap gap-2">
        {levelLessons.map((l) => {
          const active = l.id === lesson.id;
          const done = completedIds.includes(l.id);
          return (
            <button
              key={l.id}
              onClick={() => {
                setSelectedLessonId(l.id);
                setSelectedOption(null);
                setQuizChecked(false);
              }}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded border text-xs font-medium ${
                active
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623] text-slate-700 dark:text-slate-300'
              }`}
            >
              {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
              <span>{getLocalizedText(l.title, language)}</span>
            </button>
          );
        })}
      </div>

      {/* Main Two-Zone Classroom Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Theory + Interactive Experiment (7 cols) */}
        <div className="xl:col-span-7 space-y-4">
          <ScadaPanel
            title={getLocalizedText(lesson.title, language)}
            subtitle={`${lesson.durationMin} min · ${getLocalizedText(
              CURRICULUM_LEVELS[lesson.level - 1].title,
              language
            )}`}
            actions={
              <button
                onClick={() => setActiveModule(lesson.relatedModuleId)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400"
              >
                <span>{getLocalizedText(lesson.relatedModuleLabel, language)}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          >
            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  {language === 'fr' ? 'Objectifs Pédagogiques' : 'Learning Objectives'}
                </h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-300">
                  {lesson.objectives[language as Language].map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  {language === 'fr' ? 'Principe & Théorie' : 'Engineering Theory'}
                </h4>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {getLocalizedText(lesson.theory, language)}
                </p>
              </div>

              <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111c] font-mono text-amber-600 dark:text-amber-400 text-center">
                {lesson.formula}
              </div>
            </div>
          </ScadaPanel>

          <ScadaPanel
            title={
              language === 'fr'
                ? 'Expérience Interactive en Temps Réel'
                : 'Interactive Live Circuit Experiment'
            }
            subtitle={
              language === 'fr'
                ? 'Modifiez les paramètres électriques et observez la réponse instantanée'
                : 'Adjust electrical parameters and observe real-time circuit behavior'
            }
            actions={
              <button
                onClick={() => setParams(DEFAULT_PARAMS)}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{language === 'fr' ? 'Réinitialiser' : 'Reset'}</span>
              </button>
            }
          >
            <div className="space-y-4">
              <ExperimentSchematicSvg
                type={lesson.experimentType}
                params={params}
                statusOk={readout.statusOk}
                primaryMetric={readout.primaryMetric}
              />

              {/* Experiment Parameter Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {lesson.experimentType === 'ohms_law' && (
                  <>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Source Voltage V</span>
                        <span>{params.voltage} V</span>
                      </span>
                      <input
                        type="range"
                        min={100}
                        max={1500}
                        step={50}
                        value={params.voltage}
                        onChange={(e) => setParams({ ...params, voltage: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Circuit Resistance R</span>
                        <span>{params.resistance} Ω</span>
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        step={5}
                        value={params.resistance}
                        onChange={(e) => setParams({ ...params, resistance: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}

                {lesson.experimentType === 'power_energy' && (
                  <>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Generator Power (MW)</span>
                        <span>{params.powerMw} MW</span>
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={50}
                        step={1}
                        value={params.powerMw}
                        onChange={(e) => setParams({ ...params, powerMw: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Duration (Hours)</span>
                        <span>{params.hours} h</span>
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={24}
                        step={1}
                        value={params.hours}
                        onChange={(e) => setParams({ ...params, hours: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}

                {(lesson.experimentType === 'power_factor' || lesson.experimentType === 'three_phase_ac') && (
                  <>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Active Load P (MW)</span>
                        <span>{params.powerMw} MW</span>
                      </span>
                      <input
                        type="range"
                        min={2}
                        max={40}
                        step={2}
                        value={params.powerMw}
                        onChange={(e) => setParams({ ...params, powerMw: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Power Factor cos(φ)</span>
                        <span>{params.powerFactor.toFixed(2)}</span>
                      </span>
                      <input
                        type="range"
                        min={0.6}
                        max={1.0}
                        step={0.02}
                        value={params.powerFactor}
                        onChange={(e) => setParams({ ...params, powerFactor: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}

                {lesson.experimentType === 'generation_dispatch' && (
                  <>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Solar + Wind (MW)</span>
                        <span>{params.solarWindMw} MW</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={45}
                        step={1}
                        value={params.solarWindMw}
                        onChange={(e) => setParams({ ...params, solarWindMw: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Hydro + Thermal (MW)</span>
                        <span>{params.hydroThermalMw} MW</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={50}
                        step={1}
                        value={params.hydroThermalMw}
                        onChange={(e) => setParams({ ...params, hydroThermalMw: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}

                {lesson.experimentType === 'line_losses' && (
                  <>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Line Voltage (kV)</span>
                        <span>{params.lineKv} kV</span>
                      </span>
                      <select
                        value={params.lineKv}
                        onChange={(e) => setParams({ ...params, lineKv: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                      >
                        <option value={11}>11 kV (MV)</option>
                        <option value={33}>33 kV (MV)</option>
                        <option value={66}>66 kV (HV)</option>
                        <option value={110}>110 kV (HV)</option>
                        <option value={220}>220 kV (EHV)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Transmitted Power (MW)</span>
                        <span>{params.powerMw} MW</span>
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={80}
                        step={5}
                        value={params.powerMw}
                        onChange={(e) => setParams({ ...params, powerMw: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}

                {lesson.experimentType === 'transformer_ratio' && (
                  <>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Secondary Voltage V2</span>
                        <span>{params.txSecondaryKv} kV</span>
                      </span>
                      <select
                        value={params.txSecondaryKv}
                        onChange={(e) => setParams({ ...params, txSecondaryKv: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                      >
                        <option value={66}>66 kV</option>
                        <option value={110}>110 kV</option>
                        <option value={220}>220 kV</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Load Throughput (MW)</span>
                        <span>{params.powerMw} MW</span>
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={55}
                        step={1}
                        value={params.powerMw}
                        onChange={(e) => setParams({ ...params, powerMw: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}

                {lesson.experimentType === 'ring_vs_radial' && (
                  <>
                    <div className="space-y-1">
                      <span className="font-mono block">Distribution Topology</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setParams({ ...params, topology: 'ring' })}
                          className={`flex-1 py-1.5 rounded border font-semibold ${
                            params.topology === 'ring'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          RING (N-1)
                        </button>
                        <button
                          onClick={() => setParams({ ...params, topology: 'radial' })}
                          className={`flex-1 py-1.5 rounded border font-semibold ${
                            params.topology === 'radial'
                              ? 'bg-amber-500 text-slate-950 border-amber-500'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          RADIAL
                        </button>
                      </div>
                    </div>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Feeder Demand (MW)</span>
                        <span>{params.powerMw} MW</span>
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={30}
                        step={1}
                        value={params.powerMw}
                        onChange={(e) => setParams({ ...params, powerMw: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}

                {lesson.experimentType === 'scada_telemetry' && (
                  <label className="space-y-1 sm:col-span-2">
                    <span className="flex justify-between font-mono">
                      <span>Fiber / RTU Packet Loss (%)</span>
                      <span>{params.scadaPacketLossPct} %</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={5}
                      value={params.scadaPacketLossPct}
                      onChange={(e) => setParams({ ...params, scadaPacketLossPct: Number(e.target.value) })}
                      className="w-full accent-amber-500"
                    />
                  </label>
                )}

                {lesson.experimentType === 'relay_coordination' && (
                  <>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Line Current (× Rated In)</span>
                        <span>{params.faultCurrentMultiplier.toFixed(1)}×</span>
                      </span>
                      <input
                        type="range"
                        min={0.5}
                        max={8.0}
                        step={0.2}
                        value={params.faultCurrentMultiplier}
                        onChange={(e) =>
                          setParams({ ...params, faultCurrentMultiplier: Number(e.target.value) })
                        }
                        className="w-full accent-red-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>ANSI 50 Instantaneous Threshold</span>
                        <span>{params.pickup50Multiplier.toFixed(1)}×</span>
                      </span>
                      <input
                        type="range"
                        min={3.0}
                        max={7.0}
                        step={0.5}
                        value={params.pickup50Multiplier}
                        onChange={(e) =>
                          setParams({ ...params, pickup50Multiplier: Number(e.target.value) })
                        }
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}

                {lesson.experimentType === 'microgrid_balance' && (
                  <>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Frequency Diff Δf (Hz)</span>
                        <span>{params.syncDeltaF.toFixed(2)} Hz</span>
                      </span>
                      <input
                        type="range"
                        min={0.01}
                        max={0.4}
                        step={0.01}
                        value={params.syncDeltaF}
                        onChange={(e) => setParams({ ...params, syncDeltaF: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between font-mono">
                        <span>Phase Angle Diff Δθ (°)</span>
                        <span>{params.syncDeltaDeg}°</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={35}
                        step={1}
                        value={params.syncDeltaDeg}
                        onChange={(e) => setParams({ ...params, syncDeltaDeg: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </>
                )}
              </div>

              {/* Live Numeric Telemetry Readout Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {readout.metrics.map((m) => (
                  <div
                    key={m.label}
                    className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827]"
                  >
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                      {m.val}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </ScadaPanel>
        </div>

        {/* Right: Procedure, Expected Results, and Knowledge Check (5 cols) */}
        <div className="xl:col-span-5 space-y-4">
          <ScadaPanel
            title={language === 'fr' ? 'Protocole de Manipulation' : 'Step-by-Step Procedure'}
            subtitle={language === 'fr' ? 'Suivez ces étapes dans l’expérience ci-contre' : 'Execute these steps in the live simulator'}
          >
            <div className="space-y-3 text-xs">
              <ol className="list-decimal pl-5 space-y-1.5 text-slate-700 dark:text-slate-300">
                {lesson.steps[language as Language].map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>

              <div className="p-3 rounded border border-sky-500/30 bg-sky-500/10 text-sky-900 dark:text-sky-200">
                <div className="font-semibold mb-1">
                  {language === 'fr' ? 'Résultats Attendus' : 'Expected Engineering Results'}
                </div>
                <p className="leading-relaxed">{getLocalizedText(lesson.expectedResults, language)}</p>
              </div>
            </div>
          </ScadaPanel>

          <ScadaPanel
            title={language === 'fr' ? 'Vérification des Acquis' : 'Lesson Knowledge Check'}
            subtitle={language === 'fr' ? 'Validez la leçon pour enregistrer votre avancement' : 'Verify understanding to record module completion'}
          >
            <div className="space-y-3 text-xs">
              <p className="font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                {getLocalizedText(lesson.quiz.question, language)}
              </p>

              <div className="space-y-2">
                {lesson.quiz.options[language as Language].map((opt, idx) => {
                  const selected = selectedOption === idx;
                  const isCorrect = idx === lesson.quiz.correctIndex;
                  let styleClass =
                    'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] hover:border-amber-500/50';
                  if (quizChecked) {
                    if (isCorrect) {
                      styleClass = 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold';
                    } else if (selected && !isCorrect) {
                      styleClass = 'border-red-500 bg-red-500/15 text-red-700 dark:text-red-300';
                    }
                  } else if (selected) {
                    styleClass = 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold';
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        setSelectedOption(idx);
                        setQuizChecked(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded border transition-colors flex items-center justify-between gap-2 ${styleClass}`}
                    >
                      <span>{opt}</span>
                      {quizChecked && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                      {quizChecked && selected && !isCorrect && (
                        <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={handleCheckQuiz}
                disabled={selectedOption === null}
                className="w-full py-2 rounded font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{language === 'fr' ? 'Vérifier la Réponse' : 'Verify Answer'}</span>
              </button>

              {quizChecked && (
                <div
                  className={`p-3 rounded border text-xs leading-relaxed ${
                    selectedOption === lesson.quiz.correctIndex
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200'
                  }`}
                >
                  <div className="font-bold mb-1">
                    {selectedOption === lesson.quiz.correctIndex
                      ? language === 'fr'
                        ? 'Correct — Leçon validée !'
                        : 'Correct — Lesson Completed!'
                      : language === 'fr'
                        ? 'Incorrect — Explication :'
                        : 'Incorrect — Correction:'}
                  </div>
                  <p>{getLocalizedText(lesson.quiz.explanation, language)}</p>
                </div>
              )}
            </div>
          </ScadaPanel>
        </div>
      </div>
    </div>
  );
};
