import * as THREE from 'three';
import { PlayerAppearance } from '../types/game';
import { EmoteId, PlayerAnimState } from '../types/multiplayer';

export interface CharacterPoseState {
  bodyY: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  jawRotX: number;
  leftArmX: number;
  leftArmY: number;
  leftArmZ: number;
  rightArmX: number;
  rightArmY: number;
  rightArmZ: number;
  leftForearmX: number;
  rightForearmX: number;
  leftLegX: number;
  leftLegZ: number;
  rightLegX: number;
  rightLegZ: number;
  leftShinX: number;
  rightShinX: number;
  leftAnkleX: number;
  rightAnkleX: number;
}

export interface CharacterTexturesInput {
  contactShadow: THREE.Texture;
  fabricNormal?: THREE.Texture;
  skinNormal?: THREE.Texture;
  jasonTankTex?: THREE.Texture;
  denimCargoTex?: THREE.Texture;
  cargoShortTex?: THREE.Texture;
}

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftAnkle: THREE.Group;
  rightAnkle: THREE.Group;
  umbrella: THREE.Group;
  pistolMesh: THREE.Group;
  skinMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  jacketMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  eyeIrisMat: THREE.MeshStandardMaterial;
  eyelids: THREE.Mesh[];
  eyebrows: THREE.Mesh[];
  jacketGroup: THREE.Group;
  sleeveMeshes: THREE.Mesh[];
  shortSleeveMeshes: THREE.Mesh[];
  hoodGroup: THREE.Group;
  poloCollar: THREE.Group;
  shortsLegMeshes: THREE.Mesh[];
  longLegMeshes: THREE.Mesh[];
  skirtMesh: THREE.Mesh;
  sunglassesGroup: THREE.Group;
  backpackGroup: THREE.Group;
  watchMesh: THREE.Group;
  watchStrapMat: THREE.MeshStandardMaterial;
  banglesGroup: THREE.Group;
  earringsGroup: THREE.Group;
  ringMesh: THREE.Mesh;
  necklaceMesh: THREE.Mesh;
  hairGroups: Record<'short' | 'fade' | 'long', THREE.Group>;
  hatCapGroup: THREE.Group;
  hatFedoraGroup: THREE.Group;
  hatBeanieGroup: THREE.Group;
  hatMat: THREE.MeshStandardMaterial;
  characterId: 'jason' | 'lucia';
  pose: CharacterPoseState;
}

function createInitialPose(): CharacterPoseState {
  return {
    bodyY: 0,
    bodyRotX: 0,
    bodyRotY: 0,
    bodyRotZ: 0,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    jawRotX: 0,
    leftArmX: 0,
    leftArmY: 0,
    leftArmZ: 0.06,
    rightArmX: 0,
    rightArmY: 0,
    rightArmZ: -0.06,
    leftForearmX: -0.14,
    rightForearmX: -0.14,
    leftLegX: 0,
    leftLegZ: 0,
    rightLegX: 0,
    rightLegZ: 0,
    leftShinX: 0,
    rightShinX: 0,
    leftAnkleX: 0,
    rightAnkleX: 0,
  };
}

function buildSculptedHand(
  skinMat: THREE.MeshStandardMaterial,
  nailMat: THREE.MeshStandardMaterial,
  isLeft: boolean,
  isFemale: boolean
): THREE.Group {
  const hand = new THREE.Group();
  const sideSign = isLeft ? -1 : 1;
  const sc = isFemale ? 0.92 : 1.04;

  // Sculpted palm & dorsal arch
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042 * sc, 14, 12), skinMat);
  palm.scale.set(0.84, 1.12, 0.48);
  palm.castShadow = true;
  hand.add(palm);

  const wristBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * sc, 0.034 * sc, 0.03, 12), skinMat);
  wristBridge.scale.set(1.0, 1.0, 0.68);
  wristBridge.position.y = 0.028;
  hand.add(wristBridge);

  // 5 individually modelled fingers: 4 articulated 2-phalanx fingers + opposable thumb
  const fingerOffsets = [-0.025, -0.0085, 0.0085, 0.025];
  const fingerLengths = [0.038, 0.044, 0.041, 0.033];
  const fingerRadii = [0.0068, 0.0072, 0.0068, 0.0058];

  for (let i = 0; i < 4; i++) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fingerOffsets[i] * sideSign * sc, -0.04 * sc, 0.004);
    fGroup.rotation.z = -0.04 * (i - 1.5) * sideSign;
    fGroup.rotation.x = 0.14; // natural relaxed curl

    const proxLen = fingerLengths[i] * 0.56 * sc;
    const distLen = fingerLengths[i] * 0.46 * sc;
    const r = fingerRadii[i] * sc;

    const proximal = new THREE.Mesh(new THREE.CapsuleGeometry(r, proxLen, 4, 8), skinMat);
    proximal.position.y = -proxLen * 0.52;
    proximal.castShadow = true;

    const distGroup = new THREE.Group();
    distGroup.position.y = -proxLen;
    distGroup.rotation.x = 0.24; // slight finger flexion

    const distal = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.88, distLen, 4, 8), skinMat);
    distal.position.y = -distLen * 0.52;

    const nail = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 0.68, distLen * 0.28, 3, 6),
      nailMat
    );
    nail.scale.set(1.05, 1.0, 0.42);
    nail.position.set(0, -distLen * 0.82, -r * 0.68);

    distGroup.add(distal, nail);
    fGroup.add(proximal, distGroup);
    hand.add(fGroup);
  }

  // Opposable articulated thumb + thumbnail
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-0.032 * sideSign * sc, -0.01 * sc, 0.018 * sc);
  thumbGroup.rotation.z = 0.62 * sideSign;
  thumbGroup.rotation.x = 0.28;
  const thumbProx = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085 * sc, 0.022 * sc, 4, 8), skinMat);
  thumbProx.position.y = -0.014 * sc;
  const thumbDist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0074 * sc, 0.018 * sc, 4, 8), skinMat);
  thumbDist.position.set(0, -0.032 * sc, 0.004 * sc);
  thumbDist.rotation.x = 0.22;
  const thumbNail = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.006 * sc, 0.007 * sc, 3, 6),
    nailMat
  );
  thumbNail.scale.set(1.1, 1.0, 0.42);
  thumbNail.position.set(0, -0.041 * sc, -0.001 * sc);
  thumbGroup.add(thumbProx, thumbDist, thumbNail);
  hand.add(thumbGroup);

  return hand;
}

function buildSculptedSneaker(
  shoeMat: THREE.MeshStandardMaterial,
  soleMat: THREE.MeshStandardMaterial,
  accentColor: string,
  isFemale: boolean
): THREE.Group {
  const shoe = new THREE.Group();
  const sc = isFemale ? 0.92 : 1.02;
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45, metalness: 0.1 });
  const treadMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.9 });

  // Textured outsole tread
  const tread = new THREE.Mesh(new THREE.CapsuleGeometry(0.056 * sc, 0.145 * sc, 6, 12), treadMat);
  tread.rotation.x = Math.PI / 2;
  tread.scale.set(1.02, 1.0, 0.24);
  tread.position.set(0, -0.038 * sc, 0.036 * sc);

  // Sculpted chunky midsole
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.056 * sc, 0.145 * sc, 6, 14), soleMat);
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(1.0, 1.0, 0.44);
  sole.position.set(0, -0.022 * sc, 0.036 * sc);
  sole.castShadow = true;

  // Main sneaker upper & perforated toebox
  const upper = new THREE.Mesh(new THREE.SphereGeometry(0.058 * sc, 16, 12), shoeMat);
  upper.scale.set(0.92, 0.72, 1.98);
  upper.position.set(0, 0.012 * sc, 0.036 * sc);
  upper.castShadow = true;

  // Heel counter & padded ankle collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * sc, 0.054 * sc, 0.068 * sc, 14), shoeMat);
  collar.position.set(0, 0.042 * sc, -0.018 * sc);
  const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.042 * sc, 0.048 * sc, 0.02 * sc), accentMat);
  heelTab.position.set(0, 0.035 * sc, -0.064 * sc);

  // Side accent stripe & laces
  [-1, 1].forEach((s) => {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.008 * sc, 0.02 * sc, 0.095 * sc), accentMat);
    stripe.position.set(s * 0.051 * sc, 0.01 * sc, 0.025 * sc);
    stripe.rotation.x = -0.18;
    shoe.add(stripe);
  });
  for (let l = 0; l < 4; l++) {
    const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.003 * sc, 0.003 * sc, 0.044 * sc, 6), soleMat);
    lace.rotation.z = Math.PI / 2;
    lace.position.set(0, 0.044 * sc - l * 0.005 * sc, 0.025 * sc + l * 0.018 * sc);
    shoe.add(lace);
  }

  shoe.add(tread, sole, upper, collar, heelTab);
  return shoe;
}

function buildTorsoGeometry(isFemale: boolean): THREE.LatheGeometry {
  const pts = isFemale
    ? [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.145, 0.03),
        new THREE.Vector2(0.168, 0.09), // Hips
        new THREE.Vector2(0.118, 0.23), // Slim sculpted waist
        new THREE.Vector2(0.156, 0.39), // Chest / bust contour
        new THREE.Vector2(0.166, 0.49), // Upper shoulders
        new THREE.Vector2(0.08, 0.55),  // Collarbone
        new THREE.Vector2(0.01, 0.56),
      ]
    : [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.156, 0.03),
        new THREE.Vector2(0.162, 0.12), // Hips
        new THREE.Vector2(0.152, 0.25), // Athletic waist
        new THREE.Vector2(0.192, 0.42), // Broad muscular chest
        new THREE.Vector2(0.205, 0.52), // Broad shoulders
        new THREE.Vector2(0.092, 0.57), // Collarbone
        new THREE.Vector2(0.01, 0.58),
      ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.scale(1.12, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

function buildCropTopGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.124, 0.26), // Cropped bottom hem above midriff
    new THREE.Vector2(0.144, 0.32),
    new THREE.Vector2(0.162, 0.40),
    new THREE.Vector2(0.168, 0.49),
    new THREE.Vector2(0.084, 0.55),
    new THREE.Vector2(0.01, 0.56),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.scale(1.13, 1.0, 0.73);
  geo.computeVertexNormals();
  return geo;
}

function buildMidriffGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.15, 0.04),
    new THREE.Vector2(0.164, 0.10),
    new THREE.Vector2(0.118, 0.23), // Sculpted waist
    new THREE.Vector2(0.132, 0.30),
    new THREE.Vector2(0.01, 0.31),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.scale(1.11, 1.0, 0.71);
  geo.computeVertexNormals();
  return geo;
}

export function buildCharacterRig(
  appearance: PlayerAppearance,
  contactShadowTex: THREE.Texture,
  fabricNormal?: THREE.Texture,
  extras?: Partial<CharacterTexturesInput>
): CharacterRig {
  const charId: 'jason' | 'lucia' = appearance.characterId === 'lucia' ? 'lucia' : 'jason';
  const isFemale = charId === 'lucia';

  const root = new THREE.Group();

  // Contact shadow disc grounded at y=0.02
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinColor = appearance.skinTone || (isFemale ? '#c68964' : '#d49b79');
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.52,
    metalness: 0.02,
    normalMap: extras?.skinNormal || null,
    normalScale: new THREE.Vector2(0.2, 0.2),
  });
  const stubbleMat = new THREE.MeshStandardMaterial({
    color: '#6b5344',
    roughness: 0.78,
    transparent: true,
    opacity: 0.22,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#9d484b' : '#a76459',
    roughness: 0.38,
    metalness: 0.05,
  });
  const teethMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.2,
    metalness: 0.05,
  });
  const nailMat = new THREE.MeshStandardMaterial({
    color: '#f6e1d3',
    roughness: 0.22,
    metalness: 0.06,
  });

  const useJasonTankMap = !isFemale && extras?.jasonTankTex;
  const shirtMat = new THREE.MeshStandardMaterial({
    color: useJasonTankMap ? '#ffffff' : appearance.shirtColor,
    map: useJasonTankMap ? extras!.jasonTankTex! : null,
    roughness: 0.82,
    metalness: 0.02,
    normalMap: fabricNormal || null,
    normalScale: new THREE.Vector2(0.38, 0.38),
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: appearance.jacketColor,
    roughness: 0.46,
    metalness: 0.14,
    normalMap: fabricNormal || null,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  const useDenimMap = isFemale && extras?.denimCargoTex;
  const useCargoMap = !isFemale && extras?.cargoShortTex;
  const pantsMat = new THREE.MeshStandardMaterial({
    color: appearance.pantsColor,
    map: useDenimMap ? extras!.denimCargoTex! : useCargoMap ? extras!.cargoShortTex! : null,
    roughness: 0.84,
    metalness: 0.03,
    normalMap: fabricNormal || null,
    normalScale: new THREE.Vector2(0.42, 0.42),
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: appearance.shoeColor,
    roughness: 0.38,
    metalness: 0.1,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.72,
    metalness: 0.02,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.85,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: appearance.hairColor,
    roughness: 0.65,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    roughness: 0.18,
    metalness: 0.94,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: '#d4d4d8',
    roughness: 0.22,
    metalness: 0.92,
  });

  // 1. Sculpted Pelvis & Detailed Belt with Brass/Steel Buckle
  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(isFemale ? 0.168 : 0.172, 18, 14),
    pantsMat
  );
  pelvis.scale.set(1.13, 0.74, 0.78);
  pelvis.position.y = 0.88;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.155 : 0.168, isFemale ? 0.16 : 0.172, 0.044, 20),
    new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.42, metalness: 0.25 })
  );
  belt.scale.set(1.13, 1, 0.76);
  belt.position.y = 0.945;
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.04, 0.02),
    isFemale ? goldMat : silverMat
  );
  buckle.position.set(0, 0.945, 0.13);
  bodyPivot.add(belt, buckle);

  // 2. Contoured Torso (Lucia features fitted crop top + sculpted bare midriff!)
  const torsoGeo = buildTorsoGeometry(isFemale);
  if (isFemale) {
    const midriff = new THREE.Mesh(buildMidriffGeometry(), skinMat);
    midriff.position.y = 0.92;
    midriff.castShadow = true;
    // High-waisted denim extension up to belly button
    const highWaist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.128, 0.16, 0.14, 20),
      pantsMat
    );
    highWaist.scale.set(1.12, 1, 0.73);
    highWaist.position.y = 0.98;
    const cropTop = new THREE.Mesh(buildCropTopGeometry(), shirtMat);
    cropTop.position.y = 0.92;
    cropTop.castShadow = true;
    bodyPivot.add(midriff, highWaist, cropTop);
  } else {
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.y = 0.92;
    torso.castShadow = true;
    bodyPivot.add(torso);
  }

  // Jacket layer with sculpted collar & lapels (toggled via hasJacket / hoodie / jacket)
  const jacketGroup = new THREE.Group();
  jacketGroup.position.y = 0.92;
  const jBack = new THREE.Mesh(torsoGeo, jacketMat);
  jBack.scale.set(1.07, 1.01, 1.07);
  jBack.castShadow = true;
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.03), jacketMat);
  lapelL.position.set(-0.075, 0.42, 0.13);
  lapelL.rotation.z = -0.22;
  const lapelR = lapelL.clone();
  lapelR.position.x = 0.075;
  lapelR.rotation.z = 0.22;
  jacketGroup.add(jBack, lapelL, lapelR);
  jacketGroup.visible = appearance.hasJacket;
  bodyPivot.add(jacketGroup);

  // Relaxed Hoodie back hood + kangaroo pocket
  const hoodGroup = new THREE.Group();
  hoodGroup.position.y = 0.92;
  const backHood = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
    jacketMat
  );
  backHood.scale.set(1.02, 0.72, 0.92);
  backHood.position.set(0, 0.56, -0.095);
  backHood.rotation.x = 0.55;
  const frontPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), jacketMat);
  frontPocket.position.set(0, 0.14, 0.132);
  hoodGroup.add(backHood, frontPocket);
  hoodGroup.visible = appearance.topStyle === 'hoodie';
  bodyPivot.add(hoodGroup);

  // Tailored Polo / Formal Collar
  const poloCollar = new THREE.Group();
  poloCollar.position.set(0, 1.48, 0.02);
  const collarRing = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.078 : 0.092, isFemale ? 0.088 : 0.105, 0.042, 16, 1, true),
    shirtMat
  );
  poloCollar.add(collarRing);
  poloCollar.visible = appearance.topStyle === 'polo' || appearance.topStyle === 'formal';
  bodyPivot.add(poloCollar);

  // Silver/Gold Chain Necklace resting along collarbone
  const necklaceMesh = new THREE.Mesh(
    new THREE.TorusGeometry(isFemale ? 0.078 : 0.088, isFemale ? 0.006 : 0.0085, 8, 24),
    isFemale ? goldMat : silverMat
  );
  necklaceMesh.rotation.x = Math.PI * 0.44;
  necklaceMesh.position.set(0, 1.465, 0.032);
  necklaceMesh.visible = Boolean(appearance.necklace);
  bodyPivot.add(necklaceMesh);

  // Sculpted Backpack accessory
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0, 1.24, -0.17);
  const bpMain = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.13, 0.22, 8, 14),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6, metalness: 0.15 })
  );
  bpMain.scale.set(1.1, 1.0, 0.65);
  bpMain.castShadow = true;
  const bpPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.16, 0.06),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 })
  );
  bpPocket.position.set(0, -0.06, -0.08);
  backpackGroup.add(bpMain, bpPocket);
  backpackGroup.visible = appearance.accessory === 'backpack';
  bodyPivot.add(backpackGroup);

  // 3. Sculpted Realistic Head, Cheekbones, Nose, Nostrils, Ears, Multi-Layer Eyes, Eyebrows & Jaw
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.49, 0);
  bodyPivot.add(headPivot);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.054 : 0.068, isFemale ? 0.064 : 0.078, 0.13, 16),
    skinMat
  );
  neck.position.y = 0.045;
  headPivot.add(neck);

  // Cranium + sculpted brow & cheekbones
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.122, 24, 20), skinMat);
  cranium.scale.set(isFemale ? 0.89 : 0.96, 1.08, 1.02);
  cranium.position.set(0, 0.205, 0);
  cranium.castShadow = true;
  headPivot.add(cranium);

  // Sculpted Cheekbones & Brow Ridge
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skinMat);
    cheek.scale.set(1.05, 0.82, 0.95);
    cheek.position.set(side * (isFemale ? 0.062 : 0.068), 0.175, 0.088);
    headPivot.add(cheek);
  });
  const browRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.088, 4, 8), skinMat);
  browRidge.rotation.z = Math.PI / 2;
  browRidge.position.set(0, 0.232, 0.106);
  headPivot.add(browRidge);

  // Mouth cavity, upper teeth & upper lip
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#3b0a0a', roughness: 0.9 })
  );
  mouthCavity.position.set(0, 0.134, 0.088);
  mouthCavity.scale.set(1.1, 0.52, 0.6);
  headPivot.add(mouthCavity);

  const upperTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.011, 0.018), teethMat);
  upperTeeth.position.set(0, 0.141, 0.104);
  headPivot.add(upperTeeth);

  const upperLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.0085 : 0.0068, 0.034, 6, 10),
    lipMat
  );
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, 0.146, 0.114);
  headPivot.add(upperLip);

  // Articulated Jaw Pivot (chiseled jawline + lower lip + lower teeth + Jason's subtle 5 o'clock stubble)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.16, 0.015);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.084, 18, 14), skinMat);
  chin.scale.set(isFemale ? 0.82 : 0.95, 0.82, 0.95);
  chin.position.set(0, -0.048, 0.016);
  const jawLineL = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.065, 4, 8), skinMat);
  jawLineL.rotation.x = 1.05;
  jawLineL.rotation.z = 0.35;
  jawLineL.position.set(-0.062, -0.024, 0.01);
  const jawLineR = jawLineL.clone();
  jawLineR.position.x = 0.062;
  jawLineR.rotation.z = -0.35;

  const lowerTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.01, 0.016), teethMat);
  lowerTeeth.position.set(0, -0.029, 0.086);
  const lowerLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.009 : 0.0072, 0.03, 6, 10),
    lipMat
  );
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.028, 0.098);
  jawPivot.add(chin, jawLineL, jawLineR, lowerTeeth, lowerLip);

  if (!isFemale) {
    // Jason subtle 5 o'clock facial stubble shading on jaw & chin
    const stubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.45),
      stubbleMat
    );
    stubble.scale.set(0.96, 0.84, 0.97);
    stubble.position.set(0, -0.046, 0.018);
    jawPivot.add(stubble);
  }
  headPivot.add(jawPivot);

  // Sculpted Nose (Bridge, Tip & Nostrils)
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.038, 6, 10), skinMat);
  noseBridge.position.set(0, 0.19, 0.121);
  noseBridge.rotation.x = -0.26;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 10), skinMat);
  noseTip.position.set(0, 0.172, 0.13);
  const nostrilL = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 8), skinMat);
  nostrilL.position.set(-0.01, 0.168, 0.123);
  const nostrilR = nostrilL.clone();
  nostrilR.position.x = 0.01;
  headPivot.add(noseBridge, noseTip, nostrilL, nostrilR);

  // Detailed Ears + Gold Hoop Earrings (for Lucia)
  const earringsGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const earOuter = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.006, 6, 12, Math.PI * 1.45), skinMat);
    earOuter.rotation.y = side * (Math.PI / 2);
    earOuter.rotation.z = -0.4;
    earOuter.position.set(side * (isFemale ? 0.109 : 0.116), 0.196, -0.006);
    const earLobe = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), skinMat);
    earLobe.scale.set(0.55, 1.0, 0.75);
    earLobe.position.set(side * (isFemale ? 0.108 : 0.115), 0.178, -0.004);
    headPivot.add(earOuter, earLobe);

    // Large gold hoop earrings matching Lucia's showcase look
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0028, 6, 20), goldMat);
    hoop.rotation.y = Math.PI / 2 + side * 0.15;
    hoop.position.set(side * 0.112, 0.155, -0.002);
    earringsGroup.add(hoop);
  });
  earringsGroup.visible = isFemale;
  headPivot.add(earringsGroup);

  // Realistic Multi-Layered Eyes (Sclera, Limbal Ring, Colored Iris, Pupil, Glossy Cornea, Eyelids, Eyelashes & Eyebrows)
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.14 });
  const eyeIrisMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#4a2e1f' : '#4a6b52',
    roughness: 0.2,
    metalness: 0.08,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#050507', roughness: 0.08 });
  const lashMat = new THREE.MeshStandardMaterial({ color: '#18110e', roughness: 0.85 });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.04,
    clearcoat: 1,
    transparent: true,
    opacity: 0.26,
  });
  const eyelids: THREE.Mesh[] = [];
  const eyebrows: THREE.Mesh[] = [];

  [-0.036, 0.036].forEach((ex) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, 0.212, 0.105);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 12), scleraMat);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0095, 16), eyeIrisMat);
    iris.position.z = 0.0168;
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0048, 12), pupilMat);
    pupil.position.z = 0.0172;
    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.0176, 12, 10), corneaMat);
    eyeGroup.add(sclera, iris, pupil, cornea);

    // Upper Eyelash Lashline
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0022, 4, 10, Math.PI * 0.75), lashMat);
    lash.rotation.x = Math.PI * 0.35;
    lash.rotation.z = Math.PI * 0.12;
    lash.position.set(0, 0.007, 0.011);
    eyeGroup.add(lash);

    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.019, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      skinMat
    );
    eyelid.rotation.x = -0.45;
    eyelid.scale.y = 0.14;
    eyeGroup.add(eyelid);
    eyelids.push(eyelid);
    headPivot.add(eyeGroup);

    // Sculpted thick arched eyebrow
    const brow = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.0046 : 0.0058, 0.03, 6, 10),
      hairMat
    );
    brow.rotation.z = Math.PI / 2 + (ex < 0 ? -0.09 : 0.09);
    brow.position.set(ex, 0.236, 0.116);
    eyebrows.push(brow);
    headPivot.add(brow);
  });

  // Detailed Multi-Strand Hairstyles
  const shortHair = new THREE.Group();
  const sCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.127, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  sCap.scale.set(isFemale ? 0.91 : 0.98, 1.09, 1.04);
  sCap.position.set(0, 0.212, -0.004);
  const sCrown = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.09, 6, 12), hairMat);
  sCrown.rotation.z = Math.PI / 2;
  sCrown.position.set(0, 0.312, 0.035);
  const sFringe = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.095, 6, 10), hairMat);
  sFringe.rotation.z = Math.PI / 2 + 0.08;
  sFringe.position.set(0.01, 0.292, 0.072);
  shortHair.add(sCap, sCrown, sFringe);
  headPivot.add(shortHair);

  const fadeHair = new THREE.Group();
  const fTop = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.114, 0.072, 18), hairMat);
  fTop.position.set(0, 0.305, 0.005);
  const fBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  fBack.position.set(0, 0.21, -0.005);
  fadeHair.add(fTop, fBack);
  headPivot.add(fadeHair);

  // Lucia's Signature Wavy High Messy Ponytail + Face-Framing Strands
  const longHair = new THREE.Group();
  const lCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.127, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  lCrown.scale.set(0.94, 1.08, 1.04);
  lCrown.position.set(0, 0.212, -0.006);
  // High ponytail tie & cascading wavy tail
  const ponyKnot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), hairMat);
  ponyKnot.position.set(0, 0.292, -0.095);
  const ponyTailUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.18, 8, 14), hairMat);
  ponyTailUpper.scale.set(0.95, 1.0, 0.72);
  ponyTailUpper.position.set(0, 0.195, -0.145);
  ponyTailUpper.rotation.x = 0.28;
  const ponyTailLower = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.16, 8, 12), hairMat);
  ponyTailLower.position.set(-0.01, 0.045, -0.16);
  ponyTailLower.rotation.x = 0.14;
  // Loose wavy face-framing front strands
  const strandL = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.14, 6, 10), hairMat);
  strandL.position.set(-0.096, 0.18, 0.062);
  strandL.rotation.z = 0.12;
  const strandR = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.14, 6, 10), hairMat);
  strandR.position.set(0.096, 0.18, 0.062);
  strandR.rotation.z = -0.12;
  longHair.add(lCrown, ponyKnot, ponyTailUpper, ponyTailLower, strandL, strandR);
  headPivot.add(longHair);

  const hairGroups = { short: shortHair, fade: fadeHair, long: longHair };

  // Hats (Baseball Cap / Snapback, Fedora, & Knit Beanie)
  const hatMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
  const hatCapGroup = new THREE.Group();
  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    hatMat
  );
  capCrown.position.set(0, 0.235, 0);
  const capBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.14, 0.018, 14, 1, false, -0.9, 1.8),
    hatMat
  );
  capBrim.position.set(0, 0.242, 0.07);
  hatCapGroup.add(capCrown, capBrim);
  headPivot.add(hatCapGroup);

  const hatFedoraGroup = new THREE.Group();
  const fedMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.72 });
  const fedBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.016, 20), fedMat);
  fedBrim.position.set(0, 0.268, 0);
  const fedCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.128, 0.095, 18), fedMat);
  fedCrown.position.set(0, 0.315, 0);
  const fedBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.129, 0.13, 0.022, 18),
    new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.4 })
  );
  fedBand.position.set(0, 0.28, 0);
  hatFedoraGroup.add(fedBrim, fedCrown, fedBand);
  headPivot.add(hatFedoraGroup);

  const hatBeanieGroup = new THREE.Group();
  const beanieDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.134, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hatMat
  );
  beanieDome.position.set(0, 0.235, -0.005);
  const beanieCuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.134, 0.138, 0.045, 18),
    hatMat
  );
  beanieCuff.position.set(0, 0.238, -0.005);
  hatBeanieGroup.add(beanieDome, beanieCuff);
  hatBeanieGroup.visible = false;
  headPivot.add(hatBeanieGroup);

  // Sunglasses
  const sunglassesGroup = new THREE.Group();
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: '#09090b',
    roughness: 0.08,
    metalness: 0.85,
    clearcoat: 1.0,
  });
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.032, 0.012), lensMat);
  lensL.position.set(-0.036, 0.212, 0.132);
  const lensR = lensL.clone();
  lensR.position.x = 0.036;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.012), lensMat);
  bridge.position.set(0, 0.216, 0.133);
  const templeL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.11), lensMat);
  templeL.position.set(-0.086, 0.214, 0.08);
  const templeR = templeL.clone();
  templeR.position.x = 0.086;
  sunglassesGroup.add(lensL, lensR, bridge, templeL, templeR);
  headPivot.add(sunglassesGroup);

  // 4. Anatomical Sleeveless/Short-Sleeve/Jacket Arms, Wristwatch, Bangles, Ring & 5-Fingered Hands
  const shoulderX = isFemale ? 0.208 : 0.242;
  const sleeveMeshes: THREE.Mesh[] = [];
  const shortSleeveMeshes: THREE.Mesh[] = [];

  const leftArm = new THREE.Group();
  leftArm.position.set(-shoulderX, 1.43, 0);
  const lDeltoid = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.052 : 0.064, 12, 10), skinMat);
  lDeltoid.position.set(0.015, -0.015, 0);
  const lUpper = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.042 : 0.053, 0.21, 8, 14),
    skinMat
  );
  lUpper.position.y = -0.13;
  lUpper.castShadow = true;
  const lShortSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.052 : 0.062, isFemale ? 0.054 : 0.064, 0.14, 12),
    shirtMat
  );
  lShortSleeve.position.y = -0.065;
  lShortSleeve.visible = false;
  shortSleeveMeshes.push(lShortSleeve);
  const lSleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.048 : 0.059, 0.2, 8, 12),
    jacketMat
  );
  lSleeve.position.y = -0.13;
  lSleeve.visible = appearance.hasJacket;
  sleeveMeshes.push(lSleeve);

  const leftForearm = new THREE.Group();
  leftForearm.position.set(0, -0.26, 0);
  const lForeMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.034 : 0.044, 0.19, 8, 14),
    skinMat
  );
  lForeMesh.position.y = -0.11;
  lForeMesh.castShadow = true;
  const lForeSleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.04 : 0.05, 0.17, 6, 10),
    jacketMat
  );
  lForeSleeve.position.y = -0.1;
  lForeSleeve.visible = appearance.hasJacket;
  sleeveMeshes.push(lForeSleeve);

  // Sporty Wristwatch on left wrist
  const watchMesh = new THREE.Group();
  const watchStrapMat = new THREE.MeshStandardMaterial({
    color: appearance.watchColor || '#1e293b',
    roughness: 0.42,
    metalness: 0.7,
  });
  const watchStrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, 0.022, 14),
    watchStrapMat
  );
  const watchFace = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), silverMat);
  watchFace.rotation.x = Math.PI / 2;
  watchFace.position.z = 0.042;
  watchMesh.position.y = -0.188;
  watchMesh.add(watchStrap, watchFace);

  // Stacked Wrist Bangles / Bracelets
  const banglesGroup = new THREE.Group();
  [0, 0.013, 0.026].forEach((offY, idx) => {
    const bangle = new THREE.Mesh(
      new THREE.TorusGeometry(0.039, 0.004, 6, 16),
      idx === 1 ? silverMat : goldMat
    );
    bangle.rotation.x = Math.PI / 2;
    bangle.position.y = -0.175 - offY;
    banglesGroup.add(bangle);
  });
  banglesGroup.visible = Boolean(appearance.bracelet ?? isFemale);

  const lHand = buildSculptedHand(skinMat, nailMat, true, isFemale);
  lHand.position.y = -0.235;
  leftForearm.add(lForeMesh, lForeSleeve, watchMesh, banglesGroup, lHand);
  leftArm.add(lDeltoid, lUpper, lShortSleeve, lSleeve, leftForearm);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(shoulderX, 1.43, 0);
  const rDeltoid = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.052 : 0.064, 12, 10), skinMat);
  rDeltoid.position.set(-0.015, -0.015, 0);
  const rUpper = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.042 : 0.053, 0.21, 8, 14),
    skinMat
  );
  rUpper.position.y = -0.13;
  rUpper.castShadow = true;
  const rShortSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.052 : 0.062, isFemale ? 0.054 : 0.064, 0.14, 12),
    shirtMat
  );
  rShortSleeve.position.y = -0.065;
  rShortSleeve.visible = false;
  shortSleeveMeshes.push(rShortSleeve);
  const rSleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.048 : 0.059, 0.2, 8, 12),
    jacketMat
  );
  rSleeve.position.y = -0.13;
  rSleeve.visible = appearance.hasJacket;
  sleeveMeshes.push(rSleeve);

  const rightForearm = new THREE.Group();
  rightForearm.position.set(0, -0.26, 0);
  const rForeMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.034 : 0.044, 0.19, 8, 14),
    skinMat
  );
  rForeMesh.position.y = -0.11;
  rForeMesh.castShadow = true;
  const rForeSleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.04 : 0.05, 0.17, 6, 10),
    jacketMat
  );
  rForeSleeve.position.y = -0.1;
  rForeSleeve.visible = appearance.hasJacket;
  sleeveMeshes.push(rForeSleeve);

  const rHand = buildSculptedHand(skinMat, nailMat, false, isFemale);
  rHand.position.y = -0.235;
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0024, 6, 12), goldMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.set(0.01, -0.056, 0.004);
  ringMesh.visible = Boolean(appearance.ring);
  rHand.add(ringMesh);

  // Fictional Tactical Sidearm prop (shown only when Meridian M9 equipment slot active!)
  const pistolMesh = new THREE.Group();
  const gunMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.82 });
  const gunSlide = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.038, 0.18), gunMat);
  gunSlide.position.set(0, -0.01, 0.06);
  const gunGrip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.042), gunMat);
  gunGrip.position.set(0, -0.055, 0.0);
  gunGrip.rotation.x = 0.24;
  pistolMesh.add(gunSlide, gunGrip);
  pistolMesh.position.set(0, -0.02, 0.02);
  pistolMesh.rotation.x = -Math.PI * 0.48;
  pistolMesh.visible = false;
  rHand.add(pistolMesh);

  rightForearm.add(rForeMesh, rForeSleeve, rHand);
  rightArm.add(rDeltoid, rUpper, rShortSleeve, rSleeve, rightForearm);
  bodyPivot.add(rightArm);

  // Umbrella prop (for NPCs in rain)
  const umbrella = new THREE.Group();
  umbrella.position.set(0, -0.24, 0.04);
  const uShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.95, 8),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.8 })
  );
  uShaft.position.y = 0.45;
  const uCanopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.1, side: THREE.DoubleSide })
  );
  uCanopy.position.y = 0.72;
  umbrella.add(uShaft, uCanopy);
  umbrella.visible = false;
  rightForearm.add(umbrella);

  // 5. Articulated Legs: Switchable between Shorts + Bare Calves/Socks and Full-Length Pants/Denim/Joggers + Optional Skirt
  const hipX = isFemale ? 0.094 : 0.106;
  const shortsLegMeshes: THREE.Mesh[] = [];
  const longLegMeshes: THREE.Mesh[] = [];

  const skirtMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.175 : 0.185, isFemale ? 0.225 : 0.23, 0.34, 22),
    pantsMat
  );
  skirtMesh.position.set(0, 0.72, 0);
  skirtMesh.scale.set(1.12, 1, 0.8);
  skirtMesh.visible = appearance.bottomStyle === 'skirt';
  bodyPivot.add(skirtMesh);

  const buildLeg = (isLeft: boolean) => {
    const leg = new THREE.Group();
    leg.position.set((isLeft ? -1 : 1) * hipX, 0.84, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.072 : 0.078, 0.28, 8, 14),
      pantsMat
    );
    thigh.position.y = -0.18;
    thigh.castShadow = true;

    const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 0.115), pantsMat);
    cargoPocket.position.set((isLeft ? -1 : 1) * 0.075, -0.22, 0.01);
    leg.add(thigh, cargoPocket);

    const shin = new THREE.Group();
    shin.position.set(0, -0.39, 0);

    // Shorts variant (knee hem + sculpted calf + white crew sock)
    const kneeHem = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.075, 14), pantsMat);
    kneeHem.position.y = -0.02;
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.22, 8, 14), skinMat);
    calf.position.y = -0.16;
    calf.castShadow = true;
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.12, 12), sockMat);
    sock.position.y = -0.31;
    shin.add(kneeHem, calf, sock);
    shortsLegMeshes.push(kneeHem, calf, sock);

    // Full-length pant leg variant
    const shinPant = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.29, 8, 14), pantsMat);
    shinPant.position.y = -0.18;
    shinPant.castShadow = true;
    const cargoShinPocket = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.11, 0.095), pantsMat);
    cargoShinPocket.position.set((isLeft ? -1 : 1) * 0.06, -0.08, 0.01);
    shin.add(shinPant, cargoShinPocket);
    longLegMeshes.push(shinPant, cargoShinPocket);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.4, 0);
    const shoe = buildSculptedSneaker(
      shoeMat,
      soleMat,
      isFemale ? '#94a3b8' : '#18181b',
      isFemale
    );
    ankle.add(shoe);
    shin.add(ankle);
    leg.add(shin);
    bodyPivot.add(leg);
    return { leg, shin, ankle };
  };

  const leftLegBuilt = buildLeg(true);
  const rightLegBuilt = buildLeg(false);

  const rig: CharacterRig = {
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftHand: lHand,
    rightHand: rHand,
    leftLeg: leftLegBuilt.leg,
    rightLeg: rightLegBuilt.leg,
    leftShin: leftLegBuilt.shin,
    rightShin: rightLegBuilt.shin,
    leftAnkle: leftLegBuilt.ankle,
    rightAnkle: rightLegBuilt.ankle,
    umbrella,
    pistolMesh,
    skinMat,
    shirtMat,
    jacketMat,
    pantsMat,
    shoeMat,
    hairMat,
    eyeIrisMat,
    eyelids,
    eyebrows,
    jacketGroup,
    sleeveMeshes,
    shortSleeveMeshes,
    hoodGroup,
    poloCollar,
    shortsLegMeshes,
    longLegMeshes,
    skirtMesh,
    sunglassesGroup,
    backpackGroup,
    watchMesh,
    watchStrapMat,
    banglesGroup,
    earringsGroup,
    ringMesh,
    necklaceMesh,
    hairGroups,
    hatCapGroup,
    hatFedoraGroup,
    hatBeanieGroup,
    hatMat,
    characterId: charId,
    pose: createInitialPose(),
  };

  applyAppearanceToRig(rig, appearance);
  return rig;
}

export function applyAppearanceToRig(rig: CharacterRig, ap: PlayerAppearance) {
  const isCustomTop = Boolean(ap.topStyle && ap.topStyle !== 'tank' && ap.topStyle !== 'crop');
  if (!rig.shirtMat.map || isCustomTop) {
    rig.shirtMat.color.set(ap.shirtColor);
  } else {
    rig.shirtMat.color.set('#ffffff');
  }
  rig.jacketMat.color.set(ap.jacketColor);
  rig.pantsMat.color.set(ap.pantsColor);
  rig.shoeMat.color.set(ap.shoeColor);
  rig.hairMat.color.set(ap.hairColor);
  if (ap.skinTone) rig.skinMat.color.set(ap.skinTone);
  if (ap.watchColor) rig.watchStrapMat.color.set(ap.watchColor);

  const showJacket =
    ap.hasJacket ||
    ap.topStyle === 'hoodie' ||
    ap.topStyle === 'sweatshirt' ||
    ap.topStyle === 'jacket';
  rig.jacketGroup.visible = showJacket;
  for (const sm of rig.sleeveMeshes) sm.visible = showJacket;

  const showShortSleeves =
    !showJacket &&
    (ap.topStyle === 'tshirt' ||
      ap.topStyle === 'oversized' ||
      ap.topStyle === 'polo' ||
      ap.topStyle === 'formal');
  for (const ssm of rig.shortSleeveMeshes) ssm.visible = showShortSleeves;

  rig.hoodGroup.visible = ap.topStyle === 'hoodie';
  rig.poloCollar.visible = ap.topStyle === 'polo' || ap.topStyle === 'formal';

  const isShorts =
    ap.bottomStyle === 'cargo_shorts' ||
    ap.bottomStyle === 'shorts' ||
    ap.bottomStyle === 'skirt' ||
    (!ap.bottomStyle && rig.characterId === 'jason');
  for (const m of rig.shortsLegMeshes) m.visible = isShorts;
  for (const m of rig.longLegMeshes) m.visible = !isShorts;
  rig.skirtMesh.visible = ap.bottomStyle === 'skirt';

  rig.sunglassesGroup.visible = ap.accessory === 'sunglasses';
  rig.backpackGroup.visible = ap.accessory === 'backpack';
  rig.watchMesh.visible = ap.accessory === 'watch' || Boolean(ap.watchColor);
  rig.necklaceMesh.visible = Boolean(ap.necklace);
  rig.earringsGroup.visible = ap.earrings ?? rig.characterId === 'lucia';
  rig.banglesGroup.visible = ap.bracelet ?? rig.characterId === 'lucia';
  rig.ringMesh.visible = Boolean(ap.ring);

  const hairKey = ap.hairStyle === 'cap' ? 'short' : ap.hairStyle;
  rig.hairGroups.short.visible = hairKey === 'short';
  rig.hairGroups.fade.visible = hairKey === 'fade';
  rig.hairGroups.long.visible = hairKey === 'long';

  const effectiveHat = ap.capStyle || ap.hatStyle || (ap.hairStyle === 'cap' ? 'cap' : 'none');
  rig.hatCapGroup.visible =
    effectiveHat === 'cap' || effectiveHat === 'snapback' || effectiveHat === 'flatbrim';
  rig.hatFedoraGroup.visible = effectiveHat === 'fedora';
  rig.hatBeanieGroup.visible = effectiveHat === 'beanie';
}

export function animateCharacterRig(
  rig: CharacterRig,
  animState: PlayerAnimState,
  timeSec: number,
  emote: EmoteId | null = null,
  isSpeaking = false,
  steerAngle = 0,
  dt = 0.016,
  hasPistol = false
) {
  rig.pistolMesh.visible = hasPistol && animState !== 'drive' && animState !== 'swim';

  // Target pose computation (smoothly damped into rig.pose below!)
  const t: CharacterPoseState = createInitialPose();

  // Natural blinking every ~3.8 seconds
  const blinkPhase = timeSec % 3.8;
  const blinkAmt = blinkPhase > 3.65 ? Math.sin(((blinkPhase - 3.65) / 0.15) * Math.PI) : 0;
  for (const lid of rig.eyelids) {
    lid.scale.y = 0.12 + blinkAmt * 0.88;
  }

  // Facial speech articulation + natural brow & head micro-motion
  if (isSpeaking) {
    const speakWave = Math.abs(Math.sin(timeSec * 11.5)) * 0.22 + Math.abs(Math.sin(timeSec * 19)) * 0.1;
    t.jawRotX = speakWave;
    t.headRotX = Math.sin(timeSec * 3.1) * 0.055;
    t.headRotY = Math.sin(timeSec * 2.2) * 0.095;
    rig.eyebrows.forEach((b, i) => {
      b.position.y = 0.236 + Math.abs(Math.sin(timeSec * 4.5 + i * 0.4)) * 0.008;
    });
  } else {
    t.jawRotX = 0;
    rig.eyebrows.forEach((b) => {
      b.position.y = 0.236;
    });
  }

  if (emote === 'wave') {
    t.leftArmZ = 0.08;
    t.rightArmX = -2.35;
    t.rightArmZ = Math.sin(timeSec * 10) * 0.42;
    t.rightForearmX = -0.35;
  } else if (emote === 'cheer') {
    t.leftArmX = -2.5;
    t.leftArmZ = -0.25;
    t.rightArmX = -2.5;
    t.rightArmZ = 0.25;
    t.bodyY = Math.abs(Math.sin(timeSec * 7)) * 0.16;
  } else if (emote === 'dance') {
    t.bodyY = Math.abs(Math.sin(timeSec * 8)) * 0.12;
    t.bodyRotY = Math.sin(timeSec * 4) * 0.22;
    t.leftArmX = Math.sin(timeSec * 8) * 0.85;
    t.leftArmZ = -0.35;
    t.rightArmX = -Math.sin(timeSec * 8) * 0.85;
    t.rightArmZ = 0.35;
    t.leftForearmX = -0.6;
    t.rightForearmX = -0.6;
    t.leftLegX = Math.sin(timeSec * 8) * 0.35;
    t.rightLegX = -Math.sin(timeSec * 8) * 0.35;
  } else if (emote === 'salute') {
    t.leftArmZ = 0.05;
    t.rightArmX = -1.85;
    t.rightArmY = -0.35;
    t.rightArmZ = -0.25;
    t.rightForearmX = -1.15;
  } else if (animState === 'aim') {
    // Showcase-inspired two-handed tactical pistol stance
    t.bodyRotY = -0.25;
    t.bodyRotX = 0.06;
    t.rightArmX = -1.48;
    t.rightArmY = -0.15;
    t.rightArmZ = 0.02;
    t.rightForearmX = -0.08;
    t.leftArmX = -1.36;
    t.leftArmY = 0.38;
    t.leftArmZ = 0.14;
    t.leftForearmX = -0.52;
    t.leftLegX = -0.24;
    t.leftShinX = 0.32;
    t.rightLegX = 0.24;
    t.rightShinX = 0.22;
    t.headRotY = 0.2;
  } else if (animState === 'fight') {
    const combo = Math.sin(timeSec * 14);
    const jab = Math.max(0, combo);
    const cross = Math.max(0, -combo);
    t.bodyRotY = combo * 0.34;
    t.bodyY = -0.04 + Math.abs(combo) * 0.04;
    t.leftArmX = -1.35 - jab * 0.38;
    t.leftArmY = 0.2;
    t.leftArmZ = 0.15;
    t.leftForearmX = -1.2 + jab * 1.1;
    t.rightArmX = -1.35 - cross * 0.42;
    t.rightArmY = -0.2;
    t.rightArmZ = -0.15;
    t.rightForearmX = -1.2 + cross * 1.1;
    t.leftLegX = -0.28;
    t.leftShinX = 0.35;
    t.rightLegX = 0.22;
    t.rightShinX = 0.25;
  } else if (animState === 'ride_moto') {
    // Realistic straddle motorcycle & scooter riding stance leaning into turns
    t.bodyY = -0.24;
    t.bodyRotX = 0.22;
    t.bodyRotZ = steerAngle * 0.38;
    t.leftLegX = -0.82;
    t.leftLegZ = -0.22;
    t.rightLegX = -0.82;
    t.rightLegZ = 0.22;
    t.leftShinX = 1.12;
    t.rightShinX = 1.12;
    t.leftArmX = -1.02 - steerAngle * 0.18;
    t.leftArmY = -0.08;
    t.leftArmZ = 0.14;
    t.rightArmX = -1.02 + steerAngle * 0.18;
    t.rightArmY = 0.08;
    t.rightArmZ = -0.14;
    t.leftForearmX = -0.35;
    t.rightForearmX = -0.35;
    t.headRotY = steerAngle * 0.35;
    t.headRotX = -0.14;
  } else if (animState === 'drive') {
    t.bodyY = -0.44;
    t.leftLegX = -1.32;
    t.rightLegX = -1.32;
    t.leftShinX = 1.05;
    t.rightShinX = 1.05;
    t.leftArmX = -0.92 - steerAngle * 0.25;
    t.leftArmY = -0.15;
    t.leftArmZ = 0.08;
    t.rightArmX = -0.92 + steerAngle * 0.25;
    t.rightArmY = 0.15;
    t.rightArmZ = -0.08;
    t.leftForearmX = -0.42;
    t.rightForearmX = -0.42;
    t.headRotY = steerAngle * 0.3;
  } else if (animState === 'sit') {
    t.bodyY = -0.36;
    t.leftLegX = -Math.PI / 2.15;
    t.rightLegX = -Math.PI / 2.15;
    t.leftShinX = 1.35;
    t.rightShinX = 1.35;
    t.leftArmX = -0.4;
    t.leftArmZ = 0.1;
    t.rightArmX = -0.4;
    t.rightArmZ = -0.1;
    t.leftForearmX = -0.5;
    t.rightForearmX = -0.5;
  } else if (animState === 'crouch') {
    t.bodyY = -0.3;
    t.bodyRotX = 0.18;
    t.leftLegX = -0.82;
    t.rightLegX = -0.82;
    t.leftShinX = 1.25;
    t.rightShinX = 1.25;
    t.leftAnkleX = -0.4;
    t.rightAnkleX = -0.4;
    t.leftArmX = 0.25;
    t.leftArmZ = 0.1;
    t.rightArmX = 0.25;
    t.rightArmZ = -0.1;
  } else if (animState === 'jump') {
    t.leftArmX = -0.85;
    t.leftArmZ = -0.22;
    t.rightArmX = -0.85;
    t.rightArmZ = 0.22;
    t.leftForearmX = -0.45;
    t.rightForearmX = -0.45;
    t.leftLegX = 0.42;
    t.leftShinX = 0.55;
    t.rightLegX = -0.28;
    t.rightShinX = 0.45;
  } else if (animState === 'swim') {
    t.bodyY = -0.55 + Math.sin(timeSec * 4) * 0.05;
    t.bodyRotX = 0.32;
    t.leftArmX = Math.sin(timeSec * 6) * 1.15 - 1.25;
    t.leftArmZ = -0.35;
    t.rightArmX = -Math.sin(timeSec * 6) * 1.15 - 1.25;
    t.rightArmZ = 0.35;
    t.leftLegX = Math.sin(timeSec * 7) * 0.45;
    t.rightLegX = -Math.sin(timeSec * 7) * 0.45;
  } else if (animState === 'walk' || animState === 'run' || animState === 'sprint') {
    // Heel-to-toe anatomical gait with hip sway, vertical weight drop & shoulder counter-twist
    const freq = animState === 'sprint' ? 11.5 : animState === 'run' ? 8.8 : 6.0;
    const amp = animState === 'sprint' ? 0.82 : animState === 'run' ? 0.62 : 0.42;
    const s = Math.sin(timeSec * freq);
    const c = Math.cos(timeSec * freq);
    t.leftLegX = s * amp;
    t.rightLegX = -s * amp;
    t.leftShinX = Math.max(0.04, -c * amp * 1.15 + 0.12);
    t.rightShinX = Math.max(0.04, c * amp * 1.15 + 0.12);
    // Heel-strike & push-off ankle pitch to keep feet planted visually without sliding
    t.leftAnkleX = -s * 0.22 - (t.leftShinX * 0.32);
    t.rightAnkleX = s * 0.22 - (t.rightShinX * 0.32);

    // Natural arm swing + elbow bend + subtle shoulder twist
    t.leftArmX = -s * amp * 0.85;
    t.rightArmX = s * amp * 0.85;
    t.leftArmZ = 0.07;
    t.rightArmZ = -0.07;
    t.leftForearmX = animState === 'walk' ? -0.24 - Math.max(0, s) * 0.18 : -0.82;
    t.rightForearmX = animState === 'walk' ? -0.24 - Math.max(0, -s) * 0.18 : -0.82;

    t.bodyY = -0.025 + Math.abs(c) * (animState === 'walk' ? 0.032 : 0.055);
    t.bodyRotX = animState === 'sprint' ? 0.16 : animState === 'run' ? 0.08 : 0.02;
    t.bodyRotY = -s * (animState === 'walk' ? 0.06 : 0.11);
    t.bodyRotZ = c * 0.025; // subtle hip sway
  } else {
    // Natural idle weight shift, breathing, & subtle look-around head scan
    const breath = Math.sin(timeSec * 2.0);
    const lookAround = Math.sin(timeSec * 0.55) * 0.11;
    t.bodyY = breath * 0.006;
    t.bodyRotZ = Math.sin(timeSec * 0.85) * 0.015;
    t.leftArmX = breath * 0.025;
    t.rightArmX = -breath * 0.025;
    t.leftArmZ = 0.065;
    t.rightArmZ = -0.065;
    t.leftForearmX = -0.14;
    t.rightForearmX = -0.14;
    if (!isSpeaking) {
      t.headRotY = lookAround;
      t.headRotX = Math.sin(timeSec * 0.9) * 0.025;
    }
  }

  // Smooth exponential joint blending across states (zero jerky snapping!)
  const blend = Math.min(1, 1 - Math.exp(-16 * Math.max(0.008, dt)));
  const p = rig.pose;
  (Object.keys(p) as Array<keyof CharacterPoseState>).forEach((k) => {
    p[k] += (t[k] - p[k]) * blend;
  });

  rig.bodyPivot.position.set(0, p.bodyY, 0);
  rig.bodyPivot.rotation.set(p.bodyRotX, p.bodyRotY, p.bodyRotZ);
  rig.headPivot.rotation.set(p.headRotX, p.headRotY, p.headRotZ);
  rig.jawPivot.rotation.x = p.jawRotX;
  rig.leftArm.rotation.set(p.leftArmX, p.leftArmY, p.leftArmZ);
  rig.rightArm.rotation.set(p.rightArmX, p.rightArmY, p.rightArmZ);
  rig.leftForearm.rotation.x = p.leftForearmX;
  rig.rightForearm.rotation.x = p.rightForearmX;
  rig.leftLeg.rotation.set(p.leftLegX, 0, p.leftLegZ);
  rig.rightLeg.rotation.set(p.rightLegX, 0, p.rightLegZ);
  rig.leftShin.rotation.x = p.leftShinX;
  rig.rightShin.rotation.x = p.rightShinX;
  rig.leftAnkle.rotation.x = p.leftAnkleX;
  rig.rightAnkle.rotation.x = p.rightAnkleX;
}
