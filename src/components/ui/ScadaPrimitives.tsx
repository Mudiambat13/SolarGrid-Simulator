import React from 'react';
import type { AlarmPriority, EquipmentStatus } from '../../types/simulation';

export const STATUS_CONFIG: Record<
  EquipmentStatus,
  { label: string; textClass: string; borderClass: string; bgClass: string; hex: string }
> = {
  running: {
    label: 'RUNNING',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    borderClass: 'border-emerald-500/30',
    bgClass: 'bg-emerald-500/10',
    hex: '#16a34a',
  },
  warning: {
    label: 'WARNING',
    textClass: 'text-amber-600 dark:text-amber-400',
    borderClass: 'border-amber-500/30',
    bgClass: 'bg-amber-500/10',
    hex: '#d97706',
  },
  fault: {
    label: 'TRIP / FAULT',
    textClass: 'text-red-600 dark:text-red-400',
    borderClass: 'border-red-500/40',
    bgClass: 'bg-red-500/10',
    hex: '#dc2626',
  },
  stopped: {
    label: 'STOPPED',
    textClass: 'text-slate-500 dark:text-slate-400',
    borderClass: 'border-slate-400/30',
    bgClass: 'bg-slate-500/10',
    hex: '#64748b',
  },
  maintenance: {
    label: 'MAINT / LOTO',
    textClass: 'text-sky-600 dark:text-sky-400',
    borderClass: 'border-sky-500/30',
    bgClass: 'bg-sky-500/10',
    hex: '#0284c7',
  },
};

export const PRIORITY_CONFIG: Record<
  AlarmPriority,
  { label: string; textClass: string; bgClass: string; borderClass: string }
> = {
  critical: {
    label: 'CRITICAL',
    textClass: 'text-red-600 dark:text-red-400',
    bgClass: 'bg-red-500/10',
    borderClass: 'border-red-500/40',
  },
  high: {
    label: 'HIGH',
    textClass: 'text-amber-600 dark:text-amber-400',
    bgClass: 'bg-amber-500/10',
    borderClass: 'border-amber-500/40',
  },
  medium: {
    label: 'MEDIUM',
    textClass: 'text-yellow-600 dark:text-yellow-400',
    bgClass: 'bg-yellow-500/10',
    borderClass: 'border-yellow-500/40',
  },
  low: {
    label: 'LOW',
    textClass: 'text-sky-600 dark:text-sky-400',
    bgClass: 'bg-sky-500/10',
    borderClass: 'border-sky-500/40',
  },
};

export function ScadaStatusTag({ status }: { status: EquipmentStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-mono font-semibold tracking-wide border rounded ${cfg.textClass} ${cfg.borderClass} ${cfg.bgClass} whitespace-nowrap shrink-0`}
    >
      <span
        className="w-1.5 h-1.5 rounded-xs shrink-0"
        style={{ backgroundColor: cfg.hex }}
        aria-hidden="true"
      />
      {cfg.label}
    </span>
  );
}

export function ScadaPanel({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131b2b]">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function KpiTile({
  label,
  value,
  unit,
  subtext,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  unit?: string;
  subtext?: string;
  tone?: 'neutral' | 'running' | 'warning' | 'fault' | 'info';
}) {
  const toneClass =
    tone === 'running'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'warning'
        ? 'text-amber-600 dark:text-amber-400'
        : tone === 'fault'
          ? 'text-red-600 dark:text-red-400'
          : tone === 'info'
            ? 'text-sky-600 dark:text-sky-400'
            : 'text-slate-900 dark:text-slate-100';

  return (
    <div className="bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex flex-col justify-between">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
        {label}
      </span>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className={`text-xl font-mono font-bold tabular-nums tracking-tight ${toneClass}`}>
          {value}
        </span>
        {unit && (
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {unit}
          </span>
        )}
      </div>
      {subtext && (
        <span className="mt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
          {subtext}
        </span>
      )}
    </div>
  );
}
