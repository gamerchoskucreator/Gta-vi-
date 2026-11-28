import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CHARACTER_PROFILES,
  DISTRICTS,
  MISSIONS,
  NPC_CONVERSATION_PAIRS,
  NPC_DIALOGUE_POOL,
  VEHICLE_CATALOG,
} from '../data/gameData';
import {
  CLOTHING_CATALOG,
  DOG_BREED_CONFIGS,
  resolveAppearancePatch,
} from '../data/clothingCatalog';
import {
  CharacterId,
  DogAiState,
  DogBreed,
  DrivingCameraMode,
  EquipmentId,
  EquipmentSlotInfo,
  GameHUDState,
  GameSettings,
  InteractiveObject,
  MissionDef,
  PlayerAppearance,
  PreviewCameraZoom,
  SavedOutfitPreset,
  SaveSlotData,
  VehicleSpec,
  WeatherType,
} from '../types/game';
import {
  EmoteId,
  PlayerAnimState,
  RemotePlayerState,
  SharedVehicleState,
} from '../types/multiplayer';
import { multiplayerClient } from '../services/multiplayerClient';
import {
  bridgeHeightAt,
  BUILDINGS,
  computeGpsRoute,
  getDistrictAt,
  groundHeightAt,
  ROAD_X,
  ROAD_Z,
  sampleLowlandFogFactor,
} from '../world/cityLayout';
import {
  animateCharacterRig,
  applyAppearanceToRig,
  buildCharacterRig,
  buildDogRig,
  buildVehicleRig,
  CharacterRig,
  DogRig,
  updateDogRigAnimation,
  VehicleRig,
} from '../world/models';
import { createProceduralTextures, ProceduralTexturePack } from '../world/textures';
import {
  BuiltWorld,
  buildMeridianWorld,
  clampToWorldBounds,
  waterWaveHeightAt,
} from '../world/worldBuilder';
import { audioEngine } from './audio';
import { inputManager } from './input';
import { createInitialSave, writeLocalSave } from './saveSystem';

interface TrafficCar {
  id: string;
  spec: VehicleSpec;
  rig: VehicleRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  sirenOn: boolean;
}

interface ParkableVehicle {
  id: string;
  spec: VehicleSpec;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  fuel: number;
  health: number;
  headlights: boolean;
  wipers: boolean;
  siren: boolean;
  flightActive: boolean;
  flightVelY: number;
  isMultiplayerShared?: boolean;
}

interface PedestrianNPC {
  id: string;
  name: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  sidewalkCoord: number;
  dialogue: string;
  state: 'walk' | 'idle' | 'chat';
  stateTimer: number;
}

interface RemotePlayerEntity {
  state: RemotePlayerState;
  rig: CharacterRig;
  labelSprite: THREE.Sprite;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
}

// Pre-allocated math helpers for zero-GC tick
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _headlightPos = new THREE.Vector3();
const _headlightDir = new THREE.Vector3(0, 0, 1);
const _cSky = new THREE.Color();
const _cSun = new THREE.Color();
const _cFog = new THREE.Color();
const _cTmp = new THREE.Color();

function createNameplateSprite(name: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(11, 15, 23, 0.78)';
  ctx.beginPath();
  ctx.roundRect(12, 12, 232, 40, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 18), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.55, 1);
  return sprite;
}

interface DogEntity {
  id: string;
  breed: DogBreed;
  rig: DogRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  state: DogAiState;
  stateTimer: number;
  speed: number;
  ownerNpcIdx?: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: GameHUDState) => void;
  onInteractObject: (obj: InteractiveObject) => void;
  onToast: (msg: string) => void;
  onPauseRequest: () => void;
  onMapRequest: () => void;
  onMissionComplete: (mission: MissionDef) => void;
  onMoneyDelta?: (delta: number) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private isSoftwareGl = false;
  private textures!: ProceduralTexturePack;
  private world!: BuiltWorld;

  private clock = new THREE.Clock();
  private frameId = 0;
  private destroyed = false;
  private paused = false;
  private menuFlyover = true;

  // Player state
  private save: SaveSlotData;
  private settings: GameSettings;
  private playerRig!: CharacterRig;
  private playerVelY = 0;
  private isGrounded = true;
  private isCrouching = false;
  private isSitting = false;
  private isSpeaking = false;
  private fightTimer = 0;
  private currentFloor = 1;
  private currentBuildingId: string | null = null;
  private currentBuildingName: string | null = null;
  private animState: PlayerAnimState = 'idle';
  private localEmote: EmoteId | null = null;
  private localEmoteUntil = 0;
  private wantedLevel = 0;
  private wantedTimer = 0;
  private equipmentIndex = 0;
  private pistolAmmo = 12;
  private pistolReserve = 48;
  private flashlightOn = false;
  private shootCooldown = 0;
  private flashlightSpot!: THREE.SpotLight;
  private tracerLine!: THREE.Line;
  private tracerTimer = 0;

  // Live 3D Character Selection Studio Showcase
  private previewCharId: CharacterId | null = null;
  private previewAnim: PlayerAnimState | 'speak' = 'idle';
  private previewZoom: PreviewCameraZoom = 'full';
  private previewCamY = 321.15;
  private previewCamZ = 3.2;
  private previewLookY = 321.0;
  private previewStage!: THREE.Group;
  private previewRig: CharacterRig | null = null;
  private previewYaw = 0.25;

  // Camera orbit
  private camYaw = Math.PI;
  private camPitch = 0.28;
  private camDistance = 6.2;
  private camMode: DrivingCameraMode = 'chase';
  private isPointerDown = false;
  private lastPointer = { x: 0, y: 0 };

  // Vehicles & Entities
  private parkables: Map<string, ParkableVehicle> = new Map();
  private drivenVehicle: ParkableVehicle | null = null;
  private passengerVehicleId: string | null = null;
  private traffic: TrafficCar[] = [];
  private npcs: PedestrianNPC[] = [];
  private dogs: DogEntity[] = [];
  private dogAudioCooldown = 0;
  private remotePlayers: Map<string, RemotePlayerEntity> = new Map();

  // GPS & Missions
  private activeMission: { def: MissionDef; stepIndex: number; timeRemaining?: number } | null = null;
  private customGps: { label: string; x: number; z: number } | null = null;
  private gpsRoute: Array<{ x: number; z: number }> = [];
  private gpsRecalcTimer = 0;
  private waypointBeacon!: THREE.Mesh;

  // Timers & Sync
  private hudTimer = 0;
  private autoSaveTimer = 0;
  private mpSyncTimer = 0;
  private weatherTimer = 90;
  private lightningTimer = 8;
  private signalTimer = 0;
  private signalPhase: 'nsGreen' | 'nsAmber' | 'ewGreen' | 'ewAmber' = 'nsGreen';
  private currentLocalFog = 0;
  private currentFogZoneName: string | null = null;
  private nightMistWave = 0.72;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private npcAnimTick = 0;
  private bestLightDists = new Float64Array(8);
  private bestLightNodes: Array<(typeof this.world.streetLightNodes)[number] | null> = new Array(8).fill(null);
  private nearbyPrompt: InteractiveObject | null = null;

  constructor(
    container: HTMLElement,
    initialSave: SaveSlotData,
    settings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.save = initialSave;
    this.settings = settings;
    this.callbacks = callbacks;

    this.initScene();
    this.spawnWorldAndActors();
    this.bindEvents();
    this.applySettings(settings);
    this.tick();
  }

  private initScene() {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphics.antiAliasing,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, this.settings.graphics.resolutionScale * 1.25)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphics.shadowQuality !== 'off';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7dd3fc');
    this.scene.fog = new THREE.FogExp2('#7dd3fc', 0.0024);

    // Mandatory studio environment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 900);

    // 3-point outdoor daylight rig
    this.hemiLight = new THREE.HemisphereLight('#bae6fd', '#3f6212', 0.75);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fffbeb', 1.75);
    this.sunLight.position.set(80, 120, 60);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 55;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
  }

  private spawnWorldAndActors() {
    this.world = buildMeridianWorld(this.textures);
    this.scene.add(this.world.root);

    // Hide already-collected orbs
    for (const orbId of this.save.collectedOrbIds) {
      const m = this.world.collectibleMeshes.get(orbId);
      if (m) m.visible = false;
    }

    // GPS Beacon ring
    this.waypointBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 24, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.waypointBeacon.visible = false;
    this.scene.add(this.waypointBeacon);

    // Spawn Player Rig + Equipment FX (Flashlight & Non-graphic Pistol Tracer)
    this.playerRig = this.createCharRig(this.save.appearance);
    this.playerRig.root.position.set(
      this.save.playerPos.x,
      this.save.playerPos.y,
      this.save.playerPos.z
    );
    this.playerRig.root.rotation.y = this.save.playerPos.yaw;
    this.scene.add(this.playerRig.root);

    this.flashlightSpot = new THREE.SpotLight('#fef3c7', 0, 38, Math.PI / 5, 0.45, 1.4);
    this.scene.add(this.flashlightSpot);
    this.scene.add(this.flashlightSpot.target);

    const tracerGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(0, 0, 1),
    ]);
    this.tracerLine = new THREE.Line(
      tracerGeo,
      new THREE.LineBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.9 })
    );
    this.tracerLine.visible = false;
    this.scene.add(this.tracerLine);

    // Character Selection 3D Studio Stage (elevated high above city for crisp showcase)
    this.previewStage = new THREE.Group();
    this.previewStage.position.set(0, 320, 0);
    this.previewStage.visible = false;
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.25, 0.16, 32),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.8 })
    );
    ped.position.y = -0.08;
    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.025, 8, 36),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.1 })
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.01;
    const studioKey = new THREE.PointLight('#fff7ed', 3.6, 12, 1.2);
    studioKey.position.set(2.2, 2.6, 2.8);
    const studioRim = new THREE.PointLight('#38bdf8', 2.4, 12, 1.2);
    studioRim.position.set(-2.4, 2.2, -2.0);
    this.previewStage.add(ped, pedRing, studioKey, studioRim);
    this.scene.add(this.previewStage);

    // Spawn Player Active Vehicle + World Parked Vehicles
    this.spawnParkableVehicles();

    // Spawn Living Offline Pedestrian NPCs
    this.spawnPedestrians();

    // Spawn Multi-Breed 3D Dogs (companions & street/park dogs)
    this.spawnDogs();

    // Spawn Traffic Simulation Vehicles
    this.spawnTraffic();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private createCharRig(ap: PlayerAppearance): CharacterRig {
    return buildCharacterRig(
      ap,
      this.textures.contactShadow,
      this.textures.fabricNormal,
      {
        skinNormal: this.textures.skinNormal,
        jasonTankTex: this.textures.jasonTankTex,
        denimCargoTex: this.textures.denimCargoTex,
        cargoShortTex: this.textures.cargoShortTex,
      }
    );
  }

  private createVehRig(spec: VehicleSpec, enableSpotLight: boolean): VehicleRig {
    return buildVehicleRig(
      spec,
      this.textures.contactShadow,
      enableSpotLight,
      this.textures.dashboardTex,
      this.textures.lightPoolTex,
      this.textures.carbonFiberTex
    );
  }

  private spawnParkableVehicles() {
    const spots: Array<{ id: string; specId: string; x: number; z: number; yaw: number }> = [
      { id: 'player_main_veh', specId: this.save.activeVehicleId || 'veh_apex_sedan', x: -28, z: 12, yaw: 0 },
      { id: 'showroom_corsa', specId: 'veh_corsa_v12', x: -166, z: -16, yaw: 0.35 },
      { id: 'showroom_veloce', specId: 'veh_veloce_w16', x: -156, z: -16, yaw: 0.2 },
      { id: 'showroom_wedge', specId: 'veh_apex_wedge', x: -144, z: -16, yaw: -0.2 },
      { id: 'showroom_aeroglide', specId: 'veh_aeroglide_x01', x: -134, z: -16, yaw: -0.35 },
      { id: 'park_bavaria', specId: 'veh_bavaria_m4', x: -18, z: -18, yaw: Math.PI / 2 },
      { id: 'park_coupe', specId: 'veh_vortex_coupe', x: -42, z: -72, yaw: Math.PI / 2 },
      { id: 'park_taxi', specId: 'veh_metro_taxi', x: -132, z: -26, yaw: 0 },
      { id: 'park_police', specId: 'veh_police_unit', x: 138, z: -24, yaw: Math.PI },
      { id: 'park_ambulance', specId: 'veh_ambulance', x: 138, z: 32, yaw: Math.PI },
      { id: 'park_fire', specId: 'veh_firetruck', x: 160, z: -72, yaw: 0 },
      { id: 'park_suv', specId: 'veh_titan_suv', x: 18, z: 148, yaw: -Math.PI / 2 },
      { id: 'park_moto', specId: 'veh_spark_moto', x: -18, z: 22, yaw: 0.5 },
      { id: 'park_superbike', specId: 'veh_apex_1100rr', x: -24, z: 22, yaw: 0.2 },
      { id: 'park_cruiser', specId: 'veh_ironwood_cruiser', x: 30, z: 220, yaw: -0.5 },
      { id: 'park_scooter', specId: 'veh_riviera_150', x: -34, z: 220, yaw: 0.4 },
      { id: 'park_bike', specId: 'veh_eco_bike', x: -42, z: 22, yaw: -0.4 },
      { id: 'park_van', specId: 'veh_cargo_van', x: 158, z: 140, yaw: 0 },
      { id: 'park_bus', specId: 'veh_transit_bus', x: -240, z: 28, yaw: Math.PI / 2 },
    ];

    for (const s of spots) {
      const spec = VEHICLE_CATALOG.find((v) => v.id === s.specId) || VEHICLE_CATALOG[0];
      const rig = this.createVehRig(spec, true);
      const y = groundHeightAt(s.x, s.z);
      rig.root.position.set(s.x, y, s.z);
      rig.root.rotation.y = s.yaw;
      this.scene.add(rig.root);

      this.parkables.set(s.id, {
        id: s.id,
        spec,
        rig,
        x: s.x,
        y,
        z: s.z,
        yaw: s.yaw,
        speed: 0,
        steerAngle: 0,
        fuel: 100,
        health: 100,
        headlights: false,
        wipers: false,
        siren: false,
        flightActive: false,
        flightVelY: 0,
      });
    }
  }

  private spawnPedestrians() {
    const names = [
      'Aarav', 'Maya', 'Liam', 'Sophia', 'Kenji', 'Noor', 'Elena', 'Mateo',
      'Chloe', 'Devon', 'Priya', 'Lucas', 'Hana', 'Tariq', 'Zoe', 'Marcus',
      'Ananya', 'Noah', 'Eva', 'Rohan', 'Sora', 'Gabriel', 'Iris', 'Samir',
    ];
    const jacketColors = ['#1e3a8a', '#991b1b', '#065f46', '#7c2d12', '#334155', '#581c87', '#0f766e'];
    const pantsColors = ['#0f172a', '#334155', '#57534e', '#1e293b'];

    for (let i = 0; i < 24; i++) {
      const onXRoad = i % 2 === 0;
      const roadCoord = onXRoad
        ? ROAD_X[(i * 3) % ROAD_X.length] + (i % 4 === 0 ? 8.5 : -8.5)
        : ROAD_Z[(i * 5) % ROAD_Z.length] + (i % 4 === 1 ? 8.5 : -8.5);
      const along = -220 + ((i * 37) % 440);
      const x = onXRoad ? roadCoord : along;
      const z = onXRoad ? along : roadCoord;
      const y = groundHeightAt(x, z);

      const ap: PlayerAppearance = {
        characterId: i % 2 === 0 ? 'jason' : 'lucia',
        shirtColor: '#f1f5f9',
        jacketColor: jacketColors[i % jacketColors.length],
        hasJacket: i % 3 !== 0,
        pantsColor: pantsColors[i % pantsColors.length],
        shoeColor: '#09090b',
        hairStyle: i % 3 === 0 ? 'long' : i % 2 === 0 ? 'fade' : 'short',
        hairColor: '#1c1917',
        accessory: i % 5 === 0 ? 'backpack' : 'none',
        hatStyle: i % 6 === 0 ? 'cap' : 'none',
      };
      const rig = this.createCharRig(ap);
      rig.root.position.set(x, y, z);
      this.scene.add(rig.root);

      const pair = NPC_CONVERSATION_PAIRS[i % NPC_CONVERSATION_PAIRS.length];
      this.npcs.push({
        id: `npc_${i}`,
        name: names[i % names.length],
        rig,
        x,
        y,
        z,
        yaw: 0,
        speed: 1.5 + (i % 3) * 0.35,
        axis: onXRoad ? 'z' : 'x',
        dir: i % 3 === 0 ? -1 : 1,
        sidewalkCoord: roadCoord,
        dialogue:
          i % 4 === 0
            ? `${pair[0]} — ${pair[1]}`
            : NPC_DIALOGUE_POOL[i % NPC_DIALOGUE_POOL.length],
        state: 'walk',
        stateTimer: 4 + (i % 5) * 3,
      });
    }
  }

  private spawnTraffic() {
    const trafficSpecs = VEHICLE_CATALOG.filter(
      (v) => v.vehicleClass !== 'bicycle' && !v.canFly
    );
    for (let i = 0; i < 18; i++) {
      const spec = trafficSpecs[i % trafficSpecs.length];
      const rig = this.createVehRig(spec, false);
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const roadLine = axis === 'x' ? ROAD_Z[i % ROAD_Z.length] : ROAD_X[i % ROAD_X.length];
      const laneOffset = dir * 3.3;
      const laneCoord = roadLine + (axis === 'x' ? laneOffset : -laneOffset);
      const along = -240 + ((i * 53) % 480);
      const x = axis === 'x' ? along : laneCoord;
      const z = axis === 'x' ? laneCoord : along;
      const yaw = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : (dir === 1 ? 0 : Math.PI);

      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);

      this.traffic.push({
        id: `traffic_${i}`,
        spec,
        rig,
        x,
        z,
        yaw,
        speed: 9 + (i % 5) * 1.8,
        axis,
        dir,
        laneCoord,
        sirenOn: spec.isEmergency === true && i % 3 === 0,
      });
    }
  }

  private spawnDogs() {
    const breeds: DogBreed[] = ['shepherd', 'retriever', 'husky', 'terrier', 'stray'];
    const dogSpots: Array<{ x: number; z: number; breed: DogBreed; ownerNpcIdx?: number }> = [
      { x: -16, z: -158, breed: 'retriever' },
      { x: 18, z: -176, breed: 'shepherd' },
      { x: 42, z: -195, breed: 'husky' },
      { x: -38, z: -202, breed: 'terrier' },
      { x: 12, z: 218, breed: 'retriever' },
      { x: -34, z: 218, breed: 'husky' },
      { x: 64, z: 218, breed: 'stray' },
      { x: -86, z: 218, breed: 'terrier' },
      { x: -50, z: 12, breed: 'shepherd', ownerNpcIdx: 0 },
      { x: 12, z: -12, breed: 'terrier', ownerNpcIdx: 1 },
      { x: -112, z: -32, breed: 'retriever', ownerNpcIdx: 2 },
      { x: 74, z: 42, breed: 'husky', ownerNpcIdx: 3 },
      { x: 266, z: -86, breed: 'shepherd' },
      { x: 252, z: -112, breed: 'stray' },
      { x: -146, z: 68, breed: 'stray' },
      { x: 138, z: 146, breed: 'stray' },
    ];

    dogSpots.forEach((spot, i) => {
      const breed = spot.breed || breeds[i % breeds.length];
      const rig = buildDogRig(breed, this.textures.contactShadow);
      const y = groundHeightAt(spot.x, spot.z);
      rig.root.position.set(spot.x, y, spot.z);
      rig.root.rotation.y = (i * 1.1) % (Math.PI * 2);
      this.scene.add(rig.root);
      this.dogs.push({
        id: `dog_${i}`,
        breed,
        rig,
        x: spot.x,
        y,
        z: spot.z,
        yaw: rig.root.rotation.y,
        homeX: spot.x,
        homeZ: spot.z,
        state: i % 4 === 0 ? 'sit' : i % 3 === 0 ? 'sniff' : 'walk',
        stateTimer: 3 + (i % 5) * 1.5,
        speed: DOG_BREED_CONFIGS[breed].speedWalk,
        ownerNpcIdx: spot.ownerNpcIdx,
      });
    });
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  }

  private onResize = () => {
    if (this.destroyed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerDown = (e: PointerEvent) => {
    audioEngine.unlock();
    if (this.menuFlyover || this.paused) return;
    this.isPointerDown = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isPointerDown || this.menuFlyover || this.paused) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.camYaw -= dx * 0.0055 * this.settings.gameplay.touchSensitivity;
    this.camPitch = Math.max(-0.25, Math.min(1.15, this.camPitch + dy * 0.0045 * this.settings.gameplay.touchSensitivity));
  };

  private onPointerUp = () => {
    this.isPointerDown = false;
  };

  private onWheel = (e: WheelEvent) => {
    this.camDistance = Math.max(3.2, Math.min(14, this.camDistance + e.deltaY * 0.004));
  };

  // === PUBLIC API FOR REACT UI ===
  setFlyoverMode(flyover: boolean) {
    this.menuFlyover = flyover;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
  }

  setSpeaking(active: boolean) {
    this.isSpeaking = active;
  }

  cycleCameraMode() {
    const order: DrivingCameraMode[] = ['chase', 'far', 'cockpit', 'hood'];
    const idx = order.indexOf(this.camMode);
    this.camMode = order[(idx + 1) % order.length];
    this.camDistance = this.camMode === 'far' ? 9.5 : 6.2;
    this.callbacks.onToast(`Camera: ${this.camMode.toUpperCase()}`);
  }

  setCharacterPreview(charId: CharacterId | null, anim: PlayerAnimState | 'speak' = 'idle') {
    this.previewCharId = charId;
    this.previewAnim = anim;
    this.previewStage.visible = Boolean(charId);
    if (!charId) {
      if (this.previewRig) {
        this.previewStage.remove(this.previewRig.root);
        this.previewRig = null;
      }
      return;
    }
    const ap =
      this.save.characterAppearances?.[charId] ||
      (this.save.activeCharacter === charId
        ? this.save.appearance
        : CHARACTER_PROFILES[charId].defaultAppearance);
    if (!this.previewRig || this.previewRig.characterId !== charId) {
      if (this.previewRig) this.previewStage.remove(this.previewRig.root);
      this.previewRig = this.createCharRig({ ...ap, characterId: charId });
      this.previewStage.add(this.previewRig.root);
    } else {
      applyAppearanceToRig(this.previewRig, ap);
    }
  }

  setPreviewZoom(zoom: PreviewCameraZoom) {
    this.previewZoom = zoom;
  }

  rotatePreview(deltaYaw: number) {
    this.previewYaw += deltaYaw;
  }

  setPreviewAppearance(ap: PlayerAppearance | null) {
    if (!this.previewRig) return;
    if (ap) {
      applyAppearanceToRig(this.previewRig, ap);
    } else if (this.previewCharId) {
      const savedAp =
        this.save.characterAppearances?.[this.previewCharId] ||
        (this.save.activeCharacter === this.previewCharId
          ? this.save.appearance
          : CHARACTER_PROFILES[this.previewCharId].defaultAppearance);
      applyAppearanceToRig(this.previewRig, savedAp);
    }
  }

  getSaveState(): SaveSlotData {
    return this.getSaveSnapshot();
  }

  purchaseClothingItem(itemId: string, selectedColor: string): { ok: boolean; message: string } {
    const def = CLOTHING_CATALOG.find((c) => c.id === itemId);
    if (!def) return { ok: false, message: 'Clothing item not found.' };

    const owned = this.save.ownedClothingIds || [];
    const alreadyOwned = owned.includes(def.id);

    if (!alreadyOwned) {
      if (this.save.cash < def.price) {
        return { ok: false, message: `Insufficient funds ($${def.price} needed).` };
      }
      this.modifyCash(-def.price);
      this.save.ownedClothingIds = [...owned, def.id];
      this.save.purchaseHistory.unshift({
        id: `cloth_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        itemName: `${def.brand} — ${def.name}`,
        shopName: 'Meridian Fashion',
        price: def.price,
        timestamp: new Date().toISOString(),
      });
      if (this.save.purchaseHistory.length > 60) {
        this.save.purchaseHistory.length = 60;
      }
      audioEngine.playPurchase();
    } else {
      audioEngine.playUiClick();
    }

    const nextAp = resolveAppearancePatch(
      this.save.appearance,
      def.appearancePatch,
      def.colorTargetField,
      selectedColor || def.defaultColor
    );
    this.updateAppearance(nextAp);
    if (this.previewRig) applyAppearanceToRig(this.previewRig, nextAp);
    writeLocalSave(this.getSaveSnapshot());

    return {
      ok: true,
      message: alreadyOwned ? `Equipped ${def.name}` : `Purchased & equipped ${def.name}`,
    };
  }

  equipClothingItem(itemId: string, selectedColor?: string): boolean {
    const def = CLOTHING_CATALOG.find((c) => c.id === itemId);
    if (!def) return false;
    const nextAp = resolveAppearancePatch(
      this.save.appearance,
      def.appearancePatch,
      def.colorTargetField,
      selectedColor || def.defaultColor
    );
    this.updateAppearance(nextAp);
    if (this.previewRig) applyAppearanceToRig(this.previewRig, nextAp);
    writeLocalSave(this.getSaveSnapshot());
    audioEngine.playUiClick();
    return true;
  }

  saveOutfitPreset(name: string, tag: string, ap: PlayerAppearance): SavedOutfitPreset {
    const preset: SavedOutfitPreset = {
      id: `outfit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || 'Custom Look',
      tag: tag.trim() || 'Street',
      appearance: { ...ap },
      createdAt: new Date().toISOString(),
    };
    const existing = this.save.savedOutfits || [];
    this.save.savedOutfits = [preset, ...existing].slice(0, 16);
    writeLocalSave(this.getSaveSnapshot());
    audioEngine.playPurchase();
    this.callbacks.onToast(`Saved outfit "${preset.name}"`);
    return preset;
  }

  applyOutfitPreset(presetId: string): boolean {
    const preset = (this.save.savedOutfits || []).find((p) => p.id === presetId);
    if (!preset) return false;
    this.updateAppearance({ ...preset.appearance, characterId: this.save.activeCharacter });
    if (this.previewRig) applyAppearanceToRig(this.previewRig, this.save.appearance);
    writeLocalSave(this.getSaveSnapshot());
    audioEngine.playUiClick();
    this.callbacks.onToast(`Equipped outfit "${preset.name}"`);
    return true;
  }

  deleteOutfitPreset(presetId: string) {
    this.save.savedOutfits = (this.save.savedOutfits || []).filter((p) => p.id !== presetId);
    writeLocalSave(this.getSaveSnapshot());
  }

  capturePhotoDataUrl(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/jpeg', 0.85);
  }

  equipItem(index: number) {
    this.equipmentIndex = ((index % 4) + 4) % 4;
    if (this.equipmentIndex !== 3) this.flashlightOn = false;
    const eq = this.getActiveEquipmentInfo();
    this.callbacks.onToast(`Equipped: ${eq.name}`);
  }

  reloadEquipment() {
    if (this.equipmentIndex !== 1) return;
    const need = 12 - this.pistolAmmo;
    if (need <= 0 || this.pistolReserve <= 0) return;
    const take = Math.min(need, this.pistolReserve);
    this.pistolAmmo += take;
    this.pistolReserve -= take;
    audioEngine.playUiClick();
    this.callbacks.onToast(`Reloaded M9 Tactical (${this.pistolAmmo}/${this.pistolReserve})`);
  }

  useActiveEquipment() {
    if (this.drivenVehicle) return;
    if (this.equipmentIndex === 2) {
      if (this.save.health >= 100) {
        this.callbacks.onToast('Health is already full');
        return;
      }
      this.modifyStats(45, 25);
      audioEngine.playPurchase();
      this.callbacks.onToast('Applied Field Med-Kit (+45 HP)');
    } else if (this.equipmentIndex === 3) {
      this.flashlightOn = !this.flashlightOn;
      audioEngine.playUiClick();
      this.callbacks.onToast(this.flashlightOn ? 'Flashlight ON' : 'Flashlight OFF');
    } else if (this.equipmentIndex === 1) {
      this.fireTacticalPistol();
    } else {
      inputManager.triggerTouchAction('fight');
    }
  }

  private fireTacticalPistol() {
    if (this.shootCooldown > 0) return;
    if (this.pistolAmmo <= 0) {
      this.reloadEquipment();
      return;
    }
    this.pistolAmmo -= 1;
    this.shootCooldown = 0.24;
    audioEngine.playPunch();
    inputManager.rumble(this.settings.controller, 0.45, 0.3, 85);

    const yaw = this.playerRig.root.rotation.y;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const start = new THREE.Vector3(
      this.playerRig.root.position.x + fx * 0.55,
      this.playerRig.root.position.y + 1.38,
      this.playerRig.root.position.z + fz * 0.55
    );
    const end = start.clone().add(new THREE.Vector3(fx * 28, -0.35, fz * 28));
    this.tracerLine.geometry.setFromPoints([start, end]);
    this.tracerLine.visible = true;
    this.tracerTimer = 0.08;
  }

  private getActiveEquipmentInfo(): EquipmentSlotInfo {
    const slots: EquipmentSlotInfo[] = [
      {
        id: 'unarmed' as EquipmentId,
        name: 'Unarmed',
        shortLabel: 'Fists',
        ammo: 0,
        maxAmmo: 0,
        reserve: 0,
      },
      {
        id: 'm9_pistol' as EquipmentId,
        name: 'M9 Tactical',
        shortLabel: 'M9',
        ammo: this.pistolAmmo,
        maxAmmo: 12,
        reserve: this.pistolReserve,
      },
      {
        id: 'medkit' as EquipmentId,
        name: 'Med-Kit',
        shortLabel: 'Med',
        ammo: 1,
        maxAmmo: 1,
        reserve: 0,
      },
      {
        id: 'flashlight' as EquipmentId,
        name: 'Flashlight',
        shortLabel: this.flashlightOn ? 'Beam On' : 'Light',
        ammo: this.flashlightOn ? 1 : 0,
        maxAmmo: 1,
        reserve: 0,
      },
    ];
    return slots[this.equipmentIndex] || slots[0];
  }

  switchCharacter(id: CharacterId) {
    const prevId: CharacterId = this.save.activeCharacter === 'lucia' ? 'lucia' : 'jason';
    if (!this.save.characterAppearances) this.save.characterAppearances = {};
    this.save.characterAppearances[prevId] = { ...this.save.appearance, characterId: prevId };

    const nextAp: PlayerAppearance = {
      ...CHARACTER_PROFILES[id].defaultAppearance,
      ...(this.save.characterAppearances[id] || {}),
      characterId: id,
    };

    const px = this.playerRig.root.position.x;
    const py = this.playerRig.root.position.y;
    const pz = this.playerRig.root.position.z;
    const pyaw = this.playerRig.root.rotation.y;

    this.scene.remove(this.playerRig.root);
    this.save.activeCharacter = id;
    this.save.appearance = nextAp;
    this.playerRig = this.createCharRig(nextAp);
    this.playerRig.root.position.set(px, py, pz);
    this.playerRig.root.rotation.y = pyaw;
    this.scene.add(this.playerRig.root);

    writeLocalSave(this.getSaveSnapshot());
    this.callbacks.onToast(`Switched protagonist to ${CHARACTER_PROFILES[id].fullName}`);
  }

  applySettings(settings: GameSettings) {
    this.settings = settings;
    audioEngine.updateSettings(settings.audio);
    if (this.world?.grassInst) {
      const gd = THREE.MathUtils.clamp(settings.graphics.grassDensity ?? 0.85, 0, 1);
      this.world.grassInst.count = Math.round(this.world.grassMaxCount * gd);
    }
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, settings.graphics.resolutionScale * 1.25)
      );
      this.renderer.shadowMap.enabled = settings.graphics.shadowQuality !== 'off';
    }
  }

  loadSaveData(save: SaveSlotData) {
    const activeChar: CharacterId = save.activeCharacter === 'lucia' ? 'lucia' : 'jason';
    this.save = {
      ...save,
      armor: save.armor ?? 50,
      activeCharacter: activeChar,
      appearance: {
        ...CHARACTER_PROFILES[activeChar].defaultAppearance,
        ...(save.appearance || {}),
        characterId: activeChar,
      },
    };
    this.scene.remove(this.playerRig.root);
    this.playerRig = this.createCharRig(this.save.appearance);
    this.playerRig.root.position.set(save.playerPos.x, save.playerPos.y, save.playerPos.z);
    this.playerRig.root.rotation.y = save.playerPos.yaw;
    this.scene.add(this.playerRig.root);

    for (const [id, mesh] of this.world.collectibleMeshes.entries()) {
      mesh.visible = !save.collectedOrbIds.includes(id);
    }
    this.switchActivePlayerVehicle(save.activeVehicleId);
  }

  getSaveSnapshot(): SaveSlotData {
    const activeChar: CharacterId = this.save.activeCharacter === 'lucia' ? 'lucia' : 'jason';
    return {
      ...this.save,
      activeCharacter: activeChar,
      characterAppearances: {
        ...(this.save.characterAppearances || {}),
        [activeChar]: { ...this.save.appearance, characterId: activeChar },
      },
      playerPos: {
        x: Number(this.playerRig.root.position.x.toFixed(2)),
        y: Number(this.playerRig.root.position.y.toFixed(2)),
        z: Number(this.playerRig.root.position.z.toFixed(2)),
        yaw: Number(this.playerRig.root.rotation.y.toFixed(3)),
      },
    };
  }

  updateAppearance(ap: PlayerAppearance) {
    const activeChar: CharacterId = this.save.activeCharacter === 'lucia' ? 'lucia' : 'jason';
    const fullAp: PlayerAppearance = { ...ap, characterId: activeChar };
    this.save.appearance = fullAp;
    if (!this.save.characterAppearances) this.save.characterAppearances = {};
    this.save.characterAppearances[activeChar] = fullAp;
    applyAppearanceToRig(this.playerRig, fullAp);
  }

  switchActivePlayerVehicle(specId: string) {
    this.save.activeVehicleId = specId;
    const old = this.parkables.get('player_main_veh');
    const px = old ? old.x : -28;
    const pz = old ? old.z : 12;
    const pyaw = old ? old.yaw : 0;
    if (old) {
      if (this.drivenVehicle === old) this.exitVehicle();
      this.scene.remove(old.rig.root);
    }
    const spec = VEHICLE_CATALOG.find((v) => v.id === specId) || VEHICLE_CATALOG[0];
    const rig = this.createVehRig(spec, true);
    const y = groundHeightAt(px, pz);
    rig.root.position.set(px, y, pz);
    rig.root.rotation.y = pyaw;
    this.scene.add(rig.root);
    this.parkables.set('player_main_veh', {
      id: 'player_main_veh',
      spec,
      rig,
      x: px,
      y,
      z: pz,
      yaw: pyaw,
      speed: 0,
      steerAngle: 0,
      fuel: 100,
      health: 100,
      headlights: false,
      wipers: false,
      siren: false,
      flightActive: false,
      flightVelY: 0,
    });
  }

  summonOwnedVehicleNearby(specId: string) {
    this.switchActivePlayerVehicle(specId);
    const veh = this.parkables.get('player_main_veh');
    if (veh) {
      const fwdX = Math.sin(this.playerRig.root.rotation.y) * 4.5;
      const fwdZ = Math.cos(this.playerRig.root.rotation.y) * 4.5;
      const pos = clampToWorldBounds(
        this.playerRig.root.position.x + fwdX,
        this.playerRig.root.position.z + fwdZ
      );
      veh.x = pos.x;
      veh.z = pos.z;
      veh.y = groundHeightAt(pos.x, pos.z);
      veh.speed = 0;
      veh.rig.root.position.set(veh.x, veh.y, veh.z);
      this.callbacks.onToast(`${veh.spec.name} delivered nearby!`);
    }
  }

  setTimeOfDay(hour: number) {
    this.save.timeOfDay = ((hour % 24) + 24) % 24;
  }

  setWeather(weather: WeatherType) {
    this.save.weather = weather;
  }

  setGpsWaypoint(label: string, x: number, z: number) {
    this.customGps = { label, x, z };
    this.gpsRoute = computeGpsRoute(
      this.playerRig.root.position.x,
      this.playerRig.root.position.z,
      x,
      z
    );
    this.callbacks.onToast(`GPS route set to ${label}`);
  }

  clearGpsWaypoint() {
    this.customGps = null;
    this.gpsRoute = [];
  }

  startMission(missionId: string) {
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;
    this.activeMission = {
      def,
      stepIndex: 0,
      timeRemaining: def.timeLimitSec,
    };
    const step = def.steps[0];
    this.gpsRoute = computeGpsRoute(
      this.playerRig.root.position.x,
      this.playerRig.root.position.z,
      step.targetX,
      step.targetZ
    );
    this.callbacks.onToast(`Mission Started: ${def.title}`);
  }

  abandonMission() {
    this.activeMission = null;
    this.gpsRoute = [];
  }

  modifyCash(delta: number) {
    this.save.cash = Math.max(0, this.save.cash + delta);
    if (delta > 0) this.save.stats.moneyEarned += delta;
    else this.save.stats.moneySpent += Math.abs(delta);
    this.callbacks.onMoneyDelta?.(delta);
  }

  modifyStats(healthDelta: number, staminaDelta: number) {
    this.save.health = Math.max(0, Math.min(100, this.save.health + healthDelta));
    this.save.stamina = Math.max(0, Math.min(100, this.save.stamina + staminaDelta));
  }

  repairAndRefuelActive(repair: boolean, refuel: boolean) {
    const veh = this.drivenVehicle || this.parkables.get('player_main_veh');
    if (veh) {
      if (repair) veh.health = 100;
      if (refuel) veh.fuel = 100;
    }
  }

  clearWantedLevel() {
    this.wantedLevel = 0;
    this.wantedTimer = 0;
  }

  applyShopPurchase(
    item: {
      id: string;
      name: string;
      price: number;
      category: 'food' | 'clothing' | 'electronics' | 'fuel' | 'repair' | 'vehicle';
      effect?: {
        health?: number;
        stamina?: number;
        armor?: number;
        outfitPart?: keyof PlayerAppearance;
        outfitValue?: string;
        vehicleSpecId?: string;
        fuel?: number;
        repair?: boolean;
      };
    },
    shopName: string
  ): boolean {
    if (this.save.cash < item.price) return false;
    this.modifyCash(-item.price);

    if (item.effect?.health || item.effect?.stamina) {
      this.modifyStats(item.effect.health || 0, item.effect.stamina || 0);
    }
    if (item.effect?.armor) {
      this.save.armor = Math.min(100, (this.save.armor ?? 0) + item.effect.armor);
    }
    if (item.effect?.outfitPart && item.effect.outfitValue !== undefined) {
      const nextAp: PlayerAppearance = { ...this.save.appearance };
      if (item.effect.outfitPart === 'hasJacket') {
        nextAp.hasJacket = item.effect.outfitValue === 'true';
      } else {
        (nextAp as unknown as Record<string, string | boolean>)[item.effect.outfitPart] =
          item.effect.outfitValue;
      }
      this.updateAppearance(nextAp);
    }
    if (item.effect?.repair || item.effect?.fuel) {
      this.repairAndRefuelActive(Boolean(item.effect.repair), Boolean(item.effect.fuel));
    }
    if (item.effect?.vehicleSpecId) {
      if (!this.save.ownedVehicles.includes(item.effect.vehicleSpecId)) {
        this.save.ownedVehicles.push(item.effect.vehicleSpecId);
      }
      this.summonOwnedVehicleNearby(item.effect.vehicleSpecId);
    }

    const existing = this.save.inventory.find((i) => i.itemId === item.id);
    if (existing) {
      existing.quantity += 1;
      existing.purchasedAt = new Date().toISOString();
    } else {
      this.save.inventory.unshift({
        itemId: item.id,
        name: item.name,
        category: item.category,
        quantity: 1,
        purchasedAt: new Date().toISOString(),
      });
    }

    this.save.purchaseHistory.unshift({
      id: `pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemName: item.name,
      shopName,
      price: item.price,
      timestamp: new Date().toISOString(),
    });
    if (this.save.purchaseHistory.length > 60) {
      this.save.purchaseHistory.length = 60;
    }

    writeLocalSave(this.getSaveSnapshot());
    audioEngine.playPurchase();
    return true;
  }

  triggerEmote(emote: EmoteId) {
    this.localEmote = emote;
    this.localEmoteUntil = performance.now() + 2600;
    if (multiplayerClient.isConnected()) {
      multiplayerClient.sendEmote(emote);
    }
  }

  // === MULTIPLAYER SYNC HANDLERS ===
  syncMultiplayerRoom(
    players: RemotePlayerState[],
    vehicles: SharedVehicleState[],
    selfId: string,
    timeOfDay: number,
    weather: WeatherType
  ) {
    this.save.timeOfDay = timeOfDay;
    this.save.weather = weather;

    // Clear old remote players
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.rig.root);
      this.scene.remove(rp.labelSprite);
    }
    this.remotePlayers.clear();

    for (const p of players) {
      if (p.id !== selfId) this.upsertRemotePlayer(p);
    }

    // Remove previous multiplayer shared vehicles & add synced ones
    for (const [id, pv] of this.parkables.entries()) {
      if (pv.isMultiplayerShared) {
        this.scene.remove(pv.rig.root);
        this.parkables.delete(id);
      }
    }
    for (const sv of vehicles) {
      this.upsertSharedVehicle(sv);
    }
  }

  upsertRemotePlayer(p: RemotePlayerState) {
    if (p.id === multiplayerClient.getSelfId()) return;
    let entry = this.remotePlayers.get(p.id);
    if (!entry) {
      const rig = this.createCharRig(p.appearance);
      rig.root.position.set(p.x, p.y, p.z);
      const labelSprite = createNameplateSprite(p.name);
      labelSprite.position.set(p.x, p.y + 2.25, p.z);
      this.scene.add(rig.root);
      this.scene.add(labelSprite);
      entry = {
        state: p,
        rig,
        labelSprite,
        targetX: p.x,
        targetY: p.y,
        targetZ: p.z,
        targetYaw: p.yaw,
      };
      this.remotePlayers.set(p.id, entry);
    } else {
      entry.state = p;
      entry.targetX = p.x;
      entry.targetY = p.y;
      entry.targetZ = p.z;
      entry.targetYaw = p.yaw;
      applyAppearanceToRig(entry.rig, p.appearance);
    }
  }

  removeRemotePlayer(playerId: string) {
    const entry = this.remotePlayers.get(playerId);
    if (entry) {
      this.scene.remove(entry.rig.root);
      this.scene.remove(entry.labelSprite);
      this.remotePlayers.delete(playerId);
    }
  }

  triggerRemoteEmote(playerId: string, emote: EmoteId) {
    const entry = this.remotePlayers.get(playerId);
    if (entry) {
      entry.state.emote = emote;
      entry.state.emoteUntil = Date.now() + 2600;
    }
  }

  upsertSharedVehicle(sv: SharedVehicleState) {
    let pv = this.parkables.get(sv.id);
    if (!pv) {
      const spec = VEHICLE_CATALOG.find((v) => v.id === sv.specId) || VEHICLE_CATALOG[0];
      const rig = this.createVehRig(spec, true);
      rig.root.position.set(sv.x, sv.y, sv.z);
      rig.root.rotation.y = sv.yaw;
      this.scene.add(rig.root);
      pv = {
        id: sv.id,
        spec,
        rig,
        x: sv.x,
        y: sv.y,
        z: sv.z,
        yaw: sv.yaw,
        speed: sv.speed,
        steerAngle: 0,
        fuel: 100,
        health: 100,
        headlights: sv.headlights,
        wipers: false,
        siren: sv.siren,
        flightActive: false,
        flightVelY: 0,
        isMultiplayerShared: true,
      };
      this.parkables.set(sv.id, pv);
    } else if (this.drivenVehicle?.id !== sv.id) {
      pv.x = sv.x;
      pv.y = sv.y;
      pv.z = sv.z;
      pv.yaw = sv.yaw;
      pv.speed = sv.speed;
      pv.headlights = sv.headlights;
      pv.siren = sv.siren;
      pv.rig.root.position.set(sv.x, sv.y, sv.z);
      pv.rig.root.rotation.y = sv.yaw;
    }

    const selfId = multiplayerClient.getSelfId();
    if (selfId) {
      if (sv.driverId === selfId && this.drivenVehicle?.id !== sv.id) {
        this.drivenVehicle = pv;
        this.passengerVehicleId = null;
        this.playerRig.root.visible = true;
      } else if (sv.passengerIds.includes(selfId)) {
        this.passengerVehicleId = sv.id;
        this.drivenVehicle = null;
        this.playerRig.root.visible = true;
      }
    }
  }

  clearMultiplayerEntities() {
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.rig.root);
      this.scene.remove(rp.labelSprite);
    }
    this.remotePlayers.clear();
    this.passengerVehicleId = null;
    for (const [id, pv] of this.parkables.entries()) {
      if (pv.isMultiplayerShared) {
        if (this.drivenVehicle === pv) this.exitVehicle();
        this.scene.remove(pv.rig.root);
        this.parkables.delete(id);
      }
    }
  }

  // === MAIN GAME LOOP ===
  private tick = () => {
    if (this.destroyed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const elapsed = this.clock.elapsedTime;

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.previewCharId && this.previewRig) {
      // Live 3D Character Selection Studio Preview with smooth Zoom Targets
      this.previewRig.root.rotation.y = this.previewYaw;
      const isSpeak = this.previewAnim === 'speak';
      const anim: PlayerAnimState =
        this.previewAnim === 'speak' ? 'idle' : this.previewAnim;
      animateCharacterRig(this.previewRig, anim, elapsed, null, isSpeak, 0, dt);

      const targetCamY =
        this.previewZoom === 'face'
          ? 321.66
          : this.previewZoom === 'hands'
          ? 320.92
          : this.previewZoom === 'outfit'
          ? 320.98
          : 321.2;
      const targetCamZ =
        this.previewZoom === 'face'
          ? 1.05
          : this.previewZoom === 'hands'
          ? 1.35
          : this.previewZoom === 'outfit'
          ? 2.1
          : 3.15;
      const targetLookY =
        this.previewZoom === 'face'
          ? 321.64
          : this.previewZoom === 'hands'
          ? 320.9
          : this.previewZoom === 'outfit'
          ? 320.95
          : 321.02;

      this.previewCamY = THREE.MathUtils.damp(this.previewCamY, targetCamY, 10, dt);
      this.previewCamZ = THREE.MathUtils.damp(this.previewCamZ, targetCamZ, 10, dt);
      this.previewLookY = THREE.MathUtils.damp(this.previewLookY, targetLookY, 10, dt);
      this.camera.position.set(0, this.previewCamY, this.previewCamZ);
      this.camera.lookAt(0, this.previewLookY, 0);
    } else if (this.menuFlyover) {
      // Live cinematic aerial orbit over Meridian Core behind title menu
      const angle = elapsed * 0.08;
      this.camera.position.set(Math.cos(angle) * 145, 58, Math.sin(angle) * 145);
      this.camera.lookAt(0, 12, 0);
      this.updateDayNightAndWeather(dt, elapsed);
      this.updateTrafficAndNpcs(dt, elapsed);
    } else if (!this.paused) {
      const input = inputManager.poll(
        this.settings.controller,
        this.settings.gameplay.touchSensitivity
      );

      if (input.pausePressed) {
        this.callbacks.onPauseRequest();
      } else if (input.openMapPressed) {
        this.callbacks.onMapRequest();
      }

      if (input.switchCharPressed) {
        this.switchCharacter(this.save.activeCharacter === 'lucia' ? 'jason' : 'lucia');
      }

      this.updatePlayerOrVehicle(dt, elapsed, input);
      this.updateDayNightAndWeather(dt, elapsed);
      this.updateTrafficAndNpcs(dt, elapsed);
      this.updateRemotePlayers(dt, elapsed);
      this.updateInteractivesAndMissions(dt, elapsed, input);
      this.updateChunkStreaming();
      this.updateAudio(elapsed);
      this.updateMultiplayerSync(dt);

      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 15) {
        this.autoSaveTimer = 0;
        writeLocalSave(this.getSaveSnapshot());
      }
    } else if (this.isSpeaking) {
      // Keep protagonist face animating when speaking in Dialogue modal!
      animateCharacterRig(this.playerRig, 'idle', elapsed, null, true, 0, dt);
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHudState();
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updatePlayerOrVehicle(
    dt: number,
    elapsed: number,
    input: ReturnType<typeof inputManager.poll>
  ) {
    // Camera orbit controls
    this.camYaw -= input.lookX * dt * 1.4;
    this.camPitch = Math.max(-0.22, Math.min(1.15, this.camPitch + input.lookY * dt * 1.2));

    if (input.cameraResetPressed) {
      this.cycleCameraMode();
    }

    if (input.prevEquipPressed) this.equipItem(this.equipmentIndex + 3);
    if (input.nextEquipPressed) this.equipItem(this.equipmentIndex + 1);
    if (input.reloadPressed) this.reloadEquipment();
    if (this.shootCooldown > 0) this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    if (this.tracerTimer > 0) {
      this.tracerTimer -= dt;
      if (this.tracerTimer <= 0) this.tracerLine.visible = false;
    }

    // Co-op passenger ride (visible inside passenger seat!)
    if (this.passengerVehicleId) {
      const pv = this.parkables.get(this.passengerVehicleId);
      if (pv) {
        const seatLocal = pv.rig.passengerSeatLocalPos;
        const cYaw = Math.cos(pv.yaw);
        const sYaw = Math.sin(pv.yaw);
        const px = pv.x + seatLocal.x * cYaw + seatLocal.z * sYaw;
        const pz = pv.z - seatLocal.x * sYaw + seatLocal.z * cYaw;
        this.playerRig.root.visible = true;
        this.playerRig.headPivot.visible = true;
        this.playerRig.root.position.set(px, pv.y + seatLocal.y - 0.38, pz);
        this.playerRig.root.rotation.y = pv.yaw;
        animateCharacterRig(this.playerRig, 'sit', elapsed, null, this.isSpeaking, 0, dt);
        this.updateChaseCamera(pv.x, pv.y + 1.4, pv.z, pv.yaw, dt);
        if (input.exitVehiclePressed) {
          multiplayerClient.releaseVehicle(pv.id);
          this.passengerVehicleId = null;
          this.playerRig.root.position.set(pv.x + 2.2, pv.y, pv.z);
        }
        return;
      }
    }

    // Driving / Riding / Flying a vehicle
    if (this.drivenVehicle) {
      this.flashlightSpot.intensity = 0;
      const v = this.drivenVehicle;
      if (input.exitVehiclePressed) {
        this.exitVehicle();
        return;
      }
      if (input.secondaryPressed) {
        v.headlights = !v.headlights;
        audioEngine.playUiClick();
      }
      if (input.primaryPressed) {
        if (v.spec.isEmergency) {
          v.siren = !v.siren;
          audioEngine.playUiClick();
        } else {
          v.wipers = !v.wipers;
          audioEngine.playUiClick();
        }
      }
      if (input.hornPressed) {
        audioEngine.playHorn();
      }

      const throttle = input.accelerate - input.brake;
      const hasFuel = v.fuel > 0 || v.spec.vehicleClass === 'bicycle';
      if (hasFuel && throttle !== 0) {
        v.speed += throttle * v.spec.accel * dt;
        if (v.spec.vehicleClass !== 'bicycle') {
          v.fuel = Math.max(0, v.fuel - Math.abs(throttle) * dt * 0.28);
        }
      } else {
        v.speed *= Math.exp(-1.9 * dt);
      }

      if (input.handbrake && !v.spec.canFly) {
        v.speed *= Math.exp(-5.5 * dt);
      }

      const maxSpd = v.spec.maxSpeed * (this.save.weather === 'rain' || this.save.weather === 'heavy_rain' ? 0.92 : 1.0);
      v.speed = THREE.MathUtils.clamp(v.speed, -maxSpd * 0.4, maxSpd);

      const steerInput = -input.moveX;
      v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerInput * 0.55, 9, dt);
      if (Math.abs(v.speed) > 0.35 || v.flightActive) {
        const turnSign = v.speed >= 0 || v.flightActive ? 1 : -1;
        const yawRate = v.flightActive ? Math.max(0.45, Math.abs(v.speed) / 14) : Math.min(1, Math.abs(v.speed) / 8);
        v.yaw += steerInput * v.spec.handling * yawRate * turnSign * dt;
      }

      const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
      const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
      const clamped = clampToWorldBounds(nx, nz);

      const floorY = Math.max(-0.5, groundHeightAt(clamped.x, clamped.z));
      if (v.spec.canFly) {
        if (input.flyUp) {
          v.flightActive = true;
          v.flightVelY = THREE.MathUtils.damp(v.flightVelY, 12.5, 6, dt);
        } else if (input.flyDown) {
          v.flightVelY = THREE.MathUtils.damp(v.flightVelY, -11.5, 6, dt);
        } else if (v.flightActive) {
          v.flightVelY = THREE.MathUtils.damp(v.flightVelY, 0, 5, dt);
        }
        v.y = THREE.MathUtils.clamp(v.y + v.flightVelY * dt, floorY, 68);
        if (v.y <= floorY + 0.08 && !input.flyUp) {
          v.y = floorY;
          v.flightVelY = 0;
          v.flightActive = false;
        }
      } else {
        v.y = floorY;
      }

      if (!this.checkWorldCollision(clamped.x, clamped.z, 1.35, v.y + 0.2, v.y + 2.2)) {
        const moved = Math.hypot(clamped.x - v.x, clamped.z - v.z);
        this.save.stats.distanceDriven += moved;
        v.x = clamped.x;
        v.z = clamped.z;
      } else {
        if (Math.abs(v.speed) > 6) {
          v.health = Math.max(10, v.health - Math.abs(v.speed) * 0.55);
          inputManager.rumble(this.settings.controller, 0.7, 0.4, 180);
        }
        v.speed *= -0.25;
      }

      v.rig.root.position.set(v.x, v.y, v.z);
      v.rig.root.rotation.y = v.yaw;

      // Dynamic lean for 2-wheelers & VTOL tilt nacelles for AeroGlide SkyPrototype
      const isTwoWheel =
        v.spec.vehicleClass === 'motorcycle' ||
        v.spec.vehicleClass === 'superbike' ||
        v.spec.vehicleClass === 'cruiser' ||
        v.spec.vehicleClass === 'scooter' ||
        v.spec.vehicleClass === 'bicycle';
      if (isTwoWheel) {
        const leanTarget = -v.steerAngle * Math.min(1, Math.abs(v.speed) / 14) * 0.65;
        v.rig.leanPivot.rotation.z = THREE.MathUtils.damp(v.rig.leanPivot.rotation.z, leanTarget, 10, dt);
      } else if (v.spec.canFly) {
        const pitchTarget = THREE.MathUtils.clamp((v.speed / maxSpd) * 0.16, -0.14, 0.18);
        v.rig.leanPivot.rotation.x = THREE.MathUtils.damp(v.rig.leanPivot.rotation.x, pitchTarget, 6, dt);
        v.rig.leanPivot.rotation.z = THREE.MathUtils.damp(v.rig.leanPivot.rotation.z, -v.steerAngle * 0.35, 8, dt);
        if (v.rig.thrusterPivots) {
          const nacellePitch = v.flightActive ? THREE.MathUtils.clamp(v.speed / maxSpd, -0.35, 0.65) : 0;
          for (const tp of v.rig.thrusterPivots) {
            tp.rotation.x = THREE.MathUtils.damp(tp.rotation.x, nacellePitch, 6, dt);
            if (v.flightActive && tp.children[3]) {
              tp.children[3].rotation.y += dt * 28;
            }
          }
        }
      }

      // Wheel spin, steering wheels & cockpit steering wheel turn
      for (const w of v.rig.wheels) {
        w.rotation.x += v.speed * dt * 2.1;
      }
      for (const fp of v.rig.frontWheelPivots) {
        fp.rotation.y = v.steerAngle;
      }
      if (v.rig.steeringWheelPivot) {
        if (isTwoWheel) {
          v.rig.steeringWheelPivot.rotation.y = v.steerAngle;
        } else {
          v.rig.steeringWheelPivot.rotation.z = v.steerAngle * 2.2;
        }
      }
      this.updateVehicleVisuals(v, input.brake > 0.1 || (input.handbrake && !v.spec.canFly), elapsed);

      // Keep protagonist visibly sitting/leaning inside driver seat!
      const seatLocal = v.rig.driverSeatLocalPos;
      const cYaw = Math.cos(v.yaw);
      const sYaw = Math.sin(v.yaw);
      const dxPos = v.x + seatLocal.x * cYaw + seatLocal.z * sYaw;
      const dzPos = v.z - seatLocal.x * sYaw + seatLocal.z * cYaw;
      this.playerRig.root.visible = true;
      this.playerRig.headPivot.visible = this.camMode !== 'cockpit';
      this.playerRig.root.position.set(dxPos, v.y + seatLocal.y - 0.38, dzPos);
      this.playerRig.root.rotation.y = v.yaw;
      this.playerRig.root.rotation.z = isTwoWheel ? v.rig.leanPivot.rotation.z : 0;
      const drvAnim: PlayerAnimState = isTwoWheel ? 'ride_moto' : 'drive';
      this.animState = drvAnim;
      animateCharacterRig(this.playerRig, drvAnim, elapsed, null, this.isSpeaking, v.steerAngle, dt);

      // Dynamic FOV widening with speed
      const targetFov = (this.camMode === 'cockpit' ? 72 : 62) + (Math.abs(v.speed) / 48) * 14;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();

      if (this.camMode === 'cockpit') {
        // 1st-Person Interior Cockpit Eye Position (sees steering wheel, dashboard gauges & road!)
        const eyeY = v.y + seatLocal.y + 0.64;
        const eyeX = dxPos + Math.sin(v.yaw) * 0.08;
        const eyeZ = dzPos + Math.cos(v.yaw) * 0.08;
        this.camera.position.set(eyeX, eyeY, eyeZ);
        const lookYaw = v.yaw + (this.isPointerDown ? (this.camYaw - (v.yaw + Math.PI)) * 0.6 : 0);
        const lookPitch = THREE.MathUtils.clamp(-this.camPitch * 0.35 + 0.08, -0.35, 0.35);
        this.camera.lookAt(
          eyeX + Math.sin(lookYaw) * 18,
          eyeY - 0.1 + lookPitch * 8,
          eyeZ + Math.cos(lookYaw) * 18
        );
      } else if (this.camMode === 'hood') {
        const hx = v.x + Math.sin(v.yaw) * 0.55;
        const hz = v.z + Math.cos(v.yaw) * 0.55;
        this.camera.position.set(hx, v.y + 1.48, hz);
        this.camera.lookAt(hx + Math.sin(v.yaw) * 18, v.y + 1.25, hz + Math.cos(v.yaw) * 18);
      } else {
        if (Math.abs(v.speed) > 4 && !this.isPointerDown) {
          const desiredYaw = v.yaw + Math.PI;
          const diff = Math.atan2(Math.sin(desiredYaw - this.camYaw), Math.cos(desiredYaw - this.camYaw));
          this.camYaw += diff * Math.min(1, dt * 1.8);
        }
        this.updateChaseCamera(v.x, v.y + 1.4, v.z, v.yaw, dt);
      }
      return;
    }

    // Ensure upright rotation on foot
    this.playerRig.root.rotation.z = 0;
    this.playerRig.root.visible = true;
    this.playerRig.headPivot.visible = true;

    // On-Foot Player Movement
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, input.aimHeld ? 52 : 62, 7, dt);
    this.camera.updateProjectionMatrix();

    if (input.crouch) {
      this.isCrouching = !this.isCrouching;
      this.isSitting = false;
    }

    // Combat / Pistol / Utility Action Trigger
    if (input.fightPressed) {
      if (this.equipmentIndex === 1) {
        this.fireTacticalPistol();
        this.isSitting = false;
      } else if (this.equipmentIndex === 2 || this.equipmentIndex === 3) {
        this.useActiveEquipment();
      } else if (this.fightTimer <= 0) {
        this.fightTimer = 0.52;
        this.isSitting = false;
        audioEngine.playPunch();
        inputManager.rumble(this.settings.controller, 0.35, 0.25, 90);
        for (const npc of this.npcs) {
          if (
            npc.rig.root.visible &&
            Math.hypot(npc.x - this.playerRig.root.position.x, npc.z - this.playerRig.root.position.z) < 2.2
          ) {
            npc.state = 'walk';
            npc.speed = 3.2;
            npc.stateTimer = 4;
            this.callbacks.onToast(`${npc.name}: "Whoa, watch it!"`);
          }
        }
      }
    }
    if (this.fightTimer > 0) this.fightTimer = Math.max(0, this.fightTimer - dt);

    const moveMag = Math.hypot(input.moveX, input.moveY);
    if (moveMag > 0.15 && this.isSitting) {
      this.isSitting = false;
    }

    const px = this.playerRig.root.position.x;
    const pz = this.playerRig.root.position.z;
    const groundY = this.computeWalkableHeight(px, pz, this.playerRig.root.position.y, elapsed);
    const inPool = this.world.pools.some(
      (p) => px >= p.minX && px <= p.maxX && pz >= p.minZ && pz <= p.maxZ
    );
    const inWater = groundY < -0.25 || inPool;

    const wantSprint = (input.sprint || this.settings.gameplay.autoSprint) && this.save.stamina > 2 && !this.isCrouching && !input.aimHeld;
    const baseSpeed = inWater ? 3.4 : this.isCrouching ? 2.6 : input.aimHeld ? 3.5 : wantSprint ? 10.2 : 5.4;

    if (moveMag > 0.08 && !this.isSitting) {
      const moveAngle = Math.atan2(input.moveX, input.moveY);
      const worldYaw = this.camYaw + Math.PI - moveAngle;
      const spd = baseSpeed * Math.min(1, moveMag);

      const nx = px + Math.sin(worldYaw) * spd * dt;
      const nz = pz + Math.cos(worldYaw) * spd * dt;
      const clamped = clampToWorldBounds(nx, nz);

      const curYaw = this.playerRig.root.rotation.y;
      const targetActorYaw = input.aimHeld ? this.camYaw + Math.PI : worldYaw;
      const yawDiff = Math.atan2(Math.sin(targetActorYaw - curYaw), Math.cos(targetActorYaw - curYaw));
      this.playerRig.root.rotation.y = curYaw + yawDiff * Math.min(1, dt * 12);

      const pY = this.playerRig.root.position.y;
      if (!this.checkWorldCollision(clamped.x, pz, 0.42, pY + 0.35, pY + 1.65)) {
        this.playerRig.root.position.x = clamped.x;
      }
      if (!this.checkWorldCollision(this.playerRig.root.position.x, clamped.z, 0.42, pY + 0.35, pY + 1.65)) {
        this.playerRig.root.position.z = clamped.z;
      }

      this.save.stats.distanceWalked += spd * dt;
      if (this.fightTimer > 0) {
        this.animState = 'fight';
      } else if (input.aimHeld) {
        this.animState = 'aim';
      } else if (wantSprint && !inWater) {
        this.save.stamina = Math.max(0, this.save.stamina - 16 * dt);
        this.animState = 'sprint';
      } else if (inWater) {
        this.animState = 'swim';
      } else if (this.isCrouching) {
        this.animState = 'crouch';
      } else {
        this.animState = spd > 4.2 ? 'run' : 'walk';
      }

      if (this.isGrounded) {
        const surf = this.currentBuildingId ? 'wood' : inWater ? 'water' : 'road';
        audioEngine.playFootstep(surf, wantSprint);
      }
    } else {
      if (input.aimHeld) {
        const curYaw = this.playerRig.root.rotation.y;
        const yawDiff = Math.atan2(Math.sin(this.camYaw + Math.PI - curYaw), Math.cos(this.camYaw + Math.PI - curYaw));
        this.playerRig.root.rotation.y = curYaw + yawDiff * Math.min(1, dt * 12);
      }
      this.save.stamina = Math.min(100, this.save.stamina + 18 * dt);
      this.animState =
        this.fightTimer > 0
          ? 'fight'
          : input.aimHeld
          ? 'aim'
          : this.isSitting
          ? 'sit'
          : inWater
          ? 'swim'
          : this.isCrouching
          ? 'crouch'
          : 'idle';
    }

    // Jump & Gravity
    if (input.jump && this.isGrounded && !inWater) {
      this.playerVelY = 7.4;
      this.isGrounded = false;
      this.isSitting = false;
      inputManager.rumble(this.settings.controller, 0.25, 0.15, 70);
    }

    const newGroundY = this.computeWalkableHeight(
      this.playerRig.root.position.x,
      this.playerRig.root.position.z,
      this.playerRig.root.position.y,
      elapsed
    );

    this.playerVelY -= 20 * dt;
    this.playerRig.root.position.y += this.playerVelY * dt;
    if (this.playerRig.root.position.y <= newGroundY) {
      this.playerRig.root.position.y = newGroundY;
      this.playerVelY = 0;
      this.isGrounded = true;
    }
    if (!this.isGrounded && !inWater && this.fightTimer <= 0) {
      this.animState = 'jump';
    }

    // Update Handheld Flashlight Beam
    if (this.equipmentIndex === 3 && this.flashlightOn) {
      const pyaw = this.playerRig.root.rotation.y;
      const fx = Math.sin(pyaw);
      const fz = Math.cos(pyaw);
      this.flashlightSpot.position.set(
        this.playerRig.root.position.x + fx * 0.45,
        this.playerRig.root.position.y + 1.25,
        this.playerRig.root.position.z + fz * 0.45
      );
      this.flashlightSpot.target.position.set(
        this.playerRig.root.position.x + fx * 14,
        this.playerRig.root.position.y + 0.3,
        this.playerRig.root.position.z + fz * 14
      );
      this.flashlightSpot.intensity = 7.2;
    } else {
      this.flashlightSpot.intensity = 0;
    }

    const activeEmote = this.localEmote && performance.now() < this.localEmoteUntil ? this.localEmote : null;
    animateCharacterRig(
      this.playerRig,
      this.animState,
      elapsed,
      activeEmote,
      this.isSpeaking,
      0,
      dt,
      this.equipmentIndex === 1
    );

    this.detectCurrentBuilding();

    this.updateChaseCamera(
      this.playerRig.root.position.x,
      this.playerRig.root.position.y + (this.isCrouching ? 1.15 : 1.55),
      this.playerRig.root.position.z,
      this.playerRig.root.rotation.y,
      dt
    );
  }

  private updateChaseCamera(tx: number, ty: number, tz: number, _actorYaw: number, dt: number) {
    const dist = this.currentBuildingId ? Math.min(4.2, this.camDistance) : this.camDistance;
    const cx = tx + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
    const cy = Math.max(0.6, ty + Math.sin(this.camPitch) * dist);
    const cz = tz + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;

    _v1.set(cx, cy, cz);
    this.camera.position.lerp(_v1, 1 - Math.exp(-12 * dt));
    _v2.set(tx, ty, tz);
    this.camera.lookAt(_v2);
  }

  private computeWalkableHeight(x: number, z: number, currentY: number, elapsed = 0): number {
    for (const pool of this.world.pools) {
      if (x >= pool.minX && x <= pool.maxX && z >= pool.minZ && z <= pool.maxZ) {
        return pool.waterY - 0.58;
      }
    }
    for (const eb of this.world.enterableBounds) {
      if (
        x >= eb.bounds.minX + 0.35 &&
        x <= eb.bounds.maxX - 0.35 &&
        z >= eb.bounds.minZ + 0.35 &&
        z <= eb.bounds.maxZ - 0.35
      ) {
        // Transform world (x, z) to building local space for exact StairVolume climbing
        const b = eb.building;
        const dx = x - b.x;
        const dz = z - b.z;
        const c = Math.cos(b.rotationY);
        const s = Math.sin(b.rotationY);
        const lx = dx * c - dz * s;
        const lz = dx * s + dz * c;

        for (const st of this.world.stairs) {
          if (st.buildingId !== b.id) continue;
          if (
            lx >= st.localMinX &&
            lx <= st.localMaxX &&
            lz >= st.localMinZ &&
            lz <= st.localMaxZ &&
            currentY >= st.baseY - 0.95 &&
            currentY <= st.topY + 1.15
          ) {
            const t = THREE.MathUtils.clamp(
              (st.startZ - lz) / (st.startZ - st.endZ),
              0,
              1
            );
            return st.baseY + t * (st.topY - st.baseY);
          }
        }

        if (eb.floors > 1) {
          // Do not snap onto Floor 2 over the open stairwell shaft
          const stairX = b.width * 0.32;
          const stairW = Math.min(2.6, b.width * 0.24);
          const inShaft =
            lx >= stairX - stairW * 0.58 &&
            lx <= stairX + stairW * 0.58 &&
            lz >= -b.depth * 0.3 &&
            lz <= b.depth * 0.22;
          if (!inShaft && currentY >= eb.floorHeight * 0.72) {
            return eb.floorHeight + 0.14;
          }
        }
        return 0.14;
      }
    }
    const gy = groundHeightAt(x, z);
    // Keep player smoothly above bridge decks even when slightly overlapping bridge apron
    const bh = bridgeHeightAt(x, z);
    if (bh !== null && currentY >= bh - 1.2) {
      return bh;
    }
    if (gy < -0.25) {
      return Math.max(gy, waterWaveHeightAt(x, z, elapsed) - 0.55);
    }
    return gy;
  }

  private detectCurrentBuilding() {
    const px = this.playerRig.root.position.x;
    const pz = this.playerRig.root.position.z;
    const py = this.playerRig.root.position.y;
    let foundId: string | null = null;
    let foundName: string | null = null;

    const nightFactor = this.getNightFactor(this.save.timeOfDay);
    for (const eb of this.world.enterableBounds) {
      const inside =
        px >= eb.bounds.minX &&
        px <= eb.bounds.maxX &&
        pz >= eb.bounds.minZ &&
        pz <= eb.bounds.maxZ;
      for (const l of eb.interiorLights) {
        l.intensity = inside ? 2.6 : nightFactor > 0.15 ? nightFactor * 1.45 : 0;
      }
      if (inside) {
        foundId = eb.building.id;
        foundName = eb.building.name;
        this.currentFloor = Math.min(eb.floors, Math.floor(py / eb.floorHeight) + 1);
      }
    }

    if (foundId && foundId !== this.currentBuildingId) {
      this.save.stats.buildingsEntered++;
    }
    this.currentBuildingId = foundId;
    this.currentBuildingName = foundName;
    if (!foundId) this.currentFloor = 1;
  }

  private getNightFactor(hour: number): number {
    // Smooth sunset transition 17:15..19:30 and sunrise fade 05:00..07:00
    if (hour >= 19.5 || hour < 5.0) return 1;
    if (hour >= 17.25 && hour < 19.5) return (hour - 17.25) / 2.25;
    if (hour >= 5.0 && hour < 7.0) return 1 - (hour - 5.0) / 2.0;
    return 0;
  }

  private checkWorldCollision(
    x: number,
    z: number,
    radius: number,
    minY: number,
    maxY: number
  ): boolean {
    for (const c of this.world.colliders) {
      if (maxY <= c.minY || minY >= c.maxY) continue;
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  private exitVehicle() {
    if (!this.drivenVehicle) return;
    const v = this.drivenVehicle;
    if (v.isMultiplayerShared) {
      multiplayerClient.releaseVehicle(v.id);
    }
    const exitPos = clampToWorldBounds(
      v.x + Math.cos(v.yaw) * 2.3,
      v.z - Math.sin(v.yaw) * 2.3
    );
    this.playerRig.root.position.set(exitPos.x, groundHeightAt(exitPos.x, exitPos.z), exitPos.z);
    this.playerRig.root.visible = true;
    this.playerRig.headPivot.visible = true;
    this.drivenVehicle = null;
    audioEngine.playDoor();
  }

  private updateVehicleVisuals(v: ParkableVehicle, braking: boolean, elapsed: number) {
    const nightFactor = this.getNightFactor(this.save.timeOfDay);
    const isFoggy = this.save.weather === 'fog' || this.currentLocalFog > 0.25;
    const lightsOn = v.headlights || nightFactor > 0.35 || isFoggy;
    v.rig.headlightMat.emissiveIntensity = lightsOn ? 1.85 : 0.15;
    v.rig.headlightBeamGroup.visible = lightsOn && (nightFactor > 0.1 || isFoggy);
    v.rig.headlightVolMat.uniforms.uTime.value = elapsed;
    v.rig.headlightVolMat.uniforms.uFogScattering.value = Math.min(
      1,
      0.15 +
        this.currentLocalFog * 0.8 +
        (this.save.weather === 'fog'
          ? 0.45
          : this.save.weather === 'heavy_rain' || this.save.weather === 'thunderstorm'
          ? 0.25
          : 0)
    );
    v.rig.headlightVolMat.uniforms.uIntensity.value = lightsOn
      ? Math.max(nightFactor, this.currentLocalFog * 0.88, this.save.weather === 'fog' ? 0.78 : 0)
      : 0;
    if (v.rig.headlightSpot) {
      v.rig.headlightSpot.intensity = lightsOn ? 6.5 + this.currentLocalFog * 3.8 : 0;
    }
    v.rig.tailMat.emissiveIntensity = lightsOn ? 1.15 : 0.15;
    v.rig.brakeMat.emissiveIntensity = braking ? 2.2 : lightsOn ? 0.55 : 0.15;
    v.rig.reverseMat.emissiveIntensity = v.speed < -0.45 ? 1.9 : 0.05;
    v.rig.dashboardMat.emissiveIntensity = lightsOn ? 1.15 : 0.45;

    // Left / Right turning indicator flash
    const blink = Math.sin(elapsed * 11) > 0;
    v.rig.indicatorLeftMat.emissiveIntensity = v.steerAngle > 0.12 && blink ? 1.9 : 0.05;
    v.rig.indicatorRightMat.emissiveIntensity = v.steerAngle < -0.12 && blink ? 1.9 : 0.05;

    if (v.rig.lightbarRed && v.rig.lightbarBlue) {
      if (v.siren) {
        const flash = Math.sin(elapsed * 16) > 0;
        v.rig.lightbarRed.emissiveIntensity = flash ? 2.4 : 0.1;
        v.rig.lightbarBlue.emissiveIntensity = flash ? 0.1 : 2.4;
      } else {
        v.rig.lightbarRed.emissiveIntensity = 0.2;
        v.rig.lightbarBlue.emissiveIntensity = 0.2;
      }
    }

    const raining =
      this.save.weather === 'rain' ||
      this.save.weather === 'heavy_rain' ||
      this.save.weather === 'thunderstorm';
    if (v.rig.wiperLeft && v.rig.wiperRight) {
      const ang = v.wipers || raining ? Math.sin(elapsed * 7) * 0.45 : 0;
      v.rig.wiperLeft.rotation.z = ang;
      v.rig.wiperRight.rotation.z = ang;
    }
  }

  private updateDayNightAndWeather(dt: number, elapsed: number) {
    // 24h cycle (1 game hour per 25 real seconds at timeScale = 1)
    if (!multiplayerClient.isConnected()) {
      this.save.timeOfDay += (dt / 25) * this.settings.gameplay.timeScale;
      if (this.save.timeOfDay >= 24) {
        this.save.timeOfDay -= 24;
        this.save.dayCount++;
      }
    }

    if (this.settings.gameplay.weatherAuto && !multiplayerClient.isConnected()) {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weatherTimer = 75 + Math.random() * 60;
        const nightAuto = this.getNightFactor(this.save.timeOfDay) > 0.35;
        const pool: WeatherType[] = nightAuto
          ? ['clear', 'cloudy', 'cloudy', 'fog', 'fog', 'rain', 'heavy_rain', 'thunderstorm']
          : ['clear', 'clear', 'cloudy', 'rain', 'heavy_rain', 'fog', 'thunderstorm'];
        this.save.weather = pool[Math.floor(Math.random() * pool.length)];
      }
    }

    const t = this.save.timeOfDay;
    const sunAngle = ((t - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);

    this.sunLight.position.set(
      this.playerRig.root.position.x + sunX * 110,
      Math.max(12, sunY * 120),
      this.playerRig.root.position.z + 55
    );
    this.sunLight.target.position.copy(this.playerRig.root.position);

    const dayFactor = THREE.MathUtils.clamp((sunY + 0.15) / 0.6, 0, 1);
    const isTwilight = sunY > -0.25 && sunY < 0.25;
    const weather = this.save.weather;
    const overcast = weather === 'cloudy' || weather === 'rain' || weather === 'heavy_rain' || weather === 'thunderstorm';
    const nightFactor = this.getNightFactor(t);

    if (dayFactor < 0.15) {
      _cSky.set('#0b1120');
      _cFog.set('#0f172a');
      _cSun.set('#93c5fd');
    } else if (isTwilight) {
      _cTmp.set('#1e293b');
      _cSky.set('#fb923c').lerp(_cTmp, 1 - dayFactor);
      _cFog.copy(_cSky);
      _cSun.set('#fdba74');
    } else {
      _cSky.set(overcast ? '#64748b' : '#7dd3fc');
      _cFog.set(weather === 'fog' ? '#cbd5e1' : overcast ? '#64748b' : '#bae6fd');
      _cSun.set('#fffbeb');
    }

    // Dynamic nighttime low-lying volumetric fog sampling & organic drift wave
    const focusX = this.camera.position.x * 0.35 + this.playerRig.root.position.x * 0.65;
    const focusY = this.playerRig.root.position.y + 1.2;
    const focusZ = this.camera.position.z * 0.35 + this.playerRig.root.position.z * 0.65;
    this.nightMistWave = 0.62 + 0.38 * Math.sin(elapsed * 0.045);
    const sampledFog = sampleLowlandFogFactor(focusX, focusY, focusZ);
    const weatherMistBoost =
      weather === 'fog'
        ? 1.0
        : weather === 'heavy_rain' || weather === 'thunderstorm'
        ? 0.58
        : weather === 'rain'
        ? 0.44
        : weather === 'cloudy'
        ? 0.36
        : 0.24;

    const targetLocalFog = THREE.MathUtils.clamp(
      sampledFog.factor *
        (0.2 + 0.8 * nightFactor) *
        (0.65 + 0.55 * this.nightMistWave) *
        (0.7 + weatherMistBoost * 0.6) +
        (weather === 'fog' ? 0.34 * (0.35 + 0.65 * nightFactor) : 0),
      0,
      1
    );
    this.currentLocalFog = THREE.MathUtils.damp(this.currentLocalFog, targetLocalFog, 2.4, dt);
    this.currentFogZoneName =
      sampledFog.factor > 0.16 && (nightFactor > 0.15 || weather === 'fog')
        ? sampledFog.zoneName
        : null;

    if (sampledFog.factor > 0.05 && nightFactor > 0.1) {
      _cTmp.set(sampledFog.tint).multiplyScalar(0.28 + 0.45 * (1 - nightFactor));
      _cFog.lerp(_cTmp, Math.min(0.65, sampledFog.factor * nightFactor * 0.7));
    }

    // Thunderstorm lightning flash
    let flashBoost = 0;
    if (weather === 'thunderstorm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 10;
        audioEngine.playThunder();
        flashBoost = 2.5;
      }
    }

    this.scene.background = _cSky;
    const sceneFog = this.scene.fog as THREE.FogExp2;
    sceneFog.color.copy(_cFog);
    const baseFogDensity =
      weather === 'fog'
        ? 0.011
        : weather === 'heavy_rain' || weather === 'thunderstorm'
        ? 0.0055
        : 0.0022;
    const targetFogDensity = baseFogDensity + this.currentLocalFog * 0.022;
    sceneFog.density = THREE.MathUtils.damp(sceneFog.density, targetFogDensity, 3.0, dt);

    this.sunLight.color.copy(_cSun);
    this.sunLight.intensity = (0.25 + dayFactor * (overcast ? 0.85 : 1.6)) + flashBoost;
    this.hemiLight.intensity = 0.28 + dayFactor * 0.55;

    // Gradual sunset streetlights, dynamic pooled real lights, building room windows & city nightlife
    this.world.ledBulbMat.emissiveIntensity = nightFactor * 2.1;
    this.world.warmBulbMat.emissiveIntensity = nightFactor * 2.0;
    this.world.lightPoolLedMat.opacity = nightFactor * 0.42;
    this.world.lightPoolWarmMat.opacity = nightFactor * 0.4;

    for (const nm of this.world.nightlifeMats) {
      nm.emissiveIntensity = 0.2 + nightFactor * 1.15;
    }
    if (this.world.lighthouseBeamPivot) {
      this.world.lighthouseBeamPivot.visible = nightFactor > 0.2;
      this.world.lighthouseBeamPivot.rotation.y += dt * 0.9;
    }

    // Reposition pooled real PointLights onto nearest streetlights without per-frame array allocations
    const vf = this.world.volumetricFog;
    const poolCount = this.world.pooledStreetLights.length;
    if (nightFactor > 0.03 && poolCount > 0) {
      for (let i = 0; i < poolCount; i++) {
        this.bestLightDists[i] = Infinity;
        this.bestLightNodes[i] = null;
      }
      const nodes = this.world.streetLightNodes;
      for (let idx = 0; idx < nodes.length; idx++) {
        const n = nodes[idx];
        const dx = n.x - focusX;
        const dz = n.z - focusZ;
        const dSq = dx * dx + dz * dz;
        if (dSq >= this.bestLightDists[poolCount - 1]) continue;
        let insertAt = poolCount - 1;
        while (insertAt > 0 && dSq < this.bestLightDists[insertAt - 1]) {
          this.bestLightDists[insertAt] = this.bestLightDists[insertAt - 1];
          this.bestLightNodes[insertAt] = this.bestLightNodes[insertAt - 1];
          insertAt--;
        }
        this.bestLightDists[insertAt] = dSq;
        this.bestLightNodes[insertAt] = n;
      }
      for (let i = 0; i < poolCount; i++) {
        const pl = this.world.pooledStreetLights[i];
        const pick = this.bestLightNodes[i];
        if (pick) {
          pl.position.set(pick.x, pick.y - 0.3, pick.z);
          pl.color.set(pick.color);
          pl.intensity = nightFactor * (3.4 + this.currentLocalFog * 1.25);
          vf.fogBankMat.uniforms.uPoolLights.value[i].set(
            pick.x,
            pick.y - 0.3,
            pick.z,
            pl.intensity
          );
          vf.fogBankMat.uniforms.uPoolColors.value[i].set(pick.color);
        } else {
          pl.intensity = 0;
          vf.fogBankMat.uniforms.uPoolLights.value[i].w = 0;
        }
      }
    } else {
      for (let i = 0; i < poolCount; i++) {
        this.world.pooledStreetLights[i].intensity = 0;
        vf.fogBankMat.uniforms.uPoolLights.value[i].w = 0;
      }
    }

    // Sync Volumetric Streetlight Cones, Layered Lowland Fog Banks & Drifting Mist Particles
    const mistStrength = Math.min(1.15, weatherMistBoost * (0.62 + 0.52 * this.nightMistWave));
    vf.streetlightMat.uniforms.uTime.value = elapsed;
    vf.streetlightMat.uniforms.uNightFactor.value = nightFactor;
    vf.streetlightMat.uniforms.uGlobalFogBoost.value =
      weather === 'fog' ? 0.95 : overcast ? 0.35 : 0.14;
    vf.streetlightMat.uniforms.uLocalMistWave.value = 0.72 + 0.48 * this.nightMistWave;

    let hlStrength = 0;
    if (this.drivenVehicle) {
      const v = this.drivenVehicle;
      const vLightsOn =
        v.headlights || nightFactor > 0.35 || weather === 'fog' || this.currentLocalFog > 0.25;
      if (vLightsOn && (nightFactor > 0.1 || weather === 'fog' || this.currentLocalFog > 0.2)) {
        const fx = Math.sin(v.yaw);
        const fz = Math.cos(v.yaw);
        _headlightPos.set(v.x + fx * 2.0, v.y + 0.78, v.z + fz * 2.0);
        _headlightDir.set(fx, -0.04, fz).normalize();
        _cTmp.set(v.rig.headlightColor);
        hlStrength = Math.max(nightFactor, this.currentLocalFog * 0.9, weather === 'fog' ? 0.85 : 0);
      }
    }

    vf.fogBankMat.uniforms.uTime.value = elapsed;
    vf.fogBankMat.uniforms.uNightFactor.value = nightFactor;
    vf.fogBankMat.uniforms.uMistStrength.value = mistStrength;
    vf.fogBankMat.uniforms.uFogColor.value.copy(_cFog);
    vf.fogBankMat.uniforms.uHeadlightPos.value.copy(_headlightPos);
    vf.fogBankMat.uniforms.uHeadlightDir.value.copy(_headlightDir);
    vf.fogBankMat.uniforms.uHeadlightColor.value.copy(_cTmp);
    vf.fogBankMat.uniforms.uHeadlightStrength.value = hlStrength;

    vf.fogParticleMat.uniforms.uTime.value = elapsed;
    vf.fogParticleMat.uniforms.uNightFactor.value = nightFactor;
    vf.fogParticleMat.uniforms.uMistStrength.value = mistStrength;
    vf.fogParticleMat.uniforms.uFogColor.value.copy(_cFog);
    vf.fogParticleMat.uniforms.uHeadlightPos.value.copy(_headlightPos);
    vf.fogParticleMat.uniforms.uHeadlightDir.value.copy(_headlightDir);
    vf.fogParticleMat.uniforms.uHeadlightColor.value.copy(_cTmp);
    vf.fogParticleMat.uniforms.uHeadlightStrength.value = hlStrength;

    // Independent room/building window night illumination (gradual sunset, late-night sleep, all-night venues)
    const lateNightFactor = t >= 0.5 && t <= 4.5 ? 0.55 : 1.0;
    for (const wg of this.world.buildingWindowGroups) {
      let mult = nightFactor;
      if (wg.mode === 'residential') {
        mult *= lateNightFactor * (0.75 + 0.25 * Math.sin(t * 0.8 + wg.phase));
      } else if (wg.mode === 'commercial') {
        mult *= t >= 1 && t <= 5 ? 0.42 : 1.0;
      }
      wg.mat.emissiveIntensity = mult * 1.05;
    }

    // Rain & wet road reflections
    const isRaining = weather === 'rain' || weather === 'heavy_rain' || weather === 'thunderstorm';
    this.world.puddleGroup.visible = isRaining;
    this.world.roadMat.roughness = isRaining ? 0.16 : 0.84;
    this.world.roadMat.metalness = isRaining ? 0.42 : 0.08;

    this.world.rainPoints.visible = isRaining;
    if (isRaining) {
      this.world.rainPoints.position.set(
        this.playerRig.root.position.x,
        0,
        this.playerRig.root.position.z
      );
      const posAttr = this.world.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      const fallSpeed = weather === 'heavy_rain' || weather === 'thunderstorm' ? 38 : 24;
      for (let i = 0; i < posAttr.count; i++) {
        let ry = posAttr.getY(i) - fallSpeed * dt;
        if (ry < 0) ry = 40;
        posAttr.setY(i, ry);
      }
      posAttr.needsUpdate = true;
    }

    // Layered shader ocean waves, wind-animated grass, patrolling offshore boats & coastal buoys/swim raft
    this.world.oceanUniforms.uTime.value = elapsed;
    this.world.grassUniforms.uTime.value = elapsed;
    this.textures.waterNormal.offset.x = (elapsed * 0.03) % 1;
    this.textures.waterNormal.offset.y = (elapsed * 0.02) % 1;

    for (const b of this.world.boats) {
      const ang = b.phase + elapsed * b.speed;
      const bx = b.centerX + Math.cos(ang) * b.radiusX;
      const bz = b.centerZ + Math.sin(ang) * b.radiusZ;
      const vx = -Math.sin(ang) * b.radiusX * b.speed;
      const vz = Math.cos(ang) * b.radiusZ * b.speed;
      const by = waterWaveHeightAt(bx, bz, elapsed);
      b.group.position.set(bx, by, bz);
      b.group.rotation.y = Math.atan2(vx, vz);
      b.group.rotation.x = Math.sin(elapsed * 1.4 + b.phase) * 0.03;
      b.group.rotation.z = Math.cos(elapsed * 1.8 + b.phase) * 0.035;
    }

    for (const fp of this.world.floatingProps) {
      const wy = waterWaveHeightAt(fp.x, fp.z, elapsed);
      fp.group.position.y = wy + fp.baseY;
      fp.group.rotation.z = Math.sin(elapsed * 1.9 + fp.phase) * 0.08;
      fp.group.rotation.x = Math.cos(elapsed * 1.5 + fp.phase) * 0.06;
    }
  }

  private updateTrafficAndNpcs(dt: number, elapsed: number) {
    // Realistic 3-Phase Traffic Light Cycle: Green -> Amber -> Red
    this.signalTimer += dt;
    const phaseDur = this.signalPhase === 'nsAmber' || this.signalPhase === 'ewAmber' ? 1.8 : 8.0;
    if (this.signalTimer > phaseDur) {
      this.signalTimer = 0;
      this.signalPhase =
        this.signalPhase === 'nsGreen'
          ? 'nsAmber'
          : this.signalPhase === 'nsAmber'
          ? 'ewGreen'
          : this.signalPhase === 'ewGreen'
          ? 'ewAmber'
          : 'nsGreen';

      const nsG = this.signalPhase === 'nsGreen';
      const nsA = this.signalPhase === 'nsAmber';
      const nsR = !nsG && !nsA;
      const ewG = this.signalPhase === 'ewGreen';
      const ewA = this.signalPhase === 'ewAmber';
      const ewR = !ewG && !ewA;

      for (const sig of this.world.trafficSignals) {
        sig.nsGreen.emissiveIntensity = nsG ? 1.3 : 0.08;
        sig.nsAmber.emissiveIntensity = nsA ? 1.3 : 0.08;
        sig.nsRed.emissiveIntensity = nsR ? 1.3 : 0.08;
        sig.ewGreen.emissiveIntensity = ewG ? 1.3 : 0.08;
        sig.ewAmber.emissiveIntensity = ewA ? 1.3 : 0.08;
        sig.ewRed.emissiveIntensity = ewR ? 1.3 : 0.08;
      }
    }

    const nightFactor = this.getNightFactor(this.save.timeOfDay);
    const isFoggy = this.save.weather === 'fog' || this.currentLocalFog > 0.32;
    const lightsOn = nightFactor > 0.35 || isFoggy;
    const isRaining =
      this.save.weather === 'rain' ||
      this.save.weather === 'heavy_rain' ||
      this.save.weather === 'thunderstorm';

    const maxTraffic = Math.round(this.traffic.length * this.settings.graphics.trafficDensity);
    this.traffic.forEach((tc, idx) => {
      tc.rig.root.visible = idx < maxTraffic;
      if (!tc.rig.root.visible) return;

      let stop = false;
      const distToPlayer = Math.hypot(
        tc.x - this.playerRig.root.position.x,
        tc.z - this.playerRig.root.position.z
      );
      if (distToPlayer < 7.5 && !this.drivenVehicle) stop = true;

      if (!stop) {
        const checkCoord = tc.axis === 'x' ? tc.x : tc.z;
        const lines = tc.axis === 'x' ? ROAD_X : ROAD_Z;
        const myGreen = tc.axis === 'z' ? this.signalPhase === 'nsGreen' : this.signalPhase === 'ewGreen';
        if (!myGreen) {
          for (const inter of lines) {
            const ahead = (inter - checkCoord) * tc.dir;
            if (ahead > 7 && ahead < 13) {
              stop = true;
              break;
            }
          }
        }
      }

      const curSpeed = stop ? 0 : tc.speed;
      if (tc.axis === 'x') {
        tc.x += tc.dir * curSpeed * dt;
        if (tc.x > 330) tc.x = -330;
        if (tc.x < -330) tc.x = 330;
      } else {
        tc.z += tc.dir * curSpeed * dt;
        if (tc.z > 330) tc.z = -330;
        if (tc.z < -330) tc.z = 330;
      }

      const ty = Math.max(0, groundHeightAt(tc.x, tc.z));
      tc.rig.root.position.set(tc.x, ty, tc.z);
      for (const w of tc.rig.wheels) w.rotation.x += curSpeed * dt * 2;
      const trafficSample = sampleLowlandFogFactor(tc.x, 1.0, tc.z);
      const trafficFog = Math.min(
        1,
        0.14 +
          trafficSample.factor * (0.2 + 0.8 * nightFactor) * 0.85 +
          (this.save.weather === 'fog' ? 0.45 : 0)
      );
      tc.rig.headlightMat.emissiveIntensity = lightsOn ? 1.7 : 0.15;
      tc.rig.headlightBeamGroup.visible = lightsOn && (nightFactor > 0.12 || isFoggy);
      if (tc.rig.headlightBeamGroup.visible) {
        tc.rig.headlightVolMat.uniforms.uTime.value = elapsed;
        tc.rig.headlightVolMat.uniforms.uFogScattering.value = trafficFog;
        tc.rig.headlightVolMat.uniforms.uIntensity.value = Math.max(
          nightFactor * 0.9,
          trafficFog * 0.78
        );
      }
      tc.rig.tailMat.emissiveIntensity = lightsOn ? 1.1 : 0.15;
      tc.rig.brakeMat.emissiveIntensity = stop ? 2.0 : lightsOn ? 0.5 : 0.15;
      if (tc.rig.lightbarRed && tc.rig.lightbarBlue && tc.sirenOn) {
        const flash = Math.sin(elapsed * 16 + idx) > 0;
        tc.rig.lightbarRed.emissiveIntensity = flash ? 2.2 : 0.1;
        tc.rig.lightbarBlue.emissiveIntensity = flash ? 0.1 : 2.2;
      }
    });

    // Pedestrian NPCs (throttle skeletal updates beyond 68m for steady 40-60 FPS)
    this.npcAnimTick = (this.npcAnimTick + 1) & 1;
    const ppx = this.playerRig.root.position.x;
    const ppz = this.playerRig.root.position.z;
    const maxCrowd = Math.round(this.npcs.length * this.settings.graphics.crowdDensity);
    this.npcs.forEach((npc, idx) => {
      npc.rig.root.visible = idx < maxCrowd;
      if (!npc.rig.root.visible) return;

      npc.rig.umbrella.visible = isRaining;
      npc.stateTimer -= dt;
      if (npc.stateTimer <= 0) {
        npc.state = npc.state === 'walk' ? 'idle' : 'walk';
        npc.stateTimer = npc.state === 'walk' ? 6 + (idx % 6) * 2 : 2.5 + (idx % 3);
      }

      // Dodge away from approaching player vehicle
      if (this.drivenVehicle) {
        const dVeh = Math.hypot(npc.x - this.drivenVehicle.x, npc.z - this.drivenVehicle.z);
        if (dVeh < 5.5) {
          npc.dir = npc.dir === 1 ? -1 : 1;
          npc.state = 'walk';
        }
      }

      if (npc.state === 'walk') {
        if (npc.axis === 'x') {
          npc.x += npc.dir * npc.speed * dt;
          if (npc.x > 290 || npc.x < -290) npc.dir = npc.dir === 1 ? -1 : 1;
          npc.yaw = npc.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          npc.z += npc.dir * npc.speed * dt;
          if (npc.z > 290 || npc.z < -290) npc.dir = npc.dir === 1 ? -1 : 1;
          npc.yaw = npc.dir === 1 ? 0 : Math.PI;
        }
      }

      npc.y = groundHeightAt(npc.x, npc.z);
      npc.rig.root.position.set(npc.x, npc.y, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
      const distSq = (npc.x - ppx) * (npc.x - ppx) + (npc.z - ppz) * (npc.z - ppz);
      if (distSq < 4624 || (idx & 1) === this.npcAnimTick) {
        animateCharacterRig(npc.rig, npc.state === 'walk' ? 'walk' : 'idle', elapsed + idx);
      }
    });

    // Multi-breed 3D Dogs AI, animations & throttled spatial bark/pant audio
    if (this.dogAudioCooldown > 0) this.dogAudioCooldown = Math.max(0, this.dogAudioCooldown - dt);
    const maxDogs = Math.round(this.dogs.length * Math.max(0.35, this.settings.graphics.crowdDensity));
    this.dogs.forEach((dog, idx) => {
      if (idx >= maxDogs) {
        dog.rig.root.visible = false;
        return;
      }
      const distToPlayerSq = (dog.x - ppx) * (dog.x - ppx) + (dog.z - ppz) * (dog.z - ppz);
      if (distToPlayerSq > 12100) {
        dog.rig.root.visible = false;
        return;
      }
      dog.rig.root.visible = true;

      const cfg = DOG_BREED_CONFIGS[dog.breed];
      const owner = dog.ownerNpcIdx !== undefined ? this.npcs[dog.ownerNpcIdx] : null;

      // Dodge approaching player vehicle
      if (this.drivenVehicle && Math.hypot(dog.x - this.drivenVehicle.x, dog.z - this.drivenVehicle.z) < 7.5 && Math.abs(this.drivenVehicle.speed) > 2) {
        dog.state = 'run';
        dog.stateTimer = 2.4;
        dog.yaw = Math.atan2(dog.x - this.drivenVehicle.x, dog.z - this.drivenVehicle.z);
        dog.speed = cfg.speedRun;
        if (this.dogAudioCooldown <= 0 && distToPlayerSq < 484) {
          audioEngine.playDogBark(dog.breed === 'terrier' ? 1.35 : 0.92);
          this.dogAudioCooldown = 2.6;
        }
      } else if (owner && owner.rig.root.visible) {
        const tx = owner.x + 1.05;
        const tz = owner.z + 0.85;
        const dOwner = Math.hypot(tx - dog.x, tz - dog.z);
        if (dOwner > 1.2) {
          dog.yaw = Math.atan2(tx - dog.x, tz - dog.z);
          dog.state = dOwner > 4.5 ? 'run' : 'walk';
          dog.speed = dOwner > 4.5 ? cfg.speedRun : owner.speed + 0.25;
        } else {
          dog.state = owner.state === 'idle' ? 'sit' : 'walk';
          dog.speed = 0;
        }
      } else {
        dog.stateTimer -= dt;
        if (dog.stateTimer <= 0) {
          const states: DogAiState[] = ['walk', 'sniff', 'sit', 'look', 'play', 'run', 'stand'];
          dog.state = states[(idx + Math.floor(elapsed * 0.7)) % states.length];
          dog.stateTimer = 3.5 + (idx % 4) * 1.4;
          dog.yaw += (Math.random() - 0.5) * 1.8;
          dog.speed = dog.state === 'run' || dog.state === 'play' ? cfg.speedRun : dog.state === 'walk' ? cfg.speedWalk : 0;
        }
        // Friendly greeting bark near player on foot
        if (!this.drivenVehicle && distToPlayerSq < 18 && this.dogAudioCooldown <= 0 && (idx & 1) === 0) {
          dog.yaw = Math.atan2(ppx - dog.x, ppz - dog.z);
          audioEngine.playDogBark(dog.breed === 'terrier' ? 1.3 : 1.0);
          this.dogAudioCooldown = 4.2;
        }
      }

      if (dog.state === 'walk' || dog.state === 'run' || dog.state === 'play') {
        const nx = dog.x + Math.sin(dog.yaw) * dog.speed * dt;
        const nz = dog.z + Math.cos(dog.yaw) * dog.speed * dt;
        const ny = groundHeightAt(nx, nz);
        const tooFar = !owner && Math.hypot(nx - dog.homeX, nz - dog.homeZ) > 28;
        if (ny < -0.15 || tooFar || this.checkWorldCollision(nx, nz, 0.35, ny + 0.1, ny + 0.9)) {
          dog.yaw += Math.PI * 0.75;
        } else {
          dog.x = nx;
          dog.z = nz;
        }
      }

      dog.y = Math.max(-0.1, groundHeightAt(dog.x, dog.z));
      dog.rig.root.position.set(dog.x, dog.y, dog.z);
      dog.rig.root.rotation.y = dog.yaw;
      if (distToPlayerSq < 3600 || (idx & 1) === this.npcAnimTick) {
        updateDogRigAnimation(dog.rig, dog.state, elapsed + idx * 0.7, dog.speed);
      }
    });
  }

  private updateRemotePlayers(dt: number, elapsed: number) {
    const now = Date.now();
    for (const rp of this.remotePlayers.values()) {
      rp.rig.root.position.x = THREE.MathUtils.damp(rp.rig.root.position.x, rp.targetX, 12, dt);
      rp.rig.root.position.y = THREE.MathUtils.damp(rp.rig.root.position.y, rp.targetY, 12, dt);
      rp.rig.root.position.z = THREE.MathUtils.damp(rp.rig.root.position.z, rp.targetZ, 12, dt);
      rp.rig.root.rotation.y = rp.targetYaw;
      rp.rig.root.visible = !rp.state.vehicleId;
      rp.labelSprite.position.set(
        rp.rig.root.position.x,
        rp.rig.root.position.y + 2.25,
        rp.rig.root.position.z
      );
      rp.labelSprite.visible = !rp.state.vehicleId;
      const emote = rp.state.emote && now < rp.state.emoteUntil ? rp.state.emote : null;
      animateCharacterRig(rp.rig, rp.state.animState, elapsed, emote);
    }
  }

  private updateInteractivesAndMissions(
    dt: number,
    elapsed: number,
    input: ReturnType<typeof inputManager.poll>
  ) {
    // Animate swinging doors smoothly
    for (const door of this.world.doors) {
      door.currentAngle = THREE.MathUtils.damp(door.currentAngle, door.targetAngle, 9, dt);
      door.pivot.rotation.y = door.currentAngle;
    }

    // Spin collectible orbs
    for (const [id, mesh] of this.world.collectibleMeshes.entries()) {
      if (mesh.visible) {
        mesh.rotation.y = elapsed * 2.2;
        mesh.position.y = groundHeightAt(mesh.position.x, mesh.position.z) + 1.3 + Math.sin(elapsed * 3) * 0.2;
        // Auto-collect if walking right through
        if (
          Math.hypot(
            this.playerRig.root.position.x - mesh.position.x,
            this.playerRig.root.position.z - mesh.position.z
          ) < 1.9
        ) {
          this.collectOrb(id, mesh);
        }
      }
    }

    // Find closest interactive object (vehicle, door, furniture, NPC, shop, elevator)
    const px = this.playerRig.root.position.x;
    const py = this.playerRig.root.position.y;
    const pz = this.playerRig.root.position.z;
    let best: InteractiveObject | null = null;
    let bestDist = Infinity;

    if (!this.drivenVehicle) {
      for (const item of this.world.interactives) {
        if (item.type === 'collectible' && this.save.collectedOrbIds.includes(item.id)) continue;
        const dist = Math.hypot(px - item.x, pz - item.z);
        const dy = Math.abs(py + 1 - item.y);
        if (dist <= item.radius && dy < 2.6 && dist < bestDist) {
          bestDist = dist;
          best = item;
        }
      }

      // Check nearby vehicles
      for (const pv of this.parkables.values()) {
        const dist = Math.hypot(px - pv.x, pz - pv.z);
        if (dist <= 3.6 && dist < bestDist) {
          bestDist = dist;
          best = {
            id: pv.id,
            type: 'vehicle',
            label: `Enter ${pv.spec.name}`,
            x: pv.x,
            y: pv.y,
            z: pv.z,
            radius: 3.6,
            payload: { vehicleId: pv.id },
          };
        }
      }

      // Check nearby pedestrian NPCs
      for (const npc of this.npcs) {
        if (!npc.rig.root.visible) continue;
        const dist = Math.hypot(px - npc.x, pz - npc.z);
        if (dist <= 2.6 && dist < bestDist) {
          bestDist = dist;
          best = {
            id: npc.id,
            type: 'npc',
            label: `Talk to ${npc.name}`,
            x: npc.x,
            y: npc.y + 1,
            z: npc.z,
            radius: 2.6,
            payload: { npcName: npc.name, dialogue: npc.dialogue },
          };
        }
      }
    } else if (this.drivenVehicle) {
      // Fuel pump check while driving
      for (const item of this.world.interactives) {
        if (item.type === 'fuel_pump') {
          const dist = Math.hypot(px - item.x, pz - item.z);
          if (dist <= item.radius) {
            best = item;
            break;
          }
        }
      }
    }

    this.nearbyPrompt = best;

    // Handle Interact Action
    if (input.interactPressed && best) {
      this.handleInteraction(best);
    }

    // Active Mission Progress & Timer
    if (this.activeMission) {
      if (this.activeMission.timeRemaining !== undefined) {
        this.activeMission.timeRemaining -= dt;
        if (this.activeMission.timeRemaining <= 0) {
          this.callbacks.onToast(`Mission Failed: ${this.activeMission.def.title} (Time Up)`);
          this.activeMission = null;
          this.gpsRoute = [];
          return;
        }
      }

      const step = this.activeMission.def.steps[this.activeMission.stepIndex];
      if (step) {
        this.waypointBeacon.visible = true;
        this.waypointBeacon.position.set(step.targetX, 12, step.targetZ);

        const dist = Math.hypot(px - step.targetX, pz - step.targetZ);
        const reached =
          step.type === 'enter_building'
            ? this.currentBuildingId === step.buildingId
            : dist <= step.targetRadius;

        if (reached) {
          this.activeMission.stepIndex++;
          if (this.activeMission.stepIndex >= this.activeMission.def.steps.length) {
            const finished = this.activeMission.def;
            this.modifyCash(finished.rewardCash);
            if (!this.save.completedMissions.includes(finished.id)) {
              this.save.completedMissions.push(finished.id);
            }
            this.save.stats.missionsCompleted++;
            this.activeMission = null;
            this.gpsRoute = [];
            this.waypointBeacon.visible = false;
            audioEngine.playMissionComplete();
            inputManager.rumble(this.settings.controller, 0.8, 0.5, 280);
            this.callbacks.onMissionComplete(finished);
          } else {
            const next = this.activeMission.def.steps[this.activeMission.stepIndex];
            this.gpsRoute = computeGpsRoute(px, pz, next.targetX, next.targetZ);
            this.callbacks.onToast(`Objective updated: ${next.description}`);
          }
        }
      }
    } else if (this.customGps) {
      this.waypointBeacon.visible = true;
      this.waypointBeacon.position.set(this.customGps.x, 12, this.customGps.z);
      if (Math.hypot(px - this.customGps.x, pz - this.customGps.z) < 8) {
        this.callbacks.onToast(`Arrived at ${this.customGps.label}`);
        this.clearGpsWaypoint();
      }
    } else {
      this.waypointBeacon.visible = false;
    }

    // Dynamic GPS recalculation every 2s
    const dest = this.activeMission
      ? {
          x: this.activeMission.def.steps[this.activeMission.stepIndex]?.targetX ?? 0,
          z: this.activeMission.def.steps[this.activeMission.stepIndex]?.targetZ ?? 0,
        }
      : this.customGps;
    if (dest) {
      this.gpsRecalcTimer += dt;
      if (this.gpsRecalcTimer > 2.0) {
        this.gpsRecalcTimer = 0;
        this.gpsRoute = computeGpsRoute(px, pz, dest.x, dest.z);
      }
    }

    // Discover districts automatically
    const distId = getDistrictAt(px, pz);
    const distName = DISTRICTS.find((d) => d.id === distId)?.name;
    if (distName && !this.save.discoveredLocations.includes(distName)) {
      this.save.discoveredLocations.push(distName);
      this.callbacks.onToast(`Discovered ${distName}`);
    }

    // Wanted decay
    if (this.wantedLevel > 0) {
      this.wantedTimer -= dt;
      if (this.wantedTimer <= 0) {
        this.wantedLevel = Math.max(0, this.wantedLevel - 1);
        this.wantedTimer = 25;
      }
    }
  }

  private collectOrb(orbId: string, mesh: THREE.Mesh) {
    if (this.save.collectedOrbIds.includes(orbId)) return;
    mesh.visible = false;
    this.save.collectedOrbIds.push(orbId);
    this.save.stats.collectiblesFound++;
    this.modifyCash(500);
    audioEngine.playMissionComplete();
    inputManager.rumble(this.settings.controller, 0.5, 0.5, 160);
    this.callbacks.onToast(`Horizon Relic Found! +$500 (${this.save.collectedOrbIds.length}/8)`);
  }

  private handleInteraction(item: InteractiveObject) {
    audioEngine.playUiClick();
    if (item.type === 'door') {
      const door = this.world.doors.find((d) => d.interactiveId === item.id);
      if (door) {
        door.isOpen = !door.isOpen;
        door.targetAngle = door.isOpen ? -Math.PI * 0.55 : 0;
        audioEngine.playDoor();
      }
      return;
    }

    if (item.type === 'vehicle') {
      const vid = String(item.payload?.vehicleId || '');
      const pv = this.parkables.get(vid);
      if (pv) {
        if (pv.isMultiplayerShared) {
          multiplayerClient.claimVehicle(pv.id);
        }
        this.drivenVehicle = pv;
        this.playerRig.root.visible = true;
        this.isSitting = false;
        audioEngine.playDoor();
        inputManager.rumble(this.settings.controller, 0.3, 0.2, 100);
        if (pv.spec.vehicleClass === 'police' && this.wantedLevel === 0) {
          this.callbacks.onToast('Entered MPD Interceptor — Press Siren to activate lightbar');
        }
      }
      return;
    }

    if (item.type === 'chair') {
      this.isSitting = !this.isSitting;
      if (this.isSitting) {
        this.playerRig.root.position.set(item.x, item.y - 0.5, item.z);
        this.modifyStats(0, 25);
      }
      return;
    }

    if (item.type === 'elevator') {
      const totalFloors = Number(item.payload?.totalFloors || 2);
      const floorHeight = Number(item.payload?.floorHeight || 4);
      const nextFloor = (this.currentFloor % totalFloors) + 1;
      const newY = (nextFloor - 1) * floorHeight + 0.14;
      this.playerRig.root.position.y = newY;
      this.currentFloor = nextFloor;
      this.callbacks.onToast(`Elevator arrived at Floor ${nextFloor}`);
      return;
    }

    if (item.type === 'fridge') {
      this.modifyStats(10, 25);
      this.callbacks.onToast('Grabbed cold refreshment (+10 Health, +25 Stamina)');
      return;
    }

    if (item.type === 'vending') {
      if (this.save.cash >= 10) {
        this.modifyCash(-10);
        this.modifyStats(15, 35);
        audioEngine.playPurchase();
        this.callbacks.onToast('Vending machine purchase (-$10, +15 Health, +35 Stamina)');
      } else {
        this.callbacks.onToast('Insufficient funds ($10 needed)');
      }
      return;
    }

    if (item.type === 'fuel_pump') {
      if (this.save.cash >= 50) {
        this.modifyCash(-50);
        this.repairAndRefuelActive(false, true);
        audioEngine.playPurchase();
        this.callbacks.onToast('Fuel tank filled to 100% (-$50)');
      }
      return;
    }

    if (item.type === 'bed') {
      if (item.payload?.hospitalHeal) {
        if (this.save.cash >= 40) {
          this.modifyCash(-40);
          this.modifyStats(100, 100);
          audioEngine.playPurchase();
          this.callbacks.onToast('Hospital triage complete (+100 Health, -$40)');
        }
      } else {
        this.modifyStats(100, 100);
        writeLocalSave(this.getSaveSnapshot());
        this.callbacks.onToast('Rested & Progress Saved');
      }
      return;
    }

    if (item.type === 'tv' || item.type === 'lamp' || item.type === 'computer') {
      this.callbacks.onToast(`Interacted with ${item.label}`);
      return;
    }

    if (item.type === 'collectible' && item.payload?.orbId) {
      const id = String(item.payload.orbId);
      const mesh = this.world.collectibleMeshes.get(id);
      if (mesh) this.collectOrb(id, mesh);
      return;
    }

    if (item.type === 'npc') {
      this.save.stats.npcsTalkedTo++;
      if (item.payload?.clearWanted) this.clearWantedLevel();
    }

    // Forward Shop / Wardrobe / ATM / NPC Dialogue modals to React
    this.callbacks.onInteractObject(item);
  }

  private updateChunkStreaming() {
    const px = this.playerRig.root.position.x;
    const pz = this.playerRig.root.position.z;
    const drawDist = this.settings.graphics.drawDistance;
    for (const ch of this.world.chunks) {
      const cxWorld = ch.cx * 140 + 70;
      const czWorld = ch.cz * 140 + 70;
      const d = Math.hypot(px - cxWorld, pz - czWorld);
      ch.group.visible = d <= drawDist + 100;
    }
  }

  private updateAudio(elapsed: number) {
    const sirenActive =
      this.wantedLevel > 0 ||
      Boolean(this.drivenVehicle?.siren);

    audioEngine.updateLoop({
      inVehicle: Boolean(this.drivenVehicle),
      speedMps: this.drivenVehicle?.speed || 0,
      isBicycle: this.drivenVehicle?.spec.vehicleClass === 'bicycle',
      weather: this.save.weather,
      insideBuilding: Boolean(this.currentBuildingId),
      sirenActive,
      timeSec: elapsed,
    });
  }

  private updateMultiplayerSync(dt: number) {
    if (!multiplayerClient.isConnected()) return;
    this.mpSyncTimer += dt;
    if (this.mpSyncTimer < 0.065) return; // ~15Hz smooth sync
    this.mpSyncTimer = 0;

    multiplayerClient.sendPlayerState({
      x: Number(this.playerRig.root.position.x.toFixed(2)),
      y: Number(this.playerRig.root.position.y.toFixed(2)),
      z: Number(this.playerRig.root.position.z.toFixed(2)),
      yaw: Number(this.playerRig.root.rotation.y.toFixed(3)),
      animState: this.animState,
      appearance: this.save.appearance,
      currentBuildingId: this.currentBuildingId,
      vehicleId: this.drivenVehicle?.id || this.passengerVehicleId,
      seat: this.drivenVehicle ? 'driver' : this.passengerVehicleId ? 'passenger' : null,
    });

    if (this.drivenVehicle?.isMultiplayerShared) {
      multiplayerClient.sendVehicleUpdate({
        id: this.drivenVehicle.id,
        x: Number(this.drivenVehicle.x.toFixed(2)),
        y: Number(this.drivenVehicle.y.toFixed(2)),
        z: Number(this.drivenVehicle.z.toFixed(2)),
        yaw: Number(this.drivenVehicle.yaw.toFixed(3)),
        speed: Number(this.drivenVehicle.speed.toFixed(2)),
        headlights: this.drivenVehicle.headlights,
        siren: this.drivenVehicle.siren,
      });
    }
  }

  private emitHudState() {
    const px = this.playerRig.root.position.x;
    const py = this.playerRig.root.position.y;
    const pz = this.playerRig.root.position.z;
    const distId = getDistrictAt(px, pz);
    const distName = DISTRICTS.find((d) => d.id === distId)?.name || 'Meridian City';

    const dest = this.activeMission
      ? {
          label: this.activeMission.def.steps[this.activeMission.stepIndex]?.description || 'Objective',
          x: this.activeMission.def.steps[this.activeMission.stepIndex]?.targetX ?? 0,
          z: this.activeMission.def.steps[this.activeMission.stepIndex]?.targetZ ?? 0,
        }
      : this.customGps;

    let gpsTarget: GameHUDState['gpsTarget'] = null;
    if (dest) {
      const dx = dest.x - px;
      const dz = dest.z - pz;
      gpsTarget = {
        label: dest.label,
        x: dest.x,
        z: dest.z,
        distance: Math.round(Math.hypot(dx, dz)),
        bearingRad: Math.atan2(dx, dz),
        routePoints: this.gpsRoute,
      };
    }

    this.callbacks.onHudUpdate({
      activeCharacter: this.save.activeCharacter === 'lucia' ? 'lucia' : 'jason',
      cameraMode: this.camMode,
      health: Math.round(this.save.health),
      maxHealth: 100,
      armor: Math.round(this.save.armor ?? 50),
      maxArmor: 100,
      stamina: Math.round(this.save.stamina),
      maxStamina: 100,
      cash: Math.round(this.save.cash),
      wantedLevel: this.wantedLevel,
      timeOfDay: this.save.timeOfDay,
      dayCount: this.save.dayCount,
      weather: this.save.weather,
      localFogLevel: Number(this.currentLocalFog.toFixed(2)),
      fogZoneName: this.currentFogZoneName,
      districtName: distName,
      currentBuildingName: this.currentBuildingName,
      currentFloor: this.currentFloor,
      playerPos: { x: px, y: py, z: pz, yaw: this.camYaw },
      inVehicle: this.drivenVehicle
        ? {
            name: this.drivenVehicle.spec.name,
            vehicleClass: this.drivenVehicle.spec.vehicleClass,
            speedKmh: Math.round(Math.abs(this.drivenVehicle.speed) * 3.6),
            fuel: Math.round(this.drivenVehicle.fuel),
            health: Math.round(this.drivenVehicle.health),
            headlights: this.drivenVehicle.headlights,
            wipers: this.drivenVehicle.wipers,
            siren: this.drivenVehicle.siren,
            canFly: Boolean(this.drivenVehicle.spec.canFly),
            flightActive: this.drivenVehicle.flightActive,
            altitude: Math.max(0, Math.round(this.drivenVehicle.y - Math.max(0, groundHeightAt(this.drivenVehicle.x, this.drivenVehicle.z)))),
          }
        : null,
      nearbyPrompt: this.nearbyPrompt,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      gpsTarget,
      controllerVendor: inputManager.getVendor(),
      controllerConnected: inputManager.getControllerStatus().connected,
      inputMode: inputManager.getInputMode(),
      discoveredLocations: [...this.save.discoveredLocations],
      ownedVehicles: [...this.save.ownedVehicles],
      completedMissions: [...this.save.completedMissions],
      collectedOrbIds: [...this.save.collectedOrbIds],
      equipmentIndex: this.equipmentIndex,
      activeEquipment: this.getActiveEquipmentInfo(),
      fps: this.currentFps,
    });
  }

  getBuildingsSummary() {
    return BUILDINGS;
  }

  dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { createInitialSave };
