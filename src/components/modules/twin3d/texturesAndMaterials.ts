import * as THREE from 'three';

export interface TwinMaterialLibrary {
  pvPanelMat: THREE.MeshPhysicalMaterial;
  groundMat: THREE.MeshStandardMaterial;
  gravelMat: THREE.MeshStandardMaterial;
  roadMat: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  galvSteelMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  cabinetMat: THREE.MeshStandardMaterial;
  bessTealMat: THREE.MeshStandardMaterial;
  hydroWallMat: THREE.MeshStandardMaterial;
  waterMat: THREE.MeshPhysicalMaterial;
  copperMat: THREE.MeshStandardMaterial;
  porcelainMat: THREE.MeshStandardMaterial;
  conductorMat: THREE.MeshStandardMaterial;
  fenceMat: THREE.MeshStandardMaterial;
  warningStripeMat: THREE.MeshStandardMaterial;
  windWhiteMat: THREE.MeshStandardMaterial;
  dustParticleTex: THREE.CanvasTexture;
  thermalTxMat: THREE.ShaderMaterial;
  disposables: Array<{ dispose: () => void }>;
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

export function createTwinMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): TwinMaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Detailed monocrystalline PV cell grid texture
  const pvTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, w, h);

      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0a1f44');
      grad.addColorStop(0.5, '#102d63');
      grad.addColorStop(1, '#081a3a');
      ctx.fillStyle = grad;
      ctx.fillRect(10, 10, w - 20, h - 20);

      const cols = 6;
      const rows = 10;
      const cellW = (w - 28) / cols;
      const cellH = (h - 28) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = 14 + c * cellW;
          const y = 14 + r * cellH;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#0d2655' : '#0f2b60';
          ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);

          ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + cellW * 0.3, y + 2);
          ctx.lineTo(x + cellW * 0.3, y + cellH - 2);
          ctx.moveTo(x + cellW * 0.7, y + 2);
          ctx.lineTo(x + cellW * 0.7, y + cellH - 2);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 2;
      for (let c = 1; c < cols; c++) {
        const x = 14 + c * cellW;
        ctx.beginPath();
        ctx.moveTo(x, 12);
        ctx.lineTo(x, h - 12);
        ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const y = 14 + r * cellH;
        ctx.beginPath();
        ctx.moveTo(12, y);
        ctx.lineTo(w - 12, y);
        ctx.stroke();
      }
    },
    maxAniso
  );
  disposables.push(pvTex);

  // 2. Terrain arid earth + scrub texture
  const groundTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#1b2430';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4500; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const shade = 24 + Math.floor(Math.random() * 24);
        ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 16})`;
        ctx.fillRect(x, y, 2.5, 2.5);
      }
    },
    maxAniso,
    18,
    18
  );
  disposables.push(groundTex);

  // 3. Crushed substation gravel texture
  const gravelTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3500; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const v = 55 + Math.floor(Math.random() * 55);
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
        ctx.fillRect(x, y, 2, 2);
      }
    },
    maxAniso,
    12,
    8
  );
  disposables.push(gravelTex);

  // 4. Asphalt service road texture with markings
  const roadTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1200; i++) {
        const v = 26 + Math.floor(Math.random() * 18);
        ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 12})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(8, 0, 4, h);
      ctx.fillRect(w - 12, 0, 4, h);
    },
    maxAniso,
    1,
    14
  );
  disposables.push(roadTex);

  // 5. Corrugated container texture
  const containerTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 12) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(x, 0, 5, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(x + 5, 0, 2, h);
      }
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, h - 18, w, 6);
    },
    maxAniso,
    2,
    1
  );
  disposables.push(containerTex);

  // 6. Hazard safety stripes texture
  const hazardTex = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0f172a';
      for (let i = -h; i < w + h; i += 24) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 12, 0);
        ctx.lineTo(i - h + 12, h);
        ctx.lineTo(i - h, h);
        ctx.closePath();
        ctx.fill();
      }
    },
    maxAniso,
    4,
    1
  );
  disposables.push(hazardTex);

  // 7. Soft radial dust particle sprite texture
  const dustParticleTex = makeCanvasTexture(
    64,
    64,
    (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(245, 194, 107, 0.95)');
      grad.addColorStop(0.45, 'rgba(217, 155, 78, 0.55)');
      grad.addColorStop(1, 'rgba(217, 155, 78, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    maxAniso
  );
  disposables.push(dustParticleTex);

  // 8. FLIR Ironbow Thermal Heatmap ShaderMaterial for Power Transformer Tanks & Radiators
  const thermalTxMat = new THREE.ShaderMaterial({
    uniforms: {
      uTempC: { value: 58.0 },
      uLoadingPct: { value: 65.0 },
      uTime: { value: 0.0 },
      uShowHeatmap: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTempC;
      uniform float uLoadingPct;
      uniform float uTime;
      uniform float uShowHeatmap;

      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      vec3 ironbow(float t) {
        vec3 c0 = vec3(0.06, 0.08, 0.36); // cool blue ~30C
        vec3 c1 = vec3(0.55, 0.08, 0.56); // purple ~50C
        vec3 c2 = vec3(0.92, 0.25, 0.08); // orange-red ~75C
        vec3 c3 = vec3(1.00, 0.78, 0.12); // hot amber ~95C
        vec3 c4 = vec3(1.00, 0.98, 0.85); // critical core ~115C

        vec3 col = mix(c0, c1, smoothstep(0.0, 0.28, t));
        col = mix(col, c2, smoothstep(0.28, 0.56, t));
        col = mix(col, c3, smoothstep(0.56, 0.82, t));
        col = mix(col, c4, smoothstep(0.82, 1.0, t));
        return col;
      }

      void main() {
        // Base industrial steel shading when heatmap is off
        vec3 viewDir = normalize(vViewPos);
        vec3 lightDir = normalize(vec3(0.5, 0.8, 0.4));
        float diff = max(dot(vNormal, lightDir), 0.22);
        vec3 steelCol = vec3(0.18, 0.23, 0.30) * diff;

        // Vertical oil thermal stratification (top oil is hottest) + core hotspot pulses
        float normTemp = clamp((uTempC - 28.0) / 84.0, 0.05, 1.0);
        float heightBias = clamp((vLocalPos.y + 1.55) / 3.1, 0.0, 1.0);
        float bushingHotspot = exp(-length(vLocalPos.xz - vec2(0.0, 0.55)) * 0.95) * heightBias * 0.24;
        float shimmer = 0.025 * sin(uTime * 2.6 + vLocalPos.y * 3.5 + vLocalPos.x * 2.0) * clamp(uLoadingPct / 100.0, 0.2, 1.2);
        float thermalScore = clamp(normTemp * (0.62 + 0.45 * heightBias) + bushingHotspot + shimmer, 0.0, 1.0);

        vec3 heatCol = ironbow(thermalScore);
        // Subtle Fresnel contour for clear industrial edge readability
        float rim = pow(1.0 - max(dot(viewDir, vNormal), 0.0), 2.5);
        heatCol += vec3(0.18, 0.12, 0.06) * rim;

        // Subtle overheating glow even in steel mode above 85C
        float warnBlend = clamp((uTempC - 82.0) / 28.0, 0.0, 0.55);
        vec3 offCol = mix(steelCol, heatCol, warnBlend);

        vec3 finalCol = mix(offCol, heatCol * (0.72 + 0.38 * diff), uShowHeatmap);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });

  const pvPanelMat = new THREE.MeshPhysicalMaterial({
    map: pvTex,
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: isSoftwareGl ? 0 : 0.85,
    clearcoatRoughness: 0.12,
  });

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.94,
    metalness: 0.04,
  });

  const gravelMat = new THREE.MeshStandardMaterial({
    map: gravelTex,
    roughness: 0.9,
    metalness: 0.06,
  });

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.84,
    metalness: 0.08,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.86,
    metalness: 0.08,
  });

  const galvSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.36,
    metalness: 0.82,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.72,
  });

  const cabinetMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.45,
  });

  const bessTealMat = new THREE.MeshStandardMaterial({
    map: containerTex,
    roughness: 0.42,
    metalness: 0.38,
  });

  const hydroWallMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.8,
    metalness: 0.12,
  });

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.12,
    metalness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.78 : 0.92,
    ior: 1.33,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.88,
  });

  const porcelainMat = new THREE.MeshStandardMaterial({
    color: 0x881337,
    roughness: 0.2,
    metalness: 0.15,
  });

  const conductorMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.85,
  });

  const fenceMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.5,
    metalness: 0.75,
  });

  const warningStripeMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.6,
    metalness: 0.1,
  });

  const windWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.28,
    metalness: 0.2,
  });

  disposables.push(
    thermalTxMat,
    pvPanelMat,
    groundMat,
    gravelMat,
    roadMat,
    concreteMat,
    galvSteelMat,
    darkSteelMat,
    cabinetMat,
    bessTealMat,
    hydroWallMat,
    waterMat,
    copperMat,
    porcelainMat,
    conductorMat,
    fenceMat,
    warningStripeMat,
    windWhiteMat
  );

  return {
    pvPanelMat,
    groundMat,
    gravelMat,
    roadMat,
    concreteMat,
    galvSteelMat,
    darkSteelMat,
    cabinetMat,
    bessTealMat,
    hydroWallMat,
    waterMat,
    copperMat,
    porcelainMat,
    conductorMat,
    fenceMat,
    warningStripeMat,
    windWhiteMat,
    dustParticleTex,
    thermalTxMat,
    disposables,
  };
}
