import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { NavigationModule } from '../../types/simulation';
import { buildDetailedPlantScene } from './twin3d/sceneBuilders';
import { createTwinMaterialLibrary } from './twin3d/texturesAndMaterials';

type CameraPreset =
  | 'overview'
  | 'drone'
  | 'pv_field'
  | 'wind_hydro'
  | 'bess_inverters'
  | 'substation'
  | 'control_room';

type WeatherFxMode = 'auto' | 'clear' | 'sandstorm' | 'rain';

const CAMERA_PRESETS: Record<
  CameraPreset,
  {
    pos: [number, number, number];
    target: [number, number, number];
    labelEn: string;
    labelFr: string;
  }
> = {
  overview: {
    pos: [40, 26, 42],
    target: [2, 1, -4],
    labelEn: 'Site Overview',
    labelFr: 'Vue Globale',
  },
  drone: {
    pos: [-24, 15, 22],
    target: [0, 3, 0],
    labelEn: 'Drone View',
    labelFr: 'Vue Drone',
  },
  pv_field: {
    pos: [-26, 12, 24],
    target: [-13, 1.2, 0],
    labelEn: 'PV Tracker Field',
    labelFr: 'Champ Solaire PV',
  },
  wind_hydro: {
    pos: [-8, 16, -6],
    target: [-9, 7, -29],
    labelEn: 'Wind & Hydro',
    labelFr: 'Éolien & Hydro',
  },
  bess_inverters: {
    pos: [21, 10, 17],
    target: [9, 1.8, 3],
    labelEn: 'Inverters & BESS',
    labelFr: 'Onduleurs & BESS',
  },
  substation: {
    pos: [32, 11.5, -15],
    target: [20.5, 2.8, -5.5],
    labelEn: 'HV Substation',
    labelFr: 'Poste HTB',
  },
  control_room: {
    pos: [-13, 8, 31],
    target: [-5, 2, 19],
    labelEn: 'SCADA Building',
    labelFr: 'Bâtiment SCADA',
  },
};

const _vec3A = new THREE.Vector3();
const _dronePos = new THREE.Vector3();
const _droneAhead = new THREE.Vector3();
const _droneCamGoal = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _daySky = new THREE.Color(0x1e3a5f);
const _duskSky = new THREE.Color(0x3b2844);
const _nightSky = new THREE.Color(0x090f1c);
const _sandSky = new THREE.Color(0x6b4c2a);
const _rainSky = new THREE.Color(0x1e293b);
const _dummy = new THREE.Object3D();

export const DigitalTwin3DModule: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [showEnergyFlow, setShowEnergyFlow] = useState(true);
  const [thermalHeatmap, setThermalHeatmap] = useState(true);
  const [weatherFx, setWeatherFx] = useState<WeatherFxMode>('auto');
  const [droneFollowActive, setDroneFollowActive] = useState(false);
  const [inspectedZone, setInspectedZone] = useState<{
    zoneId: NavigationModule;
    label: string;
  } | null>(null);

  const language = useSimulationStore((s) => s.language);
  const weather = useSimulationStore((s) => s.weather);
  const pvField = useSimulationStore((s) => s.pvField);
  const kpis = useSimulationStore((s) => s.kpis);
  const bess = useSimulationStore((s) => s.bess);
  const inverters = useSimulationStore((s) => s.inverters);
  const transformers = useSimulationStore((s) => s.transformers);
  const generators = useSimulationStore((s) => s.generators);
  const grid = useSimulationStore((s) => s.grid);
  const setActiveModule = useSimulationStore((s) => s.setActiveModule);

  const mainTx = transformers[2] ?? transformers[0];

  const liveRef = useRef({
    language,
    weather,
    pvField,
    kpis,
    bess,
    inverters,
    transformers,
    generators,
    grid,
    preset,
    showEnergyFlow,
    thermalHeatmap,
    weatherFx,
    droneFollowActive,
  });
  liveRef.current = {
    language,
    weather,
    pvField,
    kpis,
    bess,
    inverters,
    transformers,
    generators,
    grid,
    preset,
    showEnergyFlow,
    thermalHeatmap,
    weatherFx,
    droneFollowActive,
  };

  const cameraTargetGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
  });

  const handleSelectPreset = (p: CameraPreset) => {
    setPreset(p);
    if (p === 'drone') {
      setDroneFollowActive(true);
      cameraTargetGoalRef.current.active = false;
    } else {
      setDroneFollowActive(false);
      cameraTargetGoalRef.current = {
        active: true,
        pos: new THREE.Vector3(...CAMERA_PRESETS[p].pos),
        target: new THREE.Vector3(...CAMERA_PRESETS[p].target),
      };
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.0085);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 320);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 6;
    controls.maxDistance = 120;
    controls.target.set(...CAMERA_PRESETS.overview.target);

    controls.addEventListener('start', () => {
      cameraTargetGoalRef.current.active = false;
      if (liveRef.current.droneFollowActive) {
        setDroneFollowActive(false);
      }
    });

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.78);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
    sunLight.position.set(22, 34, 16);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.left = -45;
    sunLight.shadow.camera.right = 45;
    sunLight.shadow.camera.top = 45;
    sunLight.shadow.camera.bottom = -45;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    rimLight.position.set(-28, 16, -24);
    scene.add(rimLight);

    const sunDiscGeo = new THREE.SphereGeometry(2.2, 16, 16);
    const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const sunDisc = new THREE.Mesh(sunDiscGeo, sunDiscMat);
    scene.add(sunDisc);

    const mats = createTwinMaterialLibrary(renderer, isSoftwareGl);
    const handles = buildDetailedPlantScene(scene, mats, isSoftwareGl);

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        handles.selectableZones.map((z) => z.mesh),
        true
      );
      if (hits.length > 0) {
        const zoneId = hits[0].object.userData.zoneId as NavigationModule | undefined;
        const zone = handles.selectableZones.find((z) => z.zoneId === zoneId);
        if (zone) {
          const lang = liveRef.current.language;
          setInspectedZone({
            zoneId: zone.zoneId as NavigationModule,
            label: lang === 'fr' ? zone.labelFr : zone.labelEn,
          });
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let pulseClock = 0;
    let droneProgress = 0;
    let currentTrackerTiltRad = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.1, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const {
        weather: w,
        pvField: pv,
        bess: b,
        inverters: invs,
        transformers: txs,
        generators: gens,
        grid: g,
        showEnergyFlow: showFlow,
        thermalHeatmap: heatmapOn,
        weatherFx: fxMode,
        droneFollowActive: droneFollow,
      } = liveRef.current;

      // Resolve effective active weather effect
      const activeFx: 'clear' | 'sandstorm' | 'rain' =
        fxMode !== 'auto'
          ? fxMode
          : w.cloudCoverPct >= 65 && w.humidityPct >= 65
            ? 'rain'
            : w.windSpeedMs >= 10 && w.humidityPct < 55
              ? 'sandstorm'
              : 'clear';

      // 1. Dynamic Sun Disc, Atmospheric Sky & Weather Fog
      const elevRad = THREE.MathUtils.degToRad(Math.max(4, w.solarElevationDeg));
      const azRad = THREE.MathUtils.degToRad(w.solarAzimuthDeg - 180);
      const sunDist = 75;
      const sx = Math.sin(azRad) * Math.cos(elevRad) * sunDist;
      const sy = Math.sin(elevRad) * sunDist;
      const sz = Math.cos(azRad) * Math.cos(elevRad) * sunDist;
      sunLight.position.set(sx * 0.6, sy * 0.6, sz * 0.6);
      sunDisc.position.set(sx, sy, sz);

      const isDay = w.solarElevationDeg > 0;
      sunDisc.visible = isDay && activeFx === 'clear';
      const weatherDim = activeFx === 'rain' ? 0.55 : activeFx === 'sandstorm' ? 0.65 : 1.0;
      sunLight.intensity = (isDay ? 0.65 + (w.ghiWm2 / 1000) * 2.0 : 0.16) * weatherDim;
      hemiLight.intensity = isDay ? 0.5 + (w.ghiWm2 / 1000) * 0.45 : 0.24;

      if (w.solarElevationDeg > 16) {
        _skyColor.copy(_daySky);
      } else if (w.solarElevationDeg > 0) {
        _skyColor.copy(_duskSky).lerp(_daySky, w.solarElevationDeg / 16);
      } else {
        _skyColor.copy(_nightSky);
      }
      if (activeFx === 'sandstorm') _skyColor.lerp(_sandSky, 0.72);
      else if (activeFx === 'rain') _skyColor.lerp(_rainSky, 0.7);

      (scene.background as THREE.Color).copy(_skyColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_skyColor);
        const targetDensity =
          activeFx === 'sandstorm' ? 0.0175 : activeFx === 'rain' ? 0.0125 : 0.0085;
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, targetDensity, 2.5, dt);
      }

      const lampIntensity = w.solarElevationDeg < 5 || activeFx !== 'clear' ? 1.45 : 0.15;
      handles.streetLampHeads.forEach((m) => {
        m.emissiveIntensity = lampIntensity;
      });

      // 2. Smooth Astronomical Solar Tracker Rotation based on Sun Elevation & Azimuth
      let targetTiltRad = 0;
      if (pv.mountingType === 'tracker') {
        if (w.solarElevationDeg > 0.5) {
          const elevActualRad = THREE.MathUtils.degToRad(Math.max(5, w.solarElevationDeg));
          const azOffsetRad = THREE.MathUtils.degToRad(w.solarAzimuthDeg - 180);
          const astroTilt = Math.atan2(
            Math.cos(elevActualRad) * Math.sin(azOffsetRad),
            Math.sin(elevActualRad)
          );
          targetTiltRad = THREE.MathUtils.clamp(astroTilt, -0.96, 0.96); // +/- 55 deg
        } else {
          // Nighttime wind-stow safety position (5 deg horizontal)
          targetTiltRad = 0.08;
        }
      } else {
        targetTiltRad = THREE.MathUtils.degToRad(pv.fixedTiltDeg);
      }

      currentTrackerTiltRad = THREE.MathUtils.damp(currentTrackerTiltRad, targetTiltRad, 3.2, dt);

      handles.tableCoords.forEach(([x, z], idx) => {
        _dummy.position.set(x, 1.54, z);
        if (pv.mountingType === 'tracker') {
          _dummy.rotation.set(0, 0, -currentTrackerTiltRad);
        } else {
          _dummy.rotation.set(currentTrackerTiltRad * 0.55, 0, 0);
        }
        _dummy.updateMatrix();
        handles.panelInstanced.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(x, 1.48, z);
        _dummy.updateMatrix();
        handles.torqueTubeInstanced.setMatrixAt(idx, _dummy.matrix);
        handles.actuatorInstanced.setMatrixAt(idx, _dummy.matrix);
      });
      handles.panelInstanced.instanceMatrix.needsUpdate = true;
      handles.torqueTubeInstanced.instanceMatrix.needsUpdate = true;
      handles.actuatorInstanced.instanceMatrix.needsUpdate = true;

      // 3. Weather Particle Physics (Rain or Sandstorm)
      const wp = handles.weatherParticles;
      wp.rainLines.visible = activeFx === 'rain';
      wp.dustPoints.visible = activeFx === 'sandstorm';
      const windDrift = Math.max(4, w.windSpeedMs);

      if (activeFx === 'rain') {
        const pos = wp.rainPositions;
        const attr = wp.rainLines.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < wp.rainCount; i++) {
          const idx = i * 6;
          pos[idx] -= windDrift * 0.42 * dt;
          pos[idx + 1] -= 34.0 * dt;
          if (pos[idx + 1] < 0.2) {
            pos[idx] = (Math.random() - 0.5) * 90;
            pos[idx + 1] = 28 + Math.random() * 8;
            pos[idx + 2] = (Math.random() - 0.5) * 70;
          }
          if (pos[idx] < -48) pos[idx] += 96;
          pos[idx + 3] = pos[idx] - windDrift * 0.04;
          pos[idx + 4] = pos[idx + 1] - 1.15;
          pos[idx + 5] = pos[idx + 2];
        }
        attr.needsUpdate = true;
      } else if (activeFx === 'sandstorm') {
        const pos = wp.dustPositions;
        const seeds = wp.dustSeeds;
        const attr = wp.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < wp.dustCount; i++) {
          const idx = i * 3;
          pos[idx] += (windDrift * 1.45 + 6.0) * dt;
          pos[idx + 1] += Math.sin(elapsed * 2.2 + seeds[i]) * 0.85 * dt;
          pos[idx + 2] += Math.cos(elapsed * 1.6 + seeds[i]) * 2.4 * dt;
          if (pos[idx] > 48) pos[idx] = -48;
          if (pos[idx + 1] < 0.35) pos[idx + 1] = 1.5;
          if (pos[idx + 1] > 15) pos[idx + 1] = 3.0;
        }
        attr.needsUpdate = true;
      }

      // 4. Substation Transformer Thermal Glow Heatmap & Cooling Fans
      const txRef = txs[2] ?? txs[0];
      const txTemp = txRef ? txRef.temperatureC : 58;
      const txLoad = txRef ? txRef.loadingPct : 65;
      mats.thermalTxMat.uniforms.uTempC.value = THREE.MathUtils.damp(
        mats.thermalTxMat.uniforms.uTempC.value,
        txTemp,
        4.0,
        dt
      );
      mats.thermalTxMat.uniforms.uLoadingPct.value = txLoad;
      mats.thermalTxMat.uniforms.uTime.value = elapsed;
      mats.thermalTxMat.uniforms.uShowHeatmap.value = THREE.MathUtils.damp(
        mats.thermalTxMat.uniforms.uShowHeatmap.value,
        heatmapOn ? 1.0 : 0.0,
        5.0,
        dt
      );

      const heatNorm = THREE.MathUtils.clamp((txTemp - 30) / 80, 0.05, 1.0);
      handles.txThermalLight.intensity = heatmapOn ? 1.2 + heatNorm * 3.8 : txTemp > 85 ? 1.4 : 0;
      handles.txThermalLight.color.setHSL(0.08 - heatNorm * 0.07, 0.95, 0.55);
      handles.txThermalGlowMesh.visible = heatmapOn || txTemp > 85;
      handles.txThermalGlowMat.opacity = heatmapOn ? 0.08 + heatNorm * 0.16 : 0.08;
      handles.txThermalGlowMat.color.copy(handles.txThermalLight.color);

      const txFanSpeed = txTemp > 50 || txLoad > 55 ? 4.5 + heatNorm * 9.0 : 0;
      handles.txCoolingFans.forEach((fan) => {
        if (txFanSpeed > 0) fan.rotation.x += dt * txFanSpeed;
      });

      // 5. Wind Turbine Rotor & Aviation Beacon
      const windGen = gens.find((x) => x.technology === 'wind');
      const windActive = windGen ? windGen.enabled && windGen.breakerClosed && !windGen.faulted : true;
      const rotorRadPerSec = windActive && w.windSpeedMs >= 3 ? Math.min(2.6, w.windSpeedMs * 0.16) : 0;
      handles.windRotorGroup.rotation.z -= rotorRadPerSec * dt;
      handles.windBeaconMat.emissiveIntensity = 0.6 + 0.6 * Math.sin(elapsed * 2.5);

      // 6. Inverter Cooling Fans & Status LEDs
      handles.inverterFans.forEach((fan, idx) => {
        const inv = invs[idx];
        const spinning = inv ? inv.status === 'running' || inv.coolingActive : true;
        if (spinning) fan.rotation.x += dt * 7.5;
      });
      handles.inverterLeds.forEach((ledMat, idx) => {
        const inv = invs[idx];
        const col =
          !inv || inv.status === 'stopped'
            ? 0x64748b
            : inv.status === 'fault'
              ? 0xef4444
              : inv.status === 'warning'
                ? 0xf59e0b
                : 0x22c55e;
        ledMat.color.setHex(col);
        ledMat.emissive.setHex(col);
      });

      // 7. BESS 3D SOC Bar
      const socFraction = THREE.MathUtils.clamp(b.socPct / 100, 0.04, 1);
      handles.bessSocBarMesh.scale.x = socFraction;
      handles.bessSocBarMesh.position.x = 10.2 - (1 - socFraction) * 1.5;
      const socHex = b.socPct < 20 ? 0xef4444 : b.socPct < 40 ? 0xf59e0b : 0x22c55e;
      handles.bessSocBarMat.color.setHex(socHex);
      handles.bessSocBarMat.emissive.setHex(socHex);

      // 8. Animated Energy Pulses along HV Overhead Conductors
      const flowSpeed = g.connected && showFlow ? 0.32 + Math.min(0.6, Math.abs(g.activePowerMw) * 0.02) : 0;
      const reverseDir = g.activePowerMw < 0 ? -1 : 1;
      pulseClock = (pulseClock + dt * flowSpeed * reverseDir + 1) % 1;
      handles.energyPulses.forEach((p) => {
        p.mesh.visible = showFlow && g.connected && !g.gridFaultActive;
        if (p.mesh.visible) {
          const tParam = (pulseClock + p.phaseOffset) % 1;
          p.curve.getPointAt(tParam, _vec3A);
          p.mesh.position.copy(_vec3A);
        }
      });

      // 9. Autonomous Inspection Drone Flight + Chase Drone View Camera
      droneProgress = (droneProgress + dt * 0.032) % 1;
      handles.drone.flightCurve.getPointAt(droneProgress, _dronePos);
      handles.drone.flightCurve.getPointAt((droneProgress + 0.015) % 1, _droneAhead);
      handles.drone.group.position.copy(_dronePos);
      handles.drone.group.lookAt(_droneAhead);
      handles.drone.rotors.forEach((r, rIdx) => {
        r.rotation.y += dt * (rIdx % 2 === 0 ? 28 : -28);
      });

      if (droneFollow) {
        // Chase position slightly behind and above the flying drone, gazing toward facility core
        _vec3A.subVectors(_dronePos, _droneAhead).normalize();
        _droneCamGoal.copy(_dronePos).addScaledVector(_vec3A, 7.5);
        _droneCamGoal.y += 2.6;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _droneCamGoal.x, 3.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _droneCamGoal.y, 3.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _droneCamGoal.z, 3.2, dt);

        // Look midway between ahead path and site center for sweeping aerial cinematography
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _droneAhead.x * 0.45, 3.0, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, 2.2, 3.0, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _droneAhead.z * 0.45, 3.0, dt);
      } else if (cameraTargetGoalRef.current.active) {
        const goal = cameraTargetGoalRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 4.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 4.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 4.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 4.5, dt);

        if (camera.position.distanceTo(goal.pos) < 0.08) {
          goal.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envTexture.dispose();
      sunDiscGeo.dispose();
      sunDiscMat.dispose();
      handles.disposables.forEach((d) => d.dispose());
      mats.disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const computedTiltDeg =
    pvField.mountingType === 'tracker'
      ? weather.solarElevationDeg > 0.5
        ? THREE.MathUtils.radToDeg(
            THREE.MathUtils.clamp(
              Math.atan2(
                Math.cos(THREE.MathUtils.degToRad(Math.max(5, weather.solarElevationDeg))) *
                  Math.sin(THREE.MathUtils.degToRad(weather.solarAzimuthDeg - 180)),
                Math.sin(THREE.MathUtils.degToRad(Math.max(5, weather.solarElevationDeg)))
              ),
              -0.96,
              0.96
            )
          )
        : 4.6
      : pvField.fixedTiltDeg;

  return (
    <div className="relative w-full h-[calc(100vh-140px)] min-h-[540px] rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#0b1220]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Minimal Spec & Thermal Readout (solid rgba, zero backdrop-filter) */}
      <div
        className="absolute top-4 left-4 z-10 px-3.5 py-2.5 rounded border border-slate-700/80 text-xs text-slate-100 space-y-1 pointer-events-none"
        style={{ backgroundColor: 'rgba(11, 18, 32, 0.90)' }}
      >
        <div className="font-semibold">
          {language === 'fr' ? 'Jumeau Numérique 3D — Centrale & Réseau HTB' : '3D SmartGrid & Solar Plant Digital Twin'}
        </div>
        <div className="font-mono text-[11px] text-slate-300 tabular-nums">
          Fleet: {kpis.totalFleetGenerationMw.toFixed(1)} MW · Sun Elev: {weather.solarElevationDeg.toFixed(1)}° · Tracker Tilt: {computedTiltDeg.toFixed(1)}°
        </div>
        <div className="font-mono text-[11px] text-slate-300 tabular-nums">
          TX-HV-01: {mainTx ? `${mainTx.temperatureC.toFixed(1)} °C (${mainTx.loadingPct.toFixed(0)}%)` : '--'} · BESS: {bess.socPct.toFixed(1)}% · Grid: {grid.connected ? `${grid.frequencyHz.toFixed(2)} Hz` : 'ISLAND'}
        </div>
        {thermalHeatmap && (
          <div className="pt-1 flex items-center gap-2 font-mono text-[10px] text-slate-300">
            <span>30°C</span>
            <div
              className="h-2 w-28 rounded-sm"
              style={{
                background: 'linear-gradient(90deg, #10155c 0%, #8c148f 30%, #eb4014 60%, #ffc71f 85%, #fffad9 100%)',
              }}
            />
            <span>115°C FLIR</span>
          </div>
        )}
        {droneFollowActive && (
          <div className="pt-0.5 text-[11px] text-sky-400 font-mono">
            {language === 'fr' ? 'Patrouille Drone Active (Glisser pour libérer)' : 'Drone Patrol Chase Active (Drag canvas to orbit)'}
          </div>
        )}
        {inspectedZone && (
          <div className="pt-0.5 text-[11px] text-amber-400 font-medium">
            {language === 'fr' ? 'Sélection :' : 'Selected:'} {inspectedZone.label}
          </div>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className="absolute left-1/2 z-10 transition-transform duration-200"
        style={{
          bottom: '16px',
          transform: hudCollapsed ? 'translate(-50%, calc(100% - 28px))' : 'translate(-50%, 0)',
          maxWidth: 'min(960px, 95vw)',
        }}
      >
        <div className="flex justify-center">
          <button
            onClick={() => setHudCollapsed((c) => !c)}
            className="px-3 py-1 text-[11px] font-mono text-slate-200 rounded-t border border-b-0 border-slate-700"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.94)' }}
          >
            {hudCollapsed
              ? language === 'fr'
                ? 'Afficher Contrôles 3D'
                : 'Show 3D Controls'
              : language === 'fr'
                ? 'Masquer Contrôles'
                : 'Hide Controls'}
          </button>
        </div>

        <div
          className="px-3.5 py-2.5 rounded-lg border border-slate-700 space-y-2"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.95)' }}
        >
          {/* Camera & Drone Presets Row */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => {
              const isDroneActive = key === 'drone' && droneFollowActive;
              const isSelected = key === 'drone' ? isDroneActive : preset === key && !droneFollowActive;
              return (
                <button
                  key={key}
                  onClick={() => handleSelectPreset(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                      : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {language === 'fr' ? CAMERA_PRESETS[key].labelFr : CAMERA_PRESETS[key].labelEn}
                </button>
              );
            })}
          </div>

          {/* Environment, Thermal Heatmap, Flow & Module Inspector Row */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-slate-800">
            <span className="text-[11px] font-mono text-slate-400 mr-1">
              {language === 'fr' ? 'Météo 3D:' : 'Weather FX:'}
            </span>
            {(['auto', 'clear', 'sandstorm', 'rain'] as WeatherFxMode[]).map((fx) => (
              <button
                key={fx}
                onClick={() => setWeatherFx(fx)}
                className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors uppercase ${
                  weatherFx === fx
                    ? 'bg-sky-600 text-white border-sky-600 font-semibold'
                    : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {fx === 'auto'
                  ? 'AUTO'
                  : fx === 'clear'
                    ? language === 'fr'
                      ? 'CLAIR'
                      : 'CLEAR'
                    : fx === 'sandstorm'
                      ? language === 'fr'
                        ? 'SABLE'
                        : 'SANDSTORM'
                      : language === 'fr'
                        ? 'PLUIE'
                        : 'RAIN'}
              </button>
            ))}

            <button
              onClick={() => setThermalHeatmap((v) => !v)}
              className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors whitespace-nowrap ${
                thermalHeatmap
                  ? 'bg-orange-600 text-white border-orange-500 font-semibold'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {language === 'fr'
                ? thermalHeatmap
                  ? 'Thermographie TX: ON'
                  : 'Thermographie TX: OFF'
                : thermalHeatmap
                  ? 'TX Thermal: ON'
                  : 'TX Thermal: OFF'}
            </button>

            <button
              onClick={() => setShowEnergyFlow((v) => !v)}
              className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors whitespace-nowrap ${
                showEnergyFlow
                  ? 'bg-emerald-600 text-white border-emerald-500 font-semibold'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {language === 'fr'
                ? showEnergyFlow
                  ? 'Flux HTB: ON'
                  : 'Flux HTB: OFF'
                : showEnergyFlow
                  ? 'HV Flow: ON'
                  : 'HV Flow: OFF'}
            </button>

            {inspectedZone && (
              <button
                onClick={() => setActiveModule(inspectedZone.zoneId)}
                className="px-2.5 py-1 text-[11px] font-semibold rounded bg-amber-500 text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              >
                {language === 'fr' ? 'Ouvrir Module' : 'Inspect Module'} →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
