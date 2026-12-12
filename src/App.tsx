import React, { useEffect } from 'react';
import {
  Activity,
  Award,
  BatteryCharging,
  Bell,
  BookOpen,
  Box,
  Cpu,
  FileBarChart,
  FlaskConical,
  Gauge,
  GitBranch,
  LayoutDashboard,
  Moon,
  Pause,
  Play,
  Power,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Sliders,
  Sun,
  Users,
  Zap,
} from 'lucide-react';
import { formatSimTime } from './engine/physics';
import { OPERATING_SCENARIOS } from './engine/scenarios';
import { getTranslation } from './i18n/translations';
import { useSimulationStore } from './store/useSimulationStore';
import type { NavigationModule, OperatingMode, UserExperienceMode } from './types/simulation';
import { SingleLineDiagram } from './components/diagrams/SingleLineDiagram';
import { AssessmentModule } from './components/education/AssessmentModule';
import { LearningCenterModule } from './components/education/LearningCenterModule';
import { VirtualLabModule } from './components/education/VirtualLabModule';
import { AlarmsEventsModule } from './components/modules/AlarmsEventsModule';
import { DigitalTwin3DModule } from './components/modules/DigitalTwin3DModule';
import { DistributionConsumersModule } from './components/modules/DistributionConsumersModule';
import { EmsSmartGridModule } from './components/modules/EmsSmartGridModule';
import { EngineeringAnalysisModule } from './components/modules/EngineeringAnalysisModule';
import { InvertersBessModule } from './components/modules/InvertersBessModule';
import { MicrogridModule } from './components/modules/MicrogridModule';
import { PowerGenerationModule } from './components/modules/PowerGenerationModule';
import { ProtectionFaultsModule } from './components/modules/ProtectionFaultsModule';
import { PVFieldDCModule } from './components/modules/PVFieldDCModule';
import { ReportsHistoryModule } from './components/modules/ReportsHistoryModule';
import { ScadaDashboardModule } from './components/modules/ScadaDashboardModule';
import { SolarWeatherModule } from './components/modules/SolarWeatherModule';
import { SubstationGridModule } from './components/modules/SubstationGridModule';

interface NavGroup {
  groupEn: string;
  groupFr: string;
  items: {
    id: NavigationModule;
    labelKey: keyof ReturnType<typeof getTranslation>['nav'];
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupEn: 'SCADA & Topology',
    groupFr: 'SCADA & Topologie',
    items: [
      { id: 'scada_dashboard', labelKey: 'scada_dashboard', icon: LayoutDashboard },
      { id: 'single_line_diagram', labelKey: 'single_line_diagram', icon: GitBranch },
      { id: 'scada_alarms', labelKey: 'scada_alarms', icon: Bell },
    ],
  },
  {
    groupEn: 'Grid & Generation',
    groupFr: 'Production & Réseau HT',
    items: [
      { id: 'power_generation', labelKey: 'power_generation', icon: Power },
      { id: 'transmission_network', labelKey: 'transmission_network', icon: Activity },
      { id: 'substations', labelKey: 'substations', icon: Zap },
      { id: 'distribution_consumers', labelKey: 'distribution_consumers', icon: Users },
    ],
  },
  {
    groupEn: 'Smart Grid & Protection',
    groupFr: 'Smart Grid & Protection',
    items: [
      { id: 'ems_smartgrid', labelKey: 'ems_smartgrid', icon: Gauge },
      { id: 'protection_faults', labelKey: 'protection_faults', icon: ShieldAlert },
      { id: 'microgrid', labelKey: 'microgrid', icon: Zap },
    ],
  },
  {
    groupEn: 'Education & Lab',
    groupFr: 'Pédagogie & Labo',
    items: [
      { id: 'learning_center', labelKey: 'learning_center', icon: BookOpen },
      { id: 'virtual_lab', labelKey: 'virtual_lab', icon: FlaskConical },
      { id: 'assessments', labelKey: 'assessments', icon: Award },
    ],
  },
  {
    groupEn: 'Solar PV, BESS & 3D',
    groupFr: 'Solaire PV, BESS & 3D',
    items: [
      { id: 'solar_weather', labelKey: 'solar_weather', icon: Sun },
      { id: 'pv_field', labelKey: 'pv_field', icon: Sliders },
      { id: 'inverters', labelKey: 'inverters', icon: Cpu },
      { id: 'bess', labelKey: 'inverters', icon: BatteryCharging },
      { id: 'engineering_analysis', labelKey: 'engineering_analysis', icon: Sliders },
      { id: 'reports_history', labelKey: 'reports_history', icon: FileBarChart },
      { id: 'digital_twin_3d', labelKey: 'digital_twin_3d', icon: Box },
    ],
  },
];

export default function App() {
  const activeModule = useSimulationStore((s) => s.activeModule);
  const userMode = useSimulationStore((s) => s.userMode);
  const language = useSimulationStore((s) => s.language);
  const theme = useSimulationStore((s) => s.theme);
  const running = useSimulationStore((s) => s.running);
  const emergencyShutdown = useSimulationStore((s) => s.emergencyShutdown);
  const simulationSpeed = useSimulationStore((s) => s.simulationSpeed);
  const operatingMode = useSimulationStore((s) => s.operatingMode);
  const weather = useSimulationStore((s) => s.weather);
  const grid = useSimulationStore((s) => s.grid);
  const kpis = useSimulationStore((s) => s.kpis);
  const alarms = useSimulationStore((s) => s.alarms);
  const activeFaults = useSimulationStore((s) => s.activeFaults);

  const setActiveModule = useSimulationStore((s) => s.setActiveModule);
  const setUserMode = useSimulationStore((s) => s.setUserMode);
  const setLanguage = useSimulationStore((s) => s.setLanguage);
  const toggleTheme = useSimulationStore((s) => s.toggleTheme);
  const toggleRunning = useSimulationStore((s) => s.toggleRunning);
  const stepOnce = useSimulationStore((s) => s.stepOnce);
  const toggleEmergencyShutdown = useSimulationStore((s) => s.toggleEmergencyShutdown);
  const setSimulationSpeed = useSimulationStore((s) => s.setSimulationSpeed);
  const activateScenario = useSimulationStore((s) => s.activateScenario);
  const resetSimulation = useSimulationStore((s) => s.resetSimulation);
  const tick = useSimulationStore((s) => s.tick);

  const t = getTranslation(language);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      tick();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [tick]);

  const activeAlarmCount = alarms.filter((a) => a.active).length;
  const openFaultCount = activeFaults.filter((f) => !f.cleared).length;

  const getItemLabel = (id: NavigationModule, labelKey: keyof typeof t.nav) => {
    if (id === 'bess') {
      return language === 'fr' ? 'Stockage BESS' : 'Battery Storage (BESS)';
    }
    return t.nav[labelKey];
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'scada_dashboard':
        return <ScadaDashboardModule />;
      case 'single_line_diagram':
        return <SingleLineDiagram />;
      case 'power_generation':
        return <PowerGenerationModule />;
      case 'transmission_network':
      case 'grid_transmission':
        return <SubstationGridModule focus="grid" />;
      case 'substations':
        return <SubstationGridModule focus="substations" />;
      case 'distribution_consumers':
        return <DistributionConsumersModule />;
      case 'ems_smartgrid':
        return <EmsSmartGridModule />;
      case 'protection_faults':
        return <ProtectionFaultsModule />;
      case 'microgrid':
        return <MicrogridModule />;
      case 'learning_center':
        return <LearningCenterModule />;
      case 'virtual_lab':
        return <VirtualLabModule />;
      case 'assessments':
        return <AssessmentModule />;
      case 'solar_weather':
        return <SolarWeatherModule />;
      case 'pv_field':
      case 'dc_system':
        return <PVFieldDCModule />;
      case 'inverters':
        return <InvertersBessModule focus="inverters" />;
      case 'bess':
        return <InvertersBessModule focus="bess" />;
      case 'scada_alarms':
        return <AlarmsEventsModule />;
      case 'engineering_analysis':
        return <EngineeringAnalysisModule />;
      case 'reports_history':
        return <ReportsHistoryModule />;
      case 'digital_twin_3d':
        return <DigitalTwin3DModule />;
      default:
        return <ScadaDashboardModule />;
    }
  };

  const allItems = NAV_GROUPS.flatMap((g) => g.items);
  const currentNavItem = allItems.find((i) => i.id === activeModule);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      {/* Left Industrial SCADA Sidebar */}
      <aside className="w-64 shrink-0 hidden lg:flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d131f]">
        <div className="h-14 px-4 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
              <rect x="2" y="2" width="24" height="24" rx="4" fill="#f59e0b" fillOpacity="0.16" stroke="#f59e0b" strokeWidth="1.6" />
              <path d="M15 5L8 15h5l-1 8 8-10h-5l0-8z" fill="#f59e0b" />
            </svg>
            <div className="min-w-0">
              <div className="font-display font-bold text-xs tracking-tight truncate">
                {t.appTitle}
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                SCADA · EMS · EDU LAB
              </div>
            </div>
          </div>
        </div>

        {/* 3 User Modes Switcher */}
        <div className="p-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-1">
            {language === 'fr' ? 'Profil Poste' : 'Workspace Mode'}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['operator', 'engineering', 'student'] as UserExperienceMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setUserMode(mode)}
                className={`px-1.5 py-1 rounded text-[11px] font-semibold transition-colors capitalize ${
                  userMode === mode
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-[#131b2b] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {mode === 'operator'
                  ? language === 'fr'
                    ? 'Opérat.'
                    : 'Oper.'
                  : mode === 'engineering'
                    ? language === 'fr'
                      ? 'Ingén.'
                      : 'Eng.'
                    : language === 'fr'
                      ? 'Étud.'
                      : 'Stud.'}
              </button>
            ))}
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto p-2.5 space-y-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.groupEn}>
              <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {language === 'fr' ? group.groupFr : group.groupEn}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveModule(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-xs font-medium transition-colors text-left ${
                        active
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 truncate">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{getItemLabel(item.id, item.labelKey)}</span>
                      </span>
                      {item.id === 'scada_alarms' && activeAlarmCount > 0 && (
                        <span className="font-mono text-[11px] font-bold text-red-500 tabular-nums">
                          {activeAlarmCount}
                        </span>
                      )}
                      {item.id === 'protection_faults' && openFaultCount > 0 && (
                        <span className="font-mono text-[11px] font-bold text-red-500 tabular-nums">
                          {openFaultCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Live Grid Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400 space-y-1 tabular-nums">
          <div className="flex justify-between">
            <span>{language === 'fr' ? 'Fréquence' : 'Frequency'}</span>
            <span className={grid.connected ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-amber-500 font-semibold'}>
              {grid.connected ? `${grid.frequencyHz.toFixed(2)} Hz` : 'ISLAND'}
            </span>
          </div>
          <div className="flex justify-between">
            <span>{language === 'fr' ? 'Prod. Totale' : 'Fleet Gen'}</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              {kpis.totalFleetGenerationMw.toFixed(2)} MW
            </span>
          </div>
          <div className="flex justify-between">
            <span>{language === 'fr' ? 'Charge Totale' : 'Grid Load'}</span>
            <span>{kpis.totalSuppliedLoadMw.toFixed(2)} MW</span>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top SCADA Control Ribbon */}
        <header className="h-14 px-3 lg:px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d131f] flex items-center justify-between gap-3 shrink-0">
          {/* Mobile Module Selector + Desktop Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <select
              aria-label="Select Module"
              value={activeModule}
              onChange={(e) => setActiveModule(e.target.value as NavigationModule)}
              className="lg:hidden px-2 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 max-w-[180px]"
            >
              {allItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {getItemLabel(item.id, item.labelKey)}
                </option>
              ))}
            </select>

            <div className="hidden lg:flex items-center gap-2 text-xs min-w-0">
              <span className="font-mono uppercase text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {t.modes[userMode]}
              </span>
              <span className="text-slate-400" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNavItem ? getItemLabel(currentNavItem.id, currentNavItem.labelKey) : t.appTitle}
              </span>
            </div>
          </div>

          {/* Simulation Transport, Language, Scenario, ESD & Theme Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">SIM</span>
              <span className="font-semibold">{formatSimTime(weather.timeOfDayHours)}</span>
            </div>

            <select
              aria-label={t.controls.scenario}
              value={operatingMode}
              onChange={(e) => activateScenario(e.target.value as OperatingMode)}
              className="hidden xl:block px-2 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100"
            >
              {OPERATING_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {language === 'fr' ? sc.labelFr : sc.label}
                </option>
              ))}
            </select>

            <select
              aria-label={t.controls.speed}
              value={simulationSpeed}
              onChange={(e) =>
                setSimulationSpeed(Number(e.target.value) as 1 | 5 | 15 | 60 | 300)
              }
              className="hidden md:block px-2 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <option value={1}>1s/s</option>
              <option value={5}>5s/s</option>
              <option value={15}>15s/s</option>
              <option value={60}>1m/s</option>
              <option value={300}>5m/s</option>
            </select>

            <button
              onClick={toggleRunning}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                running
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{running ? t.controls.running : t.controls.paused}</span>
            </button>

            <button
              onClick={stepOnce}
              title={language === 'fr' ? 'Avancer de 5 minutes (pas à pas)' : 'Advance 5 minutes (Step-by-Step)'}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.controls.step}</span>
            </button>

            <button
              onClick={toggleEmergencyShutdown}
              title={language === 'fr' ? 'Arrêt d’Urgence Général (ESD)' : 'Emergency Shutdown (ESD)'}
              className={`px-2 py-1.5 text-xs font-mono font-bold rounded border transition-colors ${
                emergencyShutdown
                  ? 'bg-red-600 text-white border-red-600'
                  : 'border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10'
              }`}
            >
              ESD
            </button>

            {/* EN / FR Switcher */}
            <div className="inline-flex rounded border border-slate-300 dark:border-slate-700 overflow-hidden text-[11px] font-mono">
              <button
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 font-bold ${
                  language === 'en'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                }`}
              >
                EN
              </button>
              <button
                onClick={() => setLanguage('fr')}
                className={`px-2 py-1 font-bold ${
                  language === 'fr'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                }`}
              >
                FR
              </button>
            </div>

            <button
              onClick={resetSimulation}
              title={t.controls.reset}
              className="p-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={toggleTheme}
              title={theme === 'dark' ? t.controls.themeLight : t.controls.themeDark}
              className="p-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {renderModule()}
        </main>
      </div>
    </div>
  );
}
