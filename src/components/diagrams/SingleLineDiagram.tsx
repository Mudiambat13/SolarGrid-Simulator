import React, { useRef, useState } from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { EquipmentStatus } from '../../types/simulation';
import { STATUS_CONFIG, ScadaPanel, ScadaStatusTag } from '../ui/ScadaPrimitives';

function statusStroke(status: EquipmentStatus, energized: boolean): string {
  if (status === 'fault') return '#ef4444';
  if (status === 'maintenance') return '#38bdf8';
  if (status === 'warning') return '#f59e0b';
  if (!energized || status === 'stopped') return '#64748b';
  return '#22c55e';
}

export const SingleLineDiagram: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const language = useSimulationStore((s) => s.language);
  const generators = useSimulationStore((s) => s.generators);
  const transmissionLines = useSimulationStore((s) => s.transmissionLines);
  const substations = useSimulationStore((s) => s.substations);
  const bess = useSimulationStore((s) => s.bess);
  const transformers = useSimulationStore((s) => s.transformers);
  const grid = useSimulationStore((s) => s.grid);
  const consumers = useSimulationStore((s) => s.consumers);
  const kpis = useSimulationStore((s) => s.kpis);
  const ems = useSimulationStore((s) => s.ems);
  const selectedEquipmentId = useSimulationStore((s) => s.selectedEquipmentId);
  const setSelectedEquipment = useSimulationStore((s) => s.setSelectedEquipment);

  // Actions
  const toggleGeneratorEnable = useSimulationStore((s) => s.toggleGeneratorEnable);
  const toggleGeneratorBreaker = useSimulationStore((s) => s.toggleGeneratorBreaker);
  const toggleLineBreaker = useSimulationStore((s) => s.toggleLineBreaker);
  const toggleLineDisconnector = useSimulationStore((s) => s.toggleLineDisconnector);
  const resetLineRelay = useSimulationStore((s) => s.resetLineRelay);
  const setBESSMode = useSimulationStore((s) => s.setBESSMode);
  const toggleBESSBreaker = useSimulationStore((s) => s.toggleBESSBreaker);
  const toggleTransformerBreaker = useSimulationStore((s) => s.toggleTransformerBreaker);
  const toggleTransformerDisconnector = useSimulationStore((s) => s.toggleTransformerDisconnector);
  const resetTransformerRelay = useSimulationStore((s) => s.resetTransformerRelay);
  const toggleGridConnection = useSimulationStore((s) => s.toggleGridConnection);
  const toggleConsumerConnection = useSimulationStore((s) => s.toggleConsumerConnection);
  const setDistributionTopology = useSimulationStore((s) => s.setDistributionTopology);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const draggingRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) => Math.min(2.2, Math.max(0.6, Number((z + delta).toFixed(2)))));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-node-interactive="true"]')) return;
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current.active) return;
    setPan({
      x: draggingRef.current.origX + (e.clientX - draggingRef.current.startX),
      y: draggingRef.current.origY + (e.clientY - draggingRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  const line220 = transmissionLines.find((l) => l.id === 'LINE-220-NORTH');
  const line110 = transmissionLines.find((l) => l.id === 'LINE-110-SOLAR');
  const line66 = transmissionLines.find((l) => l.id === 'LINE-66-RING');
  const line33 = transmissionLines.find((l) => l.id === 'LINE-33-DIST');

  const txHv = transformers.find((t) => t.id === 'TX-HV-01');
  const txMv1 = transformers.find((t) => t.id === 'TX-MV-01');
  const txMv2 = transformers.find((t) => t.id === 'TX-MV-02');

  const hydro = generators.find((g) => g.id === 'GEN-HYDRO-01');
  const thermal = generators.find((g) => g.id === 'GEN-THERM-01');
  const pvGen = generators.find((g) => g.id === 'GEN-PV-01');
  const wind = generators.find((g) => g.id === 'GEN-WIND-01');
  const diesel = generators.find((g) => g.id === 'GEN-DIESEL-01');

  const renderInspector = () => {
    if (!selectedEquipmentId) {
      return (
        <div className="text-xs text-slate-500 dark:text-slate-400 py-2">
          {language === 'fr'
            ? 'Cliquez sur n’importe quel générateur, ligne 220–33 kV, poste électrique, transformateur, BESS ou charge pour inspecter ses grandeurs et manœuvrer l’appareillage.'
            : 'Click any generator, 220–33 kV transmission line, substation busbar, transformer, BESS, or consumer feeder to inspect live electrical parameters and operate switchgear.'}
        </div>
      );
    }

    const gen = generators.find((g) => g.id === selectedEquipmentId);
    if (gen && gen.technology !== 'bess') {
      return (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold">{gen.name}</span>
              <ScadaStatusTag status={gen.status} />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span>P: {gen.activePowerMw.toFixed(2)} MW</span>
              <span>Q: {gen.reactivePowerMvar.toFixed(2)} MVAr</span>
              <span>V: {gen.voltageKv} kV</span>
              <span>f: {gen.frequencyHz.toFixed(2)} Hz</span>
              <span>PF: {gen.powerFactor}</span>
              <span>η: {gen.efficiencyPct}%</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleGeneratorEnable(gen.id)}
              className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {gen.enabled ? 'Stop Generator' : 'Start Generator'}
            </button>
            <button
              onClick={() => toggleGeneratorBreaker(gen.id)}
              className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {gen.breakerClosed ? 'Open GCB' : 'Close GCB'}
            </button>
          </div>
        </div>
      );
    }

    const line = transmissionLines.find((l) => l.id === selectedEquipmentId);
    if (line) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold">{line.name}</span>
              <ScadaStatusTag status={line.status} />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span>{line.voltageKv} kV ({line.lengthKm} km)</span>
              <span>I: {line.currentA} A</span>
              <span>P: {line.activePowerMw} MW · Load {line.loadingPct}%</span>
              <span>Loss: {line.lossesMw} MW · ΔV {line.voltageDropPct}%</span>
              <span>Relay: {line.relayType}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleLineBreaker(line.id)}
              className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {line.breakerClosed ? 'Open Breaker' : 'Close Breaker'}
            </button>
            <button
              onClick={() => toggleLineDisconnector(line.id)}
              disabled={line.breakerClosed}
              title={line.breakerClosed ? 'Interlock: Open Breaker first' : 'Operate Disconnector'}
              className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
            >
              {line.disconnectorClosed ? 'Open Disconnector' : 'Close Disconnector'}
            </button>
            {line.relayTripped && (
              <button
                onClick={() => resetLineRelay(line.id)}
                className="px-3 py-1.5 text-xs font-medium rounded bg-amber-600 text-white hover:bg-amber-500"
              >
                Reset Relay
              </button>
            )}
          </div>
        </div>
      );
    }

    const sub = substations.find((s) => s.id === selectedEquipmentId);
    if (sub) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold">{sub.name}</span>
              <ScadaStatusTag status={sub.status} />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span>Levels: {sub.voltageLevels}</span>
              <span>CT: {sub.ctRatio} · VT: {sub.vtRatio}</span>
              <span>Protection: {sub.protectionScheme}</span>
              <span>RTU: {sub.rtuConnected ? 'ONLINE' : 'TIMEOUT'}</span>
            </div>
          </div>
        </div>
      );
    }

    const tx = transformers.find((t) => t.id === selectedEquipmentId);
    if (tx) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold">{tx.name}</span>
              <ScadaStatusTag status={tx.status} />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span>Ratio: {tx.primaryKv} / {tx.secondaryKv} kV</span>
              <span>Load: {tx.loadingPct}% ({tx.activePowerMw.toFixed(2)} MW)</span>
              <span>Losses: {tx.lossesKw} kW</span>
              <span>Oil Temp: {tx.temperatureC} °C</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleTransformerBreaker(tx.id)}
              className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {tx.breakerClosed ? 'Open Breaker' : 'Close Breaker'}
            </button>
            <button
              onClick={() => toggleTransformerDisconnector(tx.id)}
              disabled={tx.breakerClosed}
              className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
            >
              {tx.disconnectorClosed ? 'Open Disconnector' : 'Close Disconnector'}
            </button>
            {tx.relayTripped && (
              <button
                onClick={() => resetTransformerRelay(tx.id)}
                className="px-3 py-1.5 text-xs font-medium rounded bg-amber-600 text-white"
              >
                Reset Relay
              </button>
            )}
          </div>
        </div>
      );
    }

    if (selectedEquipmentId === 'BESS-01') {
      return (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold">Battery Energy Storage System (12 MWh / 5 MW PCS)</span>
              <ScadaStatusTag status={bess.status} />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span>SOC: {bess.socPct.toFixed(1)}%</span>
              <span>Power: {(bess.powerKw / 1000).toFixed(2)} MW</span>
              <span>Bus: {bess.voltageV} V · {bess.currentA} A</span>
              <span>Temp: {bess.temperatureC} °C</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(['auto', 'charge', 'discharge'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setBESSMode(m)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded border capitalize ${
                  bess.mode === m
                    ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                {m}
              </button>
            ))}
            <button
              onClick={toggleBESSBreaker}
              className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {bess.breakerClosed ? 'Open PCS CB' : 'Close PCS CB'}
            </button>
          </div>
        </div>
      );
    }

    if (selectedEquipmentId === 'GRID-110KV') {
      return (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold">220 / 110 kV External Grid Intertie</span>
              <ScadaStatusTag status={grid.status} />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span>{grid.voltageKv} kV · {grid.frequencyHz.toFixed(2)} Hz</span>
              <span>Net Flow: {grid.activePowerMw >= 0 ? `+${grid.activePowerMw.toFixed(2)} MW Export` : `${grid.activePowerMw.toFixed(2)} MW Import`}</span>
              <span>PF: {grid.powerFactor}</span>
            </div>
          </div>
          <button
            onClick={toggleGridConnection}
            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {grid.connected ? 'Open Tie Breaker' : 'Synchronize & Close'}
          </button>
        </div>
      );
    }

    const cons = consumers.find((c) => c.id === selectedEquipmentId);
    if (cons) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold">{cons.name}</span>
              <ScadaStatusTag status={cons.status} />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span>{cons.feederName} ({cons.connectedVoltageKv} kV)</span>
              <span>Served: {cons.allocatedPowerKw} / {cons.realTimeDemandKw} kW</span>
              <span>V-Drop: {cons.voltageDropPct}%</span>
            </div>
          </div>
          <button
            onClick={() => toggleConsumerConnection(cons.id)}
            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {cons.connected ? 'Trip Feeder Breaker' : 'Close Feeder Breaker'}
          </button>
        </div>
      );
    }

    return null;
  };

  return (
    <ScadaPanel
      title={
        language === 'fr'
          ? 'Schéma Unifilaire Interactif du Réseau SmartGrid (SLD)'
          : 'Interactive SmartGrid Network Single-Line Diagram (SLD)'
      }
      subtitle="Generation (Hydro · Thermal · Solar PV · Wind · Diesel · BESS) → 220/110/66 kV Transmission → Substations → 33/11/0.4 kV Distribution"
      actions={
        <div className="flex items-center gap-1.5">
          <button
            onClick={() =>
              setDistributionTopology(ems.distributionTopology === 'ring' ? 'radial' : 'ring')
            }
            className="px-2.5 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-amber-500 whitespace-nowrap"
          >
            Topology: {ems.distributionTopology.toUpperCase()}
          </button>
          <span className="hidden sm:inline-block text-[11px] font-mono text-slate-500 dark:text-slate-400 mx-1 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            title="Zoom In"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            title="Zoom Out"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            title="Reset View"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom(1.25)}
            title="Inspect"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      }
    >
      {/* Voltage Legend & Status Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-400">
          {(['running', 'warning', 'fault', 'stopped', 'maintenance'] as EquipmentStatus[]).map((st) => (
            <span key={st} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: STATUS_CONFIG[st].hex }} />
              {STATUS_CONFIG[st].label}
            </span>
          ))}
        </div>
        <span className="text-slate-500 dark:text-slate-400">
          220 kV · 110 kV · 66 kV · 33 kV · 11 kV · 400 V
        </span>
      </div>

      {/* SVG Canvas */}
      <div
        className={`relative w-full ${compact ? 'h-[460px]' : 'h-[600px]'} bg-slate-50 dark:bg-[#080c14] border border-slate-200 dark:border-slate-800 rounded overflow-hidden select-none cursor-grab active:cursor-grabbing`}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <svg
          viewBox="0 0 1400 720"
          className="w-full h-full"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: draggingRef.current.active ? 'none' : 'transform 120ms ease-out',
          }}
        >
          <defs>
            <pattern id="smartGridBg" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="currentColor"
                className="text-slate-200/70 dark:text-slate-800/45"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="1400" height="720" fill="url(#smartGridBg)" />

          {/* Column Stage Headers */}
          <g className="text-[10px] font-mono fill-slate-500 dark:fill-slate-400 font-bold">
            <text x="115" y="24" textAnchor="middle">GENERATION FLEET</text>
            <text x="355" y="24" textAnchor="middle">STEP-UP & COLLECTORS</text>
            <text x="610" y="24" textAnchor="middle">HV SUBSTATIONS & LINES</text>
            <text x="890" y="24" textAnchor="middle">33/11 kV DISTRIBUTION</text>
            <text x="1220" y="24" textAnchor="middle">GRID & CONSUMERS</text>
          </g>

          {/* 1. HYDRO GENERATOR (Top-Left) */}
          {hydro && (
            <g
              transform="translate(24, 48)"
              data-node-interactive="true"
              onClick={() => setSelectedEquipment(hydro.id)}
              className="cursor-pointer"
            >
              <rect
                x="0"
                y="0"
                width="180"
                height="86"
                rx="5"
                className="fill-white dark:fill-[#101827]"
                stroke={selectedEquipmentId === hydro.id ? '#f59e0b' : statusStroke(hydro.status, hydro.activePowerMw > 0.1)}
                strokeWidth={selectedEquipmentId === hydro.id ? 2.5 : 1.6}
              />
              <circle cx="24" cy="28" r="13" fill="none" stroke={statusStroke(hydro.status, true)} strokeWidth="1.6" />
              <text x="24" y="32" textAnchor="middle" className="text-[11px] font-mono font-bold fill-slate-800 dark:fill-slate-100">G</text>
              <text x="45" y="24" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">HYDRO 45 MW</text>
              <text x="45" y="37" className="text-[9px] font-mono fill-sky-500">13.8 kV → 220 kV</text>
              <text x="10" y="58" className="text-[10px] font-mono font-semibold fill-slate-800 dark:fill-slate-200">
                {hydro.activePowerMw.toFixed(1)} MW · {hydro.fuelOrWaterRate} m³/s
              </text>
              <text x="10" y="74" className="text-[8.5px] font-mono" fill={statusStroke(hydro.status, true)}>
                GCB {hydro.breakerClosed ? 'CLOSED' : 'OPEN'} · η {hydro.efficiencyPct}%
              </text>
            </g>
          )}

          {/* 2. THERMAL GENERATOR */}
          {thermal && (
            <g
              transform="translate(24, 152)"
              data-node-interactive="true"
              onClick={() => setSelectedEquipment(thermal.id)}
              className="cursor-pointer"
            >
              <rect
                x="0"
                y="0"
                width="180"
                height="86"
                rx="5"
                className="fill-white dark:fill-[#101827]"
                stroke={selectedEquipmentId === thermal.id ? '#f59e0b' : statusStroke(thermal.status, thermal.activePowerMw > 0.1)}
                strokeWidth={selectedEquipmentId === thermal.id ? 2.5 : 1.6}
              />
              <circle cx="24" cy="28" r="13" fill="none" stroke={statusStroke(thermal.status, true)} strokeWidth="1.6" />
              <text x="24" y="32" textAnchor="middle" className="text-[11px] font-mono font-bold fill-slate-800 dark:fill-slate-100">G</text>
              <text x="45" y="24" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">THERMAL 60 MW</text>
              <text x="45" y="37" className="text-[9px] font-mono fill-amber-500">15.75 kV → 220 kV</text>
              <text x="10" y="58" className="text-[10px] font-mono font-semibold fill-slate-800 dark:fill-slate-200">
                {thermal.activePowerMw.toFixed(1)} MW · {thermal.fuelOrWaterRate} t/h
              </text>
              <text x="10" y="74" className="text-[8.5px] font-mono" fill={statusStroke(thermal.status, true)}>
                GCB {thermal.breakerClosed ? 'CLOSED' : 'OPEN'} · {thermal.temperatureC}°C
              </text>
            </g>
          )}

          {/* 3. SOLAR PV PARK */}
          {pvGen && (
            <g
              transform="translate(24, 276)"
              data-node-interactive="true"
              onClick={() => setSelectedEquipment(pvGen.id)}
              className="cursor-pointer"
            >
              <rect
                x="0"
                y="0"
                width="180"
                height="94"
                rx="5"
                className="fill-white dark:fill-[#101827]"
                stroke={selectedEquipmentId === pvGen.id ? '#f59e0b' : statusStroke(pvGen.status, pvGen.activePowerMw > 0.1)}
                strokeWidth={selectedEquipmentId === pvGen.id ? 2.5 : 1.6}
              />
              <rect x="12" y="14" width="24" height="24" fill="none" stroke="#f59e0b" strokeWidth="1.4" />
              <line x1="12" y1="26" x2="36" y2="26" stroke="#f59e0b" strokeWidth="1" />
              <line x1="24" y1="14" x2="24" y2="38" stroke="#f59e0b" strokeWidth="1" />
              <text x="44" y="24" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">SOLAR PV {pvGen.ratedCapacityMw} MWp</text>
              <text x="44" y="37" className="text-[9px] font-mono fill-amber-500">1500V DC → 690V AC</text>
              <text x="10" y="60" className="text-[10px] font-mono font-semibold fill-slate-800 dark:fill-slate-200">
                AC: {kpis.totalAcPowerMw.toFixed(2)} MW (DC {kpis.totalDcPowerMw.toFixed(1)})
              </text>
              <text x="10" y="78" className="text-[8.5px] font-mono" fill={statusStroke(pvGen.status, true)}>
                PR {kpis.performanceRatioPct}% · 4 Inverters
              </text>
            </g>
          )}

          {/* 4. WIND FARM */}
          {wind && (
            <g
              transform="translate(24, 392)"
              data-node-interactive="true"
              onClick={() => setSelectedEquipment(wind.id)}
              className="cursor-pointer"
            >
              <rect
                x="0"
                y="0"
                width="180"
                height="86"
                rx="5"
                className="fill-white dark:fill-[#101827]"
                stroke={selectedEquipmentId === wind.id ? '#f59e0b' : statusStroke(wind.status, wind.activePowerMw > 0.1)}
                strokeWidth={selectedEquipmentId === wind.id ? 2.5 : 1.6}
              />
              <circle cx="24" cy="28" r="12" fill="none" stroke={statusStroke(wind.status, true)} strokeWidth="1.5" />
              <path d="M 24 28 L 24 16 M 24 28 L 34 34 M 24 28 L 14 34" stroke={statusStroke(wind.status, true)} strokeWidth="1.5" />
              <text x="44" y="24" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">WIND FARM 30 MW</text>
              <text x="44" y="37" className="text-[9px] font-mono fill-sky-500">33 kV Collector</text>
              <text x="10" y="58" className="text-[10px] font-mono font-semibold fill-slate-800 dark:fill-slate-200">
                {wind.activePowerMw.toFixed(1)} MW (Avail {wind.availableCapacityMw})
              </text>
              <text x="10" y="74" className="text-[8.5px] font-mono" fill={statusStroke(wind.status, true)}>
                GCB {wind.breakerClosed ? 'CLOSED' : 'OPEN'} · PF {wind.powerFactor}
              </text>
            </g>
          )}

          {/* 5. BESS 12 MWh */}
          <g
            transform="translate(24, 500)"
            data-node-interactive="true"
            onClick={() => setSelectedEquipment('BESS-01')}
            className="cursor-pointer"
          >
            <rect
              x="0"
              y="0"
              width="180"
              height="86"
              rx="5"
              className="fill-white dark:fill-[#101827]"
              stroke={selectedEquipmentId === 'BESS-01' ? '#f59e0b' : statusStroke(bess.status, Math.abs(bess.powerKw) > 5)}
              strokeWidth={selectedEquipmentId === 'BESS-01' ? 2.5 : 1.6}
            />
            <rect x="12" y="16" width="24" height="14" rx="2" fill="none" stroke={statusStroke(bess.status, true)} strokeWidth="1.5" />
            <rect x="14" y="18" width={Math.max(2, (bess.socPct / 100) * 20)} height="10" fill={statusStroke(bess.status, true)} />
            <text x="44" y="25" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">BESS · {bess.socPct.toFixed(0)}% SOC</text>
            <text x="44" y="37" className="text-[9px] font-mono fill-emerald-500">12 MWh / 5 MW PCS</text>
            <text x="10" y="58" className="text-[10px] font-mono font-semibold fill-slate-800 dark:fill-slate-200">
              {bess.powerKw > 5 ? `Disch +${(bess.powerKw / 1000).toFixed(2)} MW` : bess.powerKw < -5 ? `Chg ${(bess.powerKw / 1000).toFixed(2)} MW` : 'Standby 0.00 MW'}
            </text>
            <text x="10" y="74" className="text-[8.5px] font-mono" fill={statusStroke(bess.status, true)}>
              Mode: {bess.mode.toUpperCase()} · {bess.voltageV}V
            </text>
          </g>

          {/* 6. DIESEL BACKUP */}
          {diesel && (
            <g
              transform="translate(24, 606)"
              data-node-interactive="true"
              onClick={() => setSelectedEquipment(diesel.id)}
              className="cursor-pointer"
            >
              <rect
                x="0"
                y="0"
                width="180"
                height="82"
                rx="5"
                className="fill-white dark:fill-[#101827]"
                stroke={selectedEquipmentId === diesel.id ? '#f59e0b' : statusStroke(diesel.status, diesel.activePowerMw > 0.1)}
                strokeWidth={selectedEquipmentId === diesel.id ? 2.5 : 1.6}
              />
              <circle cx="24" cy="26" r="12" fill="none" stroke={statusStroke(diesel.status, diesel.activePowerMw > 0.1)} strokeWidth="1.5" />
              <text x="24" y="30" textAnchor="middle" className="text-[10px] font-mono font-bold fill-slate-700 dark:fill-slate-200">DG</text>
              <text x="44" y="24" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">DIESEL 8 MW</text>
              <text x="44" y="36" className="text-[9px] font-mono fill-slate-500">11 kV Black-Start</text>
              <text x="10" y="56" className="text-[10px] font-mono font-semibold fill-slate-800 dark:fill-slate-200">
                {diesel.activePowerMw.toFixed(1)} MW · {diesel.fuelOrWaterRate} L/h
              </text>
              <text x="10" y="70" className="text-[8.5px] font-mono" fill={statusStroke(diesel.status, diesel.activePowerMw > 0.1)}>
                GCB {diesel.breakerClosed ? 'CLOSED' : 'OPEN'}
              </text>
            </g>
          )}

          {/* FLOWS FROM GENERATORS TO STEP-UP TRANSFORMERS / COLLECTOR BUSES */}
          <path d="M 204 91 L 265 91" stroke={statusStroke(hydro?.status ?? 'stopped', (hydro?.activePowerMw ?? 0) > 0.1)} strokeWidth="2.2" className={(hydro?.activePowerMw ?? 0) > 0.1 ? 'svg-flow-active' : ''} />
          <path d="M 204 195 L 265 195" stroke={statusStroke(thermal?.status ?? 'stopped', (thermal?.activePowerMw ?? 0) > 0.1)} strokeWidth="2.2" className={(thermal?.activePowerMw ?? 0) > 0.1 ? 'svg-flow-active' : ''} />
          <path d="M 204 323 L 265 323" stroke={statusStroke(pvGen?.status ?? 'stopped', (pvGen?.activePowerMw ?? 0) > 0.1)} strokeWidth="2.2" className={(pvGen?.activePowerMw ?? 0) > 0.1 ? 'svg-flow-active' : ''} />
          <path d="M 204 435 L 265 435" stroke={statusStroke(wind?.status ?? 'stopped', (wind?.activePowerMw ?? 0) > 0.1)} strokeWidth="2.2" className={(wind?.activePowerMw ?? 0) > 0.1 ? 'svg-flow-active' : ''} />
          <path
            d="M 204 543 L 265 543"
            stroke={statusStroke(bess.status, Math.abs(bess.powerKw) > 5)}
            strokeWidth="2.2"
            className={bess.powerKw > 5 ? 'svg-flow-active' : bess.powerKw < -5 ? 'svg-flow-reverse' : ''}
          />
          <path d="M 204 647 L 820 647 L 820 550" fill="none" stroke={statusStroke(diesel?.status ?? 'stopped', (diesel?.activePowerMw ?? 0) > 0.1)} strokeWidth="2" className={(diesel?.activePowerMw ?? 0) > 0.1 ? 'svg-flow-active' : ''} />

          {/* STEP-UP TRANSFORMER CARDS (TX-MV-01/02 + TX-HV-01) */}
          {[
            { tx: txMv1, y: 278, label: '0.69/33 kV T1' },
            { tx: txMv2, y: 382, label: '0.69/33 kV T2' },
            { tx: txHv, y: 492, label: '33/110 kV Main' },
          ].map(({ tx, y, label }) => {
            if (!tx) return null;
            const col = statusStroke(tx.status, Math.abs(tx.activePowerMw) > 0.01);
            return (
              <g
                key={tx.id}
                transform={`translate(265, ${y})`}
                data-node-interactive="true"
                onClick={() => setSelectedEquipment(tx.id)}
                className="cursor-pointer"
              >
                <rect
                  x="0"
                  y="0"
                  width="165"
                  height="78"
                  rx="5"
                  className="fill-white dark:fill-[#101827]"
                  stroke={selectedEquipmentId === tx.id ? '#f59e0b' : col}
                  strokeWidth={selectedEquipmentId === tx.id ? 2.4 : 1.5}
                />
                <circle cx="22" cy="24" r="9" fill="none" stroke={col} strokeWidth="1.4" />
                <circle cx="33" cy="24" r="9" fill="none" stroke={col} strokeWidth="1.4" />
                <text x="50" y="21" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">{tx.id}</text>
                <text x="50" y="33" className="text-[8.5px] font-mono fill-slate-500">{label}</text>
                <text x="10" y="53" className="text-[9.5px] font-mono font-semibold fill-slate-800 dark:fill-slate-200">
                  {tx.activePowerMw.toFixed(2)} MW · {tx.loadingPct}%
                </text>
                <text x="10" y="68" className="text-[8.5px] font-mono" fill={col}>
                  CB {tx.breakerClosed ? 'CL' : 'OP'} · {tx.temperatureC}°C
                </text>
              </g>
            );
          })}

          {/* 220 kV BULK SUBSTATION (SUB-HV-220) */}
          <g
            transform="translate(265, 68)"
            data-node-interactive="true"
            onClick={() => setSelectedEquipment('SUB-HV-220')}
            className="cursor-pointer"
          >
            <rect
              x="0"
              y="0"
              width="180"
              height="162"
              rx="6"
              className="fill-white dark:fill-[#101827]"
              stroke={selectedEquipmentId === 'SUB-HV-220' ? '#f59e0b' : '#22c55e'}
              strokeWidth={selectedEquipmentId === 'SUB-HV-220' ? 2.5 : 1.8}
            />
            <line x1="14" y1="42" x2="166" y2="42" stroke="#ef4444" strokeWidth="4" />
            <text x="90" y="24" textAnchor="middle" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">SUB-HV-220</text>
            <text x="90" y="58" textAnchor="middle" className="text-[9px] font-mono fill-red-500">220 kV MAIN BUSBAR A</text>
            <line x1="14" y1="86" x2="166" y2="86" stroke="#f59e0b" strokeWidth="3.5" />
            <text x="90" y="102" textAnchor="middle" className="text-[9px] font-mono fill-amber-500">110 kV TRANSFER BUS B</text>
            <text x="90" y="128" textAnchor="middle" className="text-[9px] font-mono fill-slate-500">
              Bulk Feed: {((hydro?.activePowerMw ?? 0) + (thermal?.activePowerMw ?? 0)).toFixed(1)} MW
            </text>
            <text x="90" y="146" textAnchor="middle" className="text-[8.5px] font-mono fill-emerald-500">
              87B Diff + 21 Distance
            </text>
          </g>

          {/* TRANSMISSION LINES (220kV, 110kV, 66kV, 33kV) */}
          {[
            { line: line220, x1: 445, y1: 112, x2: 1100, y2: 112, labelY: 96, color: '#ef4444' },
            { line: line110, x1: 430, y1: 530, x2: 640, y2: 260, labelY: 365, color: '#f59e0b' },
            { line: line66, x1: 445, y1: 195, x2: 750, y2: 335, labelY: 255, color: '#38bdf8' },
            { line: line33, x1: 430, y1: 355, x2: 750, y2: 435, labelY: 395, color: '#22c55e' },
          ].map(({ line, x1, y1, x2, y2, color }, idx) => {
            if (!line) return null;
            const energized = line.breakerClosed && line.disconnectorClosed && !line.faulted && line.activePowerMw > 0.05;
            const col = line.faulted ? '#ef4444' : energized ? color : '#64748b';
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            return (
              <g key={line.id}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={col}
                  strokeWidth="2.5"
                  className={energized ? 'svg-flow-active' : ''}
                />
                <g
                  transform={`translate(${mx - 74}, ${my - 26 + (idx === 0 ? 0 : 0)})`}
                  data-node-interactive="true"
                  onClick={() => setSelectedEquipment(line.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x="0"
                    y="0"
                    width="148"
                    height="52"
                    rx="4"
                    className="fill-white dark:fill-[#101827]"
                    stroke={selectedEquipmentId === line.id ? '#f59e0b' : col}
                    strokeWidth={selectedEquipmentId === line.id ? 2.4 : 1.4}
                  />
                  <text x="74" y="16" textAnchor="middle" className="text-[9.5px] font-mono font-bold fill-slate-900 dark:fill-slate-100">
                    {line.id} ({line.nominalVoltageKv} kV)
                  </text>
                  <text x="74" y="30" textAnchor="middle" className="text-[9px] font-mono fill-slate-600 dark:fill-slate-300">
                    {line.activePowerMw.toFixed(1)} MW · {line.loadingPct}% · {line.currentA}A
                  </text>
                  <text x="74" y="43" textAnchor="middle" className="text-[8px] font-mono" fill={col}>
                    CB {line.breakerClosed ? 'CL' : 'OP'} · DS {line.disconnectorClosed ? 'CL' : 'OP'}
                  </text>
                </g>
              </g>
            );
          })}

          {/* METRO DISTRIBUTION SUBSTATION (SUB-DIST-33) */}
          <g
            transform="translate(750, 315)"
            data-node-interactive="true"
            onClick={() => setSelectedEquipment('SUB-DIST-33')}
            className="cursor-pointer"
          >
            <rect
              x="0"
              y="0"
              width="210"
              height="245"
              rx="6"
              className="fill-white dark:fill-[#101827]"
              stroke={selectedEquipmentId === 'SUB-DIST-33' ? '#f59e0b' : '#22c55e'}
              strokeWidth={selectedEquipmentId === 'SUB-DIST-33' ? 2.5 : 1.8}
            />
            <text x="105" y="24" textAnchor="middle" className="text-[10.5px] font-mono font-bold fill-slate-900 dark:fill-slate-100">
              SUB-DIST-33
            </text>
            <text x="105" y="40" textAnchor="middle" className="text-[9px] font-mono fill-amber-500">
              33 / 11 / 0.4 kV DISTRIBUTION
            </text>
            <line x1="20" y1="62" x2="190" y2="62" stroke="#22c55e" strokeWidth="4" />
            <text x="105" y="80" textAnchor="middle" className="text-[9px] font-mono fill-slate-500">
              11 kV BUSBAR ({ems.distributionTopology.toUpperCase()})
            </text>
            <line x1="20" y1="110" x2="190" y2="110" stroke="#38bdf8" strokeWidth="3.5" />
            <text x="105" y="128" textAnchor="middle" className="text-[9px] font-mono fill-sky-500">
              400 V / 230 V LV BUSBAR
            </text>
            <text x="105" y="162" textAnchor="middle" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">
              Served: {kpis.totalSuppliedLoadMw.toFixed(2)} MW
            </text>
            <text x="105" y="182" textAnchor="middle" className="text-[9px] font-mono fill-slate-500">
              Losses: {kpis.totalDistributionLossesKw.toFixed(1)} kW
            </text>
            <text x="105" y="204" textAnchor="middle" className="text-[9px] font-mono fill-emerald-500">
              51 Overcurrent + 81U UFLS
            </text>
            {ems.distributionTopology === 'ring' && (
              <path d="M 16 62 L 10 62 L 10 110 L 16 110" fill="none" stroke="#22c55e" strokeWidth="2" strokeDasharray="3 2" />
            )}
          </g>

          {/* UTILITY GRID INTERTIE (Top-Right) */}
          <g
            transform="translate(1100, 56)"
            data-node-interactive="true"
            onClick={() => setSelectedEquipment('GRID-110KV')}
            className="cursor-pointer"
          >
            <rect
              x="0"
              y="0"
              width="255"
              height="122"
              rx="6"
              className="fill-white dark:fill-[#101827]"
              stroke={selectedEquipmentId === 'GRID-110KV' ? '#f59e0b' : statusStroke(grid.status, grid.connected)}
              strokeWidth={selectedEquipmentId === 'GRID-110KV' ? 2.5 : 1.8}
            />
            <path d="M 24 44 L 30 16 L 36 44 M 21 28 L 39 28 M 23 36 L 37 36" fill="none" stroke={statusStroke(grid.status, grid.connected)} strokeWidth="1.5" />
            <text x="52" y="26" className="text-[11px] font-mono font-bold fill-slate-900 dark:fill-slate-100">
              220 / 110 kV UTILITY GRID
            </text>
            <text x="52" y="42" className="text-[9.5px] font-mono" fill={statusStroke(grid.status, grid.connected)}>
              {grid.gridFaultActive ? 'GRID FAULT' : grid.connected ? 'SYNCHRONIZED (50 Hz)' : 'ISLANDED'}
            </text>
            <text x="14" y="66" className="text-[10.5px] font-mono font-semibold fill-slate-800 dark:fill-slate-200">
              {grid.activePowerMw >= 0 ? `Net Export: +${grid.activePowerMw.toFixed(2)} MW` : `Net Import: ${grid.activePowerMw.toFixed(2)} MW`}
            </text>
            <text x="14" y="84" className="text-[9.5px] font-mono fill-slate-500">
              {grid.voltageKv} kV · {grid.frequencyHz.toFixed(2)} Hz · PF {grid.powerFactor}
            </text>
            <text x="14" y="104" className="text-[9px] font-mono fill-emerald-500">
              Exp: {grid.energyExportedMwh.toFixed(1)} MWh · Imp: {grid.energyImportedMwh.toFixed(1)} MWh
            </text>
          </g>

          {/* 6 DISTRIBUTION CONSUMER FEEDERS (Right Column) */}
          {consumers.map((c, idx) => {
            const y = 216 + idx * 78;
            const energized = c.connected && c.allocatedPowerKw > 0;
            const col = statusStroke(c.status, energized);
            return (
              <g key={c.id}>
                <path
                  d={`M 960 410 C 1030 410, 1030 ${y + 30}, 1100 ${y + 30}`}
                  fill="none"
                  stroke={col}
                  strokeWidth="2"
                  className={energized ? 'svg-flow-active' : ''}
                />
                <g
                  transform={`translate(1100, ${y})`}
                  data-node-interactive="true"
                  onClick={() => setSelectedEquipment(c.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x="0"
                    y="0"
                    width="255"
                    height="60"
                    rx="5"
                    className="fill-white dark:fill-[#101827]"
                    stroke={selectedEquipmentId === c.id ? '#f59e0b' : col}
                    strokeWidth={selectedEquipmentId === c.id ? 2.4 : 1.4}
                  />
                  <text x="12" y="21" className="text-[10px] font-mono font-bold fill-slate-900 dark:fill-slate-100">
                    {c.category.toUpperCase()} ({c.connectedVoltageKv >= 1 ? `${c.connectedVoltageKv} kV` : `${c.connectedVoltageKv * 1000} V`})
                  </text>
                  <text x="12" y="40" className="text-[9.5px] font-mono fill-slate-600 dark:fill-slate-300">
                    {(c.allocatedPowerKw / 1000).toFixed(2)} / {(c.realTimeDemandKw / 1000).toFixed(2)} MW · P{c.priority}
                  </text>
                  <text x="243" y="21" textAnchor="end" className="text-[9px] font-mono font-bold" fill={col}>
                    {c.loadSheddingActive ? 'SHED' : c.connected ? 'ON' : 'OPEN'}
                  </text>
                  <text x="243" y="40" textAnchor="end" className="text-[8.5px] font-mono fill-slate-400">
                    ΔV -{c.voltageDropPct}%
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Contextual Engineering Inspector */}
      <div className="mt-3 p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131b2b]">
        {renderInspector()}
      </div>
    </ScadaPanel>
  );
};
