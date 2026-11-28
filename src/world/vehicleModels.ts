import * as THREE from 'three';
import { VehicleSpec } from '../types/game';
import { createVolumetricHeadlightConeMaterial } from './volumetricFog';

export interface VehicleRig {
  root: THREE.Group;
  leanPivot: THREE.Group;
  wheels: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  steeringWheelPivot?: THREE.Group;
  thrusterPivots?: THREE.Group[];
  driverSeatLocalPos: THREE.Vector3;
  passengerSeatLocalPos: THREE.Vector3;
  headlightMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  reverseMat: THREE.MeshStandardMaterial;
  indicatorLeftMat: THREE.MeshStandardMaterial;
  indicatorRightMat: THREE.MeshStandardMaterial;
  dashboardMat: THREE.MeshStandardMaterial;
  headlightBeamGroup: THREE.Group;
  headlightVolMat: THREE.ShaderMaterial;
  headlightColor: string;
  lightbarRed?: THREE.MeshStandardMaterial;
  lightbarBlue?: THREE.MeshStandardMaterial;
  wiperLeft?: THREE.Mesh;
  wiperRight?: THREE.Mesh;
  headlightSpot?: THREE.SpotLight;
  bodyMat: THREE.MeshPhysicalMaterial;
}

function createCurvedChassisProfile(
  length: number,
  height: number,
  variant: 'sports' | 'hyper' | 'classic' | 'sedan' | 'compact' | 'suv' | 'pickup' | 'wedge' | 'tall'
): THREE.Shape {
  const hl = length * 0.5;
  const shape = new THREE.Shape();

  if (variant === 'tall') {
    shape.moveTo(-hl + 0.16, 0);
    shape.lineTo(hl - 0.35, 0);
    shape.quadraticCurveTo(hl, 0.12, hl, 0.58);
    shape.lineTo(hl - 0.14, height * 0.58);
    shape.quadraticCurveTo(hl - 0.25, height, hl - 0.65, height);
    shape.lineTo(-hl + 0.35, height);
    shape.quadraticCurveTo(-hl, height, -hl, height - 0.35);
    shape.lineTo(-hl, 0.2);
    shape.quadraticCurveTo(-hl, 0, -hl + 0.16, 0);
    return shape;
  }

  if (variant === 'wedge') {
    // Angular stainless steel pickup silhouette (Apex Wedge)
    shape.moveTo(-hl + 0.12, 0.12);
    shape.lineTo(hl - 0.08, 0.12);
    shape.lineTo(hl, 0.44);
    shape.lineTo(hl * 0.55, 0.72);
    shape.lineTo(hl * 0.06, 1.38); // Sharp apex peak
    shape.lineTo(-hl + 0.06, 0.92); // Fastback bed rail
    shape.lineTo(-hl, 0.24);
    shape.lineTo(-hl + 0.12, 0.12);
    return shape;
  }

  if (variant === 'pickup') {
    shape.moveTo(-hl + 0.18, 0.1);
    shape.lineTo(hl - 0.2, 0.1);
    shape.quadraticCurveTo(hl + 0.02, 0.18, hl, 0.56);
    shape.quadraticCurveTo(hl - 0.12, 0.78, hl * 0.38, 0.8);
    shape.lineTo(hl * 0.18, 0.82);
    shape.lineTo(-hl + 0.14, 0.78);
    shape.lineTo(-hl, 0.65);
    shape.lineTo(-hl + 0.06, 0.16);
    return shape;
  }

  if (variant === 'hyper' || variant === 'sports') {
    const hoodH = variant === 'hyper' ? height * 0.64 : height * 0.72;
    const deckH = height * 0.92;
    shape.moveTo(-hl + 0.18, 0.06);
    shape.lineTo(hl - 0.22, 0.06);
    shape.quadraticCurveTo(hl + 0.08, 0.12, hl, hoodH * 0.58);
    shape.quadraticCurveTo(hl - 0.25, hoodH, hl * 0.4, hoodH + 0.08);
    shape.lineTo(-hl * 0.58, deckH);
    shape.quadraticCurveTo(-hl, deckH, -hl, deckH * 0.55);
    shape.lineTo(-hl + 0.08, 0.1);
    return shape;
  }

  if (variant === 'classic') {
    // Long sculpted muscle hood + crisp fender creases
    shape.moveTo(-hl + 0.16, 0.1);
    shape.lineTo(hl - 0.14, 0.1);
    shape.lineTo(hl, 0.58);
    shape.lineTo(hl * 0.36, 0.64);
    shape.lineTo(-hl * 0.62, 0.62);
    shape.lineTo(-hl, 0.52);
    shape.lineTo(-hl + 0.08, 0.14);
    return shape;
  }

  const hoodH = variant === 'suv' ? height * 0.9 : variant === 'compact' ? height * 0.78 : height * 0.84;
  const deckH = variant === 'suv' ? height * 0.96 : height * 0.92;
  shape.moveTo(-hl + 0.18, 0.08);
  shape.lineTo(hl - 0.22, 0.08);
  shape.quadraticCurveTo(hl + 0.04, 0.14, hl, hoodH * 0.65);
  shape.quadraticCurveTo(hl - 0.15, hoodH, hl * 0.45, hoodH + 0.06);
  shape.lineTo(-hl * 0.55, deckH);
  shape.quadraticCurveTo(-hl, deckH, -hl, deckH * 0.6);
  shape.lineTo(-hl + 0.06, 0.14);
  shape.quadraticCurveTo(-hl + 0.1, 0.08, -hl + 0.18, 0.08);
  return shape;
}

function buildDetailedWheel(
  radius: number,
  tireWidth: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  hubMat: THREE.Material,
  caliperMat: THREE.Material,
  spokeCount: number
): THREE.Mesh {
  const tireGeo = new THREE.CylinderGeometry(radius, radius, tireWidth, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;

  // Inner alloy barrel & outer rim lip
  const rimGeo = new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, tireWidth + 0.015, 20);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.35, metalness: 0.7 }));
  tire.add(rim);

  const lipGeo = new THREE.TorusGeometry(radius * 0.62, 0.022, 8, 22);
  lipGeo.rotateY(Math.PI / 2);
  const lipL = new THREE.Mesh(lipGeo, rimMat);
  lipL.position.x = tireWidth * 0.48;
  const lipR = lipL.clone();
  lipR.position.x = -tireWidth * 0.48;
  tire.add(lipL, lipR);

  // Multi-spoke star alloy pattern
  const spokeGeo = new THREE.BoxGeometry(tireWidth + 0.02, radius * 1.15, radius * 0.085);
  for (let i = 0; i < spokeCount; i++) {
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.rotation.x = (i / spokeCount) * Math.PI;
    tire.add(sp);
  }

  const hubGeo = new THREE.CylinderGeometry(radius * 0.19, radius * 0.19, tireWidth + 0.032, 12);
  hubGeo.rotateZ(Math.PI / 2);
  tire.add(new THREE.Mesh(hubGeo, hubMat));

  // Disc rotor & brake caliper
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, 0.04, 16);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.3 }));
  tire.add(rotor);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.08, radius * 0.32, radius * 0.2), caliperMat);
  caliper.position.set(0, radius * 0.25, radius * 0.24);
  tire.add(caliper);

  return tire;
}

export function buildVehicleRig(
  spec: VehicleSpec,
  contactShadowTex: THREE.Texture,
  enableSpotLight = false,
  dashboardTex?: THREE.Texture,
  lightPoolTex?: THREE.Texture,
  carbonFiberTex?: THREE.Texture
): VehicleRig {
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  const vc = spec.vehicleClass;
  const isTwoWheel =
    vc === 'motorcycle' ||
    vc === 'superbike' ||
    vc === 'cruiser' ||
    vc === 'scooter' ||
    vc === 'bicycle';
  const isFlying = vc === 'flying_proto';
  const isBus = vc === 'bus';
  const isFire = vc === 'firetruck';
  const isVan = vc === 'van' || vc === 'ambulance';
  const isSuv = vc === 'suv';
  const isPickup = vc === 'pickup';
  const isWedge = spec.id === 'veh_apex_wedge';
  const isHyper = vc === 'hypercar';
  const isSports = vc === 'sports' || isHyper || vc === 'ev';
  const isClassic = vc === 'classic';
  const isCompact = vc === 'compact';

  const length = isBus
    ? 8.2
    : isFire
    ? 7.4
    : isVan || isPickup
    ? 5.2
    : isFlying
    ? 5.0
    : isTwoWheel
    ? vc === 'cruiser'
      ? 2.4
      : vc === 'scooter'
      ? 1.9
      : 2.15
    : isCompact
    ? 3.85
    : 4.55;
  const width =
    isBus || isFire
      ? 2.45
      : isVan || isPickup
      ? 2.12
      : isFlying
      ? 2.38
      : isTwoWheel
      ? 0.68
      : isHyper
      ? 2.08
      : 1.98;

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.52, length * 1.26),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.color,
    metalness: vc === 'bicycle' ? 0.45 : isWedge ? 0.92 : 0.78,
    roughness: isWedge ? 0.28 : 0.22,
    clearcoat: isWedge ? 0.4 : 0.96,
    clearcoatRoughness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.secondaryColor,
    roughness: 0.42,
    metalness: 0.48,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#1e2430',
    map: carbonFiberTex || null,
    roughness: 0.34,
    metalness: 0.38,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.14,
    metalness: 0.95,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: '#181c24',
    roughness: 0.78,
    metalness: 0.08,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: isSports ? '#450a0a' : '#262322',
    roughness: 0.68,
    metalness: 0.06,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#93c5fd',
    roughness: 0.05,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.18, metalness: 0.92 });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: isHyper || isSports ? '#dc2626' : '#f59e0b',
    roughness: 0.32,
    metalness: 0.45,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fef08a',
    emissiveIntensity: 0.18,
    roughness: 0.15,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#7f1d1d',
    emissive: '#dc2626',
    emissiveIntensity: 0.18,
    roughness: 0.25,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#991b1b',
    emissive: '#ef4444',
    emissiveIntensity: 0.22,
    roughness: 0.25,
  });
  const reverseMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    emissive: '#ffffff',
    emissiveIntensity: 0.05,
    roughness: 0.2,
  });
  const indicatorLeftMat = new THREE.MeshStandardMaterial({
    color: '#92400e',
    emissive: '#f59e0b',
    emissiveIntensity: 0.05,
    roughness: 0.25,
  });
  const indicatorRightMat = new THREE.MeshStandardMaterial({
    color: '#92400e',
    emissive: '#f59e0b',
    emissiveIntensity: 0.05,
    roughness: 0.25,
  });
  const dashboardMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    map: dashboardTex || null,
    emissive: '#ffffff',
    emissiveMap: dashboardTex || null,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  let steeringWheelPivot: THREE.Group | undefined;
  let thrusterPivots: THREE.Group[] | undefined;
  let driverSeatLocalPos = new THREE.Vector3(-0.42, 0.56, -0.1);
  let passengerSeatLocalPos = new THREE.Vector3(0.42, 0.56, -0.1);

  // Headlight illumination cones
  const headlightColor =
    isSports || vc === 'police' || isFlying ? '#e0f2fe' : '#fef3c7';
  const headlightVolMat = createVolumetricHeadlightConeMaterial(headlightColor);
  const headlightBeamGroup = new THREE.Group();
  headlightBeamGroup.visible = false;

  if (lightPoolTex) {
    const beamMat = new THREE.MeshBasicMaterial({
      map: lightPoolTex,
      color: headlightColor,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beamGeo = new THREE.PlaneGeometry(isTwoWheel ? 2.4 : 4.8, isTwoWheel ? 9 : 13);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(0, 0.07, length * 0.5 + (isTwoWheel ? 4.4 : 6.4));
    headlightBeamGroup.add(beamMesh);
  }

  const beamLen = isTwoWheel ? 13.5 : 17.5;
  const volConeGeo = new THREE.CylinderGeometry(
    isTwoWheel ? 0.11 : 0.16,
    isTwoWheel ? 1.55 : 2.35,
    beamLen,
    16,
    1,
    true
  );
  volConeGeo.rotateX(-Math.PI / 2);
  if (isTwoWheel) {
    const cMesh = new THREE.Mesh(volConeGeo, headlightVolMat);
    cMesh.position.set(0, 0.85, 0.78 + beamLen * 0.5);
    cMesh.rotation.x = 0.04;
    cMesh.renderOrder = 3;
    headlightBeamGroup.add(cMesh);
  } else {
    [-width * 0.35, width * 0.35].forEach((lx) => {
      const cMesh = new THREE.Mesh(volConeGeo, headlightVolMat);
      cMesh.position.set(lx, 0.66, length * 0.5 + beamLen * 0.5);
      cMesh.rotation.x = 0.035;
      cMesh.renderOrder = 3;
      headlightBeamGroup.add(cMesh);
    });
  }
  leanPivot.add(headlightBeamGroup);

  if (isTwoWheel) {
    // 5 Distinct Two-Wheeler Builds: motorcycle | superbike | cruiser | scooter | bicycle
    const isBicycle = vc === 'bicycle';
    const isScooter = vc === 'scooter';
    const isCruiser = vc === 'cruiser';
    const isSuperbike = vc === 'superbike';

    driverSeatLocalPos = new THREE.Vector3(0, isCruiser ? 0.76 : 0.88, isCruiser ? -0.22 : -0.18);
    passengerSeatLocalPos = new THREE.Vector3(0, 0.9, -0.48);

    const fWheelZ = isCruiser ? 0.92 : isScooter ? 0.64 : 0.74;
    const rWheelZ = isCruiser ? -0.82 : isScooter ? -0.62 : -0.74;
    const wRad = isScooter ? 0.25 : isBicycle ? 0.34 : 0.36;
    const tireW = isBicycle ? 0.065 : isScooter ? 0.13 : isCruiser ? 0.18 : 0.16;

    // Frame backbone / Chassis
    if (isScooter) {
      const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.78), interiorMat);
      floorboard.position.set(0, 0.32, 0.06);
      const rearPod = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.56, 8, 12), bodyMat);
      rearPod.rotation.x = Math.PI / 2;
      rearPod.scale.set(1.05, 1.0, 0.8);
      rearPod.position.set(0, 0.54, -0.35);
      const frontApron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.64, 0.24), bodyMat);
      frontApron.position.set(0, 0.66, 0.45);
      frontApron.rotation.x = -0.24;
      const topCase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), trimMat);
      topCase.position.set(0, 0.9, -0.76);
      leanPivot.add(floorboard, rearPod, frontApron, topCase);
    } else if (isBicycle) {
      const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 8), bodyMat);
      topTube.rotation.x = Math.PI / 2 - 0.08;
      topTube.position.set(0, 0.84, 0.05);
      const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.86, 8), bodyMat);
      downTube.rotation.x = Math.PI / 3;
      downTube.position.set(0, 0.62, 0.12);
      const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.6, 8), bodyMat);
      seatTube.rotation.x = -0.22;
      seatTube.position.set(0, 0.66, -0.2);
      leanPivot.add(topTube, downTube, seatTube);
    } else {
      // Motorcycle / Superbike / Cruiser engine + fuel tank + swingarm + exhaust
      const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.42), chromeMat);
      engineBlock.position.set(0, 0.46, 0.02);
      const frame = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.96, 8, 12), trimMat);
      frame.rotation.x = Math.PI / 2;
      frame.position.set(0, 0.68, 0.02);
      leanPivot.add(engineBlock, frame);

      const tank = new THREE.Mesh(new THREE.SphereGeometry(isCruiser ? 0.21 : 0.19, 14, 12), bodyMat);
      tank.scale.set(0.92, 0.72, 1.55);
      tank.position.set(0, isCruiser ? 0.86 : 0.93, 0.22);
      leanPivot.add(tank);

      // Full Aero Fairing for Superbike
      if (isSuperbike) {
        const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.88, 12), bodyMat);
        fairing.rotation.x = Math.PI / 2 - 0.18;
        fairing.scale.set(0.9, 1.0, 0.78);
        fairing.position.set(0, 0.82, 0.56);
        const windscreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), glassMat);
        windscreen.position.set(0, 1.05, 0.62);
        windscreen.rotation.x = -0.78;
        const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.62), bodyMat);
        tailCowl.position.set(0, 0.92, -0.58);
        tailCowl.rotation.x = -0.18;
        leanPivot.add(fairing, windscreen, tailCowl);
      }

      // Twin exhaust mufflers
      [-0.17, 0.17].forEach((ex) => {
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.045, 0.82, 10),
          isCruiser ? chromeMat : carbonMat
        );
        pipe.rotation.x = Math.PI / 2 - (isSuperbike ? 0.22 : 0.06);
        pipe.position.set(ex, isCruiser ? 0.34 : 0.46, -0.44);
        leanPivot.add(pipe);
      });
    }

    const saddle = new THREE.Mesh(
      new THREE.CapsuleGeometry(isBicycle ? 0.075 : 0.125, isBicycle ? 0.16 : 0.44, 6, 10),
      seatMat
    );
    saddle.rotation.x = Math.PI / 2;
    saddle.scale.set(1.1, 1, 0.62);
    saddle.position.set(0, isCruiser ? 0.74 : 0.88, -0.22);
    leanPivot.add(saddle);

    // Front Fork + Handlebars (turns together inside steeringWheelPivot!)
    steeringWheelPivot = new THREE.Group();
    steeringWheelPivot.position.set(0, 1.04, fWheelZ - 0.18);
    const handlebar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, isCruiser ? 0.82 : 0.68, 10),
      isBicycle || isSuperbike ? trimMat : chromeMat
    );
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.y = isCruiser ? 0.12 : 0.0;
    steeringWheelPivot.add(handlebar);

    [-0.11, 0.11].forEach((fx) => {
      const forkLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.74, 8), chromeMat);
      forkLeg.position.set(fx, -0.34, 0.08);
      forkLeg.rotation.x = isCruiser ? -0.48 : -0.26;
      steeringWheelPivot!.add(forkLeg);
    });
    leanPivot.add(steeringWheelPivot);

    const fPivot = new THREE.Group();
    fPivot.position.set(0, wRad, fWheelZ);
    const fWheel = buildDetailedWheel(wRad, tireW, tireMat, rimMat, trimMat, caliperMat, isBicycle ? 8 : 5);
    fPivot.add(fWheel);
    leanPivot.add(fPivot);
    frontWheelPivots.push(fPivot);
    wheels.push(fWheel);

    const rWheel = buildDetailedWheel(wRad, tireW * 1.15, tireMat, rimMat, trimMat, caliperMat, isBicycle ? 8 : 5);
    rWheel.position.set(0, wRad, rWheelZ);
    leanPivot.add(rWheel);
    wheels.push(rWheel);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), headlightMat);
    hl.scale.set(1.15, 0.9, 0.6);
    hl.position.set(0, 0.92, fWheelZ + 0.04);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.05), brakeMat);
    tl.position.set(0, 0.84, rWheelZ - 0.16);
    leanPivot.add(hl, tl);
  } else if (isFlying) {
    // Horizon AeroLab AeroGlide X-01 SkyPrototype (VTOL Tilt-Nacelle Hovercraft)
    driverSeatLocalPos = new THREE.Vector3(-0.42, 0.72, 0.1);
    passengerSeatLocalPos = new THREE.Vector3(0.42, 0.72, 0.1);

    const fuselageGeo = new THREE.ExtrudeGeometry(
      createCurvedChassisProfile(length, 0.68, 'hyper'),
      {
        depth: 1.56,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.1,
        bevelThickness: 0.1,
      }
    );
    fuselageGeo.translate(0, 0, -0.78);
    fuselageGeo.rotateY(-Math.PI / 2);
    const fuselage = new THREE.Mesh(fuselageGeo, bodyMat);
    fuselage.position.y = 0.42;
    fuselage.castShadow = true;
    leanPivot.add(fuselage);

    // Bubble cockpit canopy + dual sport seats + illuminated flight console
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), glassMat);
    canopy.scale.set(0.92, 0.62, 1.55);
    canopy.position.set(0, 0.96, -0.05);
    canopy.renderOrder = 2;
    leanPivot.add(canopy);

    [-0.42, 0.42].forEach((sx) => {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.5), seatMat);
      cushion.position.set(sx, 0.72, 0.1);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.12), seatMat);
      back.position.set(sx, 1.02, -0.14);
      back.rotation.x = -0.22;
      leanPivot.add(cushion, back);
    });
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.34), carbonMat);
    dash.position.set(0, 0.92, 0.74);
    const cluster = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.18), dashboardMat);
    cluster.position.set(0, 0.98, 0.565);
    cluster.rotation.y = Math.PI;
    leanPivot.add(dash, cluster);

    steeringWheelPivot = new THREE.Group();
    steeringWheelPivot.position.set(-0.42, 0.96, 0.48);
    steeringWheelPivot.rotation.x = -0.45;
    steeringWheelPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 18), carbonMat));
    leanPivot.add(steeringWheelPivot);

    // 4 Corner Outrigger Arms + Rotating VTOL Ducted Fan Nacelles + Cyan Lift Glow
    thrusterPivots = [];
    const nacelleMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const podCoords: Array<[number, number, boolean]> = [
      [-1.32, 1.55, true],
      [1.32, 1.55, true],
      [-1.36, -1.55, false],
      [1.36, -1.55, false],
    ];
    for (const [px, pz, isFront] of podCoords) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.26), carbonMat);
      strut.position.set(px * 0.66, 0.72, pz);
      leanPivot.add(strut);

      const podPivot = new THREE.Group();
      podPivot.position.set(px, 0.72, pz);
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.36, 18, 1, true), trimMat);
      shroud.material = trimMat.clone();
      shroud.material.side = THREE.DoubleSide;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 12), chromeMat);
      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.032, 8, 20), nacelleMat);
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.y = -0.16;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.03, 0.1), chromeMat);
      podPivot.add(shroud, hub, glowRing, blade);
      leanPivot.add(podPivot);
      thrusterPivots.push(podPivot);

      // Retracted road wheel inside hover skirt for ground roll
      const fPivot = new THREE.Group();
      fPivot.position.set(px * 0.72, 0.32, pz);
      const wMesh = buildDetailedWheel(0.32, 0.24, tireMat, rimMat, trimMat, caliperMat, 6);
      fPivot.add(wMesh);
      leanPivot.add(fPivot);
      wheels.push(wMesh);
      if (isFront) frontWheelPivots.push(fPivot);
    }

    // Twin aero tail fins + light bar
    [-0.55, 0.55].forEach((fx) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.65), carbonMat);
      fin.position.set(fx, 1.18, -1.85);
      fin.rotation.z = fx < 0 ? 0.24 : -0.24;
      leanPivot.add(fin);
    });
    const aeroLight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.08), headlightMat);
    aeroLight.position.set(0, 0.66, length * 0.5);
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.08), brakeMat);
    tailBar.position.set(0, 0.76, -length * 0.5);
    leanPivot.add(aeroLight, tailBar);
  } else {
    // Detailed 4-Wheel Passenger Cars, Pickups, SUVs, Classics, Trucks & Buses
    const chassisH = isBus
      ? 2.35
      : isFire
      ? 2.05
      : isVan
      ? 1.65
      : isSuv
      ? 0.74
      : isPickup
      ? 0.78
      : isHyper
      ? 0.46
      : isSports
      ? 0.52
      : 0.62;
    const baseLift = isPickup || isSuv ? 0.42 : 0.34;
    const isTall = isBus || isVan || isFire;

    const profileVariant = isTall
      ? 'tall'
      : isWedge
      ? 'wedge'
      : isPickup
      ? 'pickup'
      : isHyper
      ? 'hyper'
      : isSports
      ? 'sports'
      : isClassic
      ? 'classic'
      : isCompact
      ? 'compact'
      : isSuv
      ? 'suv'
      : 'sedan';

    const profile = createCurvedChassisProfile(length, chassisH, profileVariant);
    const extGeo = new THREE.ExtrudeGeometry(profile, {
      depth: width - 0.16,
      bevelEnabled: !isWedge,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    });
    extGeo.translate(0, 0, -(width - 0.16) * 0.5);
    extGeo.rotateY(-Math.PI / 2);

    if (!isTall) {
      const lowerHull = new THREE.Mesh(extGeo, bodyMat);
      lowerHull.position.y = baseLift;
      lowerHull.castShadow = true;
      lowerHull.receiveShadow = true;
      leanPivot.add(lowerHull);

      // Flared fender arches around wheels
      const wheelZ = length * 0.33;
      const wheelX = width * 0.48;
      [-wheelZ, wheelZ].forEach((wz) => {
        [-wheelX, wheelX].forEach((wx) => {
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(isSuv || isPickup ? 0.48 : 0.42, 0.06, 8, 16, Math.PI),
            isSuv || isPickup || isWedge ? trimMat : bodyMat
          );
          arch.rotation.y = Math.PI / 2;
          arch.position.set(wx * 0.98, baseLift + 0.06, wz);
          leanPivot.add(arch);
        });
      });

      // Cabin Interior
      const cabinY = baseLift + chassisH * 0.25;
      const floorPan = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.08, length * 0.48), interiorMat);
      floorPan.position.set(0, cabinY, -0.18);
      leanPivot.add(floorPan);

      const seatY = cabinY + 0.16;
      const seatZ = isPickup ? 0.15 : -0.08;
      driverSeatLocalPos = new THREE.Vector3(-width * 0.22, seatY, seatZ);
      passengerSeatLocalPos = new THREE.Vector3(width * 0.22, seatY, seatZ);

      [-width * 0.22, width * 0.22].forEach((sx) => {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.5), seatMat);
        cushion.position.set(sx, seatY, seatZ);
        const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.12), seatMat);
        backrest.position.set(sx, seatY + 0.32, seatZ - 0.22);
        backrest.rotation.x = -0.18;
        const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.1, 4, 8), seatMat);
        headrest.rotation.z = Math.PI / 2;
        headrest.position.set(sx, seatY + 0.66, seatZ - 0.26);
        leanPivot.add(cushion, backrest, headrest);
      });

      if (!isHyper) {
        const rearBench = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.14, 0.48), seatMat);
        rearBench.position.set(0, seatY, -0.82);
        const rearBack = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.52, 0.14), seatMat);
        rearBack.position.set(0, seatY + 0.28, -1.04);
        leanPivot.add(rearBench, rearBack);
      }

      const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.95), interiorMat);
      consoleBox.position.set(0, seatY + 0.08, 0.1);
      leanPivot.add(consoleBox);

      const dashY = baseLift + chassisH * 0.75;
      const dashZ = 0.64;
      const dashBody = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.26, 0.36), interiorMat);
      dashBody.position.set(0, dashY, dashZ);
      const cluster = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.7, 0.18), dashboardMat);
      cluster.position.set(0, dashY + 0.04, dashZ - 0.185);
      cluster.rotation.y = Math.PI;
      leanPivot.add(dashBody, cluster);

      steeringWheelPivot = new THREE.Group();
      steeringWheelPivot.position.set(-width * 0.22, dashY + 0.04, dashZ - 0.24);
      steeringWheelPivot.rotation.x = -0.45;
      steeringWheelPivot.add(
        new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20), trimMat),
        new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.02), rimMat)
      );
      leanPivot.add(steeringWheelPivot);

      if (!isWedge) {
        // Greenhouse Roof, Pillars & Glass
        const cabTopY = baseLift + chassisH + (isSuv || isPickup ? 0.64 : isHyper ? 0.4 : isSports ? 0.46 : 0.56);
        const roofLen = isPickup ? length * 0.26 : isCompact || isSuv ? length * 0.44 : length * 0.36;
        const roofZ = isPickup ? 0.05 : -0.34;
        const roofMesh = new THREE.Mesh(
          new THREE.BoxGeometry(width * 0.78, 0.08, roofLen),
          isHyper ? carbonMat : bodyMat
        );
        roofMesh.position.set(0, cabTopY, roofZ);
        roofMesh.castShadow = true;
        leanPivot.add(roofMesh);

        const pillarH = cabTopY - (baseLift + chassisH * 0.84);
        const pillarMidY = (cabTopY + baseLift + chassisH * 0.84) * 0.5;
        [-width * 0.38, width * 0.38].forEach((px) => {
          const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, pillarH * 1.15, 0.08), trimMat);
          aPillar.position.set(px, pillarMidY, 0.68);
          aPillar.rotation.x = -0.52;
          const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, pillarH * 1.12, 0.1), trimMat);
          cPillar.position.set(px, pillarMidY, isPickup ? -0.42 : -1.2);
          cPillar.rotation.x = isPickup ? 0.15 : 0.48;
          leanPivot.add(aPillar, cPillar);
        });

        const wsLen = Math.hypot(0.54, pillarH);
        const ws = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.74, wsLen), glassMat);
        ws.position.set(0, pillarMidY, 0.68);
        ws.rotation.x = -0.52;
        ws.renderOrder = 2;

        const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.72, wsLen * 0.92), glassMat);
        rearGlass.position.set(0, pillarMidY, isPickup ? -0.42 : -1.2);
        rearGlass.rotation.x = isPickup ? 0.12 : 0.48;
        rearGlass.renderOrder = 2;
        leanPivot.add(ws, rearGlass);

        [-width * 0.39, width * 0.39].forEach((gx) => {
          const sideW = new THREE.Mesh(new THREE.PlaneGeometry(roofLen * 0.92, pillarH * 0.92), glassMat);
          sideW.position.set(gx, pillarMidY, roofZ);
          sideW.rotation.y = Math.PI / 2;
          sideW.renderOrder = 2;
          leanPivot.add(sideW);
        });
      } else {
        // Apex Wedge full sloped glass canopy
        const frontWedgeGlass = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.76, 1.48), glassMat);
        frontWedgeGlass.position.set(0, 1.38, 0.85);
        frontWedgeGlass.rotation.x = -1.04;
        frontWedgeGlass.renderOrder = 2;
        leanPivot.add(frontWedgeGlass);
      }

      // Open Pickup Bed Walls for conventional pickup
      if (isPickup && !isWedge) {
        [-width * 0.44, width * 0.44].forEach((bx) => {
          const bedWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, length * 0.36), bodyMat);
          bedWall.position.set(bx, baseLift + chassisH + 0.18, -length * 0.31);
          leanPivot.add(bedWall);
        });
      }

      // Side Mirrors on Stalks & Door Handles
      [-width * 0.48, width * 0.48].forEach((mx) => {
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.09), isHyper ? carbonMat : bodyMat);
        mir.position.set(mx, baseLift + chassisH + 0.06, 0.64);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.18), isClassic ? chromeMat : trimMat);
        handle.position.set(mx * 0.97, baseLift + chassisH * 0.82, -0.05);
        leanPivot.add(mir, handle);
      });

      // Sports/Hyper Aero Front Splitter, Rear Diffuser, Quad Exhausts & Wing
      if (isSports) {
        const splitter = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.05, 0.32), carbonMat);
        splitter.position.set(0, 0.24, length * 0.49);
        const diffuser = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.16, 0.24), carbonMat);
        diffuser.position.set(0, 0.28, -length * 0.49);
        const spWing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.05, 0.26), carbonMat);
        spWing.position.set(0, baseLift + chassisH + 0.2, -length * 0.44);
        const spL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.14), carbonMat);
        spL.position.set(-width * 0.32, baseLift + chassisH + 0.1, -length * 0.44);
        const spR = spL.clone();
        spR.position.x = width * 0.32;
        leanPivot.add(splitter, diffuser, spWing, spL, spR);

        if (vc !== 'ev') {
          [-0.44, -0.32, 0.32, 0.44].forEach((ex) => {
            const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10), chromeMat);
            tip.rotation.x = Math.PI / 2;
            tip.position.set(ex, 0.3, -length * 0.51);
            leanPivot.add(tip);
          });
        }
      }
    } else {
      // Van / Ambulance / Firetruck / Bus
      const cabLen = length * 0.3;
      const rearLen = length * 0.68;
      const rearBody = new THREE.Mesh(new THREE.BoxGeometry(width, chassisH, rearLen), bodyMat);
      rearBody.position.set(0, baseLift + chassisH * 0.5, -length * 0.16);
      rearBody.castShadow = true;
      rearBody.receiveShadow = true;
      leanPivot.add(rearBody);

      const lowerCab = new THREE.Mesh(new THREE.BoxGeometry(width, chassisH * 0.48, cabLen), bodyMat);
      lowerCab.position.set(0, baseLift + chassisH * 0.24, length * 0.35);
      lowerCab.castShadow = true;
      leanPivot.add(lowerCab);

      const roofCab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, cabLen), bodyMat);
      roofCab.position.set(0, baseLift + chassisH - 0.06, length * 0.35);
      leanPivot.add(roofCab);

      const cabSeatY = baseLift + chassisH * 0.48 + 0.1;
      const cabSeatZ = length * 0.32;
      driverSeatLocalPos = new THREE.Vector3(-width * 0.24, cabSeatY, cabSeatZ);
      passengerSeatLocalPos = new THREE.Vector3(width * 0.24, cabSeatY, cabSeatZ);

      [-width * 0.24, width * 0.24].forEach((sx) => {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), seatMat);
        cushion.position.set(sx, cabSeatY, cabSeatZ);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.6, 0.12), seatMat);
        back.position.set(sx, cabSeatY + 0.3, cabSeatZ - 0.2);
        leanPivot.add(cushion, back);
      });

      const dashMesh = new THREE.Mesh(new THREE.BoxGeometry(width * 0.85, 0.28, 0.35), interiorMat);
      dashMesh.position.set(0, cabSeatY + 0.24, length * 0.44);
      const cluster = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.72, 0.18), dashboardMat);
      cluster.position.set(0, cabSeatY + 0.28, length * 0.44 - 0.18);
      cluster.rotation.y = Math.PI;
      leanPivot.add(dashMesh, cluster);

      steeringWheelPivot = new THREE.Group();
      steeringWheelPivot.position.set(-width * 0.24, cabSeatY + 0.32, length * 0.41);
      steeringWheelPivot.rotation.x = -0.5;
      steeringWheelPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 8, 20), trimMat));
      leanPivot.add(steeringWheelPivot);

      const winH = chassisH * 0.48;
      const winY = baseLift + chassisH * 0.72;
      const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.9, winH), glassMat);
      frontGlass.position.set(0, winY, length * 0.5);
      frontGlass.renderOrder = 2;
      [-width * 0.49, width * 0.49].forEach((gx) => {
        const sw = new THREE.Mesh(new THREE.PlaneGeometry(cabLen * 0.88, winH), glassMat);
        sw.position.set(gx, winY, length * 0.35);
        sw.rotation.y = Math.PI / 2;
        sw.renderOrder = 2;
        leanPivot.add(sw);
      });
      leanPivot.add(frontGlass);
    }

    // Bumpers & Front Grille
    const bumperMat = isClassic ? chromeMat : trimMat;
    const bumperF = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, width * 0.9, 6, 12), bumperMat);
    bumperF.rotation.z = Math.PI / 2;
    bumperF.position.set(0, 0.36, length * 0.5);
    const bumperR = bumperF.clone();
    bumperR.position.z = -length * 0.5;
    leanPivot.add(bumperF, bumperR);

    if (vc !== 'ev' && !isWedge) {
      const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.48, 0.2, 0.06), isClassic ? chromeMat : interiorMat);
      grille.position.set(0, 0.62, length * 0.505);
      leanPivot.add(grille);
    }

    if (vc === 'taxi') {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.2, 0.28),
        new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.75 })
      );
      taxiSign.position.set(0, 1.72, -0.25);
      leanPivot.add(taxiSign);
    }

    if (isFire) {
      const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, length * 0.68), rimMat);
      ladder.position.set(0, baseLift + chassisH + 0.14, -0.55);
      leanPivot.add(ladder);
    }

    // Headlights + Tail/Brake + Reverse + Indicators
    [-width * 0.35, width * 0.35].forEach((lx, idx) => {
      const hl = new THREE.Mesh(
        isClassic ? new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12) : new THREE.BoxGeometry(0.34, 0.13, 0.08),
        headlightMat
      );
      if (isClassic) hl.rotation.x = Math.PI / 2;
      hl.position.set(lx, 0.68, length * 0.506);

      const indF = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.1, 0.08),
        idx === 0 ? indicatorLeftMat : indicatorRightMat
      );
      indF.position.set(lx + (idx === 0 ? -0.22 : 0.22), 0.68, length * 0.502);
      leanPivot.add(hl, indF);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.08), tailMat);
      tl.position.set(lx, 0.76, -length * 0.504);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.08), brakeMat);
      bl.position.set(lx, 0.64, -length * 0.504);
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), reverseMat);
      rev.position.set(lx * 0.55, 0.64, -length * 0.504);
      const indR = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.09, 0.08),
        idx === 0 ? indicatorLeftMat : indicatorRightMat
      );
      indR.position.set(lx + (idx === 0 ? -0.18 : 0.18), 0.72, -length * 0.502);
      leanPivot.add(tl, bl, rev, indR);
    });

    // Multi-spoke Alloy Wheels with Brake Rotors & Calipers
    const wRadius = isBus || isFire ? 0.52 : isSuv || isPickup ? 0.45 : isSports ? 0.37 : 0.39;
    const wheelZ = length * 0.33;
    const wheelX = width * 0.47;
    const coords: Array<[number, number, boolean]> = [
      [-wheelX, wheelZ, true],
      [wheelX, wheelZ, true],
      [-wheelX, -wheelZ, false],
      [wheelX, -wheelZ, false],
    ];
    for (const [wx, wz, isFront] of coords) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wRadius, wz);
      const wheel = buildDetailedWheel(wRadius, 0.28, tireMat, rimMat, trimMat, caliperMat, isHyper || isSports ? 7 : 5);
      pivot.add(wheel);
      leanPivot.add(pivot);
      wheels.push(wheel);
      if (isFront) frontWheelPivots.push(pivot);
    }
  }

  let lightbarRed: THREE.MeshStandardMaterial | undefined;
  let lightbarBlue: THREE.MeshStandardMaterial | undefined;
  if (spec.isEmergency) {
    lightbarRed = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.25 });
    lightbarBlue = new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 0.25 });
    const barY = isFire ? 2.5 : isVan ? 2.15 : 1.62;
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.26), lightbarRed);
    rMesh.position.set(-0.26, barY, -0.2);
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.26), lightbarBlue);
    bMesh.position.set(0.26, barY, -0.2);
    leanPivot.add(rMesh, bMesh);
  }

  let wiperLeft: THREE.Mesh | undefined;
  let wiperRight: THREE.Mesh | undefined;
  if (!isTwoWheel && !isFlying) {
    const wiperMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.4 });
    wiperLeft = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.025, 0.025), wiperMat);
    wiperRight = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.025, 0.025), wiperMat);
    const wy = isBus || isVan || isFire ? 1.48 : 1.02;
    const wz = isBus || isVan || isFire ? length * 0.502 : 0.92;
    wiperLeft.position.set(-0.36, wy, wz);
    wiperRight.position.set(0.32, wy, wz);
    leanPivot.add(wiperLeft, wiperRight);
  }

  let headlightSpot: THREE.SpotLight | undefined;
  if (enableSpotLight) {
    headlightSpot = new THREE.SpotLight('#fef3c7', 0, 58, Math.PI / 4.2, 0.5, 1.3);
    headlightSpot.position.set(0, 0.95, length * 0.48);
    headlightSpot.target.position.set(0, 0.1, length * 0.5 + 18);
    leanPivot.add(headlightSpot);
    leanPivot.add(headlightSpot.target);
  }

  return {
    root,
    leanPivot,
    wheels,
    frontWheelPivots,
    steeringWheelPivot,
    thrusterPivots,
    driverSeatLocalPos,
    passengerSeatLocalPos,
    headlightMat,
    tailMat,
    brakeMat,
    reverseMat,
    indicatorLeftMat,
    indicatorRightMat,
    dashboardMat,
    headlightBeamGroup,
    headlightVolMat,
    headlightColor,
    lightbarRed,
    lightbarBlue,
    wiperLeft,
    wiperRight,
    headlightSpot,
    bodyMat,
  };
}
