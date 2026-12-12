import * as THREE from 'three';
import type { TwinMaterialLibrary } from './texturesAndMaterials';

export interface WeatherParticleHandles {
  rainLines: THREE.LineSegments;
  rainPositions: Float32Array;
  rainCount: number;
  dustPoints: THREE.Points;
  dustPositions: Float32Array;
  dustSeeds: Float32Array;
  dustCount: number;
}

export interface DroneHandles {
  group: THREE.Group;
  rotors: THREE.Group[];
  flightCurve: THREE.CatmullRomCurve3;
}

export interface SceneDynamicHandles {
  tableCoords: Array<[number, number]>;
  panelInstanced: THREE.InstancedMesh;
  torqueTubeInstanced: THREE.InstancedMesh;
  actuatorInstanced: THREE.InstancedMesh;
  windRotorGroup: THREE.Group;
  windBeaconMat: THREE.MeshStandardMaterial;
  inverterFans: THREE.Group[];
  inverterLeds: THREE.MeshStandardMaterial[];
  txCoolingFans: THREE.Group[];
  txThermalLight: THREE.PointLight;
  txThermalGlowMesh: THREE.Mesh;
  txThermalGlowMat: THREE.MeshBasicMaterial;
  bessSocBarMesh: THREE.Mesh;
  bessSocBarMat: THREE.MeshStandardMaterial;
  energyPulses: Array<{
    mesh: THREE.Mesh;
    curve: THREE.CatmullRomCurve3;
    phaseOffset: number;
  }>;
  streetLampHeads: THREE.MeshStandardMaterial[];
  weatherParticles: WeatherParticleHandles;
  drone: DroneHandles;
  selectableZones: Array<{
    mesh: THREE.Object3D;
    zoneId: string;
    labelEn: string;
    labelFr: string;
  }>;
  disposables: Array<{ dispose: () => void }>;
}

function tagSelectable(
  obj: THREE.Object3D,
  zoneId: string,
  labelEn: string,
  labelFr: string,
  list: SceneDynamicHandles['selectableZones']
) {
  obj.userData.zoneId = zoneId;
  obj.layers.enable(1);
  obj.traverse((child) => {
    child.userData.zoneId = zoneId;
    child.layers.enable(1);
  });
  list.push({ mesh: obj, zoneId, labelEn, labelFr });
}

export function buildDetailedPlantScene(
  scene: THREE.Scene,
  mats: TwinMaterialLibrary,
  isSoftwareGl: boolean
): SceneDynamicHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const selectableZones: SceneDynamicHandles['selectableZones'] = [];

  // 1. Extended Ground + Rolling Perimeter Ridge Terrain
  const groundGeo = new THREE.PlaneGeometry(260, 260, 44, 44);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const dist = Math.hypot(x, y);
    if (dist > 44) {
      const hill =
        Math.sin(x * 0.06) * Math.cos(y * 0.05) * 3.8 +
        Math.max(0, (dist - 44) * 0.14);
      posAttr.setZ(i, Math.max(0, hill));
    }
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, mats.groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  disposables.push(groundGeo);

  // 2. Facility Gravel Pad & Asphalt Service Roads
  const gravelPadGeo = new THREE.BoxGeometry(68, 0.14, 42);
  const gravelPad = new THREE.Mesh(gravelPadGeo, mats.gravelMat);
  gravelPad.position.set(2, 0.07, 0);
  gravelPad.receiveShadow = true;
  scene.add(gravelPad);
  disposables.push(gravelPadGeo);

  const mainRoadGeo = new THREE.BoxGeometry(3.4, 0.04, 44);
  const mainRoad = new THREE.Mesh(mainRoadGeo, mats.roadMat);
  mainRoad.position.set(3.2, 0.15, 0);
  mainRoad.receiveShadow = true;
  scene.add(mainRoad);
  disposables.push(mainRoadGeo);

  const crossRoadGeo = new THREE.BoxGeometry(68, 0.04, 3.0);
  const crossRoad = new THREE.Mesh(crossRoadGeo, mats.roadMat);
  crossRoad.position.set(2, 0.15, 16.5);
  crossRoad.receiveShadow = true;
  scene.add(crossRoad);
  disposables.push(crossRoadGeo);

  // 3. Perimeter Security Fence & Gate Posts (Instanced)
  const fencePostPositions: Array<[number, number]> = [];
  for (let x = -32; x <= 36; x += 4) {
    fencePostPositions.push([x, -21]);
    if (x < 0 || x > 6) fencePostPositions.push([x, 21]);
  }
  for (let z = -18; z <= 18; z += 4) {
    fencePostPositions.push([-32, z]);
    fencePostPositions.push([36, z]);
  }
  const fPostGeo = new THREE.CylinderGeometry(0.06, 0.07, 2.2, 6);
  const fPostInst = new THREE.InstancedMesh(fPostGeo, mats.fenceMat, fencePostPositions.length);
  const dummy = new THREE.Object3D();
  fencePostPositions.forEach(([x, z], i) => {
    dummy.position.set(x, 1.1, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    fPostInst.setMatrixAt(i, dummy.matrix);
  });
  fPostInst.computeBoundingSphere();
  scene.add(fPostInst);
  disposables.push(fPostGeo);

  const railGeoNS = new THREE.BoxGeometry(68, 0.06, 0.06);
  const railN = new THREE.Mesh(railGeoNS, mats.fenceMat);
  railN.position.set(2, 2.0, -21);
  scene.add(railN);
  const railGeoEW = new THREE.BoxGeometry(0.06, 0.06, 42);
  const railW = new THREE.Mesh(railGeoEW, mats.fenceMat);
  railW.position.set(-32, 2.0, 0);
  const railE = new THREE.Mesh(railGeoEW, mats.fenceMat);
  railE.position.set(36, 2.0, 0);
  scene.add(railW, railE);
  disposables.push(railGeoNS, railGeoEW);

  // 4. Street Lamp Poles
  const streetLampHeads: THREE.MeshStandardMaterial[] = [];
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 4.5, 8);
  const armGeo = new THREE.BoxGeometry(0.9, 0.06, 0.08);
  const lampHeadGeo = new THREE.BoxGeometry(0.45, 0.1, 0.22);
  [[-12, 14.8], [-2, 14.8], [8, 14.8], [18, 14.8], [5.2, -10], [5.2, 2]].forEach(([lx, lz]) => {
    const grp = new THREE.Group();
    const pole = new THREE.Mesh(poleGeo, mats.galvSteelMat);
    pole.position.y = 2.25;
    grp.add(pole);
    const arm = new THREE.Mesh(armGeo, mats.galvSteelMat);
    arm.position.set(-0.35, 4.45, 0);
    grp.add(arm);
    const lMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.2,
    });
    streetLampHeads.push(lMat);
    disposables.push(lMat);
    const head = new THREE.Mesh(lampHeadGeo, lMat);
    head.position.set(-0.65, 4.38, 0);
    grp.add(head);
    grp.position.set(lx, 0.14, lz);
    scene.add(grp);
  });
  disposables.push(poleGeo, armGeo, lampHeadGeo);

  // 5. Solar PV Tracker Field (36 composite tracker tables + slewing actuators + combiner boxes)
  const tableCount = 36;
  const tableCoords: Array<[number, number]> = [];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      tableCoords.push([-25 + r * 4.6, -12 + c * 4.4]);
    }
  }

  const footingGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.25, 8);
  const postGeo = new THREE.BoxGeometry(0.16, 1.4, 0.16);
  const torqueGeo = new THREE.CylinderGeometry(0.065, 0.065, 2.35, 8);
  torqueGeo.rotateX(Math.PI / 2);
  const actuatorGeo = new THREE.BoxGeometry(0.45, 0.12, 0.18);
  const panelGeo = new THREE.BoxGeometry(3.6, 0.08, 2.35);

  const footingInst = new THREE.InstancedMesh(footingGeo, mats.concreteMat, tableCount);
  const postInst = new THREE.InstancedMesh(postGeo, mats.galvSteelMat, tableCount);
  const torqueTubeInstanced = new THREE.InstancedMesh(torqueGeo, mats.galvSteelMat, tableCount);
  const actuatorInstanced = new THREE.InstancedMesh(actuatorGeo, mats.darkSteelMat, tableCount);
  const panelInstanced = new THREE.InstancedMesh(panelGeo, mats.pvPanelMat, tableCount);

  postInst.castShadow = !isSoftwareGl;
  panelInstanced.castShadow = !isSoftwareGl;
  panelInstanced.receiveShadow = true;

  tableCoords.forEach(([x, z], idx) => {
    dummy.position.set(x, 0.22, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    footingInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 0.85, z);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 1.48, z);
    dummy.updateMatrix();
    torqueTubeInstanced.setMatrixAt(idx, dummy.matrix);
    actuatorInstanced.setMatrixAt(idx, dummy.matrix);
  });
  footingInst.computeBoundingSphere();
  postInst.computeBoundingSphere();
  torqueTubeInstanced.computeBoundingSphere();
  actuatorInstanced.computeBoundingSphere();

  const pvFieldGroup = new THREE.Group();
  pvFieldGroup.add(footingInst, postInst, torqueTubeInstanced, actuatorInstanced, panelInstanced);

  const combGeo = new THREE.BoxGeometry(0.55, 0.75, 0.35);
  const combMountGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6);
  for (let r = 0; r < 6; r++) {
    const cx = -25 + r * 4.6;
    const cz = 12.6;
    const post = new THREE.Mesh(combMountGeo, mats.galvSteelMat);
    post.position.set(cx, 0.7, cz);
    const box = new THREE.Mesh(combGeo, mats.cabinetMat);
    box.position.set(cx, 1.25, cz);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.04), mats.warningStripeMat);
    badge.position.set(cx, 1.35, cz + 0.18);
    pvFieldGroup.add(post, box, badge);
  }
  scene.add(pvFieldGroup);
  tagSelectable(pvFieldGroup, 'pv_field', '24.55 MWp Solar PV Tracker Field', 'Champ Solaire PV 24,55 MWc', selectableZones);
  disposables.push(footingGeo, postGeo, torqueGeo, actuatorGeo, panelGeo, combGeo, combMountGeo);

  // 6. Composite Inverter & MV Skid Stations (2 stations + step-up TX skids)
  const inverterFans: THREE.Group[] = [];
  const inverterLeds: THREE.MeshStandardMaterial[] = [];

  const createInverterStation = (x: number, z: number, labelId: string) => {
    const grp = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 2.8), mats.concreteMat);
    plinth.position.y = 0.15;
    plinth.receiveShadow = true;
    grp.add(plinth);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.64, 0.12, 2.84), mats.warningStripeMat);
    stripe.position.y = 0.24;
    grp.add(stripe);

    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 1.9), mats.cabinetMat);
    cabinet.position.set(-0.2, 1.4, 0);
    cabinet.castShadow = !isSoftwareGl;
    grp.add(cabinet);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.16, 2.15), mats.darkSteelMat);
    roof.position.set(-0.2, 2.55, 0);
    grp.add(roof);

    const vent = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 1.94), mats.darkSteelMat);
    vent.position.set(-0.2, 1.95, 0);
    grp.add(vent);

    const fanShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.24, 16), mats.darkSteelMat);
    fanShroud.rotation.z = Math.PI / 2;
    fanShroud.position.set(1.75, 1.5, 0);
    grp.add(fanShroud);

    const fanRotor = new THREE.Group();
    const bladeGeo = new THREE.BoxGeometry(0.04, 0.72, 0.12);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(bladeGeo, mats.galvSteelMat);
      blade.rotation.x = (b * Math.PI) / 3;
      fanRotor.add(blade);
    }
    fanRotor.position.set(1.88, 1.5, 0);
    grp.add(fanRotor);
    inverterFans.push(fanRotor);

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.0,
    });
    inverterLeds.push(ledMat);
    disposables.push(ledMat);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 10), ledMat);
    beacon.position.set(1.4, 2.75, 0.7);
    grp.add(beacon);

    grp.position.set(x, 0.14, z);
    scene.add(grp);
    tagSelectable(grp, 'inverters', `Inverter Station ${labelId}`, `Station Onduleur ${labelId}`, selectableZones);
    return grp;
  };

  createInverterStation(8.2, -7.2, 'INV-01');
  createInverterStation(8.2, -1.2, 'INV-02');

  // 7. Composite BESS Container Yard
  const bessYard = new THREE.Group();
  const bessPad = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.24, 9.0), mats.concreteMat);
  bessPad.position.set(10.0, 0.26, 8.6);
  bessPad.receiveShadow = true;
  bessYard.add(bessPad);

  [6.4, 10.6].forEach((bz) => {
    const cGrp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.7, 2.6), mats.bessTealMat);
    body.position.y = 1.35;
    body.castShadow = !isSoftwareGl;
    cGrp.add(body);

    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 2.72), mats.darkSteelMat);
    hvac.position.set(-2.45, 1.5, 0);
    cGrp.add(hvac);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.14, 2.75), mats.galvSteelMat);
    roof.position.y = 2.75;
    cGrp.add(roof);

    const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.6), mats.cabinetMat);
    acUnit.position.set(1.4, 3.05, 0);
    cGrp.add(acUnit);

    cGrp.position.set(10.0, 0.38, bz);
    bessYard.add(cGrp);
  });

  const socFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 0.12), mats.darkSteelMat);
  socFrame.position.set(10.2, 2.0, 11.96);
  bessYard.add(socFrame);

  const bessSocBarMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.9,
  });
  const bessSocBarMesh = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 0.14), bessSocBarMat);
  bessSocBarMesh.position.set(10.2, 2.0, 11.98);
  bessYard.add(bessSocBarMesh);
  disposables.push(bessSocBarMat);

  scene.add(bessYard);
  tagSelectable(bessYard, 'bess', '20 MWh BESS Storage Yard', 'Parc Stockage BESS 20 MWh', selectableZones);

  // 8. Wind Turbine (GEN-WIND-01)
  const windGroup = new THREE.Group();
  const wBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.5, 8), mats.concreteMat);
  wBase.position.y = 0.25;
  windGroup.add(wBase);

  const wTower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.95, 17.5, 16), mats.windWhiteMat);
  wTower.position.y = 9.0;
  wTower.castShadow = !isSoftwareGl;
  windGroup.add(wTower);

  const nacelle = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 3.4), mats.windWhiteMat);
  nacelle.position.set(0, 18.0, -0.35);
  nacelle.castShadow = !isSoftwareGl;
  windGroup.add(nacelle);

  const windBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.1,
  });
  disposables.push(windBeaconMat);
  const wBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), windBeaconMat);
  wBeacon.position.set(0, 18.85, -1.5);
  windGroup.add(wBeacon);

  const windRotorGroup = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 14), mats.windWhiteMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.35;
  windRotorGroup.add(hub);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.28, 0);
  bladeShape.lineTo(0.28, 0);
  bladeShape.lineTo(0.1, 7.6);
  bladeShape.lineTo(-0.08, 7.6);
  bladeShape.closePath();
  const windBladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
  });
  disposables.push(windBladeGeo);

  for (let i = 0; i < 3; i++) {
    const bladeHolder = new THREE.Group();
    const bladeMesh = new THREE.Mesh(windBladeGeo, mats.windWhiteMat);
    bladeMesh.rotation.y = 0.15;
    bladeMesh.castShadow = !isSoftwareGl;
    bladeHolder.add(bladeMesh);
    bladeHolder.rotation.z = (i * Math.PI * 2) / 3;
    windRotorGroup.add(bladeHolder);
  }
  windRotorGroup.position.set(0, 18.0, 1.45);
  windGroup.add(windRotorGroup);

  windGroup.position.set(-22, 0.14, -29);
  scene.add(windGroup);
  tagSelectable(windGroup, 'power_generation', '15 MW Wind Turbine (GEN-WIND-01)', 'Éolienne 15 MW (GEN-WIND-01)', selectableZones);

  // 9. Hydroelectric Basin & Powerhouse (GEN-HYDRO-01)
  const hydroGroup = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 8.5), mats.waterMat);
  basin.position.set(0, 0.18, 0);
  hydroGroup.add(basin);

  const damWall = new THREE.Mesh(new THREE.BoxGeometry(16.4, 2.6, 1.4), mats.hydroWallMat);
  damWall.position.set(0, 1.3, 4.2);
  damWall.castShadow = !isSoftwareGl;
  hydroGroup.add(damWall);

  const powerhouse = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.0, 4.4), mats.cabinetMat);
  powerhouse.position.set(0, 1.5, 7.2);
  powerhouse.castShadow = !isSoftwareGl;
  hydroGroup.add(powerhouse);

  const penstockGeo = new THREE.CylinderGeometry(0.45, 0.45, 3.6, 12);
  penstockGeo.rotateX(Math.PI / 2);
  [-1.4, 1.4].forEach((px) => {
    const pipe = new THREE.Mesh(penstockGeo, mats.darkSteelMat);
    pipe.position.set(px, 1.1, 5.2);
    hydroGroup.add(pipe);
  });
  disposables.push(penstockGeo);

  hydroGroup.position.set(2, 0.1, -30);
  scene.add(hydroGroup);
  tagSelectable(hydroGroup, 'power_generation', '30 MW Hydroelectric Plant (GEN-HYDRO-01)', 'Centrale Hydraulique 30 MW', selectableZones);

  // 10. Detailed Substation Transformers (TX-HV-01 + TX-MV-01 + TX-MV-02) with Thermal Glow Heatmap
  const subGroup = new THREE.Group();
  const txCoolingFans: THREE.Group[] = [];

  // Stepped concrete containment bund with hazard edge
  const txBund = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.32, 6.2), mats.concreteMat);
  txBund.position.y = 0.16;
  txBund.receiveShadow = true;
  subGroup.add(txBund);

  const txPit = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 5.2), mats.darkSteelMat);
  txPit.position.y = 0.34;
  subGroup.add(txPit);

  // Main TX-HV-01 Tank using FLIR Thermal Heatmap ShaderMaterial
  const txTank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.1, 2.8), mats.thermalTxMat);
  txTank.position.y = 1.92;
  txTank.castShadow = !isSoftwareGl;
  subGroup.add(txTank);

  // Tank Cover Bolt Rim & HV Turrets
  const txLid = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 3.0), mats.darkSteelMat);
  txLid.position.y = 3.5;
  subGroup.add(txLid);

  // Left & Right Radiator Cooling Banks (using Thermal Shader + Forced-Air Cooling Fans!)
  const finGeo = new THREE.BoxGeometry(0.14, 2.2, 1.55);
  const fanBladeGeo = new THREE.BoxGeometry(0.03, 0.58, 0.11);
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(finGeo, mats.thermalTxMat);
      fin.position.set(side * 2.75, 1.85, -0.8 + i * 0.32);
      subGroup.add(fin);
    }
    // Manifold header pipe
    const header = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.1, 10), mats.thermalTxMat);
    header.rotation.x = Math.PI / 2;
    header.position.set(side * 2.75, 3.05, 0);
    subGroup.add(header);

    // Forced-air cooling fans mounted outside radiator bank
    [-0.5, 0.5].forEach((fz) => {
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.18, 12), mats.darkSteelMat);
      shroud.rotation.z = Math.PI / 2;
      shroud.position.set(side * 3.02, 1.75, fz);
      subGroup.add(shroud);

      const fanRotor = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(fanBladeGeo, mats.galvSteelMat);
        blade.rotation.x = (b * Math.PI) / 3;
        fanRotor.add(blade);
      }
      fanRotor.position.set(side * 3.12, 1.75, fz);
      subGroup.add(fanRotor);
      txCoolingFans.push(fanRotor);
    });
  });
  disposables.push(finGeo, fanBladeGeo);

  // Oil Conservator Tank + Buchholz Pipe + Silica Breather
  const conservator = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 3.3, 14), mats.thermalTxMat);
  conservator.rotation.z = Math.PI / 2;
  conservator.position.set(0, 4.25, -0.75);
  subGroup.add(conservator);

  const buchholzPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 8), mats.galvSteelMat);
  buchholzPipe.rotation.x = -0.35;
  buchholzPipe.position.set(0.6, 3.85, -0.45);
  subGroup.add(buchholzPipe);

  const breather = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 8), mats.copperMat);
  breather.position.set(-1.85, 3.4, -0.75);
  subGroup.add(breather);

  // Ribbed Porcelain HV Bushings via LatheGeometry + Copper Corona Caps
  const bushPoints = [
    new THREE.Vector2(0.16, 0),
    new THREE.Vector2(0.21, 0.25),
    new THREE.Vector2(0.12, 0.35),
    new THREE.Vector2(0.2, 0.55),
    new THREE.Vector2(0.11, 0.65),
    new THREE.Vector2(0.19, 0.85),
    new THREE.Vector2(0.09, 1.25),
    new THREE.Vector2(0.05, 1.5),
  ];
  const bushGeo = new THREE.LatheGeometry(bushPoints, 12);
  disposables.push(bushGeo);
  [-1.35, 0, 1.35].forEach((bx) => {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.35, 12), mats.thermalTxMat);
    turret.position.set(bx, 3.68, 0.65);
    const bush = new THREE.Mesh(bushGeo, mats.porcelainMat);
    bush.position.set(bx, 3.85, 0.65);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mats.copperMat);
    cap.position.set(bx, 5.38, 0.65);
    subGroup.add(turret, bush, cap);
  });

  // Front LV/MV Control Marshalling Cabinet + Copper Grounding Straps
  const marshallingBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.55), mats.cabinetMat);
  marshallingBox.position.set(0, 1.5, 1.65);
  const groundStrap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.08), mats.copperMat);
  groundStrap.position.set(-1.9, 1.0, 1.44);
  subGroup.add(marshallingBox, groundStrap);

  // Secondary MV Step-Up Pad Transformers alongside TX-HV-01
  [-4.4, 4.4].forEach((mx) => {
    const mvTank = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.7, 1.4), mats.thermalTxMat);
    mvTank.position.set(mx, 1.15, 2.2);
    mvTank.castShadow = !isSoftwareGl;
    const mvBush = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.6, 8), mats.porcelainMat);
    mvBush.position.set(mx, 2.25, 2.2);
    subGroup.add(mvTank, mvBush);
  });

  // Thermal Heatmap Glow Halo PointLight + Soft Volumetric Aura Mesh
  const txThermalLight = new THREE.PointLight(0xff6b1a, 2.2, 16);
  txThermalLight.position.set(0, 4.2, 0.4);
  subGroup.add(txThermalLight);

  const txThermalGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const txThermalGlowGeo = new THREE.SphereGeometry(4.2, 18, 14);
  const txThermalGlowMesh = new THREE.Mesh(txThermalGlowGeo, txThermalGlowMat);
  txThermalGlowMesh.position.set(0, 2.4, 0);
  subGroup.add(txThermalGlowMesh);
  disposables.push(txThermalGlowMat, txThermalGlowGeo);

  // 3-Phase Live-Tank Circuit Breakers & Surge Arresters
  [-1.8, 0, 1.8].forEach((px) => {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.6, 0.28), mats.galvSteelMat);
    stand.position.set(px, 0.95, 4.5);
    const pole = new THREE.Mesh(bushGeo, mats.porcelainMat);
    pole.position.set(px, 1.75, 4.5);
    subGroup.add(stand, pole);
  });

  // Gantry Portal Frame
  const gantryLegGeo = new THREE.BoxGeometry(0.32, 7.6, 0.32);
  const legL = new THREE.Mesh(gantryLegGeo, mats.galvSteelMat);
  legL.position.set(-3.2, 3.9, 6.2);
  const legR = new THREE.Mesh(gantryLegGeo, mats.galvSteelMat);
  legR.position.set(3.2, 3.9, 6.2);
  const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.38, 0.38), mats.galvSteelMat);
  gantryBeam.position.set(0, 7.4, 6.2);
  subGroup.add(legL, legR, gantryBeam);
  disposables.push(gantryLegGeo);

  subGroup.position.set(20.5, 0.14, -7.0);
  scene.add(subGroup);
  tagSelectable(subGroup, 'substations', 'HV Substation SUB-PV-110 (TX-HV-01 Thermal)', 'Poste HTB SUB-PV-110 (Thermographie)', selectableZones);

  // 11. Lattice Transmission Pylons & Overhead Catenary Conductors + Energy Pulses
  const createPylon = (x: number, z: number) => {
    const pGrp = new THREE.Group();
    const legOffsets = [
      [-1.1, -1.1],
      [1.1, -1.1],
      [-1.1, 1.1],
      [1.1, 1.1],
    ];
    legOffsets.forEach(([lx, lz]) => {
      const start = new THREE.Vector3(lx, 0, lz);
      const end = new THREE.Vector3(lx * 0.28, 12.2, lz * 0.28);
      const path = new THREE.LineCurve3(start, end);
      const legGeo = new THREE.TubeGeometry(path, 1, 0.08, 6, false);
      disposables.push(legGeo);
      const legMesh = new THREE.Mesh(legGeo, mats.galvSteelMat);
      legMesh.castShadow = !isSoftwareGl;
      pGrp.add(legMesh);
    });

    [4.0, 8.0, 10.2, 11.8].forEach((y, idx) => {
      const w = 2.1 - idx * 0.42;
      const brace = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, w), mats.galvSteelMat);
      brace.position.y = y;
      pGrp.add(brace);
    });

    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.22, 0.28), mats.galvSteelMat);
    arm1.position.y = 9.4;
    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 0.28), mats.galvSteelMat);
    arm2.position.y = 11.2;
    pGrp.add(arm1, arm2);

    pGrp.position.set(x, 0.14, z);
    scene.add(pGrp);
    tagSelectable(pGrp, 'transmission_network', '110/220 kV HV Transmission Corridor', 'Ligne Transport HTB 110/220 kV', selectableZones);
  };

  createPylon(20.5, 5.2);
  createPylon(33.5, 5.2);
  createPylon(49.0, 5.2);

  const energyPulses: SceneDynamicHandles['energyPulses'] = [];
  const pulseGeo = new THREE.SphereGeometry(0.18, 10, 10);
  const pulseMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.5,
  });
  disposables.push(pulseGeo, pulseMat);

  [-1.9, 0, 1.9].forEach((phaseOffsetX, pIdx) => {
    const pts = [
      new THREE.Vector3(20.5 + phaseOffsetX, 7.5, -0.8),
      new THREE.Vector3(20.5 + phaseOffsetX, 9.4, 5.2),
      new THREE.Vector3(33.5 + phaseOffsetX, 9.4, 5.2),
      new THREE.Vector3(49.0 + phaseOffsetX, 9.4, 5.2),
    ];

    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      mid.y -= 0.75;
      const curve = new THREE.CatmullRomCurve3([a, mid, b]);
      const wireGeo = new THREE.TubeGeometry(curve, 16, 0.035, 6, false);
      disposables.push(wireGeo);
      const wire = new THREE.Mesh(wireGeo, mats.conductorMat);
      scene.add(wire);

      const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
      scene.add(pulseMesh);
      energyPulses.push({
        mesh: pulseMesh,
        curve,
        phaseOffset: (pIdx * 0.25 + s * 0.33) % 1,
      });
    }
  });

  // 12. SCADA Control Room Building
  const ctrlGrp = new THREE.Group();
  const ctrlBody = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.2, 4.4), mats.cabinetMat);
  ctrlBody.position.y = 1.6;
  ctrlBody.castShadow = !isSoftwareGl;
  ctrlGrp.add(ctrlBody);

  const ctrlRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 4.8), mats.darkSteelMat);
  ctrlRoof.position.y = 3.3;
  ctrlGrp.add(ctrlRoof);

  const ctrlWinMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.8,
  });
  disposables.push(ctrlWinMat);
  const ctrlWin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 0.1), ctrlWinMat);
  ctrlWin.position.set(0, 1.9, 2.22);
  ctrlGrp.add(ctrlWin);

  const commDish = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), mats.galvSteelMat);
  commDish.position.set(-2.2, 4.2, -1.2);
  ctrlGrp.add(commDish);

  ctrlGrp.position.set(-5.0, 0.14, 19.0);
  scene.add(ctrlGrp);
  tagSelectable(ctrlGrp, 'scada_dashboard', 'SCADA Control & Telemetry Building', 'Bâtiment Contrôle SCADA / RTU', selectableZones);

  // 13. Dynamic Weather Particle Systems (Rain Streaks + Dust/Sandstorm Grains)
  const rainCount = 1200;
  const rainPositions = new Float32Array(rainCount * 6); // 2 vertices per streak
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 90;
    const ry = Math.random() * 34;
    const rz = (Math.random() - 0.5) * 70;
    const idx = i * 6;
    rainPositions[idx] = rx;
    rainPositions[idx + 1] = ry;
    rainPositions[idx + 2] = rz;
    rainPositions[idx + 3] = rx - 0.15;
    rainPositions[idx + 4] = ry - 1.15;
    rainPositions[idx + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.55,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);
  disposables.push(rainGeo, rainMat);

  const dustCount = 950;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 95;
    dustPositions[i * 3 + 1] = 0.4 + Math.random() * 14;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 75;
    dustSeeds[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: mats.dustParticleTex,
    size: 1.45,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  dustPoints.visible = false;
  scene.add(dustPoints);
  disposables.push(dustGeo, dustMat);

  // 14. Inspection Quadcopter Drone (for Drone View flyover patrol)
  const droneGroup = new THREE.Group();
  const droneBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 1.35), mats.darkSteelMat);
  droneGroup.add(droneBody);

  const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mats.copperMat);
  gimbal.position.set(0, -0.24, 0.35);
  droneGroup.add(gimbal);

  const droneLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const droneLed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), droneLedMat);
  droneLed.position.set(0, 0.18, -0.55);
  droneGroup.add(droneLed);
  disposables.push(droneLedMat);

  const droneRotors: THREE.Group[] = [];
  const rotorArmGeo = new THREE.BoxGeometry(1.15, 0.07, 0.09);
  const droneBladeGeo = new THREE.BoxGeometry(0.75, 0.02, 0.07);
  [
    [-0.65, 0.65],
    [0.65, 0.65],
    [-0.65, -0.65],
    [0.65, -0.65],
  ].forEach(([ax, az]) => {
    const arm = new THREE.Mesh(rotorArmGeo, mats.galvSteelMat);
    arm.position.set(ax * 0.5, 0.04, az * 0.5);
    arm.rotation.y = Math.atan2(ax, az);
    droneGroup.add(arm);

    const rotor = new THREE.Group();
    const b1 = new THREE.Mesh(droneBladeGeo, mats.cabinetMat);
    const b2 = new THREE.Mesh(droneBladeGeo, mats.cabinetMat);
    b2.rotation.y = Math.PI / 2;
    rotor.add(b1, b2);
    rotor.position.set(ax, 0.14, az);
    droneGroup.add(rotor);
    droneRotors.push(rotor);
  });
  disposables.push(rotorArmGeo, droneBladeGeo);

  const flightCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-24, 11.5, 14),
      new THREE.Vector3(-14, 10.5, -14),
      new THREE.Vector3(-4, 17.5, -24),
      new THREE.Vector3(18, 12.5, -14),
      new THREE.Vector3(26, 13.5, 6),
      new THREE.Vector3(10, 9.5, 14),
      new THREE.Vector3(-8, 9.0, 20),
    ],
    true
  );
  droneGroup.position.copy(flightCurve.getPointAt(0));
  scene.add(droneGroup);

  return {
    tableCoords,
    panelInstanced,
    torqueTubeInstanced,
    actuatorInstanced,
    windRotorGroup,
    windBeaconMat,
    inverterFans,
    inverterLeds,
    txCoolingFans,
    txThermalLight,
    txThermalGlowMesh,
    txThermalGlowMat,
    bessSocBarMesh,
    bessSocBarMat,
    energyPulses,
    streetLampHeads,
    weatherParticles: {
      rainLines,
      rainPositions,
      rainCount,
      dustPoints,
      dustPositions,
      dustSeeds,
      dustCount,
    },
    drone: {
      group: droneGroup,
      rotors: droneRotors,
      flightCurve,
    },
    selectableZones,
    disposables,
  };
}
