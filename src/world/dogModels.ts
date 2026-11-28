import * as THREE from 'three';
import { DOG_BREED_CONFIGS } from '../data/clothingCatalog';
import { DogAiState, DogBreed } from '../types/game';

export interface DogRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  tailPivot: THREE.Group;
  legFL: THREE.Group;
  legFR: THREE.Group;
  legBL: THREE.Group;
  legBR: THREE.Group;
  breed: DogBreed;
}

export function buildDogRig(breed: DogBreed, contactShadowTex: THREE.Texture): DogRig {
  const cfg = DOG_BREED_CONFIGS[breed];
  const sc = cfg.scale;
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95 * sc, 1.25 * sc),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const furMat = new THREE.MeshStandardMaterial({ color: cfg.bodyColor, roughness: 0.88, metalness: 0.02 });
  const accentFurMat = new THREE.MeshStandardMaterial({ color: cfg.secondaryColor, roughness: 0.86, metalness: 0.02 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.18, metalness: 0.12 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1c1008', roughness: 0.12, metalness: 0.15 });
  const collarMat = new THREE.MeshStandardMaterial({
    color: cfg.collarColor || '#dc2626',
    roughness: 0.45,
  });
  const tagMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.25, metalness: 0.88 });

  const bodyY = 0.44 * sc;

  // Muscular canine torso & deep chest
  const ribcage = new THREE.Mesh(new THREE.CapsuleGeometry(0.155 * sc, 0.34 * sc, 8, 14), furMat);
  ribcage.rotation.x = Math.PI / 2;
  ribcage.scale.set(0.88, 1.0, 1.08);
  ribcage.position.set(0, bodyY, 0.04 * sc);
  ribcage.castShadow = true;

  const bellyPatch = new THREE.Mesh(new THREE.CapsuleGeometry(0.115 * sc, 0.28 * sc, 6, 12), accentFurMat);
  bellyPatch.rotation.x = Math.PI / 2;
  bellyPatch.position.set(0, bodyY - 0.045 * sc, 0.06 * sc);

  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.145 * sc, 12, 10), furMat);
  hips.scale.set(0.88, 0.96, 1.05);
  hips.position.set(0, bodyY - 0.01 * sc, -0.22 * sc);
  hips.castShadow = true;

  // Neck + Collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * sc, 0.125 * sc, 0.22 * sc, 12), furMat);
  neck.rotation.x = 0.48;
  neck.position.set(0, bodyY + 0.12 * sc, 0.28 * sc);
  bodyPivot.add(ribcage, bellyPatch, hips, neck);

  if (cfg.hasCollar) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105 * sc, 0.016 * sc, 6, 16), collarMat);
    collar.rotation.x = Math.PI * 0.38;
    collar.position.set(0, bodyY + 0.12 * sc, 0.28 * sc);
    const collarTag = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * sc, 0.018 * sc, 0.008 * sc, 10), tagMat);
    collarTag.rotation.x = Math.PI / 2;
    collarTag.position.set(0, bodyY + 0.04 * sc, 0.36 * sc);
    bodyPivot.add(collar, collarTag);
  }

  // Articulated Canine Head, Snout, Wet Nose, Eyes & Breed-Specific Ears
  const headPivot = new THREE.Group();
  headPivot.position.set(0, bodyY + 0.22 * sc, 0.36 * sc);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112 * sc, 14, 12), furMat);
  skull.scale.set(0.92, 0.94, 1.08);
  skull.castShadow = true;

  const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.055 * sc, 0.12 * sc, 6, 10), accentFurMat);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.scale.set(0.88, 1.0, 0.78);
  muzzle.position.set(0, -0.018 * sc, 0.125 * sc);

  const wetNose = new THREE.Mesh(new THREE.SphereGeometry(0.024 * sc, 10, 8), noseMat);
  wetNose.scale.set(1.15, 0.85, 0.85);
  wetNose.position.set(0, -0.002 * sc, 0.195 * sc);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.038 * sc, 0.06 * sc);
  const lowerJaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.036 * sc, 0.095 * sc, 5, 8), accentFurMat);
  lowerJaw.rotation.x = Math.PI / 2;
  lowerJaw.position.set(0, 0, 0.06 * sc);
  jawPivot.add(lowerJaw);

  const earType = breed === 'shepherd' || breed === 'husky' ? 'pointed' : breed === 'retriever' ? 'floppy' : 'semi';
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016 * sc, 8, 8), eyeMat);
    eye.position.set(s * 0.052 * sc, 0.025 * sc, 0.088 * sc);
    headPivot.add(eye);

    // Breed-specific ears
    if (earType === 'pointed') {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036 * sc, 0.11 * sc, 8), accentFurMat);
      ear.position.set(s * 0.062 * sc, 0.115 * sc, -0.01 * sc);
      ear.rotation.z = -s * 0.18;
      ear.rotation.x = 0.12;
      headPivot.add(ear);
    } else if (earType === 'floppy') {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.032 * sc, 0.095 * sc, 6, 8), accentFurMat);
      ear.scale.set(0.45, 1.0, 0.85);
      ear.position.set(s * 0.095 * sc, 0.01 * sc, 0.01 * sc);
      ear.rotation.z = s * 0.25;
      headPivot.add(ear);
    } else {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.032 * sc, 0.075 * sc, 8), accentFurMat);
      ear.position.set(s * 0.068 * sc, 0.088 * sc, 0.01 * sc);
      ear.rotation.z = -s * 0.42;
      ear.rotation.x = 0.45;
      headPivot.add(ear);
    }
  });

  headPivot.add(skull, muzzle, wetNose, jawPivot);
  bodyPivot.add(headPivot);

  // Articulated Wagging Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, bodyY + 0.05 * sc, -0.34 * sc);
  const tailUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.028 * sc, 0.24 * sc, 6, 8), accentFurMat);
  tailUpper.rotation.x = -0.82;
  tailUpper.position.set(0, 0.08 * sc, -0.1 * sc);
  tailPivot.add(tailUpper);
  bodyPivot.add(tailPivot);

  // 4 Jointed Canine Legs + Paws
  const makeLeg = (lx: number, lz: number, isFront: boolean) => {
    const leg = new THREE.Group();
    leg.position.set(lx * sc, bodyY - 0.04 * sc, lz * sc);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.042 * sc, 0.18 * sc, 6, 10), furMat);
    upper.position.y = -0.11 * sc;
    upper.castShadow = true;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.032 * sc, 0.17 * sc, 6, 10), accentFurMat);
    lower.position.set(0, -0.25 * sc, isFront ? 0.01 * sc : -0.01 * sc);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.038 * sc, 10, 8), accentFurMat);
    paw.scale.set(0.95, 0.62, 1.35);
    paw.position.set(0, -0.355 * sc, 0.025 * sc);
    leg.add(upper, lower, paw);
    bodyPivot.add(leg);
    return leg;
  };

  const legFL = makeLeg(-0.1, 0.18, true);
  const legFR = makeLeg(0.1, 0.18, true);
  const legBL = makeLeg(-0.1, -0.22, false);
  const legBR = makeLeg(0.1, -0.22, false);

  return {
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    tailPivot,
    legFL,
    legFR,
    legBL,
    legBR,
    breed,
  };
}

export function updateDogRigAnimation(
  rig: DogRig,
  state: DogAiState,
  timeSec: number,
  speed = 1.8
) {
  const isMoving = state === 'walk' || state === 'run' || state === 'play';
  const freq = state === 'run' || state === 'play' ? 12.5 : 7.0;
  const amp = state === 'run' || state === 'play' ? 0.68 : 0.42;

  if (state === 'sleep') {
    rig.bodyPivot.position.y = -0.26;
    rig.bodyPivot.rotation.set(0, 0, 0.15);
    rig.headPivot.rotation.set(0.45, 0.35, 0);
    rig.tailPivot.rotation.set(0, Math.sin(timeSec * 1.2) * 0.06, 0);
    rig.legFL.rotation.x = -1.2;
    rig.legFR.rotation.x = -1.2;
    rig.legBL.rotation.x = 1.2;
    rig.legBR.rotation.x = 1.2;
    return;
  }

  if (state === 'sit') {
    rig.bodyPivot.position.y = -0.1;
    rig.bodyPivot.rotation.set(-0.34, 0, 0);
    rig.legFL.rotation.x = 0.28;
    rig.legFR.rotation.x = 0.28;
    rig.legBL.rotation.x = -0.95;
    rig.legBR.rotation.x = -0.95;
    rig.headPivot.rotation.set(0.28, Math.sin(timeSec * 1.5) * 0.18, 0);
    rig.tailPivot.rotation.y = Math.sin(timeSec * 6.5) * 0.42;
    rig.jawPivot.rotation.x = 0.12 + Math.abs(Math.sin(timeSec * 5)) * 0.1;
    return;
  }

  rig.bodyPivot.rotation.set(0, 0, 0);

  if (isMoving) {
    const s = Math.sin(timeSec * freq);
    const c = Math.cos(timeSec * freq);
    rig.bodyPivot.position.y = Math.abs(c) * (state === 'run' ? 0.06 : 0.025);
    rig.legFL.rotation.x = s * amp;
    rig.legBR.rotation.x = s * amp;
    rig.legFR.rotation.x = -s * amp;
    rig.legBL.rotation.x = -s * amp;
    rig.headPivot.rotation.set(state === 'play' ? -0.12 : 0.04, Math.sin(timeSec * 2) * 0.08, 0);
    rig.tailPivot.rotation.y = Math.sin(timeSec * (8 + speed)) * 0.45;
    rig.jawPivot.rotation.x = 0.08 + Math.abs(Math.sin(timeSec * 6)) * 0.12;
  } else if (state === 'sniff' || state === 'drink' || state === 'eat') {
    rig.bodyPivot.position.y = -0.02;
    rig.legFL.rotation.x = 0;
    rig.legFR.rotation.x = 0;
    rig.legBL.rotation.x = 0;
    rig.legBR.rotation.x = 0;
    rig.headPivot.rotation.set(0.55 + Math.sin(timeSec * 8) * 0.08, Math.sin(timeSec * 3.5) * 0.2, 0);
    rig.tailPivot.rotation.y = Math.sin(timeSec * 5) * 0.28;
    rig.jawPivot.rotation.x = state === 'eat' || state === 'drink' ? Math.abs(Math.sin(timeSec * 9)) * 0.18 : 0.04;
  } else {
    // stand / look
    rig.bodyPivot.position.y = Math.sin(timeSec * 2.2) * 0.008;
    rig.legFL.rotation.x = 0;
    rig.legFR.rotation.x = 0;
    rig.legBL.rotation.x = 0;
    rig.legBR.rotation.x = 0;
    rig.headPivot.rotation.set(
      Math.sin(timeSec * 1.1) * 0.05,
      Math.sin(timeSec * 0.9) * 0.28,
      0
    );
    rig.tailPivot.rotation.y = Math.sin(timeSec * 4.5) * 0.35;
    rig.jawPivot.rotation.x = 0.05 + Math.abs(Math.sin(timeSec * 4.2)) * 0.08;
  }
}
