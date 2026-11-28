import * as THREE from 'three';
import { BuildingDef, InteractiveObject, StairVolume } from '../types/game';
import { ProceduralTexturePack } from './textures';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  buildingId?: string;
}

export interface DoorAnimState {
  pivot: THREE.Group;
  isOpen: boolean;
  targetAngle: number;
  currentAngle: number;
  interactiveId: string;
}

export interface InteriorBuildResult {
  group: THREE.Group;
  colliders: BoxCollider[];
  stairs: StairVolume[];
  interactives: InteractiveObject[];
  doors: DoorAnimState[];
  interiorLights: THREE.PointLight[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  floorHeight: number;
  floors: number;
}

function localToWorld(
  bx: number,
  bz: number,
  rotY: number,
  lx: number,
  lz: number
): { x: number; z: number } {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return {
    x: bx + lx * c + lz * s,
    z: bz - lx * s + lz * c,
  };
}

function addLocalWallCollider(
  colliders: BoxCollider[],
  bx: number,
  bz: number,
  rotY: number,
  lx: number,
  lz: number,
  w: number,
  d: number,
  minY: number,
  maxY: number,
  buildingId: string
) {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wx = bx + lx * c + lz * s;
  const wz = bz - lx * s + lz * c;
  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  const hw = (swap ? d : w) * 0.5;
  const hd = (swap ? w : d) * 0.5;
  colliders.push({
    minX: wx - hw,
    maxX: wx + hw,
    minZ: wz - hd,
    maxZ: wz + hd,
    minY,
    maxY,
    buildingId,
  });
}

function createFurniturePiece(
  type: 'sofa' | 'table' | 'chair' | 'bed' | 'tv' | 'computer' | 'counter' | 'fridge' | 'wardrobe' | 'lamp' | 'vending' | 'atm' | 'crate' | 'car_podium',
  accentColor: string,
  fabricNormal?: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.64, metalness: 0.06 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.32, metalness: 0.82 });
  const fabric = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.82,
    metalness: 0.03,
    normalMap: fabricNormal || null,
    normalScale: new THREE.Vector2(0.3, 0.3),
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.42, metalness: 0.1 });

  switch (type) {
    case 'sofa': {
      const base = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 2.0, 6, 12), fabric);
      base.rotation.z = Math.PI / 2;
      base.scale.set(0.65, 1, 1.35);
      base.position.y = 0.28;
      const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 2.05, 6, 12), fabric);
      back.rotation.z = Math.PI / 2;
      back.scale.set(1.35, 1, 0.75);
      back.position.set(0, 0.62, -0.34);
      const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.65, 6, 10), fabric);
      armL.rotation.x = Math.PI / 2;
      armL.position.set(-1.18, 0.48, 0);
      const armR = armL.clone();
      armR.position.x = 1.18;
      g.add(base, back, armL, armR);
      break;
    }
    case 'table': {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.07, 24), wood);
      top.scale.set(1.15, 1, 0.78);
      top.position.y = 0.76;
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.72, 14), darkMetal);
      pedestal.position.y = 0.38;
      const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.05, 18), darkMetal);
      baseFoot.position.y = 0.03;
      g.add(top, pedestal, baseFoot);
      break;
    }
    case 'chair': {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.07, 16), fabric);
      seat.position.y = 0.46;
      const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.3, 6, 10), fabric);
      back.rotation.z = Math.PI / 2;
      back.scale.set(1.2, 1, 0.35);
      back.position.set(0, 0.74, -0.22);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.44, 12), darkMetal);
      post.position.y = 0.22;
      const star = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 12), darkMetal);
      star.position.y = 0.03;
      g.add(seat, back, post, star);
      break;
    }
    case 'bed': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 2.5), wood);
      frame.position.y = 0.18;
      const headboard = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 1.85, 6, 10), wood);
      headboard.rotation.z = Math.PI / 2;
      headboard.scale.set(2.2, 1, 0.45);
      headboard.position.set(0, 0.72, -1.2);
      const mattress = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.85, 6, 12), whiteMat);
      mattress.rotation.z = Math.PI / 2;
      mattress.scale.set(0.62, 0.92, 4.4);
      mattress.position.set(0, 0.44, 0.02);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 1.4), fabric);
      blanket.position.set(0, 0.56, 0.45);
      const pillowL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), whiteMat);
      pillowL.scale.set(1.4, 0.38, 0.9);
      pillowL.position.set(-0.44, 0.58, -0.82);
      const pillowR = pillowL.clone();
      pillowR.position.x = 0.44;
      g.add(frame, headboard, mattress, blanket, pillowL, pillowR);
      break;
    }
    case 'tv': {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.52), wood);
      stand.position.y = 0.26;
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.06, 0.06), darkMetal);
      bezel.position.set(0, 1.15, 0);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.74, 0.96),
        new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.65 })
      );
      screen.position.set(0, 1.15, 0.036);
      g.add(stand, bezel, screen);
      break;
    }
    case 'computer': {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.74, 0.8), wood);
      desk.position.y = 0.37;
      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.48, 0.05),
        new THREE.MeshStandardMaterial({ color: '#09090b', emissive: '#22d3ee', emissiveIntensity: 0.6 })
      );
      monitor.position.set(0, 1.05, -0.15);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.1, 0.22, 10), darkMetal);
      stand.position.set(0, 0.82, -0.18);
      g.add(desk, stand, monitor);
      break;
    }
    case 'counter': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.02, 0.88), wood);
      body.position.y = 0.51;
      const top = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.1, 1.04), whiteMat);
      top.position.y = 1.06;
      g.add(body, top);
      break;
    }
    case 'fridge': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.05, 0.9), whiteMat);
      body.position.y = 1.025;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 8), darkMetal);
      handle.position.set(0.36, 1.25, 0.48);
      g.add(body, handle);
      break;
    }
    case 'wardrobe': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.75), wood);
      body.position.y = 1.1;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.0, 0.04), darkMetal);
      seam.position.set(0, 1.1, 0.38);
      g.add(body, seam);
      break;
    }
    case 'lamp': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.16, 1.65, 12), darkMetal);
      pole.position.y = 0.825;
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.36, 0.36, 16, 1, true),
        new THREE.MeshStandardMaterial({
          color: '#fef3c7',
          emissive: '#fde68a',
          emissiveIntensity: 0.95,
          side: THREE.DoubleSide,
        })
      );
      shade.position.y = 1.7;
      g.add(pole, shade);
      break;
    }
    case 'vending': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.85), fabric);
      body.position.y = 1.0;
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.1, 0.06),
        new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.55 })
      );
      glass.position.set(0, 1.2, 0.44);
      g.add(body, glass);
      break;
    }
    case 'atm': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.6, 0.65), darkMetal);
      body.position.y = 0.8;
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.4, 0.05),
        new THREE.MeshStandardMaterial({ color: '#022c22', emissive: '#10b981', emissiveIntensity: 0.85 })
      );
      screen.position.set(0, 1.12, 0.33);
      g.add(body, screen);
      break;
    }
    case 'crate': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), wood);
      box.position.y = 0.7;
      g.add(box);
      break;
    }
    case 'car_podium': {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.4, 0.25, 28),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.18, metalness: 0.82 })
      );
      pad.position.y = 0.125;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3.22, 0.05, 8, 32),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.9 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.25;
      const bodyMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.75, 2.4, 8, 16),
        new THREE.MeshPhysicalMaterial({ color: '#dc2626', metalness: 0.86, roughness: 0.18, clearcoat: 1 })
      );
      bodyMesh.rotation.x = Math.PI / 2;
      bodyMesh.scale.set(1.25, 1.0, 0.52);
      bodyMesh.position.y = 0.66;
      const cabMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.82, 16, 12),
        new THREE.MeshPhysicalMaterial({
          color: '#93c5fd',
          roughness: 0.05,
          clearcoat: 1,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
        })
      );
      cabMesh.scale.set(0.95, 0.52, 1.3);
      cabMesh.position.set(0, 0.98, -0.15);
      g.add(pad, ring, bodyMesh, cabMesh);
      break;
    }
  }
  return g;
}

function addWindowedWallSection(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  width: number,
  totalH: number,
  wallThick: number,
  rotateY: number,
  extMat: THREE.Material,
  trimMat: THREE.Material,
  glassMat: THREE.Material
) {
  const segGroup = new THREE.Group();
  segGroup.position.set(x, 0, z);
  segGroup.rotation.y = rotateY;

  const sillH = 0.95;
  const winH = Math.min(2.3, totalH - 1.55);
  const topH = totalH - sillH - winH;

  // Lower solid knee wall
  const sill = new THREE.Mesh(new THREE.BoxGeometry(width, sillH, wallThick), extMat);
  sill.position.y = sillH * 0.5;
  sill.castShadow = true;
  sill.receiveShadow = true;
  segGroup.add(sill);

  // Upper lintel wall
  if (topH > 0.1) {
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(width, topH, wallThick), extMat);
    topWall.position.y = sillH + winH + topH * 0.5;
    topWall.castShadow = true;
    segGroup.add(topWall);
  }

  // Left & Right structural piers
  const pierW = Math.min(0.95, width * 0.18);
  const glassW = Math.max(0.6, width - pierW * 2);
  const pierL = new THREE.Mesh(new THREE.BoxGeometry(pierW, winH, wallThick), extMat);
  pierL.position.set(-width * 0.5 + pierW * 0.5, sillH + winH * 0.5, 0);
  const pierR = new THREE.Mesh(new THREE.BoxGeometry(pierW, winH, wallThick), extMat);
  pierR.position.set(width * 0.5 - pierW * 0.5, sillH + winH * 0.5, 0);
  segGroup.add(pierL, pierR);

  // See-through reflective glass pane + central mullion
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(glassW, winH), glassMat);
  glassPane.position.set(0, sillH + winH * 0.5, 0);
  glassPane.renderOrder = 2;
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, winH, 0.14), trimMat);
  mullion.position.set(0, sillH + winH * 0.5, 0);
  const sillLedge = new THREE.Mesh(new THREE.BoxGeometry(glassW + 0.2, 0.08, wallThick + 0.12), trimMat);
  sillLedge.position.set(0, sillH, 0);
  segGroup.add(glassPane, mullion, sillLedge);

  group.add(segGroup);
}

export function buildEnterableBuilding(
  b: BuildingDef,
  textures: ProceduralTexturePack
): InteriorBuildResult {
  const group = new THREE.Group();
  group.position.set(b.x, 0, b.z);
  group.rotation.y = b.rotationY;

  const style = b.interior!;
  const floors = style.floors || 1;
  const floorHeight = Math.max(4.0, b.height / floors);
  const w = b.width;
  const d = b.depth;
  const wallThick = 0.45;

  const colliders: BoxCollider[] = [];
  const stairs: StairVolume[] = [];
  const interactives: InteractiveObject[] = [];
  const doors: DoorAnimState[] = [];
  const interiorLights: THREE.PointLight[] = [];

  const extMat = new THREE.MeshStandardMaterial({
    color: b.facadeColor,
    map: b.style === 'brick' ? textures.brickFacade : b.style === 'industrial' ? textures.industrialFacade : textures.skyscraperFacade,
    emissive: '#ffffff',
    emissiveMap: b.style === 'brick' ? textures.brickEmissive : textures.skyscraperEmissive,
    emissiveIntensity: 0.0,
    normalMap: textures.facadeNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.6,
    metalness: b.style === 'skyscraper' ? 0.5 : 0.15,
  });
  extMat.userData.isBuildingWindowMat = true;

  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#bae6fd',
    roughness: 0.05,
    metalness: 0.1,
    clearcoat: 1.0,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.38, metalness: 0.42 });
  const wallIntMat = new THREE.MeshStandardMaterial({ color: style.wallColor, roughness: 0.82, metalness: 0.02 });
  const floorTex = style.layoutType === 'apartment' || style.layoutType === 'restaurant' || style.layoutType === 'hotel' ? textures.woodFloor : textures.tileFloor;
  const floorMat = new THREE.MeshStandardMaterial({
    color: style.floorColor,
    map: floorTex,
    roughness: 0.52,
    metalness: 0.08,
  });

  // Ground + upper floors + glowing ceiling panels (visible from outside through glass at night!)
  const ceilingFixtureMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: style.lightingColor,
    emissiveIntensity: 0.35,
  });
  ceilingFixtureMat.userData.isBuildingWindowMat = true;

  for (let fl = 0; fl < floors; fl++) {
    const fy = fl * floorHeight;
    if (fl === 0) {
      const fSlab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.2, d - 0.2), floorMat);
      fSlab.position.set(0, 0.04, 0);
      fSlab.receiveShadow = true;
      group.add(fSlab);
    } else {
      // Main left floor slab (x: -w/2 .. +0.18w) leaving clear stairwell on right
      const leftW = w * 0.66;
      const leftSlab = new THREE.Mesh(new THREE.BoxGeometry(leftW, 0.22, d - 0.3), floorMat);
      leftSlab.position.set(-w * 0.5 + leftW * 0.5 + 0.1, fy, 0);
      leftSlab.receiveShadow = true;
      group.add(leftSlab);

      // Upper landing slab behind top of stairs so climbing onto upper floor is seamless
      const rightW = w - leftW - 0.35;
      const landD = d * 0.22;
      const landSlab = new THREE.Mesh(new THREE.BoxGeometry(rightW, 0.22, landD), floorMat);
      landSlab.position.set(w * 0.5 - rightW * 0.5 - 0.12, fy, -d * 0.5 + landD * 0.5 + 0.15);
      landSlab.receiveShadow = true;
      group.add(landSlab);
    }

    // Ceiling light panel strip (glows warmly through transparent front/side windows!)
    const lightFixture = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.45, 0.08, 1.2),
      ceilingFixtureMat
    );
    lightFixture.position.set(0, fy + floorHeight - 0.28, 0);
    group.add(lightFixture);

    // Real interior PointLight (ambient glow at night + bright boost when inside)
    const pLight = new THREE.PointLight(style.lightingColor, 0, Math.max(w, d) * 1.45, 1.4);
    pLight.position.set(0, fy + floorHeight - 0.65, 0);
    group.add(pLight);
    interiorLights.push(pLight);
  }

  // Roof slab
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), trimMat);
  roof.position.set(0, floors * floorHeight, 0);
  roof.castShadow = true;
  group.add(roof);

  // Perimeter walls with large see-through glass windows!
  const totalH = floors * floorHeight;
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(w, totalH, wallThick),
    [extMat, extMat, extMat, extMat, wallIntMat, extMat]
  );
  backWall.position.set(0, totalH * 0.5, -d * 0.5 + wallThick * 0.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);
  addLocalWallCollider(colliders, b.x, b.z, b.rotationY, 0, -d * 0.5 + wallThick * 0.5, w, wallThick, 0, totalH, b.id);

  // Left & Right side walls with see-through glass picture windows
  addWindowedWallSection(group, -w * 0.5 + wallThick * 0.5, 0, 0, d, totalH, wallThick, Math.PI / 2, extMat, trimMat, windowGlassMat);
  addLocalWallCollider(colliders, b.x, b.z, b.rotationY, -w * 0.5 + wallThick * 0.5, 0, wallThick, d, 0, totalH, b.id);

  addWindowedWallSection(group, w * 0.5 - wallThick * 0.5, 0, 0, d, totalH, wallThick, Math.PI / 2, extMat, trimMat, windowGlassMat);
  addLocalWallCollider(colliders, b.x, b.z, b.rotationY, w * 0.5 - wallThick * 0.5, 0, wallThick, d, 0, totalH, b.id);

  // Front wall split around doorway (door width = 3.2m, height = 3.1m) WITH see-through glass storefront windows!
  const doorW = 3.2;
  const doorH = 3.1;
  const sideW = (w - doorW) * 0.5;
  addWindowedWallSection(group, -(doorW * 0.5 + sideW * 0.5), 0, d * 0.5 - wallThick * 0.5, sideW, totalH, wallThick, 0, extMat, trimMat, windowGlassMat);
  addWindowedWallSection(group, doorW * 0.5 + sideW * 0.5, 0, d * 0.5 - wallThick * 0.5, sideW, totalH, wallThick, 0, extMat, trimMat, windowGlassMat);

  const fTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, totalH - doorH, wallThick), extMat);
  fTop.position.set(0, doorH + (totalH - doorH) * 0.5, d * 0.5 - wallThick * 0.5);
  group.add(fTop);

  addLocalWallCollider(colliders, b.x, b.z, b.rotationY, -(doorW * 0.5 + sideW * 0.5), d * 0.5 - wallThick * 0.5, sideW, wallThick, 0, totalH, b.id);
  addLocalWallCollider(colliders, b.x, b.z, b.rotationY, doorW * 0.5 + sideW * 0.5, d * 0.5 - wallThick * 0.5, sideW, wallThick, 0, totalH, b.id);

  // Illuminated shop/building neon fascia sign above entrance
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(w * 0.72, 9.5), 0.92, 0.25),
    new THREE.MeshStandardMaterial({
      color: style.accentColor,
      emissive: style.accentColor,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    })
  );
  signMesh.position.set(0, doorH + 0.78, d * 0.5 + 0.16);
  group.add(signMesh);

  // Hinged Openable Front Door (clear reflective framed glass door!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorW * 0.5, 0.1, d * 0.5 - wallThick * 0.5);
  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(doorW * 0.96, doorH - 0.12, 0.08),
    windowGlassMat
  );
  doorPanel.position.set(doorW * 0.48, (doorH - 0.12) * 0.5, 0);
  doorPanel.renderOrder = 2;
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.96, 0.12, 0.11), trimMat);
  doorFrame.position.set(doorW * 0.48, 0.06, 0);
  const doorHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), trimMat);
  doorHandle.position.set(doorW * 0.86, 1.15, 0.07);
  doorPivot.add(doorPanel, doorFrame, doorHandle);
  group.add(doorPivot);

  const doorWorld = localToWorld(b.x, b.z, b.rotationY, 0, d * 0.5);
  const doorId = `${b.id}_door`;
  doors.push({
    pivot: doorPivot,
    isOpen: false,
    targetAngle: 0,
    currentAngle: 0,
    interactiveId: doorId,
  });
  interactives.push({
    id: doorId,
    type: 'door',
    label: `Open / Close ${b.name} Door`,
    x: doorWorld.x,
    y: 1.2,
    z: doorWorld.z,
    radius: 3.4,
    buildingId: b.id,
  });

  // Interior Stairs (solid stepped geometry + handrails + StairVolume) & Elevator
  if (floors > 1) {
    const stairX = w * 0.32;
    const stairW = Math.min(2.6, w * 0.24);
    const startZ = d * 0.22;
    const endZ = -d * 0.28;
    const stairRun = startZ - endZ;
    const stepsPerFlight = 14;
    const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.78, roughness: 0.24 });
    const stepMat = new THREE.MeshStandardMaterial({ color: style.floorColor, roughness: 0.58, metalness: 0.08 });

    for (let fl = 0; fl < floors - 1; fl++) {
      const baseY = fl * floorHeight + 0.14;
      const topY = (fl + 1) * floorHeight + 0.14;
      const stepRise = (topY - baseY) / stepsPerFlight;
      const stepDepth = stairRun / stepsPerFlight;

      for (let s = 0; s < stepsPerFlight; s++) {
        const sy = baseY + (s + 0.5) * stepRise;
        const sz = startZ - (s + 0.5) * stepDepth;
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(stairW, stepRise + 0.06, stepDepth + 0.04),
          stepMat
        );
        step.position.set(stairX, sy, sz);
        step.castShadow = true;
        step.receiveShadow = true;
        group.add(step);
      }

      // Sloped handrail on inner side of staircase
      const slopeLen = Math.hypot(stairRun, floorHeight);
      const slopeAng = Math.atan2(floorHeight, stairRun);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, slopeLen, 8), railMat);
      rail.position.set(stairX - stairW * 0.48, (baseY + topY) * 0.5 + 0.85, (startZ + endZ) * 0.5);
      rail.rotation.x = Math.PI * 0.5 - slopeAng;
      group.add(rail);

      stairs.push({
        buildingId: b.id,
        localMinX: stairX - stairW * 0.56,
        localMaxX: stairX + stairW * 0.56,
        localMinZ: endZ - 0.35,
        localMaxZ: startZ + 0.35,
        startZ,
        endZ,
        baseY,
        topY,
      });

      // Side guardrail wall collider along the higher section so player climbs from front entrance
      addLocalWallCollider(
        colliders,
        b.x,
        b.z,
        b.rotationY,
        stairX - stairW * 0.55,
        (startZ + endZ) * 0.5 - stairRun * 0.14,
        0.22,
        stairRun * 0.72,
        fl * floorHeight,
        fl * floorHeight + 1.8,
        b.id
      );
    }

    if (style.hasElevator) {
      const elevCab = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, totalH, 2.2),
        windowGlassMat
      );
      elevCab.position.set(-w * 0.36, totalH * 0.5, -d * 0.3);
      group.add(elevCab);
      for (let fl = 0; fl < floors; fl++) {
        const ew = localToWorld(b.x, b.z, b.rotationY, -w * 0.36, -d * 0.3 + 1.5);
        interactives.push({
          id: `${b.id}_elev_${fl}`,
          type: 'elevator',
          label: `Use Elevator (Floor ${fl + 1} / ${floors})`,
          x: ew.x,
          y: fl * floorHeight + 1.0,
          z: ew.z,
          radius: 2.6,
          buildingId: b.id,
          payload: { currentFloor: fl, totalFloors: floors, floorHeight },
        });
      }
    }
  }

  // Unique Furniture Layouts per Building Type
  const place = (
    ftype: Parameters<typeof createFurniturePiece>[0],
    lx: number,
    ly: number,
    lz: number,
    rot = 0,
    interactiveType?: InteractiveObject['type'],
    interactiveLabel?: string,
    payload?: Record<string, unknown>
  ) => {
    const mesh = createFurniturePiece(ftype, style.accentColor, textures.fabricNormal);
    mesh.position.set(lx, ly, lz);
    mesh.rotation.y = rot;
    group.add(mesh);
    if (interactiveType && interactiveLabel) {
      const wp = localToWorld(b.x, b.z, b.rotationY, lx, lz);
      interactives.push({
        id: `${b.id}_${ftype}_${interactives.length}`,
        type: interactiveType,
        label: interactiveLabel,
        x: wp.x,
        y: ly + 1,
        z: wp.z,
        radius: 2.6,
        buildingId: b.id,
        payload,
      });
    }
  };

  if (style.layoutType === 'apartment' || style.layoutType === 'villa') {
    place('sofa', -3.2, 0.1, -1.5, 0, 'chair', 'Sit on Lounge Sofa');
    place('tv', -3.2, 0.1, -4.8, 0, 'tv', 'Watch / Toggle Television');
    place('table', 2.4, 0.1, -1.2, 0);
    place('chair', 2.4, 0.1, -2.3, 0, 'chair', 'Sit at Dining Chair');
    place('fridge', -6.0, 0.1, -5.5, 0, 'fridge', 'Grab Snack from Fridge (+20 Stamina)');
    place('lamp', -6.8, 0.1, 1.5, 0, 'lamp', 'Toggle Floor Lamp');
    const f2 = floorHeight + 0.12;
    place('bed', -3.5, f2, -3.5, 0, 'bed', 'Rest & Save Progress (Full Health)');
    place('wardrobe', 0.2, f2, -5.4, 0, 'wardrobe', 'Open Wardrobe & Customize Outfit');
    place('computer', -5.8, f2, 2.5, Math.PI / 2, 'computer', 'Check Meridian Net Terminal');
  } else if (style.layoutType === 'restaurant') {
    place('counter', 0, 0.1, -4.4, 0, 'shop', `Order at ${b.name}`, { shopId: b.shopId });
    place('table', -4.2, 0.1, 0.5, 0);
    place('chair', -4.2, 0.1, -0.6, 0, 'chair', 'Sit at Bistro Table');
    place('table', 4.2, 0.1, 0.5, 0);
    place('chair', 4.2, 0.1, -0.6, 0, 'chair', 'Sit at Bistro Table');
    place('vending', -6.5, 0.1, -4.5, 0, 'vending', 'Use Espresso Vending ($10)');
  } else if (style.layoutType === 'boutique') {
    place('counter', 0, 0.1, -Math.min(4.8, d * 0.34), 0, 'shop', `Shop ${b.name}`, { shopId: b.shopId });
    place('wardrobe', -w * 0.28, 0.1, -1.2, Math.PI / 2, 'wardrobe', 'Open Fitting Booth / Wardrobe');

    // Add clothing racks, mirrors, sneaker shelves or jewelry cases
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 });
    const rackColors = [style.accentColor, '#f8fafc', '#1e293b', '#94a3b8'];
    [-w * 0.26, w * 0.26].forEach((rx, idx) => {
      const rack = new THREE.Group();
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 8), chromeMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = 1.48;
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.5, 8), chromeMat);
      postL.position.set(-1.05, 0.75, 0);
      const postR = postL.clone();
      postR.position.x = 1.05;
      rack.add(bar, postL, postR);
      for (let h = -0.8; h <= 0.81; h += 0.26) {
        const garment = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.72, 0.44),
          new THREE.MeshStandardMaterial({ color: rackColors[(Math.round(h * 4) + idx + 8) % rackColors.length], roughness: 0.85 })
        );
        garment.position.set(h, 1.08, 0);
        rack.add(garment);
      }
      rack.position.set(rx, 0.1, 1.6);
      group.add(rack);
    });

    // Full-length fitting mirror
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.1, 0.08),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.92, roughness: 0.08 })
    );
    mirror.position.set(w * 0.34, 1.15, -1.6);
    mirror.rotation.y = -Math.PI / 2;
    group.add(mirror);
    place('lamp', w * 0.3, 0.1, 2.8, 0, 'lamp', 'Toggle Boutique Spotlight');
  } else if (style.layoutType === 'electronics' || style.layoutType === 'supermarket') {
    place('counter', 0, 0.1, -4.8, 0, 'shop', `Browse ${b.name}`, { shopId: b.shopId });
    place('wardrobe', -4.5, 0.1, -1.5, Math.PI / 2, 'wardrobe', 'Try On Outfits');
    place('fridge', 5.2, 0.1, -2.0, -Math.PI / 2);
    place('atm', 6.2, 0.1, 3.8, -Math.PI / 2, 'atm', 'Use ATM Terminal');
    place('computer', 4.2, 0.1, 0.5, 0);
  } else if (style.layoutType === 'gun_shop') {
    place('counter', 0, 0.1, -4.2, 0, 'shop', `Browse ${b.name}`, { shopId: b.shopId });
    place('crate', -5.4, 0.1, -3.5, 0);
    place('crate', 5.4, 0.1, -3.5, 0.2);
    place('computer', -5.2, 0.1, 1.8, Math.PI / 2, 'computer', 'Ballistics Terminal');
  } else if (style.layoutType === 'barber') {
    place('counter', 0, 0.1, -3.8, 0, 'shop', 'Book Haircut & Styling', { shopId: b.shopId });
    place('chair', -3.2, 0.1, 0.5, 0, 'chair', 'Sit in Barber Chair');
    place('chair', 3.2, 0.1, 0.5, 0, 'chair', 'Sit in Barber Chair');
  } else if (style.layoutType === 'bank') {
    place('counter', 0, 0.1, -5.2, 0, 'atm', 'Bank Teller Window', { atm: true });
    place('atm', -7.2, 0.1, 2.5, Math.PI / 2, 'atm', 'Use Bank ATM');
    place('atm', -7.2, 0.1, 0.2, Math.PI / 2, 'atm', 'Use Bank ATM');
    place('sofa', 6.2, 0.1, 1.8, -Math.PI / 2, 'chair', 'Sit in Bank Lounge');
  } else if (style.layoutType === 'gym') {
    place('counter', 0, 0.1, -5.0, 0, 'shop', 'IronPeak Training Desk', { shopId: b.shopId });
    place('vending', 6.5, 0.1, -3.5, -Math.PI / 2, 'vending', 'Protein Bar Machine ($10)');
    place('chair', -5.5, 0.1, 1.5, Math.PI / 2, 'chair', 'Rest on Weight Bench');
  } else if (style.layoutType === 'nightclub') {
    place('counter', 0, 0.1, -5.0, 0, 'shop', 'Order at Mirage VIP Bar', { shopId: b.shopId });
    place('sofa', -6.0, 0.1, 1.2, Math.PI / 2, 'chair', 'VIP Booth');
    place('sofa', 6.0, 0.1, 1.2, -Math.PI / 2, 'chair', 'VIP Booth');
    place('lamp', -4.0, 0.1, -2.5, 0, 'lamp', 'Toggle Stage Strobe');
  } else if (style.layoutType === 'dealership') {
    place('car_podium', -3.8, 0.1, -1.2, 0.4, 'shop', 'Browse Meridian Prestige Motors', { shopId: b.shopId });
    place('counter', 5.5, 0.1, -5.0, 0, 'shop', 'Speak to Vehicle Sales Desk', { shopId: b.shopId });
    place('sofa', 6.0, 0.1, 2.5, -Math.PI / 2, 'chair', 'Sit in Showroom Lounge');
  } else if (style.layoutType === 'garage') {
    place('counter', -5.2, 0.1, -5.0, 0, 'shop', 'Vehicle Repair & Refuel Desk', { shopId: b.shopId });
    place('crate', 5.5, 0.1, -4.5, 0);
    place('vending', 6.5, 0.1, 3.0, -Math.PI / 2, 'vending', 'Use Workshop Vending ($10)');
  } else if (style.layoutType === 'hospital') {
    place('counter', 0, 0.1, -4.5, 0, 'bed', 'Emergency Triage Heal (+100 Health, $40)', { hospitalHeal: true });
    place('bed', -6.5, 0.1, -1.0, Math.PI / 2, 'bed', 'Rest on Recovery Bed');
    place('chair', 5.2, 0.1, 2.5, -Math.PI / 2, 'chair', 'Sit in Waiting Lounge');
    place('vending', 7.5, 0.1, -4.5, 0, 'vending', 'Medical Snack Machine ($10)');
  } else if (style.layoutType === 'police') {
    place('counter', 0, 0.1, -4.5, 0, 'npc', 'Speak to Precinct 4 Desk Sergeant', {
      npcName: 'Sgt. Morales',
      dialogue: 'Keep it clean on Meridian streets and we won’t have any trouble.',
      clearWanted: true,
    });
    place('computer', -5.5, 0.1, 0.5, Math.PI / 2, 'computer', 'View City Incident Log');
    place('chair', 4.5, 0.1, 2.5, -Math.PI / 2, 'chair', 'Sit on Lobby Bench');
  } else if (style.layoutType === 'hotel' || style.layoutType === 'office') {
    place('counter', 0, 0.1, -4.8, 0, 'npc', `Speak to ${b.name} Concierge`, {
      npcName: 'Concierge Julian',
      dialogue: `Welcome to ${b.name}. Take the elevator upstairs to explore the suites.`,
    });
    place('sofa', 4.8, 0.1, 1.5, -Math.PI / 2, 'chair', 'Sit in Lobby Sofa');
    place('atm', -6.8, 0.1, 3.8, Math.PI / 2, 'atm', 'Use Lobby ATM');
    if (floors >= 2) {
      const f2 = floorHeight + 0.12;
      place(style.layoutType === 'hotel' ? 'bed' : 'computer', -2.5, f2, -3.5, 0, style.layoutType === 'hotel' ? 'bed' : 'computer', style.layoutType === 'hotel' ? 'Rest in Suite Bed' : 'Use Workstation');
    }
    if (floors >= 3) {
      const f3 = floorHeight * 2 + 0.12;
      place('sofa', -3.0, f3, -2.5, 0, 'chair', 'Sit in Penthouse Lounge');
      place('tv', -3.0, f3, -5.2, 0, 'tv', 'Toggle Penthouse Screen');
    }
  } else if (style.layoutType === 'warehouse') {
    place('crate', -4.5, 0.1, -4.0, 0);
    place('crate', 4.5, 0.1, -4.0, 0.3);
    place('crate', -4.5, 0.1, 1.5, 0.1);
    place('computer', 5.0, 0.1, 2.5, -Math.PI / 2, 'computer', 'Check Freight Manifest');
  }

  return {
    group,
    colliders,
    stairs,
    interactives,
    doors,
    interiorLights,
    bounds: {
      minX: b.x - (Math.abs(Math.sin(b.rotationY)) > 0.7 ? d : w) * 0.5,
      maxX: b.x + (Math.abs(Math.sin(b.rotationY)) > 0.7 ? d : w) * 0.5,
      minZ: b.z - (Math.abs(Math.sin(b.rotationY)) > 0.7 ? w : d) * 0.5,
      maxZ: b.z + (Math.abs(Math.sin(b.rotationY)) > 0.7 ? w : d) * 0.5,
    },
    floorHeight,
    floors,
  };
}
