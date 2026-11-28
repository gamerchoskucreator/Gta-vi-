import * as THREE from 'three';
import { FogZoneDef } from '../types/game';
import { groundHeightAt, sampleLowlandFogFactor } from './cityLayout';

export interface VolumetricStreetlightInput {
  x: number;
  y: number;
  z: number;
  scale: number;
  color: string;
}

export interface VolumetricFogSystem {
  group: THREE.Group;
  streetlightCones: THREE.InstancedMesh;
  streetlightMat: THREE.ShaderMaterial;
  fogBanks: THREE.InstancedMesh;
  fogBankMat: THREE.ShaderMaterial;
  fogParticles: THREE.Points;
  fogParticleMat: THREE.ShaderMaterial;
}

const NOISE_GLSL = `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
  float fbm2D(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise2D(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }
`;

export function createVolumetricFogSystem(
  streetlights: VolumetricStreetlightInput[],
  fogZones: FogZoneDef[]
): VolumetricFogSystem {
  const group = new THREE.Group();

  // 1. Instanced Volumetric Streetlight Cones (illuminated mist shafts beneath every pole)
  // rTop = 0.35 (bulb), rBottom = 5.4 (ground spread), height = 6.2
  const coneGeo = new THREE.CylinderGeometry(0.35, 5.4, 6.2, 16, 1, true);
  const lightColors = new Float32Array(streetlights.length * 3);
  const zoneBiases = new Float32Array(streetlights.length);
  const cTmp = new THREE.Color();

  streetlights.forEach((sl, i) => {
    cTmp.set(sl.color);
    lightColors[i * 3] = cTmp.r;
    lightColors[i * 3 + 1] = cTmp.g;
    lightColors[i * 3 + 2] = cTmp.b;
    const sampled = sampleLowlandFogFactor(sl.x, 1.5, sl.z);
    // Lowland lamps get rich volumetric cones; elevated street lamps still show crisp subtle mist when weather='fog'
    zoneBiases[i] = Math.max(0.2, sampled.factor);
  });

  coneGeo.setAttribute('aLightColor', new THREE.InstancedBufferAttribute(lightColors, 3));
  coneGeo.setAttribute('aZoneBias', new THREE.InstancedBufferAttribute(zoneBiases, 1));

  const streetlightMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNightFactor: { value: 0 },
      uGlobalFogBoost: { value: 0.15 },
      uLocalMistWave: { value: 0.85 },
    },
    vertexShader: `
      attribute vec3 aLightColor;
      attribute float aZoneBias;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      varying float vZoneBias;

      void main() {
        vUv = uv;
        vColor = aLightColor;
        vZoneBias = aZoneBias;
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #else
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
        #endif
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uNightFactor;
      uniform float uGlobalFogBoost;
      uniform float uLocalMistWave;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      varying float vZoneBias;
      ${NOISE_GLSL}

      void main() {
        if (uNightFactor <= 0.01) discard;
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float camDist = length(cameraPosition - vWorldPos);
        if (camDist > 210.0) discard;

        // Soft Fresnel edge fade so cone sides never show hard edges
        float ndotv = abs(dot(normalize(vWorldNormal), viewDir));
        float softEdge = pow(ndotv, 1.65);

        // vUv.y = 1.0 at luminaire bulb, 0.0 at ground
        float verticalFade = smoothstep(0.02, 0.3, vUv.y) * (0.28 + 0.72 * pow(vUv.y, 1.35));

        // Drifting 3D fog wisps swirling inside the light cone
        float wisp = fbm2D(vWorldPos.xz * 0.22 + vec2(uTime * 0.14, -uTime * 0.09) + vWorldPos.y * 0.12);
        float mistPattern = mix(0.68, 1.32, wisp);

        float distFade = (1.0 - smoothstep(130.0, 205.0, camDist)) * smoothstep(1.2, 4.0, camDist);
        float fogVisibility = clamp(uGlobalFogBoost + vZoneBias * uLocalMistWave, 0.08, 1.35);

        float alpha = softEdge * verticalFade * mistPattern * fogVisibility * distFade * uNightFactor * 0.26;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const streetlightCones = new THREE.InstancedMesh(coneGeo, streetlightMat, streetlights.length);
  const dummy = new THREE.Object3D();
  streetlights.forEach((sl, i) => {
    const h = Math.max(3.2, sl.y);
    dummy.position.set(sl.x, h * 0.5, sl.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sl.scale, h / 6.2, sl.scale);
    dummy.updateMatrix();
    streetlightCones.setMatrixAt(i, dummy.matrix);
  });
  streetlightCones.computeBoundingSphere();
  streetlightCones.renderOrder = 3;
  group.add(streetlightCones);

  // 2. Layered Volumetric Ground Fog Banks in Low-Lying Basins (Lit by Streetlights + Vehicle Headlights!)
  const layersPerZone = 5;
  const totalBanks = fogZones.length * layersPerZone;
  const bankGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  bankGeo.rotateX(-Math.PI / 2);

  const bankZoneTint = new Float32Array(totalBanks * 3);
  const bankLayerFactor = new Float32Array(totalBanks);
  for (let zi = 0; zi < fogZones.length; zi++) {
    const z = fogZones[zi];
    cTmp.set(z.tint);
    for (let li = 0; li < layersPerZone; li++) {
      const idx = zi * layersPerZone + li;
      bankZoneTint[idx * 3] = cTmp.r;
      bankZoneTint[idx * 3 + 1] = cTmp.g;
      bankZoneTint[idx * 3 + 2] = cTmp.b;
      bankLayerFactor[idx] = 1.0 - li / (layersPerZone + 0.5);
    }
  }
  bankGeo.setAttribute('aZoneTint', new THREE.InstancedBufferAttribute(bankZoneTint, 3));
  bankGeo.setAttribute('aLayerFactor', new THREE.InstancedBufferAttribute(bankLayerFactor, 1));

  const fogBankMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNightFactor: { value: 0 },
      uMistStrength: { value: 0 },
      uFogColor: { value: new THREE.Color('#132238') },
      uPoolLights: {
        value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -100, 0, 0)),
      },
      uPoolColors: {
        value: Array.from({ length: 6 }, () => new THREE.Color('#fde68a')),
      },
      uHeadlightPos: { value: new THREE.Vector3(0, -100, 0) },
      uHeadlightDir: { value: new THREE.Vector3(0, 0, 1) },
      uHeadlightColor: { value: new THREE.Color('#fef3c7') },
      uHeadlightStrength: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aZoneTint;
      attribute float aLayerFactor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vZoneTint;
      varying float vLayerFactor;

      void main() {
        vUv = uv;
        vZoneTint = aZoneTint;
        vLayerFactor = aLayerFactor;
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 wp = modelMatrix * vec4(position, 1.0);
        #endif
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uNightFactor;
      uniform float uMistStrength;
      uniform vec3 uFogColor;
      uniform vec4 uPoolLights[6];
      uniform vec3 uPoolColors[6];
      uniform vec3 uHeadlightPos;
      uniform vec3 uHeadlightDir;
      uniform vec3 uHeadlightColor;
      uniform float uHeadlightStrength;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vZoneTint;
      varying float vLayerFactor;
      ${NOISE_GLSL}

      void main() {
        float overallVis = uMistStrength * (0.25 + 0.75 * uNightFactor);
        if (overallVis <= 0.02) discard;

        vec2 centered = (vUv - 0.5) * 2.0;
        float radial = dot(centered, centered);
        if (radial >= 1.0) discard;
        float radialFade = pow(1.0 - radial, 1.65);

        // Drifting multi-octave billowing fog wisps
        vec2 wind1 = vec2(uTime * 0.018, uTime * 0.011);
        vec2 wind2 = vec2(-uTime * 0.012, uTime * 0.021);
        float n1 = fbm2D(vWorldPos.xz * 0.022 + wind1 + vLayerFactor * 3.1);
        float n2 = fbm2D(vWorldPos.xz * 0.055 + wind2 - vLayerFactor * 1.7);
        float cloud = smoothstep(0.24, 0.84, n1 * 0.68 + n2 * 0.32);

        // Camera proximity fade prevents harsh plane clipping when driving or walking through fog
        float camDist = length(cameraPosition - vWorldPos);
        float nearCamFade = smoothstep(1.2, 6.2, camDist);
        float farCamFade = 1.0 - smoothstep(230.0, 340.0, camDist);

        // Ambient night fog base color blended with coastal tint
        vec3 litColor = mix(uFogColor, vZoneTint * (0.18 + 0.22 * (1.0 - uNightFactor)), 0.45);

        // Real-time Streetlight Scattering in the Fog Bank
        for (int i = 0; i < 6; i++) {
          vec4 pl = uPoolLights[i];
          vec3 d = vWorldPos - pl.xyz;
          float d2 = dot(d, d);
          float atten = exp(-d2 / 290.0) * pl.w * 0.32;
          litColor += uPoolColors[i] * atten;
        }

        // Real-time Player Vehicle Headlight Scattering in the Fog Bank
        if (uHeadlightStrength > 0.01) {
          vec3 toFrag = vWorldPos - uHeadlightPos;
          float dist = length(toFrag);
          if (dist > 0.5 && dist < 48.0) {
            vec3 dir = toFrag / dist;
            float fwdDot = dot(dir, normalize(uHeadlightDir));
            float coneMask = smoothstep(0.74, 0.965, fwdDot);
            float rangeFade = (1.0 - smoothstep(10.0, 48.0, dist)) * smoothstep(0.6, 2.5, dist);
            float scatter = coneMask * rangeFade * uHeadlightStrength * 0.85;
            litColor += uHeadlightColor * scatter;
            cloud = clamp(cloud + scatter * 0.22, 0.0, 1.0);
          }
        }

        float alpha = radialFade * cloud * vLayerFactor * overallVis * nearCamFade * farCamFade * 0.34;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(litColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const fogBanks = new THREE.InstancedMesh(bankGeo, fogBankMat, totalBanks);
  for (let zi = 0; zi < fogZones.length; zi++) {
    const z = fogZones[zi];
    const baseY = Math.max(0, groundHeightAt(z.x, z.z));
    for (let li = 0; li < layersPerZone; li++) {
      const idx = zi * layersPerZone + li;
      const heightFrac = (li + 0.4) / layersPerZone;
      const layerY = baseY + 0.5 + heightFrac * (z.maxHeight - 1.1);
      const shrink = 1.0 - heightFrac * 0.22;
      dummy.position.set(z.x, layerY, z.z);
      dummy.rotation.set(0, li * 0.45, 0);
      dummy.scale.set(z.radiusX * 2.05 * shrink, 1, z.radiusZ * 2.05 * shrink);
      dummy.updateMatrix();
      fogBanks.setMatrixAt(idx, dummy.matrix);
    }
  }
  fogBanks.computeBoundingSphere();
  fogBanks.renderOrder = 2;
  group.add(fogBanks);

  // 3. Swirling Volumetric Mist Wisps (3D drifting particles inside low-lying zones that catch streetlights & headlights)
  const particlesPerZone = 110;
  const totalParticles = fogZones.length * particlesPerZone;
  const pPos = new Float32Array(totalParticles * 3);
  const pSeed = new Float32Array(totalParticles);

  for (let zi = 0; zi < fogZones.length; zi++) {
    const z = fogZones[zi];
    for (let pi = 0; pi < particlesPerZone; pi++) {
      const idx = zi * particlesPerZone + pi;
      const ang = (pi * 2.39996) % (Math.PI * 2);
      const rad = Math.sqrt((pi + 0.5) / particlesPerZone) * 0.92;
      const px = z.x + Math.cos(ang) * rad * z.radiusX;
      const pz = z.z + Math.sin(ang) * rad * z.radiusZ;
      const gy = groundHeightAt(px, pz);
      const py = gy + 0.65 + ((pi * 17) % 100) / 100 * (z.maxHeight - 0.8);
      pPos[idx * 3] = px;
      pPos[idx * 3 + 1] = py;
      pPos[idx * 3 + 2] = pz;
      pSeed[idx] = (pi * 0.618 + zi * 1.7) % 10;
    }
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));

  const fogParticleMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNightFactor: { value: 0 },
      uMistStrength: { value: 0 },
      uFogColor: { value: new THREE.Color('#1e324b') },
      uHeadlightPos: { value: new THREE.Vector3(0, -100, 0) },
      uHeadlightDir: { value: new THREE.Vector3(0, 0, 1) },
      uHeadlightColor: { value: new THREE.Color('#fef3c7') },
      uHeadlightStrength: { value: 0 },
    },
    vertexShader: `
      attribute float aSeed;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        pos.x += sin(uTime * 0.35 + aSeed * 3.0) * 3.2;
        pos.z += cos(uTime * 0.28 + aSeed * 2.4) * 3.2;
        pos.y += sin(uTime * 0.5 + aSeed * 5.0) * 0.35;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        float dist = max(1.0, -mv.z);
        vAlpha = smoothstep(2.0, 7.0, dist) * (1.0 - smoothstep(95.0, 165.0, dist));
        gl_PointSize = clamp((360.0 / dist), 8.0, 115.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uNightFactor;
      uniform float uMistStrength;
      uniform vec3 uFogColor;
      uniform vec3 uHeadlightPos;
      uniform vec3 uHeadlightDir;
      uniform vec3 uHeadlightColor;
      uniform float uHeadlightStrength;
      varying vec3 vWorldPos;
      varying float vAlpha;

      void main() {
        float vis = uMistStrength * (0.25 + 0.75 * uNightFactor) * vAlpha;
        if (vis <= 0.01) discard;

        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c, c) * 4.0;
        if (r2 >= 1.0) discard;
        float soft = pow(1.0 - r2, 2.0);

        vec3 col = uFogColor;
        if (uHeadlightStrength > 0.01) {
          vec3 toFrag = vWorldPos - uHeadlightPos;
          float d = length(toFrag);
          if (d > 0.4 && d < 42.0) {
            float cone = smoothstep(0.76, 0.96, dot(toFrag / d, normalize(uHeadlightDir)));
            float att = (1.0 - smoothstep(8.0, 42.0, d));
            col += uHeadlightColor * cone * att * uHeadlightStrength * 0.95;
          }
        }

        gl_FragColor = vec4(col, soft * vis * 0.22);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const fogParticles = new THREE.Points(pGeo, fogParticleMat);
  fogParticles.frustumCulled = false;
  fogParticles.renderOrder = 3;
  group.add(fogParticles);

  return {
    group,
    streetlightCones,
    streetlightMat,
    fogBanks,
    fogBankMat,
    fogParticles,
    fogParticleMat,
  };
}

export function createVolumetricHeadlightConeMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogScattering: { value: 0.15 },
      uIntensity: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vForwardWorld;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        // Local +Z is vehicle forward direction
        vForwardWorld = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFogScattering;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vForwardWorld;
      ${NOISE_GLSL}

      void main() {
        if (uIntensity <= 0.01) discard;
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float camDist = length(cameraPosition - vWorldPos);
        if (camDist > 160.0) discard;

        // Fresnel fade removes harsh cylinder edge silhouette
        float ndotv = abs(dot(normalize(vWorldNormal), viewDir));
        float softEdge = pow(ndotv, 1.55);

        // vUv.y = 1.0 at lens apex, 0.0 at beam far tip (rotated -PI/2 on X)
        float distT = 1.0 - vUv.y;
        float lengthFade = smoothstep(0.0, 0.09, distT) * pow(1.0 - distT, 1.45);

        // Drifting volumetric fog wisps passing through the headlight beam
        float mist = fbm2D(vWorldPos.xz * 0.32 + vec2(uTime * 0.22, -uTime * 0.15) + vWorldPos.y * 0.2);
        float mistMod = mix(1.0, 0.62 + mist * 0.85, clamp(uFogScattering, 0.0, 1.0));

        // Mie forward scattering boost when facing oncoming headlights in fog, steady scatter from driver view
        float mie = pow(max(0.0, dot(viewDir, vForwardWorld)), 2.2) * 0.55 + 0.55;

        float distFade = 1.0 - smoothstep(105.0, 155.0, camDist);
        float scatterScale = mix(0.075, 0.36, clamp(uFogScattering, 0.0, 1.0));
        float alpha = softEdge * lengthFade * mistMod * mie * distFade * uIntensity * scatterScale;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
