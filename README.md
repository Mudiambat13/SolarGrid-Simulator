# SmartGrid & SolarGrid Simulator — SCADA / EMS Power System & Educational Twin

An interactive, deterministic power-system engineering simulator and educational laboratory built with **React, TypeScript, Vite, Tailwind CSS, Zustand, Recharts, and Three.js**.

## Key Capabilities

- **SCADA / EMS Control Room**: Multi-source fleet telemetry, dark control-room theme (plus optional light engineering theme), `Operator | Engineering | Student` workspace modes, **EN / FR** bilingual interface, deterministic `Step +1` (5-min), variable speed (`1s/s` to `5m/s`), 12 operating scenarios, and Emergency Shutdown (`ESD`).
- **Interactive Vector Single-Line Diagram (SLD)**: Zoomable/pannable IEC-style electrical schematic linking Hydro, Thermal, Wind, Solar PV, BESS, step-up transformers, 220/110/66/33 kV transmission lines, substations, external grid tie, and 6 distribution feeders with live flow metrics and clickable inspection.
- **Multi-Source Power Generation**: Hydroelectric, Thermal, Solar PV, Wind, Diesel, and Battery Energy Storage System (BESS) with start/stop, generator breakers, MW/PF setpoints, fuel/water consumption rates, and technology comparison charts.
- **Transmission & Interactive Substations**: 220 kV, 110 kV, 66 kV, and 33 kV lines with 3-phase current, $I^2R$ losses, $\Delta V\%$, breaker-before-disconnector electrical interlocking, CT/VT ratios, busbar couplers, surge arresters, and RTU telemetry state.
- **Energy Management System (EMS) & Distribution**: Merit-order economic dispatch, peak shaving, demand response curtailment, Ring vs. Radial distribution topology switching, and 24-hour generation/demand forecast curves.
- **Protection & Fault Simulation**: 11 deterministic fault types (L-G, L-L, 3Φ short-circuit, transformer/line overloads, under/overvoltage, under/overfrequency, generator failure, RTU telemetry loss) with ANSI relay trips (`50/51`, `51N`, `21`, `27/59`, `81U/O`, `87G`), breaker isolation, and bilingual 6-step engineering explanations.
- **Microgrid & Black Start**: Grid-connected, Islanded, Synchronizing (ANSI 25 Synchrocheck limits), priority load shedding, and a 5-step guided Black Start restoration workflow.
- **Educational Ecosystem**:
  - **6-Level Learning Center**: Fundamentals, Generation, Transmission & Distribution, SCADA & Automation, Protection, and Advanced Smart Grid—each with SVG schematics, interactive live calculation sandboxes, and verified knowledge checks.
  - **Practical Virtual Lab**: Guided challenges & free workbench for building custom circuits, running AC power flow, testing switchgear interlocks, and diagnosing/clearing faults.
  - **Timed Assessment System**: Multi-format exams (MCQ, calculations, fault diagnosis, switching procedures) with 4-pillar scoring breakdown and detailed explanations.
- **Solar PV, BESS, Reports & 3D Plant Twin**: Complete 1500 V DC array model, inverter efficiency/derating curves, BESS thermal/SOC conservation, CSV/PDF reports, and an interactive Three.js 3D site twin.

## Development & Verification

```bash
npm install
npm test
npm run lint
npm run build
```
