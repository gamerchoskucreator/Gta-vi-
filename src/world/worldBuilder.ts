import * as THREE from 'three';
import { COLLECTIBLE_LOCATIONS } from '../data/gameData';
import { BuildingDef, InteractiveObject, StairVolume } from '../types/game';
import {
  BRIDGES,
  bridgeHeightAt,
  BUILDINGS,
  groundHeightAt,
  isInRiverChannel,
  isOnRoad,
  LOW_LYING_FOG_ZONES,
  PERIMETER_HIGHWAY,
  riverCenterZ,
  ROAD_WIDTH,
  ROAD_X,
  ROAD_Z,
  SIDEWALK_WIDTH,
  terrainBedHeightAt,
  WORLD_HALF_SIZE,
} from './cityLayout';
import { BoxCollider, buildEnterableBuilding, DoorAnimState } from './interiors';
import { ProceduralTexturePack } from './textures';
import { createVolumetricFogSystem, VolumetricFogSystem } from './volumetricFog';

export interface TrafficSignalObj {
  x: number;
  z: number;
  nsRed: THREE.MeshStandardMaterial;
  nsAmber: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewAmber: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
}

export interface WorldChunk {
  cx: number;
  cz: number;
  group: THREE.Group;
}

export interface PoolBounds {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  waterY: number;
}

export interface StreetLightNode {
  x: number;
  y: number;
  z: number;
  color: string;
  kind: 'led' | 'traditional' | 'highway' | 'park' | 'parking' | 'bridge' | 'harbour';
}

export interface WindowLightGroup {
  mat: THREE.MeshStandardMaterial;
  mode: 'residential' | 'commercial' | 'allNight';
  phase: number;
}

export interface AnimatedBoat {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

export interface FloatingOceanProp {
  group: THREE.Group;
  x: number;
  z: number;
  baseY: number;
  phase: number;
}

export function waterWaveHeightAt(x: number, z: number, elapsed: number): number {
  // Attenuate swell slightly inside sheltered beach cove while preserving lively ocean waves offshore
  const nearShore = z > 220 && z < 268 && Math.abs(x) < 120 ? 0.45 : 1.0;
  const w1 = Math.sin(x * 0.048 + elapsed * 1.45) * 0.22;
  const w2 = Math.cos(z * 0.054 - elapsed * 1.2) * 0.17;
  const w3 = Math.sin((x + z) * 0.085 + elapsed * 2.15) * 0.08;
  return -0.65 + (w1 + w2 + w3) * nearShore;
}

export interface BuiltWorld {
  root: THREE.Group;
  chunks: WorldChunk[];
  colliders: BoxCollider[];
  stairs: StairVolume[];
  interactives: InteractiveObject[];
  doors: DoorAnimState[];
  pools: PoolBounds[];
  enterableBounds: Array<{
    building: BuildingDef;
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    floorHeight: number;
    floors: number;
    interiorLights: THREE.PointLight[];
  }>;
  trafficSignals: TrafficSignalObj[];
  roadMat: THREE.MeshStandardMaterial;
  puddleGroup: THREE.Group;
  ledBulbMat: THREE.MeshStandardMaterial;
  warmBulbMat: THREE.MeshStandardMaterial;
  lightPoolLedMat: THREE.MeshBasicMaterial;
  lightPoolWarmMat: THREE.MeshBasicMaterial;
  nightlifeMats: THREE.MeshStandardMaterial[];
  streetLightNodes: StreetLightNode[];
  pooledStreetLights: THREE.PointLight[];
  buildingWindowGroups: WindowLightGroup[];
  poolWaterMeshes: THREE.Mesh[];
  lighthouseBeamPivot?: THREE.Group;
  volumetricFog: VolumetricFogSystem;
  collectibleMeshes: Map<string, THREE.Mesh>;
  oceanMesh: THREE.Mesh;
  oceanUniforms: { uTime: { value: number }; uFoamColor: { value: THREE.Color } };
  grassInst?: THREE.InstancedMesh;
  grassMaxCount: number;
  grassUniforms: { uTime: { value: number } };
  boats: AnimatedBoat[];
  floatingProps: FloatingOceanProp[];
  rainPoints: THREE.Points;
}

function buildSwimmingPool(
  id: string,
  cx: number,
  cz: number,
  w: number,
  d: number,
  textures: ProceduralTexturePack,
  nightlifeMats: THREE.MeshStandardMaterial[]
): { group: THREE.Group; pool: PoolBounds; waterMesh: THREE.Mesh } {
  const group = new THREE.Group();
  const baseY = groundHeightAt(cx, cz);
  group.position.set(cx, baseY, cz);

  const rimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45, metalness: 0.08 });
  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.poolTile,
    color: '#e0f2fe',
    roughness: 0.25,
    metalness: 0.05,
  });
  const poolGlowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#06b6d4',
    emissiveIntensity: 0.35,
  });
  nightlifeMats.push(poolGlowMat);

  // Raised tiled coping deck around sunken pool basin
  const rimH = 0.22;
  const deckW = w + 2.4;
  const deckD = d + 2.4;
  const rimThick = 1.2;

  const rN = new THREE.Mesh(new THREE.BoxGeometry(deckW, rimH, rimThick), rimMat);
  rN.position.set(0, rimH * 0.5, -d * 0.5 - rimThick * 0.5);
  const rS = rN.clone();
  rS.position.z = d * 0.5 + rimThick * 0.5;
  const rW = new THREE.Mesh(new THREE.BoxGeometry(rimThick, rimH, d), rimMat);
  rW.position.set(-w * 0.5 - rimThick * 0.5, rimH * 0.5, 0);
  const rE = rW.clone();
  rE.position.x = w * 0.5 + rimThick * 0.5;
  group.add(rN, rS, rW, rE);

  // Tiled pool floor & underwater walls (visible clearly through translucent water!)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), tileMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.15;
  floor.receiveShadow = true;
  group.add(floor);

  const wallN = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.3), tileMat);
  wallN.position.set(0, -0.5, -d * 0.5);
  const wallS = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.3), tileMat);
  wallS.rotation.y = Math.PI;
  wallS.position.set(0, -0.5, d * 0.5);
  const wallW = new THREE.Mesh(new THREE.PlaneGeometry(d, 1.3), tileMat);
  wallW.rotation.y = Math.PI / 2;
  wallW.position.set(-w * 0.5, -0.5, 0);
  const wallE = new THREE.Mesh(new THREE.PlaneGeometry(d, 1.3), tileMat);
  wallE.rotation.y = -Math.PI / 2;
  wallE.position.set(w * 0.5, -0.5, 0);
  group.add(wallN, wallS, wallW, wallE);

  // Underwater steps + chrome ladder
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 0.45), tileMat);
    step.position.set(-w * 0.3, -0.25 - s * 0.3, -d * 0.5 + 0.3 + s * 0.42);
    group.add(step);
  }
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.15, metalness: 0.92 });
  [-0.25, 0.25].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), chromeMat);
    rail.position.set(w * 0.35 + lx, 0.1, -d * 0.5 + 0.08);
    group.add(rail);
  });

  // Underwater glowing LED strip along pool perimeter
  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.08, 0.06), poolGlowMat);
  glowStrip.position.set(0, -0.45, -d * 0.5 + 0.05);
  const glowStripS = glowStrip.clone();
  glowStripS.position.z = d * 0.5 - 0.05;
  group.add(glowStrip, glowStripS);

  // Poolside lounge chairs
  const loungerMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
  [-w * 0.28, w * 0.28].forEach((lx) => {
    const bed = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.35, 6, 10), loungerMat);
    bed.rotation.x = Math.PI / 2;
    bed.scale.set(1.1, 1, 0.4);
    bed.position.set(lx, 0.42, d * 0.5 + 1.8);
    group.add(bed);
  });

  // Transparent See-Through Pool Water Surface (NO transmission lag)
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -0.04;
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  return {
    group,
    pool: {
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      floorY: baseY - 1.12,
      waterY: baseY - 0.04,
    },
    waterMesh,
  };
}

export function buildMeridianWorld(textures: ProceduralTexturePack): BuiltWorld {
  const root = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const stairs: StairVolume[] = [];
  const interactives: InteractiveObject[] = [];
  const doors: DoorAnimState[] = [];
  const pools: PoolBounds[] = [];
  const poolWaterMeshes: THREE.Mesh[] = [];
  const enterableBounds: BuiltWorld['enterableBounds'] = [];
  const trafficSignals: TrafficSignalObj[] = [];
  const streetLightNodes: StreetLightNode[] = [];
  const pooledStreetLights: THREE.PointLight[] = [];
  const buildingWindowGroups: WindowLightGroup[] = [];
  const nightlifeMats: THREE.MeshStandardMaterial[] = [];
  const collectibleMeshes = new Map<string, THREE.Mesh>();

  const chunkMap = new Map<string, WorldChunk>();
  const getChunk = (x: number, z: number): THREE.Group => {
    const cx = Math.floor(x / 140);
    const cz = Math.floor(z / 140);
    const key = `${cx}_${cz}`;
    let ch = chunkMap.get(key);
    if (!ch) {
      ch = { cx, cz, group: new THREE.Group() };
      chunkMap.set(key, ch);
      root.add(ch.group);
    }
    return ch.group;
  };

  // 1. Continuous High-Resolution Terrain Mesh (920x920 with riverbed, hills, cliffs, and sand)
  const segs = 136;
  const terrainGeo = new THREE.PlaneGeometry(920, 920, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = terrainBedHeightAt(vx, vz);
    pos.setY(i, vy);

    const riverDist = Math.abs(vz - riverCenterZ(vx));
    if (riverDist < 10.5 && Math.abs(vx) < 395) {
      c.set(riverDist < 7.5 ? '#57534e' : '#857761'); // Stony riverbed & bank gravel
    } else if (vy < 0.05 && vx > -120 && vx < 120 && vz > 220) {
      c.set('#e0c994');
    } else if (Math.abs(vx) > 382 || Math.abs(vz) > 382) {
      c.set('#d4be8d');
    } else if (vy > 7.5) {
      c.set('#645e58');
    } else if (vy > 2.2) {
      c.set('#365314');
    } else {
      c.set('#3f6212');
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  root.add(terrain);

  // 2. Surrounding Translucent Ocean with Layered Shader Waves & Shoreline Foam
  const oceanGeo = new THREE.PlaneGeometry(2400, 2400, 68, 68);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanUniforms = {
    uTime: { value: 0 },
    uFoamColor: { value: new THREE.Color('#e0f2fe') },
  };
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: '#0369a1',
    roughness: 0.08,
    metalness: 0.22,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    transparent: true,
    opacity: 0.84,
  });
  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.uniforms.uFoamColor = oceanUniforms.uFoamColor;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vOceanWorld;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float shoreAtten = (position.z > 220.0 && position.z < 268.0 && abs(position.x) < 120.0) ? 0.45 : 1.0;
        float w1 = sin(position.x * 0.048 + uTime * 1.45) * 0.22;
        float w2 = cos(position.z * 0.054 - uTime * 1.2) * 0.17;
        float w3 = sin((position.x + position.z) * 0.085 + uTime * 2.15) * 0.08;
        transformed.y += (w1 + w2 + w3) * shoreAtten;
        vOceanWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uFoamColor;
        varying vec3 vOceanWorld;`
      )
      .replace(
        '#include <dithering_fragment>',
        `float bayMask = smoothstep(130.0, 95.0, abs(vOceanWorld.x)) * smoothstep(232.0, 260.0, vOceanWorld.z) * smoothstep(300.0, 265.0, vOceanWorld.z);
        float rimDist = max(abs(vOceanWorld.x), abs(vOceanWorld.z));
        float rimBand = smoothstep(374.0, 392.0, rimDist) * smoothstep(428.0, 396.0, rimDist);
        float ripple = 0.5 + 0.5 * sin(vOceanWorld.z * 0.55 - uTime * 2.6 + sin(vOceanWorld.x * 0.22) * 2.0);
        float foamAmt = clamp((bayMask + rimBand) * ripple * 0.65, 0.0, 0.72);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFoamColor, foamAmt);
        #include <dithering_fragment>`
      );
  };
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -0.65;
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  // 2B. Offshore Boats & Floating Coastal Buoys / Swim Raft
  const boats: AnimatedBoat[] = [];
  const floatingProps: FloatingOceanProp[] = [];
  const buildBoat = (hullColor: string, accentColor: string, isPatrol: boolean) => {
    const g = new THREE.Group();
    const hMat = new THREE.MeshPhysicalMaterial({ color: hullColor, roughness: 0.22, metalness: 0.45, clearcoat: 0.9 });
    const aMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.35 });
    const deckMat = new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.65 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.35, 9.6), hMat);
    hull.position.y = 0.45;
    hull.castShadow = true;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.68, 3.2, 4), hMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.0, 0.65, 0.6);
    bow.position.set(0, 0.52, 6.2);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.4, 3.9), deckMat);
    cabin.position.set(0, 1.68, -0.35);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 4.3), aMat);
    canopy.position.set(0, 2.42, -0.35);
    const navLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({
        color: isPatrol ? '#38bdf8' : '#fef08a',
        emissive: isPatrol ? '#0ea5e9' : '#f59e0b',
        emissiveIntensity: 1.4,
      })
    );
    navLight.position.set(0, 2.7, -0.35);
    g.add(hull, bow, cabin, canopy, navLight);
    return g;
  };
  const yacht = buildBoat('#f8fafc', '#0284c7', false);
  root.add(yacht);
  boats.push({ group: yacht, centerX: -20, centerZ: 345, radiusX: 95, radiusZ: 36, speed: 0.16, phase: 0.4 });
  const patrolBoat = buildBoat('#0f172a', '#eab308', true);
  root.add(patrolBoat);
  boats.push({ group: patrolBoat, centerX: 255, centerZ: 392, radiusX: 70, radiusZ: 32, speed: 0.21, phase: 2.3 });

  const buoyMatRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.2 });
  const buoyBeaconMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#facc15',
    emissiveIntensity: 1.2,
  });
  const buoyCoords: Array<[number, number]> = [
    [-70, 286],
    [0, 294],
    [70, 286],
    [195, 398],
  ];
  buoyCoords.forEach(([bx, bz], idx) => {
    const bg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.7, 12), buoyMatRed);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.4, 8), buoyMatRed);
    mast.position.y = 0.9;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), buoyBeaconMat);
    beacon.position.y = 1.65;
    bg.add(base, mast, beacon);
    bg.position.set(bx, -0.55, bz);
    root.add(bg);
    floatingProps.push({ group: bg, x: bx, z: bz, baseY: 0, phase: idx * 1.4 });
  });
  const swimRaft = new THREE.Group();
  const raftDeck = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.32, 4.2),
    new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.65 })
  );
  const raftRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.9, 0.18),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3 })
  );
  raftRail.position.set(1.8, 0.55, 1.8);
  swimRaft.add(raftDeck, raftRail);
  swimRaft.position.set(22, -0.55, 272);
  root.add(swimRaft);
  floatingProps.push({ group: swimRaft, x: 22, z: 272, baseY: 0.08, phase: 0.9 });

  // Illuminated Showroom Display Pads outside Prestige Auto Dealership
  const padMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.65 });
  const padRingMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.95,
  });
  nightlifeMats.push(padRingMat);
  [
    [-166, -16],
    [-156, -16],
    [-144, -16],
    [-134, -16],
  ].forEach(([px, pz]) => {
    const py = groundHeightAt(px, pz);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.85, 0.16, 24), padMat);
    pad.position.set(px, py + 0.08, pz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.74, 0.06, 8, 28), padRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, py + 0.17, pz);
    root.add(pad, ring);
  });

  // 2C. Coastal River Ribbon Water Surface & Riverbank Rocks
  const riverGeo = new THREE.PlaneGeometry(820, 18, 96, 4);
  riverGeo.rotateX(-Math.PI / 2);
  const rPos = riverGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i);
    const rz = rPos.getZ(i);
    rPos.setZ(i, rz + riverCenterZ(rx));
  }
  riverGeo.computeVertexNormals();
  const riverMat = new THREE.MeshPhysicalMaterial({
    color: '#0284c7',
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 0.95,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    transparent: true,
    opacity: 0.78,
  });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.position.y = -0.58;
  root.add(riverMesh);

  // 3. Road Network with Normal-Mapped Weathered Asphalt, Sidewalks, Perimeter Highway & Bridges
  const roadMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.asphalt,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.84,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    map: textures.sidewalk,
    roughness: 0.86,
    metalness: 0.03,
  });

  const roadSpan = PERIMETER_HIGHWAY * 2 + 14;
  // Split N-S avenues north/south of the river so roads stop cleanly at bridge abutments instead of cutting through water
  const northLen = 92 + PERIMETER_HIGHWAY; // -363 .. +91 -> len 454
  const southLen = PERIMETER_HIGHWAY - 117; // +117 .. +363 -> len 246
  for (const rx of [...ROAD_X, -PERIMETER_HIGHWAY, PERIMETER_HIGHWAY]) {
    // North segment (-363 .. +91)
    const rN = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, northLen), roadMat);
    rN.rotation.x = -Math.PI / 2;
    rN.position.set(rx, 0.04, -PERIMETER_HIGHWAY + northLen * 0.5 - 7);
    rN.receiveShadow = true;
    root.add(rN);

    // South segment (+117 .. +363)
    const rS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, southLen), roadMat);
    rS.rotation.x = -Math.PI / 2;
    rS.position.set(rx, 0.04, 117 + southLen * 0.5);
    rS.receiveShadow = true;
    root.add(rS);

    [-1, 1].forEach((side) => {
      const swN = new THREE.Mesh(new THREE.BoxGeometry(SIDEWALK_WIDTH, 0.14, northLen), sidewalkMat);
      swN.position.set(rx + side * (ROAD_WIDTH * 0.5 + SIDEWALK_WIDTH * 0.5), 0.07, -PERIMETER_HIGHWAY + northLen * 0.5 - 7);
      swN.receiveShadow = true;
      const swS = new THREE.Mesh(new THREE.BoxGeometry(SIDEWALK_WIDTH, 0.14, southLen), sidewalkMat);
      swS.position.set(rx + side * (ROAD_WIDTH * 0.5 + SIDEWALK_WIDTH * 0.5), 0.07, 117 + southLen * 0.5);
      swS.receiveShadow = true;
      root.add(swN, swS);
    });
  }

  for (const rz of [...ROAD_Z, -PERIMETER_HIGHWAY, PERIMETER_HIGHWAY]) {
    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadSpan), roadMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.rotation.z = Math.PI / 2;
    rMesh.position.set(0, 0.045, rz);
    rMesh.receiveShadow = true;
    root.add(rMesh);

    [-1, 1].forEach((side) => {
      const sw = new THREE.Mesh(
        new THREE.BoxGeometry(roadSpan, 0.14, SIDEWALK_WIDTH),
        sidewalkMat
      );
      sw.position.set(0, 0.068, rz + side * (ROAD_WIDTH * 0.5 + SIDEWALK_WIDTH * 0.5));
      sw.receiveShadow = true;
      root.add(sw);
    });
  }

  // Zebra Crosswalks at Core Downtown Intersections
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 });
  for (const ix of [-120, -60, 0, 60, 120]) {
    for (const iz of [-60, 0, 60]) {
      for (let b = -4.5; b <= 4.5; b += 1.8) {
        const z1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.6), stripeMat);
        z1.rotation.x = -Math.PI / 2;
        z1.position.set(ix + b, 0.06, iz + ROAD_WIDTH * 0.5 + 1.4);
        const z2 = z1.clone();
        z2.position.z = iz - ROAD_WIDTH * 0.5 - 1.4;
        root.add(z1, z2);
      }
    }
  }

  // 3B. Multi-Lane River Bridges (Cambered Driveable Decks + Flagship Suspension Pylons & Arches)
  const bridgeConcreteMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.72, metalness: 0.15 });
  const bridgeCableMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.88 });
  const bridgeAccentMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.75,
  });
  nightlifeMats.push(bridgeAccentMat);

  BRIDGES.forEach((br) => {
    const bg = new THREE.Group();
    const spanSegs = 12;
    const stepLen = br.length / spanSegs;
    for (let s = 0; s < spanSegs; s++) {
      const z0 = -br.length * 0.5 + s * stepLen;
      const z1 = z0 + stepLen;
      const y0 = bridgeHeightAt(br.x, br.z + z0) ?? 0;
      const y1 = bridgeHeightAt(br.x, br.z + z1) ?? 0;
      const ym = (y0 + y1) * 0.5;
      const dy = y1 - y0;
      const slopeLen = Math.hypot(stepLen, dy);
      const pitch = -Math.atan2(dy, stepLen);

      const deckPiece = new THREE.Mesh(new THREE.BoxGeometry(br.width, 0.5, slopeLen + 0.12), roadMat);
      deckPiece.position.set(br.x, ym - 0.22, br.z + (z0 + z1) * 0.5);
      deckPiece.rotation.x = pitch;
      deckPiece.receiveShadow = true;
      bg.add(deckPiece);

      [-br.width * 0.5 + 0.35, br.width * 0.5 - 0.35].forEach((gxOff) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, slopeLen + 0.1), bridgeConcreteMat);
        rail.position.set(br.x + gxOff, ym + 0.42, br.z + (z0 + z1) * 0.5);
        rail.rotation.x = pitch;
        bg.add(rail);
      });
    }

    // Add iconic architectural arches/pylons on flagship bridges
    const isFlagship = br.archHeight >= 10;
    if (isFlagship) {
      [-br.width * 0.5 + 0.4, br.width * 0.5 - 0.4].forEach((px) => {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.7, br.archHeight, 1.1), bridgeConcreteMat);
        pylon.position.set(br.x + px, br.deckHeight + br.archHeight * 0.45, br.z);
        pylon.castShadow = true;
        bg.add(pylon);
        [-9, -5, 5, 9].forEach((czOff) => {
          const stayLen = Math.hypot(czOff, br.archHeight * 0.85);
          const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, stayLen, 6), bridgeCableMat);
          stay.position.set(br.x + px, br.deckHeight + br.archHeight * 0.45, br.z + czOff * 0.5);
          stay.rotation.x = Math.atan2(czOff, br.archHeight * 0.85);
          bg.add(stay);
        });
      });
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(br.width, 0.8, 0.9), bridgeAccentMat);
      crossBeam.position.set(br.x, br.deckHeight + br.archHeight * 0.88, br.z);
      bg.add(crossBeam);
    }

    // Bridge side collision barriers
    [-br.width * 0.5 + 0.25, br.width * 0.5 - 0.25].forEach((gxOff) => {
      colliders.push({
        minX: br.x + gxOff - 0.35,
        maxX: br.x + gxOff + 0.35,
        minZ: br.z - br.length * 0.45,
        maxZ: br.z + br.length * 0.45,
        minY: -1,
        maxY: br.deckHeight + 2.2,
      });
    });

    root.add(bg);
  });

  // Airport Runway + Illuminated Edge Beacons (SW Quadrant)
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 190),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.rotation.z = Math.PI / 2;
  runway.position.set(-250, 0.05, 290);
  runway.receiveShadow = true;
  root.add(runway);
  const runwayBeaconMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#38bdf8',
    emissiveIntensity: 0.8,
  });
  nightlifeMats.push(runwayBeaconMat);
  for (let rx = -335; rx <= -165; rx += 22) {
    [-11, 11].forEach((rzOff) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), runwayBeaconMat);
      b.position.set(rx, 0.2, 290 + rzOff);
      root.add(b);
    });
  }

  // Botanic Commons Central Illuminated Fountain & Pond
  const pond = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 16, 0.25, 32),
    new THREE.MeshPhysicalMaterial({
      color: '#0ea5e9',
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1,
      normalMap: textures.waterNormal,
      transparent: true,
      opacity: 0.62,
    })
  );
  pond.position.set(0, 0.08, -155);
  root.add(pond);
  const fountainPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 2.2, 3.2, 20),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 })
  );
  fountainPillar.position.set(0, 1.6, -155);
  const fountainRingMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#22d3ee',
    emissiveIntensity: 0.6,
  });
  nightlifeMats.push(fountainRingMat);
  const fountainRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.12, 8, 28), fountainRingMat);
  fountainRing.rotation.x = Math.PI / 2;
  fountainRing.position.set(0, 0.22, -155);
  root.add(fountainPillar, fountainRing);

  // Two See-Through Swimming Pools (Coral Bay Grand Hotel Pool + Crestview Villa Pool)
  const resortPool = buildSwimmingPool('pool_hotel', -36, 178, 16, 10, textures, nightlifeMats);
  root.add(resortPool.group);
  pools.push(resortPool.pool);
  poolWaterMeshes.push(resortPool.waterMesh);

  const villaPool = buildSwimmingPool('pool_villa', -235, -216, 12, 7.5, textures, nightlifeMats);
  root.add(villaPool.group);
  pools.push(villaPool.pool);
  poolWaterMeshes.push(villaPool.waterMesh);

  // 4. Rain Puddles
  const puddleGroup = new THREE.Group();
  const puddleGeo = new THREE.CircleGeometry(2.6, 16);
  puddleGeo.rotateX(-Math.PI / 2);
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: '#1e293b',
    roughness: 0.04,
    metalness: 0.4,
    clearcoat: 1,
    transparent: true,
    opacity: 0.65,
  });
  const puddleInst = new THREE.InstancedMesh(puddleGeo, puddleMat, 45);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 45; i++) {
    const rx = ROAD_X[i % ROAD_X.length];
    const rz = -260 + ((i * 73) % 520);
    dummy.position.set(rx + ((i % 3) - 1) * 3.2, 0.06, rz);
    dummy.scale.setScalar(0.6 + (i % 5) * 0.22);
    dummy.updateMatrix();
    puddleInst.setMatrixAt(i, dummy.matrix);
  }
  puddleInst.computeBoundingSphere();
  puddleGroup.add(puddleInst);
  puddleGroup.visible = false;
  root.add(puddleGroup);

  // 5. Buildings (Enterable Glass Buildings + Non-Blocky Detailed City Architecture + Independent Night Window Groups)
  BUILDINGS.forEach((b, bIdx) => {
    if (b.enterable && b.interior) {
      const res = buildEnterableBuilding(b, textures);
      getChunk(b.x, b.z).add(res.group);
      colliders.push(...res.colliders);
      stairs.push(...res.stairs);
      interactives.push(...res.interactives);
      doors.push(...res.doors);
      enterableBounds.push({
        building: b,
        bounds: res.bounds,
        floorHeight: res.floorHeight,
        floors: res.floors,
        interiorLights: res.interiorLights,
      });
      res.group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const collectMat = (m: THREE.Material | undefined) => {
          if (m?.userData?.isBuildingWindowMat) {
            buildingWindowGroups.push({
              mat: m as THREE.MeshStandardMaterial,
              mode: b.category === 'house' ? 'residential' : b.category === 'hotel' || b.category === 'hospital' || b.category === 'police' ? 'allNight' : 'commercial',
              phase: (bIdx * 1.37) % (Math.PI * 2),
            });
          }
        };
        if (mesh.isMesh && Array.isArray(mesh.material)) {
          mesh.material.forEach(collectMat);
        } else if (mesh.isMesh) {
          collectMat(mesh.material as THREE.Material);
        }
      });
    } else {
      const g = new THREE.Group();
      const baseY = groundHeightAt(b.x, b.z);
      g.position.set(b.x, baseY, b.z);
      g.rotation.y = b.rotationY;

      const useAltEmissive = bIdx % 2 === 1;
      const isResidential = b.category === 'house' || b.style === 'brick' || b.style === 'cottage';
      const mat = new THREE.MeshStandardMaterial({
        color: b.facadeColor,
        map:
          b.style === 'brick' || b.style === 'cottage'
            ? textures.brickFacade
            : b.style === 'industrial'
            ? textures.industrialFacade
            : textures.skyscraperFacade,
        emissive: isResidential ? '#ffedd5' : '#fef9c3',
        emissiveMap: isResidential
          ? useAltEmissive
            ? textures.brickEmissiveAlt
            : textures.brickEmissive
          : useAltEmissive
          ? textures.skyscraperEmissiveAlt
          : textures.skyscraperEmissive,
        emissiveIntensity: 0,
        normalMap: textures.facadeNormal,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughness: b.style === 'skyscraper' ? 0.28 : 0.7,
        metalness: b.style === 'skyscraper' ? 0.58 : 0.12,
      });
      const mode: WindowLightGroup['mode'] =
        b.category === 'hotel' || b.category === 'hospital' || b.category === 'fuel'
          ? 'allNight'
          : isResidential
          ? 'residential'
          : 'commercial';
      buildingWindowGroups.push({ mat, mode, phase: (bIdx * 0.91) % (Math.PI * 2) });

      const trimMat = new THREE.MeshStandardMaterial({
        color: b.trimColor,
        roughness: 0.35,
        metalness: 0.5,
      });

      if (b.style === 'skyscraper' && bIdx % 3 === 0) {
        // Sculpted stepped / cylindrical executive tower
        const podium = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height * 0.22, b.depth), mat);
        podium.position.y = b.height * 0.11;
        podium.castShadow = true;
        podium.receiveShadow = true;
        const shaftR = Math.min(b.width, b.depth) * 0.44;
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(shaftR * 0.88, shaftR, b.height * 0.78, 20),
          mat
        );
        shaft.position.y = b.height * 0.22 + b.height * 0.39;
        shaft.castShadow = true;
        g.add(podium, shaft);
      } else if (b.style === 'skyscraper') {
        // Stepped modern setback tower
        const tier1 = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height * 0.65, b.depth), mat);
        tier1.position.y = b.height * 0.325;
        tier1.castShadow = true;
        tier1.receiveShadow = true;
        const tier2 = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.8, b.height * 0.35, b.depth * 0.8), mat);
        tier2.position.y = b.height * 0.65 + b.height * 0.175;
        tier2.castShadow = true;
        g.add(tier1, tier2);
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, b.depth), mat);
        body.position.y = b.height * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        g.add(body);
      }

      if (b.style === 'cottage') {
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.78, 3.6, 4),
          trimMat
        );
        roof.rotation.y = Math.PI / 4;
        roof.position.y = b.height + 1.8;
        g.add(roof);
      } else {
        const crownMat = new THREE.MeshStandardMaterial({
          color: b.trimColor,
          emissive: b.trimColor,
          emissiveIntensity: b.style === 'mall' || b.style === 'skyscraper' ? 0.55 : 0.12,
          roughness: 0.3,
        });
        if (b.style === 'mall' || b.style === 'skyscraper') nightlifeMats.push(crownMat);
        const crownW = b.style === 'skyscraper' ? b.width * 0.82 : b.width + 0.6;
        const crownD = b.style === 'skyscraper' ? b.depth * 0.82 : b.depth + 0.6;
        const crown = new THREE.Mesh(new THREE.BoxGeometry(crownW, 0.8, crownD), crownMat);
        crown.position.y = b.height + 0.4;
        g.add(crown);
        if (b.style === 'skyscraper' && b.height >= 34) {
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.48, 8, 12), trimMat);
          spire.position.y = b.height + 4.4;
          const beaconMat = new THREE.MeshStandardMaterial({
            color: '#ef4444',
            emissive: '#ef4444',
            emissiveIntensity: 1.2,
          });
          nightlifeMats.push(beaconMat);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), beaconMat);
          beacon.position.y = b.height + 8.5;
          g.add(spire, beacon);
        }
      }

      // Illuminated Mall / Club / Restaurant Neon Signs & Billboards
      if (b.style === 'mall' || b.category === 'hotel' || b.category === 'restaurant') {
        const neonMat = new THREE.MeshStandardMaterial({
          color: b.trimColor,
          emissive: b.trimColor,
          emissiveIntensity: 1.1,
        });
        nightlifeMats.push(neonMat);
        const neonBar = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.72, 0.55, 0.25), neonMat);
        neonBar.position.set(0, Math.min(b.height - 1, 5.2), b.depth * 0.5 + 0.18);
        g.add(neonBar);
      }

      // Illuminated Rooftop Advertisements / Billboards on Downtown & Vanguard landmarks
      if (b.id === 'dt_3' || b.id === 'sh_1' || b.id === 'wf_1') {
        const bbTex =
          b.id === 'dt_3' ? textures.billboardAuto : b.id === 'sh_1' ? textures.billboardTech : textures.billboardResort;
        const bbMat = new THREE.MeshStandardMaterial({
          map: bbTex,
          emissive: '#ffffff',
          emissiveMap: bbTex,
          emissiveIntensity: 0.7,
          roughness: 0.3,
        });
        nightlifeMats.push(bbMat);
        const bbBoard = new THREE.Mesh(new THREE.BoxGeometry(11, 5.5, 0.4), bbMat);
        bbBoard.position.set(0, b.height + 3.4, b.depth * 0.22);
        const bbLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 8), trimMat);
        bbLegL.position.set(-3.5, b.height + 1.1, b.depth * 0.22);
        const bbLegR = bbLegL.clone();
        bbLegR.position.x = 3.5;
        g.add(bbBoard, bbLegL, bbLegR);
      }

      // Fuel station illuminated canopies & pumps
      if (b.category === 'fuel') {
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(b.width * 1.25, 0.5, b.depth * 1.15), trimMat);
        canopy.position.set(0, 4.4, b.depth * 0.8);
        const canopyNeon = new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: '#fde047',
          emissiveIntensity: 1.0,
        });
        nightlifeMats.push(canopyNeon);
        const lightBand = new THREE.Mesh(new THREE.BoxGeometry(b.width * 1.27, 0.16, b.depth * 1.17), canopyNeon);
        lightBand.position.set(0, 4.2, b.depth * 0.8);
        g.add(canopy, lightBand);
        interactives.push({
          id: `${b.id}_pump`,
          type: 'fuel_pump',
          label: `Refuel Vehicle at ${b.name} ($50)`,
          x: b.x,
          y: baseY + 1,
          z: b.z + b.depth * 0.85,
          radius: 5.5,
          buildingId: b.id,
        });
      }

      // Special Landmark 3D Details (Prison towers, Helipad H-pads, Car Wash bay, Marina Pier, Outdoor ATMs)
      if (b.category === 'prison') {
        const fenceMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7, roughness: 0.4 });
        [-b.width * 0.62, b.width * 0.62].forEach((tx) => {
          [-b.depth * 0.62, b.depth * 0.62].forEach((tz) => {
            const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 14, 8), fenceMat);
            tower.position.set(tx, 7, tz);
            const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 2.8), trimMat);
            cabin.position.set(tx, 14.5, tz);
            g.add(tower, cabin);
          });
        });
      } else if (b.category === 'helipad') {
        const hPadMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
        const hYellowMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.45 });
        nightlifeMats.push(hYellowMat);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.8, 0.25, 24), hPadMat);
        pad.position.y = 0.13;
        const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.8, 28), hYellowMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.28;
        const hL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 4.4), hYellowMat);
        hL.position.set(-1.3, 0.28, 0);
        const hR = hL.clone();
        hR.position.x = 1.3;
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.7), hYellowMat);
        hBar.position.set(0, 0.28, 0);
        g.add(pad, ring, hL, hR, hBar);
      } else if (b.category === 'car_wash') {
        const washMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#38bdf8', emissiveIntensity: 0.9 });
        nightlifeMats.push(washMat);
        const arch = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.9, 0.5, 1.6), washMat);
        arch.position.set(0, 4.2, b.depth * 0.65);
        g.add(arch);
        interactives.push({
          id: `${b.id}_wash`,
          type: 'shop',
          label: `Use ${b.name} ($45)`,
          x: b.x,
          y: baseY + 1,
          z: b.z + b.depth * 0.75,
          radius: 5.5,
          buildingId: b.id,
          payload: { shopId: b.shopId },
        });
      } else if (b.category === 'marina') {
        const pierMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.75 });
        const pier = new THREE.Mesh(new THREE.BoxGeometry(6, 0.35, 36), pierMat);
        pier.position.set(0, 0.4, 22);
        g.add(pier);
      } else if (b.category === 'atm') {
        const scrMat = new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#34d399', emissiveIntensity: 1.0 });
        nightlifeMats.push(scrMat);
        const scr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.1), scrMat);
        scr.position.set(0, 1.5, b.depth * 0.5 + 0.06);
        g.add(scr);
        interactives.push({
          id: b.id,
          type: 'atm',
          label: `Use ${b.name}`,
          x: b.x,
          y: baseY + 1,
          z: b.z + 1.8,
          radius: 3.0,
          buildingId: b.id,
        });
      } else if (b.category === 'dealer') {
        interactives.push({
          id: `${b.id}_contact`,
          type: 'npc',
          label: 'Speak to Vance (Underground Contact)',
          x: b.x,
          y: baseY + 1,
          z: b.z + b.depth * 0.5 + 2.2,
          radius: 3.6,
          buildingId: b.id,
          payload: {
            npcName: 'Vance',
            dialogue: 'Keep your eyes on the harbor after midnight—big shipments roll through Port Meridian.',
          },
        });
      }

      getChunk(b.x, b.z).add(g);

      if (b.category !== 'helipad') {
        const swap = Math.abs(Math.sin(b.rotationY)) > 0.7;
        const hw = (swap ? b.depth : b.width) * 0.5;
        const hd = (swap ? b.width : b.depth) * 0.5;
        colliders.push({
          minX: b.x - hw,
          maxX: b.x + hw,
          minZ: b.z - hd,
          maxZ: b.z + hd,
          minY: baseY,
          maxY: baseY + b.height,
          buildingId: b.id,
        });
      }
    }
  });

  // 6. Comprehensive City Streetlight System (LED, Traditional, Highway, Residential, Park, Parking, Bridge, Walkway, Harbour)
  const ledNodes: Array<{ x: number; y: number; z: number; rotY: number; scale: number; kind: StreetLightNode['kind'] }> = [];
  const warmNodes: Array<{ x: number; y: number; z: number; rotY: number; scale: number; kind: StreetLightNode['kind'] }> = [];

  for (const rx of ROAD_X) {
    for (let z = -290; z <= 290; z += 68) {
      const isHighway = rx === -180 || rx === 120;
      const isLedDistrict = Math.abs(rx) <= 180 && Math.abs(z) <= 140;
      const node = {
        x: rx + ROAD_WIDTH * 0.5 + 1.35,
        y: isHighway ? 7.6 : 6.0,
        z: z + 14,
        rotY: 0,
        scale: isHighway ? 1.25 : 1.0,
        kind: (isHighway ? 'highway' : isLedDistrict ? 'led' : 'traditional') as StreetLightNode['kind'],
      };
      if (isHighway || isLedDistrict) {
        ledNodes.push(node);
        streetLightNodes.push({ x: node.x - 0.5, y: node.y, z: node.z, color: '#e0f2fe', kind: node.kind });
      } else {
        warmNodes.push(node);
        streetLightNodes.push({ x: node.x - 0.5, y: node.y, z: node.z, color: '#fbbf24', kind: node.kind });
      }
    }
  }

  // Park Bollard & Lantern Lights (Botanic Commons)
  for (let i = 0; i < 10; i++) {
    const px = -72 + i * 16;
    const pz = i % 2 === 0 ? -136 : -174;
    warmNodes.push({ x: px, y: 3.4, z: pz, rotY: 0, scale: 0.58, kind: 'park' });
    streetLightNodes.push({ x: px, y: 3.4, z: pz, color: '#fde68a', kind: 'park' });
  }

  // Parking Lot Floodlights (Vanguard Mall, Dealership, Airport)
  [
    [-152, -72], [-34, -68], [-230, 145], [220, 145],
  ].forEach(([px, pz]) => {
    ledNodes.push({ x: px, y: 7.4, z: pz, rotY: 0, scale: 1.2, kind: 'parking' });
    streetLightNodes.push({ x: px, y: 7.4, z: pz, color: '#f0f9ff', kind: 'parking' });
  });

  // Waterfront Walkway & Decorative Harbor Bridge / Pier Lights
  const bridgeGroup = new THREE.Group();
  const bridgeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.5, 48),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 })
  );
  bridgeDeck.position.set(240, 0.35, 340);
  const bridgeArchMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.65,
  });
  nightlifeMats.push(bridgeArchMat);
  [-4.6, 4.6].forEach((bxOff) => {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(18, 0.32, 8, 28, Math.PI), bridgeArchMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(240 + bxOff, 0.5, 340);
    bridgeGroup.add(arch);
  });
  bridgeGroup.add(bridgeDeck);
  root.add(bridgeGroup);

  for (let i = 0; i < 8; i++) {
    // Boardwalk promenade lamps
    const wx = -92 + i * 26;
    warmNodes.push({ x: wx, y: 4.2, z: 224, rotY: 0, scale: 0.72, kind: 'traditional' });
    streetLightNodes.push({ x: wx, y: 4.2, z: 224, color: '#fde68a', kind: 'traditional' });
  }
  for (let bz = 320; bz <= 360; bz += 13) {
    // Harbour & Bridge dock lamps
    ledNodes.push({ x: 235.5, y: 4.8, z: bz, rotY: 0, scale: 0.8, kind: 'bridge' });
    streetLightNodes.push({ x: 235.5, y: 4.8, z: bz, color: '#7dd3fc', kind: 'harbour' });
  }

  // Harbor Lighthouse with Rotating Night Searchlight Beam
  const lhGroup = new THREE.Group();
  lhGroup.position.set(328, 0, 355);
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.2, 16, 16),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 })
  );
  lhTower.position.y = 8;
  const lhStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.75, 4, 16),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })
  );
  lhStripe.position.y = 9;
  const lhBeaconMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fde047', emissiveIntensity: 1.5 });
  nightlifeMats.push(lhBeaconMat);
  const lhLantern = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.6, 12), lhBeaconMat);
  lhLantern.position.y = 16.8;
  const lighthouseBeamPivot = new THREE.Group();
  lighthouseBeamPivot.position.y = 16.8;
  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(4.5, 28, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  beamCone.rotation.z = Math.PI / 2;
  beamCone.position.x = 14;
  lighthouseBeamPivot.add(beamCone);
  lhGroup.add(lhTower, lhStripe, lhLantern, lighthouseBeamPivot);
  root.add(lhGroup);

  // Build Instanced Poles, Luminaire Bulbs, and Ground Light Pools for LED & Warm Streetlights
  const allPoles = [...ledNodes, ...warmNodes];
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.16, 6.0, 10);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.78 });
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, allPoles.length);

  const bulbGeo = new THREE.CapsuleGeometry(0.14, 0.48, 4, 8);
  bulbGeo.rotateZ(Math.PI / 2);
  const ledBulbMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    emissive: '#bae6fd',
    emissiveIntensity: 0,
  });
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#f59e0b',
    emissiveIntensity: 0,
  });
  const ledBulbInst = new THREE.InstancedMesh(bulbGeo, ledBulbMat, ledNodes.length);
  const warmBulbInst = new THREE.InstancedMesh(bulbGeo, warmBulbMat, warmNodes.length);

  // Ground illumination pool discs (cast realistic light onto roads & sidewalks everywhere!)
  const poolGeo = new THREE.PlaneGeometry(15, 15);
  poolGeo.rotateX(-Math.PI / 2);
  const lightPoolLedMat = new THREE.MeshBasicMaterial({
    map: textures.lightPoolTex,
    color: '#bae6fd',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lightPoolWarmMat = new THREE.MeshBasicMaterial({
    map: textures.lightPoolTex,
    color: '#fbbf24',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const poolLedInst = new THREE.InstancedMesh(poolGeo, lightPoolLedMat, ledNodes.length);
  const poolWarmInst = new THREE.InstancedMesh(poolGeo, lightPoolWarmMat, warmNodes.length);

  allPoles.forEach((n, i) => {
    const sy = n.y / 6.0;
    dummy.position.set(n.x, n.y * 0.5, n.z);
    dummy.rotation.set(0, n.rotY, 0);
    dummy.scale.set(n.scale, sy, n.scale);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
  });

  ledNodes.forEach((n, i) => {
    dummy.position.set(n.x - 0.35, n.y, n.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(n.scale);
    dummy.updateMatrix();
    ledBulbInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(n.x - 1.4, 0.08, n.z);
    dummy.scale.setScalar(n.scale);
    dummy.updateMatrix();
    poolLedInst.setMatrixAt(i, dummy.matrix);
  });

  warmNodes.forEach((n, i) => {
    dummy.position.set(n.x - 0.35, n.y, n.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(n.scale);
    dummy.updateMatrix();
    warmBulbInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(n.x - 1.2, 0.08, n.z);
    dummy.scale.setScalar(n.scale);
    dummy.updateMatrix();
    poolWarmInst.setMatrixAt(i, dummy.matrix);
  });

  poleInst.computeBoundingSphere();
  ledBulbInst.computeBoundingSphere();
  warmBulbInst.computeBoundingSphere();
  poolLedInst.computeBoundingSphere();
  poolWarmInst.computeBoundingSphere();
  root.add(poleInst, ledBulbInst, warmBulbInst, poolLedInst, poolWarmInst);

  // 6 Dynamic Pooled PointLights relocated around player/camera every frame to illuminate nearby vehicles & pedestrians!
  for (let i = 0; i < 6; i++) {
    const pl = new THREE.PointLight('#fde68a', 0, 34, 1.5);
    pl.position.set(0, 6, 0);
    root.add(pl);
    pooledStreetLights.push(pl);
  }

  // Volumetric Nighttime Fog System (Streetlight Mist Cones + Lowland Fog Banks + Drifting Wisps)
  const volumetricInputs = [
    ...ledNodes.map((n) => ({
      x: n.x - 0.35,
      y: n.y,
      z: n.z,
      scale: n.scale,
      color: n.kind === 'bridge' ? '#7dd3fc' : n.kind === 'parking' ? '#f0f9ff' : '#bae6fd',
    })),
    ...warmNodes.map((n) => ({
      x: n.x - 0.35,
      y: n.y,
      z: n.z,
      scale: n.scale,
      color: n.kind === 'park' ? '#fde68a' : '#fbbf24',
    })),
  ];
  const volumetricFog = createVolumetricFogSystem(volumetricInputs, LOW_LYING_FOG_ZONES);
  root.add(volumetricFog.group);

  // 7. Traffic Signals at major intersections (Red / Amber / Green!)
  const signalIntersections: Array<[number, number]> = [
    [0, 0],
    [-60, 0],
    [60, 0],
    [-120, 0],
    [120, 0],
    [0, -60],
    [0, 60],
    [-120, -60],
    [120, 60],
  ];
  for (const [ix, iz] of signalIntersections) {
    const sg = new THREE.Group();
    sg.position.set(ix + ROAD_WIDTH * 0.5 + 1.2, 0, iz + ROAD_WIDTH * 0.5 + 1.2);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.8, 10), poleMat);
    mast.position.y = 2.4;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.28, 0.46), poleMat);
    head.position.y = 4.7;
    const nsRed = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.0 });
    const nsAmber = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.08 });
    const nsGreen = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 0.08 });
    const ewRed = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.08 });
    const ewAmber = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.08 });
    const ewGreen = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.0 });

    const bulbS = new THREE.SphereGeometry(0.12, 10, 10);
    const l1 = new THREE.Mesh(bulbS, nsRed);
    l1.position.set(0, 5.05, 0.24);
    const l2 = new THREE.Mesh(bulbS, nsAmber);
    l2.position.set(0, 4.7, 0.24);
    const l3 = new THREE.Mesh(bulbS, nsGreen);
    l3.position.set(0, 4.35, 0.24);

    const l4 = new THREE.Mesh(bulbS, ewRed);
    l4.position.set(0.24, 5.05, 0);
    const l5 = new THREE.Mesh(bulbS, ewAmber);
    l5.position.set(0.24, 4.7, 0);
    const l6 = new THREE.Mesh(bulbS, ewGreen);
    l6.position.set(0.24, 4.35, 0);

    sg.add(mast, head, l1, l2, l3, l4, l5, l6);
    root.add(sg);
    trafficSignals.push({ x: ix, z: iz, nsRed, nsAmber, nsGreen, ewRed, ewAmber, ewGreen });
  }

  // 8. Non-Blocky Organic Trees & Coastal Palms (Multi-cluster smooth canopies!)
  const deciduousCoords: Array<[number, number, string]> = [];
  for (let i = 0; i < 48; i++) {
    const tx = -95 + ((i * 37) % 190);
    const tz = -225 + ((i * 53) % 90);
    if (Math.hypot(tx, tz + 155) > 22) deciduousCoords.push([tx, tz, '#22c55e']);
  }
  for (let i = 0; i < 70; i++) {
    const tx = -385 + ((i * 41) % 175);
    const tz = -385 + ((i * 67) % 145);
    if (Math.abs(tx + 300) > 12 && Math.abs(tz + 300) > 12) {
      deciduousCoords.push([tx, tz, '#15803d']);
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.0, 12);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 });
  const sphereGeo = new THREE.SphereGeometry(1.7, 14, 12);
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, deciduousCoords.length);
  // 3 overlapping organic foliage spheres per tree for rich non-blocky silhouette
  const canopyInst = new THREE.InstancedMesh(sphereGeo, canopyMat, deciduousCoords.length * 3);
  const tColor = new THREE.Color();

  deciduousCoords.forEach(([tx, tz, hex], i) => {
    const ty = groundHeightAt(tx, tz);
    const sc = 0.85 + (i % 5) * 0.12;
    dummy.position.set(tx, ty + 1.5 * sc, tz);
    dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    const offsets: Array<[number, number, number, number]> = [
      [0, 3.8 * sc, 0, 1.05 * sc],
      [-0.85 * sc, 3.3 * sc, 0.45 * sc, 0.78 * sc],
      [0.8 * sc, 3.45 * sc, -0.4 * sc, 0.82 * sc],
    ];
    offsets.forEach(([ox, oy, oz, rSc], j) => {
      const idx = i * 3 + j;
      dummy.position.set(tx + ox, ty + oy, tz + oz);
      dummy.scale.set(rSc, rSc * 0.85, rSc);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(idx, dummy.matrix);
      tColor.set(hex).offsetHSL(0, 0, ((i + j) % 3 - 1) * 0.05);
      canopyInst.setColorAt(idx, tColor);
    });
  });
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  root.add(trunkInst, canopyInst);

  // Coral Bay Arched Coconut Palms
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#78553a', roughness: 0.88 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.65, side: THREE.DoubleSide });
  for (let i = 0; i < 22; i++) {
    const tx = -94 + i * 8.6;
    const tz = 232 + (i % 2) * 10;
    const ty = groundHeightAt(tx, tz);
    const pg = new THREE.Group();
    pg.position.set(tx, ty, tz);
    pg.rotation.y = (i * 0.7) % (Math.PI * 2);
    const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 5.4, 10), palmTrunkMat);
    pt.position.y = 2.7;
    pt.rotation.z = 0.08;
    pg.add(pt);
    for (let f = 0; f < 6; f++) {
      const frond = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.8, 4, 8), palmLeafMat);
      frond.scale.set(1.3, 1, 0.16);
      const ang = (f / 6) * Math.PI * 2;
      frond.position.set(-0.2 + Math.cos(ang) * 1.1, 5.25, Math.sin(ang) * 1.1);
      frond.rotation.y = -ang;
      frond.rotation.z = Math.PI / 2.6;
      pg.add(frond);
    }
    root.add(pg);
  }

  // 9. Outdoor Benches (Sittable!)
  const benchCoords: Array<[number, number]> = [
    [-25, -155],
    [25, -155],
    [-40, 222],
    [40, 222],
  ];
  benchCoords.forEach(([bx, bz], idx) => {
    const bg = new THREE.Group();
    const seat = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 1.9, 6, 10),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.7 })
    );
    seat.rotation.z = Math.PI / 2;
    seat.scale.set(0.55, 1, 2.2);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 1.9, 6, 10),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.7 })
    );
    back.rotation.z = Math.PI / 2;
    back.scale.set(1.8, 1, 0.45);
    back.position.set(0, 0.76, -0.28);
    bg.add(seat, back);
    bg.position.set(bx, groundHeightAt(bx, bz), bz);
    root.add(bg);
    interactives.push({
      id: `park_bench_${idx}`,
      type: 'chair',
      label: 'Sit on Park Bench',
      x: bx,
      y: groundHeightAt(bx, bz) + 0.6,
      z: bz,
      radius: 2.5,
    });
  });

  // 10. Horizon Collectible Orbs
  const orbGeo = new THREE.OctahedronGeometry(0.65, 1);
  const orbMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#f59e0b',
    emissiveIntensity: 0.9,
    metalness: 0.85,
    roughness: 0.15,
  });
  for (const col of COLLECTIBLE_LOCATIONS) {
    const y = groundHeightAt(col.x, col.z) + 1.3;
    const mesh = new THREE.Mesh(orbGeo, orbMat);
    mesh.position.set(col.x, y, col.z);
    root.add(mesh);
    collectibleMeshes.set(col.id, mesh);
    interactives.push({
      id: col.id,
      type: 'collectible',
      label: `Collect ${col.label}`,
      x: col.x,
      y,
      z: col.z,
      radius: 2.8,
      payload: { orbId: col.id, orbName: col.label },
    });
  }

  // 10B. GPU Wind-Animated Instanced Grass & Meadow Wildflowers (Zero CPU Loop Overhead!)
  const grassMaxCount = 5200;
  const bladeGeo = new THREE.ConeGeometry(0.085, 0.58, 3, 1);
  bladeGeo.translate(0, 0.29, 0);
  const grassUniforms = { uTime: { value: 0 } };
  const grassBladeMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.78,
    metalness: 0.02,
  });
  grassBladeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hFactor = clamp(position.y * 1.7, 0.0, 1.0);
        float sway = sin(uTime * 2.1 + instanceMatrix[3][0] * 0.19 + instanceMatrix[3][2] * 0.14) * 0.14;
        float gust = cos(uTime * 3.4 + instanceMatrix[3][0] * 0.31) * 0.05;
        transformed.x += (sway + gust) * hFactor * hFactor;
        transformed.z += sway * 0.45 * hFactor * hFactor;`
      );
  };
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassBladeMat, grassMaxCount);
  const grassCol = new THREE.Color();
  let placedGrass = 0;

  const grassClusters: Array<[number, number, number, number]> = [
    [-110, 110, -230, -130], // Botanic Commons
    [-380, -195, -380, -225], // Timber Ridge hills
    [295, 385, -240, 20], // Cedar Creek countryside
    [-180, -125, -295, -135], // Crestview lawns
    [130, 285, -245, -130], // University campus quad
  ];

  for (let i = 0; i < grassMaxCount * 2 && placedGrass < grassMaxCount; i++) {
    const reg = grassClusters[i % grassClusters.length];
    const h1 = Math.abs(Math.sin((i + 1) * 12.9898) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin((i + 1) * 78.233) * 29183.12) % 1;
    const gx = reg[0] + h1 * (reg[1] - reg[0]);
    const gz = reg[2] + h2 * (reg[3] - reg[2]);
    if (isOnRoad(gx, gz) || isInRiverChannel(gx, gz)) continue;
    let inBuilding = false;
    for (const b of BUILDINGS) {
      if (Math.abs(gx - b.x) < b.width * 0.65 && Math.abs(gz - b.z) < b.depth * 0.65) {
        inBuilding = true;
        break;
      }
    }
    if (inBuilding) continue;

    const gy = terrainBedHeightAt(gx, gz);
    if (gy < 0.02 && gz > 220) continue;
    dummy.position.set(gx, gy, gz);
    dummy.rotation.set(0, (h1 * Math.PI * 2), 0);
    const s = 0.72 + h2 * 0.75;
    dummy.scale.set(s, 0.8 + (i % 4) * 0.22, s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    if (i % 19 === 0) {
      grassCol.set(i % 38 === 0 ? '#fde047' : '#f472b6'); // Meadow wildflowers
    } else {
      grassCol.set('#4d7c0f').offsetHSL(0.02 * (h1 - 0.5), 0.08, 0.08 * (h2 - 0.5));
    }
    grassInst.setColorAt(placedGrass, grassCol);
    placedGrass++;
  }
  grassInst.count = Math.floor(placedGrass * 0.85);
  grassInst.computeBoundingSphere();
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  root.add(grassInst);

  // 11. Dynamic Rain Particle System
  const rainCount = 1600;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 90;
    rainPositions[i * 3 + 1] = Math.random() * 40;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: '#bae6fd',
    size: 0.28,
    transparent: true,
    opacity: 0.65,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  root.add(rainPoints);

  return {
    root,
    chunks: Array.from(chunkMap.values()),
    colliders,
    stairs,
    interactives,
    doors,
    pools,
    enterableBounds,
    trafficSignals,
    roadMat,
    puddleGroup,
    ledBulbMat,
    warmBulbMat,
    lightPoolLedMat,
    lightPoolWarmMat,
    nightlifeMats,
    streetLightNodes,
    pooledStreetLights,
    buildingWindowGroups,
    poolWaterMeshes,
    lighthouseBeamPivot,
    volumetricFog,
    collectibleMeshes,
    oceanMesh,
    oceanUniforms,
    grassInst,
    grassMaxCount: placedGrass,
    grassUniforms,
    boats,
    floatingProps,
    rainPoints,
  };
}

export function clampToWorldBounds(x: number, z: number): { x: number; z: number } {
  const limit = WORLD_HALF_SIZE - 8;
  return {
    x: Math.max(-limit, Math.min(limit, x)),
    z: Math.max(-limit, Math.min(limit, z)),
  };
}
