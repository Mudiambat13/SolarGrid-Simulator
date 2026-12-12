import React from 'react';
import { formatSimTime } from '../../engine/physics';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel } from '../ui/ScadaPrimitives';

export const SolarWeatherModule: React.FC = () => {
  const weather = useSimulationStore((s) => s.weather);
  const updateWeather = useSimulationStore((s) => s.updateWeather);

  const isDay = weather.solarElevationDeg > 0;
  // Map time 6:00 -> 18:00 along sun arc (x from 40 to 460)
  const sunProgress = Math.max(0, Math.min(1, (weather.timeOfDayHours - 5.5) / 13));
  const arcX = 40 + sunProgress * 420;
  const arcY = 185 - Math.sin(sunProgress * Math.PI) * 135;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiTile label="Global Horizontal (GHI)" value={weather.ghiWm2.toFixed(0)} unit="W/m²" tone="warning" />
        <KpiTile label="Direct Normal (DNI)" value={weather.dniWm2.toFixed(0)} unit="W/m²" />
        <KpiTile label="Diffuse Horizontal (DHI)" value={weather.dhiWm2.toFixed(0)} unit="W/m²" />
        <KpiTile label="Plane of Array (POA)" value={weather.poaWm2.toFixed(0)} unit="W/m²" tone="running" />
        <KpiTile
          label="Solar Geometry"
          value={`${weather.solarElevationDeg.toFixed(1)}°`}
          unit={`Az ${weather.solarAzimuthDeg.toFixed(0)}°`}
          subtext={isDay ? 'Daylight window' : 'Night / Sub-horizon'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Animated Solar Trajectory & Day/Night Sky SVG */}
        <ScadaPanel
          title="Solar Trajectory & Diurnal Sky Cycle"
          subtitle={`Local Solar Time: ${formatSimTime(weather.timeOfDayHours)} · Latitude ${weather.latitudeDeg}°N · Day ${weather.dayOfYear}`}
          className="lg:col-span-7"
        >
          <div className="w-full h-64 rounded border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950 relative">
            <svg viewBox="0 0 500 230" className="w-full h-full">
              <defs>
                <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={isDay ? (weather.cloudCoverPct > 60 ? '#334155' : '#0c4a6e') : '#020617'}
                  />
                  <stop
                    offset="100%"
                    stopColor={isDay ? (weather.cloudCoverPct > 60 ? '#1e293b' : '#0f172a') : '#090d16'}
                  />
                </linearGradient>
              </defs>

              <rect x="0" y="0" width="500" height="230" fill="url(#skyGrad)" />

              {/* Horizon ground */}
              <rect x="0" y="185" width="500" height="45" fill="#0b1120" />
              <line x1="0" y1="185" x2="500" y2="185" stroke="#334155" strokeWidth="1.5" />

              {/* Ecliptic path */}
              <path
                d="M 40 185 Q 250 -80 460 185"
                fill="none"
                stroke="#475569"
                strokeDasharray="4 4"
                strokeWidth="1.2"
              />

              {/* Cloud Layer visualization */}
              {weather.cloudCoverPct > 15 && (
                <g opacity={Math.min(0.85, weather.cloudCoverPct / 100)}>
                  <ellipse cx="145" cy="68" rx="48" ry="14" fill="#94a3b8" />
                  <ellipse cx="320" cy="54" rx="64" ry="16" fill="#94a3b8" />
                  <ellipse cx="235" cy="84" rx="52" ry="13" fill="#64748b" />
                </g>
              )}

              {/* Sun body */}
              {isDay ? (
                <g>
                  <circle cx={arcX} cy={arcY} r="22" fill="#f59e0b" fillOpacity="0.2" />
                  <circle cx={arcX} cy={arcY} r="11" fill="#fbbf24" />
                  <line
                    x1={arcX}
                    y1={arcY}
                    x2="250"
                    y2="185"
                    stroke="#fbbf24"
                    strokeOpacity="0.4"
                    strokeDasharray="3 3"
                  />
                </g>
              ) : (
                <g>
                  <circle cx="410" cy="48" r="10" fill="#cbd5e1" />
                  <circle cx="415" cy="45" r="9" fill="#020617" />
                </g>
              )}

              {/* Ground PV Array silhouette */}
              <g transform="translate(215, 175)">
                <polygon points="0,10 18,0 52,0 34,10" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1" />
                <polygon points="40,10 58,0 92,0 74,10" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1" />
              </g>

              <text x="20" y="206" className="text-[10px] font-mono fill-slate-400">EAST (090°)</text>
              <text x="250" y="206" textAnchor="middle" className="text-[10px] font-mono fill-slate-400">SOUTH (180°)</text>
              <text x="480" y="206" textAnchor="end" className="text-[10px] font-mono fill-slate-400">WEST (270°)</text>
            </svg>
          </div>

          <div className="grid grid-cols-4 gap-3 mt-4 text-xs font-mono tabular-nums">
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <div className="text-slate-500 dark:text-slate-400">Ambient</div>
              <div className="text-sm font-semibold mt-0.5">{weather.ambientTempC.toFixed(1)} °C</div>
            </div>
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <div className="text-slate-500 dark:text-slate-400">Cell / Module</div>
              <div className="text-sm font-semibold mt-0.5">{weather.moduleTempC.toFixed(1)} °C</div>
            </div>
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <div className="text-slate-500 dark:text-slate-400">Wind Speed</div>
              <div className="text-sm font-semibold mt-0.5">{weather.windSpeedMs.toFixed(1)} m/s</div>
            </div>
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b]">
              <div className="text-slate-500 dark:text-slate-400">Rel. Humidity</div>
              <div className="text-sm font-semibold mt-0.5">{weather.humidityPct.toFixed(0)} %</div>
            </div>
          </div>
        </ScadaPanel>

        {/* Manual Meteorological Controls */}
        <ScadaPanel
          title="Meteorological & Time Controls"
          subtitle="Adjust atmospheric parameters & solar clock"
          className="lg:col-span-5"
        >
          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Time of Day (Solar Clock)</span>
                <span className="font-mono tabular-nums">{formatSimTime(weather.timeOfDayHours)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={23.9}
                step={0.1}
                value={weather.timeOfDayHours}
                onChange={(e) => updateWeather({ timeOfDayHours: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Cloud Coverage</span>
                <span className="font-mono tabular-nums">{weather.cloudCoverPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={weather.cloudCoverPct}
                onChange={(e) => updateWeather({ cloudCoverPct: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Ambient Temperature</span>
                <span className="font-mono tabular-nums">{weather.ambientTempC.toFixed(1)} °C</span>
              </div>
              <input
                type="range"
                min={-10}
                max={50}
                step={0.5}
                value={weather.ambientTempC}
                onChange={(e) => updateWeather({ ambientTempC: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Wind Speed (Module Cooling)</span>
                <span className="font-mono tabular-nums">{weather.windSpeedMs.toFixed(1)} m/s</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={0.2}
                value={weather.windSpeedMs}
                onChange={(e) => updateWeather({ windSpeedMs: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Relative Humidity</span>
                <span className="font-mono tabular-nums">{weather.humidityPct.toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={1}
                value={weather.humidityPct}
                onChange={(e) => updateWeather({ humidityPct: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-medium">Manual GHI Irradiance Override</span>
                <input
                  type="checkbox"
                  checked={weather.manualOverride}
                  onChange={(e) => updateWeather({ manualOverride: e.target.checked })}
                  className="accent-amber-500 w-4 h-4"
                />
              </label>

              {weather.manualOverride && (
                <div>
                  <div className="flex justify-between font-medium mb-1">
                    <span>Forced GHI Level</span>
                    <span className="font-mono tabular-nums">{weather.manualGhiWm2} W/m²</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1200}
                    step={10}
                    value={weather.manualGhiWm2}
                    onChange={(e) => updateWeather({ manualGhiWm2: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>
              )}
            </div>
          </div>
        </ScadaPanel>
      </div>
    </div>
  );
};
