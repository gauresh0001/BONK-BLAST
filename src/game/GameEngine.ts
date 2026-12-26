import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioManager } from './AudioManager';
import {
  ARENA_MAP,
  BOMB_MAP,
  BOMBS,
  CHARACTERS,
  computePlacementPoints,
  GADGET_MAP,
  MODE_MAP,
  WEAPON_MAP,
  WEAPONS,
} from './catalog';
import { MultiplayerManager } from './MultiplayerManager';
import { detectSoftwareWebGL, GRAPHICS_CONFIGS } from './PerformanceManager';
import { buildArena, type BuiltArena } from './three/ArenaBuilder';
import { animateCharacterRig, buildCharacter, type CharacterRig } from './three/CharacterBuilder';
import {
  buildBombMesh,
  buildCoinMesh,
  buildHockeyBallMesh,
  buildTrapMesh,
  buildWeaponMesh,
} from './three/ItemBuilder';
import { setMaxTextureAnisotropy } from './three/textures';
import type {
  ArenaId,
  BombType,
  GadgetType,
  GameSettings,
  MatchConfig,
  MatchEventNotice,
  MatchHudSnapshot,
  MatchResultPayload,
  MatchResultRow,
  NetWorldSnapshot,
  PlayerInputState,
  PlayerLoadout,
  RoomState,
  WeaponType,
} from './types';

type SceneMode = 'menu' | 'character' | 'lobby' | 'match' | 'champion';

interface ActorEntity {
  id: string;
  name: string;
  team: number;
  isLocal: boolean;
  isBot: boolean;
  isDecoy: boolean;
  loadout: PlayerLoadout;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  score: number;
  coins: number;
  kos: number;
  goals: number;
  bombsThrown: number;
  damageDealt: number;
  grounded: boolean;
  coyoteTimer: number;
  animState: string;
  animTimer: number;
  punchCd: number;
  kickCd: number;
  dodgeCd: number;
  dodgeTimer: number;
  grabCd: number;
  hazardHitCd: number;
  ragdollTimer: number;
  frozenTimer: number;
  shieldActive: boolean;
  speedBoostTimer: number;
  gadgetCd: number;
  hasTagBomb: boolean;
  heldBombType: BombType | null;
  heldWeaponType: WeaponType | null;
  heldWeaponUses: number;
  heldPlayerId: string | null;
  heldMesh: THREE.Object3D | null;
  carriedById: string | null;
  lastHitBy: string | null;
  lastHitAt: number;
  color: string;
  botThinkTimer: number;
  botGoalX: number;
  botGoalZ: number;
  decoyLife?: number;
  remoteInput?: PlayerInputState;
}

interface BombEntity {
  id: string;
  type: BombType;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  ownerId: string | null;
  carried: boolean;
  isFake: boolean;
  stickyTargetId: string | null;
  tickAccum: number;
}

interface WeaponPickup {
  id: string;
  type: WeaponType;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  bobPhase: number;
}

interface TrapEntity {
  id: string;
  type: GadgetType;
  ownerId: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  life: number;
}

interface CoinEntity {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale0: number;
  gravity: number;
}

const _tmpVec = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;

  private mode: SceneMode = 'menu';
  private settings: GameSettings;
  private loadout: PlayerLoadout;
  private playerName: string;

  private arena: BuiltArena | null = null;
  private showcaseGroup = new THREE.Group();
  private showcaseRig: CharacterRig | null = null;
  private showcaseYaw = 0.25;
  private showcaseSpinVel = 0;

  private lobbyGroup = new THREE.Group();
  private lobbyRigs = new Map<string, CharacterRig>();

  private matchGroup = new THREE.Group();
  private matchConfig: MatchConfig | null = null;
  private actors: ActorEntity[] = [];
  private actorMap = new Map<string, ActorEntity>();
  private bombs: BombEntity[] = [];
  private weaponPickups: WeaponPickup[] = [];
  private traps: TrapEntity[] = [];
  private coins: CoinEntity[] = [];
  private hockeyBall: { mesh: THREE.Group; x: number; y: number; z: number; vx: number; vy: number; vz: number } | null = null;

  private particles: Particle[] = [];
  private particlePoolGeo = new THREE.SphereGeometry(0.24, 6, 6);
  private shockwaves: Array<{ mesh: THREE.Mesh; life: number; maxLife: number; maxScale: number }> = [];
  private shockwaveGeo = new THREE.RingGeometry(0.65, 1.0, 24);
  private scoredRounds = new Set<number>();
  private championFireworkTimer = 0;

  private input: PlayerInputState = {
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    jump: false,
    punch: false,
    kick: false,
    grab: false,
    throwAction: false,
    dodge: false,
    gadget: false,
    emote: false,
  };
  private keys = new Set<string>();
  private throwHeld = false;
  private throwCharge = 0;
  private touchMoveX = 0;
  private touchMoveZ = 0;

  private camYaw = 0;
  private camPitch = 0.42;
  private camDist = 11.5;
  private shakeAmp = 0;
  private lastDragX = 0;
  private lastDragY = 0;
  private draggingCam = false;

  private matchPhase: 'countdown' | 'playing' | 'ended' = 'countdown';
  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private matchTimeLeft = 90;
  private teamScores: [number, number] = [0, 0];
  private controlOwner: string | null = null;
  private controlTeam = -1;
  private controlScoreAccum = 0;
  private tagTimer = 14;
  private tagPassCd = 0;
  private bombSpawnTimer = 2.0;
  private weaponSpawnTimer = 5.0;
  private coinSpawnTimer = 2.5;
  private netSyncTimer = 0;
  private inputSeq = 0;
  private hudTimer = 0;
  private feed: MatchEventNotice[] = [];
  private elapsed = 0;
  private lastFrameTs = 0;
  private fps = 60;
  private frameId = 0;
  private disposed = false;
  private unsubMp: (() => void) | null = null;

  private onHud?: (snapshot: MatchHudSnapshot) => void;
  private onMatchEnd?: (result: MatchResultPayload) => void;

  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseUp: () => void;
  private boundContextMenu: (e: MouseEvent) => void;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialLoadout: PlayerLoadout,
    playerName: string,
    callbacks: {
      onHud: (snapshot: MatchHudSnapshot) => void;
      onMatchEnd: (result: MatchResultPayload) => void;
    }
  ) {
    this.container = container;
    this.settings = initialSettings;
    this.loadout = initialLoadout;
    this.playerName = playerName;
    this.onHud = callbacks.onHud;
    this.onMatchEnd = callbacks.onMatchEnd;

    this.isSoftwareGl = detectSoftwareWebGL();
    const gfx = GRAPHICS_CONFIGS[initialSettings.graphics];

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && gfx.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, gfx.pixelRatioCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && gfx.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    setMaxTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c4a6e');
    this.scene.fog = new THREE.Fog('#0c4a6e', 34, 115);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      52,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      200
    );
    this.camera.position.set(0, 7, 13);

    // Warm/cool 3-point lighting rig
    this.hemiLight = new THREE.HemisphereLight('#bae6fd', '#7c2d12', 0.9);
    this.keyLight = new THREE.DirectionalLight('#fff7ed', 1.65);
    this.keyLight.position.set(16, 26, 18);
    this.keyLight.castShadow = !this.isSoftwareGl && gfx.shadows;
    this.keyLight.shadow.mapSize.set(gfx.shadowMapSize, gfx.shadowMapSize);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 70;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;

    this.rimLight = new THREE.DirectionalLight('#7dd3fc', 0.65);
    this.rimLight.position.set(-18, 12, -16);

    this.scene.add(this.hemiLight, this.keyLight, this.rimLight);
    this.scene.add(this.showcaseGroup, this.lobbyGroup, this.matchGroup);

    // Bind WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    // Listeners
    this.boundResize = () => this.handleResize();
    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundMouseDown = (e) => this.handleMouseDown(e);
    this.boundMouseMove = (e) => this.handleMouseMove(e);
    this.boundMouseUp = () => {
      this.draggingCam = false;
    };
    this.boundContextMenu = (e) => {
      if (this.mode === 'match') e.preventDefault();
    };

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.addEventListener('contextmenu', this.boundContextMenu);

    // Multiplayer callbacks
    this.unsubMp = MultiplayerManager.subscribe({
      onRemoteInput: (pid, input) => {
        const actor = this.actorMap.get(pid);
        if (actor) actor.remoteInput = input;
      },
      onWorldSnapshot: (snap) => {
        if (this.mode === 'match' && this.matchConfig && !this.matchConfig.isHost) {
          this.applyNetworkSnapshot(snap);
        }
      },
      onGameEvent: (eventName, payload) => {
        this.handleRemoteGameEvent(eventName, payload);
      },
      onEmote: (pid) => {
        const a = this.actorMap.get(pid);
        if (a) {
          a.animState = 'emote';
          a.animTimer = 1.6;
        }
      },
    });

    this.enterMenu(initialLoadout, 'volcano');
    this.lastFrameTs = performance.now();
    this.loop();
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  updateSettings(settings: GameSettings) {
    this.settings = settings;
    const gfx = GRAPHICS_CONFIGS[settings.graphics];
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, gfx.pixelRatioCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && gfx.shadows;
    this.keyLight.castShadow = !this.isSoftwareGl && gfx.shadows;
    this.keyLight.shadow.mapSize.set(gfx.shadowMapSize, gfx.shadowMapSize);
  }

  private clearArena() {
    if (this.arena) {
      this.scene.remove(this.arena.group);
      this.arena = null;
    }
  }

  private setArena(arenaId: ArenaId, modeId: MatchConfig['modeId']) {
    this.clearArena();
    const def = ARENA_MAP[arenaId] || ARENA_MAP.volcano;
    this.arena = buildArena(arenaId, modeId);
    this.scene.add(this.arena.group);
    this.scene.background = new THREE.Color(def.fogColor);
    this.scene.fog = new THREE.Fog(def.fogColor, 38, 128);

    // Vibrant per-arena warm/cool 3-point lighting mood
    const moods: Record<ArenaId, { sky: string; ground: string; hemi: number; key: string; keyI: number; rim: string; rimI: number; exp: number }> = {
      volcano: { sky: '#fed7aa', ground: '#9a3412', hemi: 0.92, key: '#ffedd5', keyI: 1.85, rim: '#fb923c', rimI: 0.95, exp: 1.15 },
      sky_islands: { sky: '#bae6fd', ground: '#4d7c0f', hemi: 1.08, key: '#fef9c3', keyI: 1.78, rim: '#7dd3fc', rimI: 0.78, exp: 1.16 },
      toy_factory: { sky: '#fef3c7', ground: '#475569', hemi: 1.05, key: '#ffffff', keyI: 1.82, rim: '#38bdf8', rimI: 0.82, exp: 1.14 },
      pirate_ship: { sky: '#bae6fd', ground: '#0369a1', hemi: 1.06, key: '#fef08a', keyI: 1.85, rim: '#7dd3fc', rimI: 0.8, exp: 1.16 },
      ice_kingdom: { sky: '#e0f2fe', ground: '#0284c7', hemi: 1.12, key: '#f0f9ff', keyI: 1.78, rim: '#a855f7', rimI: 0.85, exp: 1.12 },
      candy_land: { sky: '#fce7f3', ground: '#be185d', hemi: 1.14, key: '#fff7ed', keyI: 1.78, rim: '#67e8f9', rimI: 0.88, exp: 1.15 },
      space_station: { sky: '#6366f1', ground: '#0f172a', hemi: 0.95, key: '#e0f2fe', keyI: 1.9, rim: '#22d3ee', rimI: 1.05, exp: 1.18 },
      desert_temple: { sky: '#fde68a', ground: '#92400e', hemi: 1.02, key: '#fef3c7', keyI: 1.88, rim: '#38bdf8', rimI: 0.72, exp: 1.14 },
    };
    const m = moods[arenaId] || moods.sky_islands;
    this.hemiLight.color.set(m.sky);
    this.hemiLight.groundColor.set(m.ground);
    this.hemiLight.intensity = m.hemi;
    this.keyLight.color.set(m.key);
    this.keyLight.intensity = m.keyI;
    this.rimLight.color.set(m.rim);
    this.rimLight.intensity = m.rimI;
    this.renderer.toneMappingExposure = m.exp;
  }

  private clearGroup(group: THREE.Group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  enterMenu(loadout: PlayerLoadout, arenaId: ArenaId = 'sky_islands') {
    this.mode = 'menu';
    this.loadout = loadout;
    this.clearGroup(this.lobbyGroup);
    this.clearGroup(this.matchGroup);
    this.clearGroup(this.showcaseGroup);
    this.clearMatchEntities();
    this.setArena(arenaId, 'bomb_survival');

    this.showcaseRig = buildCharacter(loadout, { showName: false, isHost: false });
    this.showcaseRig.root.position.set(0, 0, 0);
    this.showcaseRig.root.scale.setScalar(1.38);
    this.showcaseGroup.add(this.showcaseRig.root);
  }

  enterCharacterShowcase(loadout: PlayerLoadout) {
    this.mode = 'character';
    this.loadout = loadout;
    this.clearGroup(this.lobbyGroup);
    this.clearGroup(this.matchGroup);
    this.clearGroup(this.showcaseGroup);
    this.clearMatchEntities();
    this.setArena('candy_land', 'bomb_survival');

    // Pedestal under character
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.2, 0.5, 24),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.45 })
    );
    ped.position.y = 0.25;
    ped.receiveShadow = true;
    const pedTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.08, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    pedTrim.rotation.x = Math.PI / 2;
    pedTrim.position.y = 0.48;
    this.showcaseGroup.add(ped, pedTrim);

    this.showcaseRig = buildCharacter(loadout, { showName: false });
    this.showcaseRig.root.position.set(0, 0.5, 0);
    this.showcaseRig.root.scale.setScalar(1.65);
    this.showcaseGroup.add(this.showcaseRig.root);
  }

  enterChampionShowcase(loadout: PlayerLoadout) {
    this.mode = 'champion';
    this.loadout = loadout;
    this.championFireworkTimer = 0.2;
    this.clearGroup(this.lobbyGroup);
    this.clearGroup(this.matchGroup);
    this.clearGroup(this.showcaseGroup);
    this.clearMatchEntities();
    this.setArena('sky_islands', 'king_of_bomb');

    // Tall golden trophy podium
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.0, 0.65, 28),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.45 })
    );
    base.position.y = 0.32;
    base.receiveShadow = true;

    const topTier = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.2, 0.85, 28),
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.22, metalness: 0.72 })
    );
    topTier.position.y = 1.05;
    topTier.receiveShadow = true;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.09, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.48;

    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.72, 0.08, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.64;

    this.showcaseGroup.add(base, topTier, ring, baseRing);

    this.showcaseRig = buildCharacter(loadout, { showName: false, isHost: true });
    this.showcaseRig.root.position.set(0, 1.48, 0);
    this.showcaseRig.root.scale.setScalar(1.72);
    this.showcaseRig.crownMesh.visible = true;
    this.showcaseGroup.add(this.showcaseRig.root);

    this.spawnBurst(0, 4.2, 0, '#facc15', 22, 8);
    this.spawnShockwave(0, 1.52, 0, '#facc15', 5.5);
  }

  updateShowcaseLoadout(loadout: PlayerLoadout, triggerPose = false) {
    this.loadout = loadout;
    if (this.mode !== 'character' && this.mode !== 'menu') return;
    if (this.showcaseRig) {
      this.showcaseGroup.remove(this.showcaseRig.root);
    }
    this.showcaseRig = buildCharacter(loadout, { showName: false });
    this.showcaseRig.root.position.set(0, this.mode === 'character' ? 0.5 : 0, 0);
    this.showcaseRig.root.scale.setScalar(this.mode === 'character' ? 1.65 : 1.38);
    this.showcaseGroup.add(this.showcaseRig.root);
    if (triggerPose) {
      this.spawnBurst(0, 1.5, 0, '#facc15', 14, 5);
    }
  }

  rotateShowcase(deltaX: number) {
    this.showcaseYaw += deltaX * 0.01;
    this.showcaseSpinVel = deltaX * 0.008;
  }

  updateLobby(room: RoomState) {
    this.mode = 'lobby';
    this.clearGroup(this.showcaseGroup);
    this.clearGroup(this.matchGroup);
    this.clearMatchEntities();
    this.setArena(room.settings.arenaId, room.settings.modeId);
    this.clearGroup(this.lobbyGroup);
    this.lobbyRigs.clear();

    const count = room.players.length;
    const arcRadius = count <= 2 ? 2.6 : 4.2;
    room.players.forEach((p, i) => {
      const rig = buildCharacter(p.loadout, {
        name: p.name,
        isHost: p.isHost,
        showName: true,
        showReadyRing: p.ready,
      });
      const angle = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * Math.min(Math.PI * 0.9, count * 0.45);
      rig.root.position.set(Math.sin(angle) * arcRadius, 0, Math.cos(angle) * arcRadius * 0.25 - 1.5);
      rig.root.rotation.y = -angle * 0.45;
      rig.root.scale.setScalar(1.18);
      this.lobbyGroup.add(rig.root);
      this.lobbyRigs.set(p.id, rig);
    });
  }

  startMatch(config: MatchConfig, localLoadout: PlayerLoadout, localName: string) {
    this.mode = 'match';
    this.matchConfig = config;
    this.loadout = localLoadout;
    this.playerName = localName;
    this.clearGroup(this.showcaseGroup);
    this.clearGroup(this.lobbyGroup);
    this.clearGroup(this.matchGroup);
    this.clearMatchEntities();
    if (!config.isPlaylist || config.playlistRound <= 1) {
      this.scoredRounds.clear();
    }
    this.setArena(config.arenaId, config.modeId);

    this.matchPhase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownInt = 4;
    this.matchTimeLeft = config.durationSec;
    this.teamScores = [0, 0];
    this.controlOwner = null;
    this.controlTeam = -1;
    this.tagTimer = config.modeId === 'hot_potato' ? 11 : 14;
    this.tagPassCd = 0;
    this.bombSpawnTimer = 1.6;
    this.weaponSpawnTimer = 3.5;
    this.coinSpawnTimer = 1.0;
    this.feed = [];
    this.camYaw = 0;
    this.camPitch = 0.44;
    this.throwCharge = 0;
    this.throwHeld = false;

    const participants: Array<{ id: string; name: string; team: number; isLocal: boolean; isBot: boolean; loadout: PlayerLoadout }> = [];

    if (config.source === 'lan' && config.room) {
      config.room.players.forEach((p, idx) => {
        participants.push({
          id: p.id,
          name: p.name,
          team: idx % 2,
          isLocal: p.id === config.localPlayerId,
          isBot: false,
          loadout: p.loadout,
        });
      });
    } else {
      participants.push({
        id: config.localPlayerId,
        name: localName,
        team: 0,
        isLocal: true,
        isBot: false,
        loadout: localLoadout,
      });
      const botNames = ['Bloop', 'Sparky', 'Chunk', 'Ziggy', 'Mochi', 'Fizz', 'Bonko'];
      const botGadgets: GadgetType[] = ['shield', 'speed_boots', 'banana_trap', 'spring_trap', 'smoke_bomb', 'decoy'];
      const totalBots = Math.max(1, Math.min(7, config.botCount));
      for (let i = 0; i < totalBots; i++) {
        const ch = CHARACTERS[(i + 1) % CHARACTERS.length];
        participants.push({
          id: `bot_${i}`,
          name: `${botNames[i % botNames.length]} (Bot)`,
          team: (i + 1) % 2,
          isLocal: false,
          isBot: true,
          loadout: {
            characterId: ch.id,
            skinColor: ch.defaultColor,
            hatId: i % 3 === 0 ? 'hat_cap' : i % 3 === 1 ? 'hat_propeller' : 'none',
            faceId: i % 2 === 0 ? 'face_shades' : 'face_none',
            costumeId: 'default',
            poseId: 'wave',
            emoteId: 'cheer',
            gadgetId: botGadgets[i % botGadgets.length],
          },
        });
      }
    }

    const rSpawn = (this.arena?.radius || 13) * 0.58;
    participants.forEach((p, i) => {
      const a = (i / Math.max(1, participants.length)) * Math.PI * 2;
      const sx = config.modeId === 'bomb_hockey'
        ? (p.team === 0 ? -rSpawn * 0.72 : rSpawn * 0.72)
        : Math.cos(a) * rSpawn;
      const sz = config.modeId === 'bomb_hockey'
        ? ((i % 4) - 1.5) * 2.5
        : Math.sin(a) * rSpawn;
      this.spawnActor(p, sx, 0.2, sz, Math.atan2(-sx, -sz));
    });

    // Mode-specific initial setup
    if (config.modeId === 'bomb_tag' || config.modeId === 'hot_potato') {
      this.assignRandomTagBomb();
    } else if (config.modeId === 'bomb_hockey') {
      const mesh = buildHockeyBallMesh();
      mesh.position.set(0, 1.1, 0);
      this.matchGroup.add(mesh);
      this.hockeyBall = { mesh, x: 0, y: 1.1, z: 0, vx: 0, vy: 0, vz: 0 };
    } else if (config.modeId === 'treasure_chaos') {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rad = 3.5 + (i % 2) * 5.2;
        this.spawnCoin(Math.cos(a) * rad, 1.1, Math.sin(a) * rad);
      }
    }

    // Spawn initial pickups for instant action
    this.spawnRandomBomb();
    this.spawnRandomWeapon();
    this.pushFeed(`${MODE_MAP[config.modeId].name} on ${ARENA_MAP[config.arenaId].name}`, MODE_MAP[config.modeId].accent);
    this.emitHud();
  }

  private spawnActor(
    p: { id: string; name: string; team: number; isLocal: boolean; isBot: boolean; loadout: PlayerLoadout; isDecoy?: boolean; decoyLife?: number },
    x: number,
    y: number,
    z: number,
    yaw: number
  ): ActorEntity {
    const isTeam = this.matchConfig ? MODE_MAP[this.matchConfig.modeId].isTeam : false;
    const badgeLoadout = isTeam
      ? { ...p.loadout, skinColor: p.team === 0 ? '#ef4444' : '#3b82f6' }
      : p.loadout;
    const rig = buildCharacter(badgeLoadout, {
      name: p.isLocal ? `${p.name} (YOU)` : p.name,
      isHost: false,
      showName: !p.isDecoy,
    });
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = yaw;
    this.matchGroup.add(rig.root);

    const actor: ActorEntity = {
      id: p.id,
      name: p.name,
      team: p.team,
      isLocal: p.isLocal,
      isBot: p.isBot,
      isDecoy: Boolean(p.isDecoy),
      decoyLife: p.decoyLife,
      loadout: p.loadout,
      rig,
      x, y, z,
      vx: 0, vy: 0, vz: 0,
      yaw,
      hp: 100,
      maxHp: 100,
      alive: true,
      respawnTimer: 0,
      score: 0,
      coins: 0,
      kos: 0,
      goals: 0,
      bombsThrown: 0,
      damageDealt: 0,
      grounded: true,
      coyoteTimer: 0.12,
      animState: 'idle',
      animTimer: 0,
      punchCd: 0,
      kickCd: 0,
      dodgeCd: 0,
      dodgeTimer: 0,
      grabCd: 0,
      hazardHitCd: 0,
      ragdollTimer: 0,
      frozenTimer: 0,
      shieldActive: false,
      speedBoostTimer: 0,
      gadgetCd: 0,
      hasTagBomb: false,
      heldBombType: null,
      heldWeaponType: null,
      heldWeaponUses: 0,
      heldPlayerId: null,
      heldMesh: null,
      carriedById: null,
      lastHitBy: null,
      lastHitAt: 0,
      color: badgeLoadout.skinColor,
      botThinkTimer: Math.random() * 0.4,
      botGoalX: 0,
      botGoalZ: 0,
    };
    this.actors.push(actor);
    this.actorMap.set(actor.id, actor);
    return actor;
  }

  private clearMatchEntities() {
    this.actors = [];
    this.actorMap.clear();
    this.bombs = [];
    this.weaponPickups = [];
    this.traps = [];
    this.coins = [];
    this.hockeyBall = null;
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles = [];
    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves = [];
  }

  private pushFeed(text: string, accent = '#facc15') {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.feed = [{ id, text, accent }, ...this.feed.slice(0, 3)];
  }

  // ---- INPUT CONTROLS ----
  setTouchMove(x: number, z: number) {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveZ = Math.max(-1, Math.min(1, z));
  }

  rotateCameraBy(dx: number, dy: number) {
    const sens = this.settings.cameraSensitivity * 0.0065;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * 0.7, 0.22, 0.92);
  }

  triggerAction(action: 'jump' | 'punch' | 'kick' | 'grab' | 'throw' | 'dodge' | 'gadget' | 'emote') {
    AudioManager.unlock();
    if (action === 'jump') this.input.jump = true;
    else if (action === 'punch') this.input.punch = true;
    else if (action === 'kick') this.input.kick = true;
    else if (action === 'grab') this.input.grab = true;
    else if (action === 'throw') this.input.throwAction = true;
    else if (action === 'dodge') this.input.dodge = true;
    else if (action === 'gadget') this.input.gadget = true;
    else if (action === 'emote') {
      this.input.emote = true;
      if (this.matchConfig?.source === 'lan') {
        MultiplayerManager.sendEmote(this.loadout.emoteId);
      }
    }
  }

  setThrowHeld(held: boolean) {
    if (held) {
      this.throwHeld = true;
    } else if (this.throwHeld) {
      this.throwHeld = false;
      this.input.throwAction = true;
    }
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (this.mode !== 'match') return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (!e.repeat) {
      AudioManager.unlock();
      if (code === 'Space') this.input.jump = true;
      if (code === 'KeyJ') this.input.punch = true;
      if (code === 'KeyK') this.input.kick = true;
      if (code === 'KeyE') this.input.grab = true;
      if (code === 'KeyQ') this.throwHeld = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.dodge = true;
      if (code === 'KeyF') this.input.gadget = true;
      if (code === 'KeyG') this.triggerAction('emote');
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    if (e.code === 'KeyQ' && this.throwHeld) {
      this.throwHeld = false;
      this.input.throwAction = true;
    }
  }

  private handleMouseDown(e: MouseEvent) {
    if (this.mode !== 'match') return;
    AudioManager.unlock();
    if (e.button === 0) {
      this.input.punch = true;
    } else if (e.button === 2) {
      this.draggingCam = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  private handleMouseMove(e: MouseEvent) {
    if (!this.draggingCam || this.mode !== 'match') return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.rotateCameraBy(dx, dy);
  }

  private gatherLocalInput(): PlayerInputState {
    let mx = this.touchMoveX * this.settings.controlSensitivity;
    let mz = this.touchMoveZ * this.settings.controlSensitivity;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    const mag = Math.hypot(mx, mz);
    if (mag > 1) {
      mx /= mag;
      mz /= mag;
    }

    const out: PlayerInputState = {
      moveX: mx,
      moveZ: mz,
      cameraYaw: this.camYaw,
      jump: this.input.jump,
      punch: this.input.punch,
      kick: this.input.kick,
      grab: this.input.grab,
      throwAction: this.input.throwAction,
      dodge: this.input.dodge,
      gadget: this.input.gadget,
      emote: this.input.emote,
    };

    // Reset one-shot triggers
    this.input.jump = false;
    this.input.punch = false;
    this.input.kick = false;
    this.input.grab = false;
    this.input.throwAction = false;
    this.input.dodge = false;
    this.input.gadget = false;
    this.input.emote = false;
    return out;
  }

  // ---- SPAWNERS ----
  private spawnRandomBomb(atX?: number, atZ?: number, forcedType?: BombType) {
    if (this.bombs.length >= 10) return;
    const r = (this.arena?.radius || 13) * 0.72;
    const a = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * r;
    const x = atX ?? Math.cos(a) * dist;
    const z = atZ ?? Math.sin(a) * dist;
    const type: BombType = forcedType || BOMBS[Math.floor(Math.random() * BOMBS.length)].type;
    const def = BOMB_MAP[type];
    const mesh = buildBombMesh(type);
    mesh.position.set(x, 6.5, z);
    this.matchGroup.add(mesh);

    this.bombs.push({
      id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      mesh,
      x, y: 6.5, z,
      vx: 0, vy: 0, vz: 0,
      fuse: def.fuseSec + 1.2,
      ownerId: null,
      carried: false,
      isFake: false,
      stickyTargetId: null,
      tickAccum: 0,
    });
  }

  private spawnRandomWeapon() {
    if (this.weaponPickups.length >= 4) return;
    const r = (this.arena?.radius || 13) * 0.68;
    const a = Math.random() * Math.PI * 2;
    const dist = 2.5 + Math.random() * (r - 2.5);
    const type: WeaponType = WEAPONS[Math.floor(Math.random() * WEAPONS.length)].type;
    const mesh = buildWeaponMesh(type);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    mesh.position.set(x, 0.85, z);
    this.matchGroup.add(mesh);
    this.weaponPickups.push({
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      mesh,
      x, y: 0.85, z,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnCoin(x: number, y: number, z: number, vx = 0, vy = 0, vz = 0) {
    if (this.coins.length >= 22) return;
    const mesh = buildCoinMesh();
    mesh.position.set(x, y, z);
    this.matchGroup.add(mesh);
    this.coins.push({
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      mesh, x, y, z, vx, vy, vz,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private assignRandomTagBomb() {
    const alive = this.actors.filter((a) => a.alive && !a.isDecoy);
    if (alive.length === 0) return;
    for (const a of this.actors) a.hasTagBomb = false;
    const target = alive[Math.floor(Math.random() * alive.length)];
    target.hasTagBomb = true;
    this.tagTimer = this.matchConfig?.modeId === 'hot_potato'
      ? Math.max(5.5, 11 - (this.actors.length - alive.length) * 1.1)
      : 14;
    this.pushFeed(`${target.name} has the ticking bomb!`, '#ef4444');
  }

  // ---- MAIN LOOP ----
  private loop = () => {
    if (this.disposed) return;
    const now = performance.now();
    const minFrameMs = this.settings.fpsCap === 30 ? 31 : 0;

    if (!this.isSoftwareGl && minFrameMs > 0 && now - this.lastFrameTs < minFrameMs) {
      this.frameId = requestAnimationFrame(this.loop);
      return;
    }

    const rawDt = (now - this.lastFrameTs) / 1000;
    this.lastFrameTs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsed += dt;
    this.fps = THREE.MathUtils.lerp(this.fps, 1 / Math.max(0.008, rawDt), 0.1);

    this.updateScene(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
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

  private updateScene(dt: number) {
    if (this.arena) {
      this.arena.update(this.elapsed, dt);
    }

    if (this.mode === 'menu') {
      if (this.showcaseRig) {
        animateCharacterRig(this.showcaseRig, 0, true, 'pose_wave', this.elapsed);
        this.showcaseRig.root.rotation.y = Math.sin(this.elapsed * 0.4) * 0.35 + 0.35;
      }
      const ang = this.elapsed * 0.16;
      this.camera.position.set(Math.sin(ang) * 9.5 + 2.5, 4.4, Math.cos(ang) * 9.5 + 2.0);
      this.camera.lookAt(-1.2, 1.8, 0);
      this.updateParticles(dt);
      return;
    }

    if (this.mode === 'character') {
      this.showcaseYaw += this.showcaseSpinVel;
      this.showcaseSpinVel *= 0.9;
      if (this.showcaseRig) {
        this.showcaseRig.root.rotation.y = this.showcaseYaw;
        const pose = this.loadout.poseId === 'flex' ? 'pose_flex' : this.loadout.poseId === 'wave' ? 'pose_wave' : 'emote';
        animateCharacterRig(this.showcaseRig, 0, true, this.loadout.poseId === 'spin' ? 'idle' : pose, this.elapsed);
        if (this.loadout.poseId === 'spin') {
          this.showcaseRig.root.rotation.y += this.elapsed * 2.2;
        }
      }
      this.camera.position.set(1.6, 3.0, 6.2);
      this.camera.lookAt(0.55, 1.95, 0);
      this.updateParticles(dt);
      return;
    }

    if (this.mode === 'champion') {
      if (this.showcaseRig) {
        animateCharacterRig(this.showcaseRig, 0, true, 'victory', this.elapsed);
        this.showcaseRig.root.rotation.y = Math.sin(this.elapsed * 0.7) * 0.45;
        if (this.showcaseRig.crownMesh.visible) {
          this.showcaseRig.crownMesh.position.y = 2.3 + Math.sin(this.elapsed * 4.2) * 0.08;
          this.showcaseRig.crownMesh.rotation.y += dt * 1.8;
        }
      }
      this.championFireworkTimer -= dt;
      if (this.championFireworkTimer <= 0) {
        this.championFireworkTimer = 1.1 + Math.random() * 0.7;
        const colors = ['#facc15', '#ec4899', '#38bdf8', '#22c55e', '#fb923c'];
        const col = colors[Math.floor(Math.random() * colors.length)];
        const fx = (Math.random() - 0.5) * 9;
        const fy = 4.2 + Math.random() * 2.8;
        const fz = -2 - Math.random() * 5;
        this.spawnBurst(fx, fy, fz, col, 18, 7.5);
        if (Math.random() < 0.6) {
          this.spawnShockwave(0, 1.52, 0, col, 5.2);
        }
      }
      const ang = Math.sin(this.elapsed * 0.35) * 0.38;
      this.camera.position.set(Math.sin(ang) * 7.8 + 1.8, 3.85, Math.cos(ang) * 7.8);
      this.camera.lookAt(1.15, 2.75, 0);
      this.updateParticles(dt);
      return;
    }

    if (this.mode === 'lobby') {
      this.lobbyRigs.forEach((rig) => {
        animateCharacterRig(rig, 0, true, 'idle', this.elapsed);
        if (rig.crownMesh.visible) {
          rig.crownMesh.position.y = 2.25 + Math.sin(this.elapsed * 3.5) * 0.08;
          rig.crownMesh.rotation.y += dt * 1.2;
        }
      });
      this.camera.position.set(Math.sin(this.elapsed * 0.25) * 1.8, 4.6, 10.2);
      this.camera.lookAt(0, 1.4, -1.2);
      return;
    }

    // ---- MATCH UPDATE ----
    const localInput = this.gatherLocalInput();
    if (this.throwHeld) {
      this.throwCharge = Math.min(1, this.throwCharge + dt * 1.35);
    }

    const isLanClient = this.matchConfig?.source === 'lan' && !this.matchConfig.isHost;
    if (isLanClient) {
      this.inputSeq++;
      MultiplayerManager.sendInput(localInput, this.inputSeq);
      this.updateMatchCamera(dt);
      this.updateParticles(dt);
      this.hudTimer += dt;
      if (this.hudTimer >= 0.08) {
        this.hudTimer = 0;
        this.emitHud();
      }
      return;
    }

    this.stepMatchSimulation(dt, localInput);
    this.updateMatchCamera(dt);
    this.updateParticles(dt);

    if (this.matchConfig?.source === 'lan' && this.matchConfig.isHost) {
      this.netSyncTimer += dt;
      if (this.netSyncTimer >= 0.065) {
        this.netSyncTimer = 0;
        MultiplayerManager.sendWorldSnapshot(this.buildWorldSnapshot());
      }
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private stepMatchSimulation(dt: number, localInput: PlayerInputState) {
    if (!this.matchConfig || !this.arena) return;
    const modeDef = MODE_MAP[this.matchConfig.modeId];

    if (this.matchPhase === 'countdown') {
      this.countdownTimer -= dt;
      const ci = Math.ceil(this.countdownTimer);
      if (ci < this.lastCountdownInt && ci >= 1) {
        this.lastCountdownInt = ci;
        AudioManager.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.matchPhase = 'playing';
        AudioManager.playCountdown(true);
        this.pushFeed('BONK! FIGHT!', '#facc15');
      }
      this.actors.forEach((a) => {
        a.rig.root.position.set(a.x, a.y, a.z);
        a.rig.root.rotation.y = a.yaw;
        animateCharacterRig(a.rig, 0, true, 'idle', this.elapsed);
      });
      return;
    }

    if (this.matchPhase === 'ended') return;

    this.matchTimeLeft = Math.max(0, this.matchTimeLeft - dt);
    this.tagPassCd = Math.max(0, this.tagPassCd - dt);

    // Spawners
    this.bombSpawnTimer -= dt;
    const bombInterval =
      this.matchConfig.modeId === 'bomb_survival' ? 2.4 :
      this.matchConfig.modeId === 'bomb_tag' || this.matchConfig.modeId === 'hot_potato' ? 999 :
      4.4;
    if (this.bombSpawnTimer <= 0) {
      this.bombSpawnTimer = bombInterval;
      this.spawnRandomBomb();
    }

    this.weaponSpawnTimer -= dt;
    if (this.weaponSpawnTimer <= 0) {
      this.weaponSpawnTimer = 8.5;
      this.spawnRandomWeapon();
    }

    if (this.matchConfig.modeId === 'treasure_chaos') {
      this.coinSpawnTimer -= dt;
      if (this.coinSpawnTimer <= 0) {
        this.coinSpawnTimer = 2.6;
        const r = (this.arena.radius - 2.2) * Math.sqrt(Math.random());
        const a = Math.random() * Math.PI * 2;
        this.spawnCoin(Math.cos(a) * r, 1.3, Math.sin(a) * r);
      }
    }

    // Update actors
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      if (a.isDecoy && a.decoyLife !== undefined) {
        a.decoyLife -= dt;
        if (a.decoyLife <= 0) {
          this.spawnBurst(a.x, a.y + 1, a.z, '#a855f7', 10, 4);
          this.matchGroup.remove(a.rig.root);
          this.actorMap.delete(a.id);
          this.actors.splice(i, 1);
          continue;
        }
      }
      if (!a.alive) {
        if (modeDef.hasRespawn) {
          a.respawnTimer -= dt;
          if (a.respawnTimer <= 0) {
            this.respawnActor(a);
          }
        }
        continue;
      }

      if (a.carriedById) {
        const carrier = this.actorMap.get(a.carriedById);
        if (!carrier || !carrier.alive) {
          a.carriedById = null;
        } else {
          a.x = carrier.x;
          a.y = carrier.y + 2.15;
          a.z = carrier.z;
          a.vx = 0;
          a.vy = 0;
          a.vz = 0;
          a.rig.root.position.set(a.x, a.y, a.z);
          animateCharacterRig(a.rig, 0, false, 'ragdoll', this.elapsed);
          continue;
        }
      }

      const actorInput = a.isLocal
        ? localInput
        : a.isBot
          ? this.computeBotInput(a, dt)
          : a.isDecoy
            ? { moveX: 0, moveZ: 0, cameraYaw: 0, jump: false, punch: false, kick: false, grab: false, throwAction: false, dodge: false, gadget: false, emote: false }
            : (a.remoteInput || { moveX: 0, moveZ: 0, cameraYaw: 0, jump: false, punch: false, kick: false, grab: false, throwAction: false, dodge: false, gadget: false, emote: false });

      this.updateActor(a, actorInput, dt);
      // Clear remote one-shot actions after processing
      if (!a.isLocal && !a.isBot && a.remoteInput) {
        a.remoteInput.jump = false;
        a.remoteInput.punch = false;
        a.remoteInput.kick = false;
        a.remoteInput.grab = false;
        a.remoteInput.throwAction = false;
        a.remoteInput.dodge = false;
        a.remoteInput.gadget = false;
        a.remoteInput.emote = false;
      }
    }

    // Update bombs, weapons, traps, coins, hockey ball
    this.updateBombs(dt);
    this.updateWeaponsAndCoins(dt);
    this.updateTraps(dt);
    this.updateHockeyBall(dt);
    this.updateModeObjectives(dt);

    // Exact every-frame hazard collisions against actors
    if (this.arena) {
      const actorRadius = 0.52;
      const actorHeight = 1.8;
      for (const h of this.arena.hazards) {
        for (const a of this.actors) {
          if (!a.alive || a.carriedById) continue;

          if (h.kind === 'sweeper') {
            const minY = h.hitMinY ?? 0.15;
            const maxY = h.hitMaxY ?? 1.55;
            if (a.y + actorHeight < minY || a.y > maxY) continue;

            const sx = h.segStartX ?? 0;
            const sz = h.segStartZ ?? 0;
            const ex = h.segEndX ?? h.hitX;
            const ez = h.segEndZ ?? h.hitZ;
            const segX = ex - sx;
            const segZ = ez - sz;
            const segLenSq = segX * segX + segZ * segZ;
            const t = segLenSq > 0.0001
              ? Math.max(0, Math.min(1, ((a.x - sx) * segX + (a.z - sz) * segZ) / segLenSq))
              : 0;
            const closestX = sx + segX * t;
            const closestZ = sz + segZ * t;
            const dx = a.x - closestX;
            const dz = a.z - closestZ;
            const dist = Math.hypot(dx, dz);
            const hitDist = (h.armRadius ?? h.hitR) + actorRadius;
            if (dist < hitDist) {
              // Normal pointing away from the bar
              const nx = dist > 0.001 ? dx / dist : -segZ / Math.max(0.001, Math.sqrt(segLenSq));
              const nz = dist > 0.001 ? dz / dist : segX / Math.max(0.001, Math.sqrt(segLenSq));
              // Push actor cleanly outside the bar immediately so they cannot ghost through
              const push = hitDist - dist + 0.04;
              a.x += nx * push;
              a.z += nz * push;
              a.rig.root.position.set(a.x, a.y, a.z);

              if (a.hazardHitCd <= 0) {
                a.hazardHitCd = 0.36;
                // Tangent swing direction at contact point for realistic sweeping launch
                const barLen = Math.max(0.001, Math.sqrt(segLenSq));
                const armDirX = segX / barLen;
                const armDirZ = segZ / barLen;
                const spinSign = h.speed >= 0 ? 1 : -1;
                const tangX = armDirZ * spinSign;
                const tangZ = -armDirX * spinSign;
                const outX = nx * 9.5 + tangX * 13.5;
                const outZ = nz * 9.5 + tangZ * 13.5;
                this.applyHit(a, outX, 7.6, outZ, 16, null);
              }
            }
          } else if (h.kind === 'wall') {
            const wallH = h.hitHeight ?? 2.25;
            if (a.y >= wallH - 0.12) continue;

            const halfW = h.halfW ?? 1.7;
            const halfD = h.halfD ?? 0.725;
            const relX = a.x - h.hitX;
            const relZ = a.z - h.hitZ;
            const overlapX = halfW + actorRadius - Math.abs(relX);
            const overlapZ = halfD + actorRadius - Math.abs(relZ);
            if (overlapX > 0 && overlapZ > 0) {
              let nx = 0;
              let nz = 0;
              if (overlapX < overlapZ) {
                nx = relX >= 0 ? 1 : -1;
                a.x += nx * (overlapX + 0.04);
              } else {
                nz = relZ >= 0 ? 1 : -1;
                a.z += nz * (overlapZ + 0.04);
              }
              a.rig.root.position.set(a.x, a.y, a.z);

              const wallVx = h.hitVx ?? 0;
              const movingIntoPlayer = nx !== 0 && Math.sign(wallVx) === nx && Math.abs(wallVx) > 1.2;
              if (a.hazardHitCd <= 0 && (movingIntoPlayer || overlapX < 0.35 || overlapZ < 0.35)) {
                a.hazardHitCd = 0.38;
                const kx = nx !== 0 ? nx * Math.max(12, Math.abs(wallVx) * 1.45) : (a.x - h.hitX) * 2.5;
                const kz = nz !== 0 ? nz * 11 : 0;
                this.applyHit(a, kx, 6.2, kz, 14, null);
              } else if (nx !== 0) {
                a.vx = nx * Math.max(Math.abs(a.vx) * 0.4, Math.abs(wallVx) * 0.85);
              } else {
                a.vz = nz * Math.max(Math.abs(a.vz) * 0.4, 2.5);
              }
            }
          } else {
            // Pendulum wrecking ball / spherical hazards
            const dist = Math.hypot(a.x - h.hitX, a.z - h.hitZ);
            const hitDist = h.hitR + actorRadius;
            if (dist < hitDist && a.y + actorHeight > h.hitY - h.hitR && a.y < h.hitY + h.hitR + 0.2) {
              const dx = a.x - h.hitX;
              const dz = a.z - h.hitZ;
              const len = Math.max(0.001, Math.hypot(dx, dz));
              const nx = dist > 0.001 ? dx / len : 0;
              const nz = dist > 0.001 ? dz / len : (h.hitVz && h.hitVz >= 0 ? 1 : -1);
              const push = hitDist - dist + 0.05;
              a.x += nx * push;
              a.z += nz * push;
              a.rig.root.position.set(a.x, a.y, a.z);

              if (a.hazardHitCd <= 0) {
                a.hazardHitCd = 0.38;
                const swingBoost = Math.max(-14, Math.min(14, (h.hitVz ?? 0) * 1.2));
                this.applyHit(a, nx * 13.5, 8.2, nz * 10.5 + swingBoost, 18, null);
              }
            }
          }
        }
      }
    }

    // Check win conditions
    const realActors = this.actors.filter((a) => !a.isDecoy);
    const aliveReal = realActors.filter((a) => a.alive);
    if (!modeDef.hasRespawn && realActors.length >= 2 && aliveReal.length <= 1) {
      this.finishMatch();
    } else if (this.matchTimeLeft <= 0) {
      this.finishMatch();
    }
  }

  private respawnActor(a: ActorEntity) {
    const r = (this.arena?.radius || 13) * 0.55;
    const ang = Math.random() * Math.PI * 2;
    a.x = this.matchConfig?.modeId === 'bomb_hockey' ? (a.team === 0 ? -r * 0.8 : r * 0.8) : Math.cos(ang) * r;
    a.y = 3.2;
    a.z = Math.sin(ang) * r * 0.6;
    a.vx = 0; a.vy = 0; a.vz = 0;
    a.hp = a.maxHp;
    a.alive = true;
    a.ragdollTimer = 0;
    a.frozenTimer = 0;
    a.rig.root.visible = true;
    this.spawnBurst(a.x, a.y + 1, a.z, '#38bdf8', 10, 4);
  }

  private updateActor(a: ActorEntity, inp: PlayerInputState, dt: number) {
    const arena = this.arena!;
    a.punchCd = Math.max(0, a.punchCd - dt);
    a.kickCd = Math.max(0, a.kickCd - dt);
    a.dodgeCd = Math.max(0, a.dodgeCd - dt);
    a.dodgeTimer = Math.max(0, a.dodgeTimer - dt);
    a.grabCd = Math.max(0, a.grabCd - dt);
    a.hazardHitCd = Math.max(0, a.hazardHitCd - dt);
    a.ragdollTimer = Math.max(0, a.ragdollTimer - dt);
    a.frozenTimer = Math.max(0, a.frozenTimer - dt);
    a.speedBoostTimer = Math.max(0, a.speedBoostTimer - dt);
    a.gadgetCd = Math.max(0, a.gadgetCd - dt);
    a.animTimer = Math.max(0, a.animTimer - dt);
    if (a.animTimer <= 0 && a.ragdollTimer <= 0) {
      a.animState = 'idle';
    }

    const canAct = a.ragdollTimer <= 0 && a.frozenTimer <= 0;

    // Movement relative to camera yaw
    if (canAct && (Math.abs(inp.moveX) > 0.04 || Math.abs(inp.moveZ) > 0.04)) {
      const sin = Math.sin(inp.cameraYaw);
      const cos = Math.cos(inp.cameraYaw);
      const dirX = inp.moveX * cos + inp.moveZ * sin;
      const dirZ = -inp.moveX * sin + inp.moveZ * cos;
      const maxSpeed = (a.speedBoostTimer > 0 ? 13.5 : a.dodgeTimer > 0 ? 15.5 : 8.6) * (a.heldPlayerId ? 0.78 : 1);
      const accel = (a.grounded ? 42 : 16) * (arena.friction < 0.5 ? 0.42 : 1);
      a.vx += (dirX * maxSpeed - a.vx) * Math.min(1, accel * dt * 0.25);
      a.vz += (dirZ * maxSpeed - a.vz) * Math.min(1, accel * dt * 0.25);
      const targetYaw = Math.atan2(dirX, dirZ);
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 14);
    } else if (a.grounded) {
      const drag = Math.exp(-dt * (arena.friction < 0.5 ? 1.8 : 9.5));
      a.vx *= drag;
      a.vz *= drag;
    }

    // Arena zones (conveyor, bounce, sticky, wind)
    for (const z of arena.zones) {
      const inside = z.halfW !== undefined && z.halfD !== undefined
        ? Math.abs(a.x - z.x) <= z.halfW + 0.35 && Math.abs(a.z - z.z) <= z.halfD + 0.35
        : Math.hypot(a.x - z.x, a.z - z.z) <= z.radius;
      if (inside && a.y < 1.2) {
        if (z.type === 'conveyor' || z.type === 'wind') {
          a.vx += (z.dirX || 0) * z.strength * dt;
          a.vz += (z.dirZ || 0) * z.strength * dt;
        } else if (z.type === 'bounce' && a.vy <= 1) {
          a.vy = z.strength;
          a.grounded = false;
          AudioManager.playSpring();
          this.spawnBurst(a.x, a.y, a.z, '#22c55e', 8, 4);
        } else if (z.type === 'sticky') {
          a.vx *= 0.86;
          a.vz *= 0.86;
        }
      }
    }

    // Coyote jump
    if (a.grounded) a.coyoteTimer = 0.12;
    else a.coyoteTimer = Math.max(0, a.coyoteTimer - dt);

    if (canAct && inp.jump && a.coyoteTimer > 0) {
      a.vy = arena.gravityScale < 0.8 ? 11.2 : 12.6;
      a.grounded = false;
      a.coyoteTimer = 0;
      if (a.isLocal) AudioManager.playJump();
      this.spawnBurst(a.x, a.y + 0.1, a.z, '#f8fafc', 5, 2.5);
    }

    // Dodge
    if (canAct && inp.dodge && a.dodgeCd <= 0) {
      a.dodgeCd = 1.6;
      a.dodgeTimer = 0.24;
      const fx = Math.sin(a.yaw);
      const fz = Math.cos(a.yaw);
      a.vx = fx * 15;
      a.vz = fz * 15;
      if (a.isLocal) AudioManager.playJump();
      this.spawnBurst(a.x, a.y + 0.6, a.z, '#facc15', 6, 3);
    }

    // Actions
    if (canAct && inp.punch && a.punchCd <= 0) this.performAttack(a, false);
    if (canAct && inp.kick && a.kickCd <= 0) this.performAttack(a, true);
    if (canAct && inp.grab && a.grabCd <= 0) this.performGrab(a);
    if (canAct && inp.throwAction) this.performThrow(a);
    if (canAct && inp.gadget && a.gadgetCd <= 0) this.useGadget(a);
    if (canAct && inp.emote) {
      a.animState = 'emote';
      a.animTimer = 1.3;
    }

    // Gravity & integration
    a.vy -= 28 * arena.gravityScale * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.z += a.vz * dt;

    // Platform grounding
    let onGround = false;
    for (const p of arena.platforms) {
      if (p.fallen) continue;
      if (p.radius !== undefined) {
        const d = Math.hypot(a.x - p.x, a.z - p.z);
        if (d <= p.radius + 0.28 && a.y <= p.y + 0.45 && a.y >= p.y - 1.2 && a.vy <= 0.5) {
          a.y = p.y;
          a.vy = 0;
          onGround = true;
          if (p.crumble && !p.crumbleTimer) {
            p.crumbleTimer = 1.8;
          }
          break;
        }
      }
    }
    a.grounded = onGround;

    // Solid static arena obstacles (poles, cannons, barrels, bulwark posts, goal posts)
    const actorR = 0.52;
    for (const obs of arena.obstacles) {
      if (a.y >= obs.height - 0.1) continue;
      if (obs.kind === 'cylinder' && obs.radius !== undefined) {
        const dx = a.x - obs.x;
        const dz = a.z - obs.z;
        const dist = Math.hypot(dx, dz);
        const minDist = obs.radius + actorR;
        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const nz = dist > 0.001 ? dz / dist : 0;
          a.x = obs.x + nx * minDist;
          a.z = obs.z + nz * minDist;
          const vn = a.vx * nx + a.vz * nz;
          if (vn < 0) {
            a.vx -= nx * vn * 1.15;
            a.vz -= nz * vn * 1.15;
          }
        }
      } else if (obs.kind === 'box' && obs.halfW !== undefined && obs.halfD !== undefined) {
        const relX = a.x - obs.x;
        const relZ = a.z - obs.z;
        const overlapX = obs.halfW + actorR - Math.abs(relX);
        const overlapZ = obs.halfD + actorR - Math.abs(relZ);
        if (overlapX > 0 && overlapZ > 0) {
          if (overlapX < overlapZ) {
            const nx = relX >= 0 ? 1 : -1;
            a.x += nx * overlapX;
            if (a.vx * nx < 0) a.vx = -a.vx * 0.25;
          } else {
            const nz = relZ >= 0 ? 1 : -1;
            a.z += nz * overlapZ;
            if (a.vz * nz < 0) a.vz = -a.vz * 0.25;
          }
        }
      }
    }

    // Crumbling timers
    for (const p of arena.platforms) {
      if (p.crumble && !p.fallen && (p.crumbleTimer || 0) > 0) {
        p.crumbleTimer = (p.crumbleTimer || 0) - dt;
        if ((p.crumbleTimer || 0) <= 0) p.fallen = true;
      }
    }

    // Ring-out / fall elimination
    if (a.y < -10.5) {
      this.eliminateActor(a, 'fell into the void!');
      return;
    }

    // Update carried item visual
    if (a.heldBombType && a.heldMesh) {
      a.heldMesh.rotation.y += dt * 2.5;
    }

    // Visual status rings & animation
    a.rig.root.position.set(a.x, a.y, a.z);
    a.rig.root.rotation.y = a.yaw;
    a.rig.shieldMesh.visible = a.shieldActive;
    a.rig.freezeMesh.visible = a.frozenTimer > 0;
    a.rig.tagHalo.visible = a.hasTagBomb;
    if (a.hasTagBomb) {
      a.rig.tagHalo.rotation.y += dt * 5;
      const pulse = 1 + Math.sin(this.elapsed * 14) * 0.14;
      a.rig.tagHalo.scale.setScalar(pulse);
    }

    const speedNorm = Math.min(1, Math.hypot(a.vx, a.vz) / 8.5);
    const anim = a.ragdollTimer > 0 ? 'ragdoll' : a.animTimer > 0 ? a.animState : 'idle';
    animateCharacterRig(a.rig, speedNorm, a.grounded, anim, this.elapsed, Boolean(a.heldBombType || a.heldPlayerId));
  }

  private performAttack(attacker: ActorEntity, isKick: boolean) {
    const wep = attacker.heldWeaponType ? WEAPON_MAP[attacker.heldWeaponType] : null;
    attacker.animState = isKick ? 'kick' : 'punch';
    attacker.animTimer = isKick ? 0.34 : 0.24;
    attacker.punchCd = wep ? wep.cooldownSec : 0.32;
    attacker.kickCd = isKick ? 0.78 : Math.max(attacker.kickCd, 0.2);

    if (attacker.isLocal) {
      if (wep?.type === 'rubber_chicken') AudioManager.playChickenSqueak();
      else if (isKick) AudioManager.playKick();
      else AudioManager.playPunch();
    }

    const fx = Math.sin(attacker.yaw);
    const fz = Math.cos(attacker.yaw);
    const range = wep ? wep.range : isKick ? 2.45 : 2.15;
    const hitX = attacker.x + fx * (range * 0.65);
    const hitZ = attacker.z + fz * (range * 0.65);
    const knock = wep ? wep.knockback : isKick ? 17.5 : 12.0;
    const dmg = wep ? wep.damage : isKick ? 18 : 11;

    let hitSomething = false;
    for (const target of this.actors) {
      if (target.id === attacker.id || !target.alive || target.carriedById) continue;
      const d = Math.hypot(target.x - hitX, target.z - hitZ);
      if (d <= 1.75 && Math.abs(target.y - attacker.y) < 2.2) {
        this.applyHit(target, fx * knock, isKick ? 7.5 : 4.5, fz * knock, dmg, attacker);
        hitSomething = true;
        if (attacker.hasTagBomb && this.tagPassCd <= 0 && !target.isDecoy) {
          this.transferTagBomb(attacker, target);
        }
        if (this.matchConfig?.modeId === 'treasure_chaos' && target.coins > 0) {
          const drop = Math.min(3, target.coins);
          target.coins -= drop;
          target.score = Math.max(0, target.score - drop * 10);
          for (let c = 0; c < drop; c++) {
            const ang = Math.random() * Math.PI * 2;
            this.spawnCoin(target.x, target.y + 1.2, target.z, Math.cos(ang) * 6, 7.5, Math.sin(ang) * 6);
          }
        }
      }
    }

    // Can also whack the Bomb Hockey ball!
    if (this.hockeyBall) {
      const bd = Math.hypot(this.hockeyBall.x - hitX, this.hockeyBall.z - hitZ);
      if (bd < 2.2) {
        this.hockeyBall.vx += fx * (isKick ? 22 : 15);
        this.hockeyBall.vz += fz * (isKick ? 22 : 15);
        this.hockeyBall.vy = Math.max(this.hockeyBall.vy, 5.5);
        hitSomething = true;
        AudioManager.playBonk(0.85);
        this.spawnBurst(this.hockeyBall.x, this.hockeyBall.y, this.hockeyBall.z, '#f97316', 10, 5);
      }
    }

    // Consume weapon durability on contact
    if (hitSomething && wep && attacker.heldWeaponUses > 0) {
      attacker.heldWeaponUses--;
      if (attacker.heldWeaponUses <= 0) {
        this.clearHeldVisual(attacker);
        attacker.heldWeaponType = null;
      }
    }
  }

  private performGrab(actor: ActorEntity) {
    actor.grabCd = 0.35;

    // Release if already carrying someone/something
    if (actor.heldBombType || actor.heldPlayerId) {
      this.performThrow(actor);
      return;
    }

    // 1. Try grabbing nearby ground bomb
    for (let i = 0; i < this.bombs.length; i++) {
      const b = this.bombs[i];
      if (b.carried) continue;
      if (Math.hypot(b.x - actor.x, b.z - actor.z) < 2.25 && Math.abs(b.y - actor.y) < 2.4) {
        this.clearHeldVisual(actor);
        actor.heldBombType = b.type;
        const carryMesh = buildBombMesh(b.type);
        carryMesh.scale.setScalar(0.82);
        actor.rig.carryMount.add(carryMesh);
        actor.heldMesh = carryMesh;
        this.matchGroup.remove(b.mesh);
        this.bombs.splice(i, 1);
        if (actor.isLocal) AudioManager.playPickup();
        return;
      }
    }

    // 2. Try grabbing nearby weapon pickup
    for (let i = 0; i < this.weaponPickups.length; i++) {
      const w = this.weaponPickups[i];
      if (Math.hypot(w.x - actor.x, w.z - actor.z) < 2.2) {
        this.clearHeldVisual(actor);
        actor.heldWeaponType = w.type;
        actor.heldWeaponUses = WEAPON_MAP[w.type].durability;
        const mesh = buildWeaponMesh(w.type);
        mesh.scale.setScalar(0.95);
        actor.rig.weaponMount.add(mesh);
        actor.heldMesh = mesh;
        this.matchGroup.remove(w.mesh);
        this.weaponPickups.splice(i, 1);
        if (actor.isLocal) AudioManager.playPickup();
        return;
      }
    }

    // 3. Try grabbing a nearby opponent!
    for (const target of this.actors) {
      if (target.id === actor.id || !target.alive || target.carriedById || target.isDecoy) continue;
      if (Math.hypot(target.x - actor.x, target.z - actor.z) < 2.1 && Math.abs(target.y - actor.y) < 1.8) {
        if (actor.hasTagBomb && this.tagPassCd <= 0) {
          this.transferTagBomb(actor, target);
          return;
        }
        if (target.shieldActive) {
          target.shieldActive = false;
          this.spawnBurst(target.x, target.y + 1, target.z, '#38bdf8', 10, 4);
          return;
        }
        actor.heldPlayerId = target.id;
        target.carriedById = actor.id;
        if (actor.isLocal) AudioManager.playPickup();
        return;
      }
    }
  }

  private performThrow(actor: ActorEntity) {
    const fx = Math.sin(actor.yaw);
    const fz = Math.cos(actor.yaw);
    const power = 13.5 + (actor.isLocal ? this.throwCharge * 10 : 4);
    if (actor.isLocal) this.throwCharge = 0;

    if (actor.heldBombType) {
      const bType = actor.heldBombType;
      const def = BOMB_MAP[bType];
      this.clearHeldVisual(actor);
      actor.heldBombType = null;
      actor.bombsThrown++;

      const spawnThrowBomb = (angleOffset: number, isFake: boolean) => {
        const mesh = buildBombMesh(bType);
        const dirA = actor.yaw + angleOffset;
        const sx = actor.x + Math.sin(dirA) * 0.9;
        const sz = actor.z + Math.cos(dirA) * 0.9;
        mesh.position.set(sx, actor.y + 1.8, sz);
        this.matchGroup.add(mesh);
        this.bombs.push({
          id: `tb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: bType,
          mesh,
          x: sx, y: actor.y + 1.8, z: sz,
          vx: Math.sin(dirA) * power,
          vy: 8.5,
          vz: Math.cos(dirA) * power,
          fuse: def.fuseSec,
          ownerId: actor.id,
          carried: false,
          isFake,
          stickyTargetId: null,
          tickAccum: 0,
        });
      };

      spawnThrowBomb(0, false);
      if (bType === 'clone') {
        spawnThrowBomb(-0.35, true);
        spawnThrowBomb(0.35, true);
      }
      if (actor.isLocal) AudioManager.playThrow();
      return;
    }

    if (actor.heldPlayerId) {
      const victim = this.actorMap.get(actor.heldPlayerId);
      actor.heldPlayerId = null;
      if (victim) {
        victim.carriedById = null;
        victim.vx = fx * (power + 4);
        victim.vy = 9.5;
        victim.vz = fz * (power + 4);
        victim.ragdollTimer = 0.7;
        victim.lastHitBy = actor.id;
        victim.lastHitAt = this.elapsed;
        if (actor.isLocal) AudioManager.playThrow();
        this.spawnBurst(victim.x, victim.y + 1, victim.z, '#facc15', 8, 4);
      }
    }
  }

  private useGadget(actor: ActorEntity) {
    const gDef = GADGET_MAP[actor.loadout.gadgetId] || GADGET_MAP.shield;
    actor.gadgetCd = gDef.cooldownSec;

    if (gDef.type === 'shield') {
      actor.shieldActive = true;
      this.spawnBurst(actor.x, actor.y + 1, actor.z, '#38bdf8', 12, 4);
      if (actor.isLocal) AudioManager.playFreeze();
    } else if (gDef.type === 'speed_boots') {
      actor.speedBoostTimer = gDef.durationSec;
      this.spawnBurst(actor.x, actor.y + 0.4, actor.z, '#facc15', 14, 5);
      if (actor.isLocal) AudioManager.playSpring();
    } else if (gDef.type === 'banana_trap' || gDef.type === 'spring_trap' || gDef.type === 'smoke_bomb') {
      const mesh = buildTrapMesh(gDef.type);
      const tx = actor.x - Math.sin(actor.yaw) * 1.1;
      const tz = actor.z - Math.cos(actor.yaw) * 1.1;
      mesh.position.set(tx, actor.y, tz);
      this.matchGroup.add(mesh);
      this.traps.push({
        id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: gDef.type,
        ownerId: actor.id,
        mesh,
        x: tx, y: actor.y, z: tz,
        life: gDef.durationSec,
      });
      if (actor.isLocal) AudioManager.playThrow();
    } else if (gDef.type === 'decoy') {
      this.spawnActor(
        {
          id: `decoy_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          name: actor.name,
          team: actor.team,
          isLocal: false,
          isBot: false,
          isDecoy: true,
          decoyLife: gDef.durationSec,
          loadout: actor.loadout,
        },
        actor.x + 1.1,
        actor.y + 0.2,
        actor.z,
        actor.yaw
      );
      this.spawnBurst(actor.x, actor.y + 1, actor.z, '#a855f7', 12, 5);
    }
  }

  private clearHeldVisual(actor: ActorEntity) {
    if (actor.heldMesh) {
      actor.rig.carryMount.remove(actor.heldMesh);
      actor.rig.weaponMount.remove(actor.heldMesh);
      actor.heldMesh = null;
    }
  }

  private applyHit(target: ActorEntity, kx: number, ky: number, kz: number, dmg: number, attacker: ActorEntity | null) {
    if (target.shieldActive) {
      target.shieldActive = false;
      this.spawnBurst(target.x, target.y + 1, target.z, '#38bdf8', 14, 5);
      AudioManager.playBonk(1.3);
      return;
    }
    target.vx += kx;
    target.vy = Math.max(target.vy, ky);
    target.vz += kz;
    target.hp = Math.max(0, target.hp - dmg);
    target.ragdollTimer = Math.max(target.ragdollTimer, dmg >= 20 ? 0.65 : 0.35);
    target.grounded = false;
    if (attacker && attacker.id !== target.id) {
      target.lastHitBy = attacker.id;
      target.lastHitAt = this.elapsed;
      attacker.damageDealt += dmg;
    }
    this.shakeAmp = Math.max(this.shakeAmp, target.isLocal ? 0.45 : 0.18);
    AudioManager.playBonk(0.95 + Math.random() * 0.2);
    this.spawnBurst(target.x, target.y + 1.1, target.z, '#fef08a', 9, 5);

    if (target.hp <= 0) {
      this.eliminateActor(target, 'was knocked out!');
    }
  }

  private eliminateActor(victim: ActorEntity, reason: string) {
    if (!victim.alive) return;
    victim.alive = false;
    victim.rig.root.visible = false;
    this.clearHeldVisual(victim);
    victim.heldBombType = null;
    victim.heldWeaponType = null;
    victim.respawnTimer = 2.6;

    const killer = victim.lastHitBy && this.elapsed - victim.lastHitAt < 6
      ? this.actorMap.get(victim.lastHitBy)
      : null;

    if (killer && killer.id !== victim.id && !victim.isDecoy) {
      killer.kos++;
      killer.score += 100;
      if (this.matchConfig?.modeId === 'team_blast') {
        this.teamScores[killer.team] += 1;
      }
      this.pushFeed(`${killer.name} KO'd ${victim.name}!`, killer.color);
    } else if (!victim.isDecoy) {
      this.pushFeed(`${victim.name} ${reason}`, '#f87171');
    }

    if (victim.hasTagBomb) {
      victim.hasTagBomb = false;
      this.assignRandomTagBomb();
    }

    AudioManager.playKo();
    this.spawnBurst(victim.x, Math.max(0.5, victim.y + 1), victim.z, '#ef4444', 18, 9);
  }

  private transferTagBomb(from: ActorEntity, to: ActorEntity) {
    from.hasTagBomb = false;
    to.hasTagBomb = true;
    this.tagPassCd = 0.75;
    this.pushFeed(`${from.name} tagged ${to.name}!`, '#facc15');
    AudioManager.playBonk(1.25);
  }

  private updateBombs(dt: number) {
    const arena = this.arena!;
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      b.tickAccum += dt;
      if (b.fuse < 1.2 && b.tickAccum > 0.18) {
        b.tickAccum = 0;
        if (!b.isFake) AudioManager.playFuseTick();
        const s = b.mesh.scale.x > 1.05 ? 0.96 : 1.12;
        b.mesh.scale.setScalar(s);
      }

      if (b.stickyTargetId) {
        const tgt = this.actorMap.get(b.stickyTargetId);
        if (tgt && tgt.alive) {
          b.x = tgt.x;
          b.y = tgt.y + 1.45;
          b.z = tgt.z;
        }
      } else {
        b.vy -= 26 * arena.gravityScale * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;

        // Sticky attaches to players
        if (b.type === 'sticky') {
          for (const a of this.actors) {
            if (!a.alive || a.id === b.ownerId) continue;
            if (Math.hypot(a.x - b.x, a.z - b.z) < 1.15 && Math.abs(a.y + 1 - b.y) < 1.4) {
              b.stickyTargetId = a.id;
              break;
            }
          }
        }

        // Floor collision
        const onDeck = Math.hypot(b.x, b.z) <= arena.radius;
        if (onDeck && b.y < 0.44 && b.vy < 0) {
          b.y = 0.44;
          if (b.type === 'bouncy') {
            b.vy = Math.abs(b.vy) * 0.84;
            b.vx *= 0.92;
            b.vz *= 0.92;
          } else if (b.type === 'sticky') {
            b.vx = 0; b.vy = 0; b.vz = 0;
          } else {
            b.vy = -b.vy * 0.36;
            b.vx *= 0.72;
            b.vz *= 0.72;
          }
        }

        // Gravity bomb vortex pull before detonation
        if (b.type === 'gravity' && b.fuse < 1.6) {
          for (const a of this.actors) {
            if (!a.alive || a.id === b.ownerId) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.6 && d < 6.8) {
              a.vx += (dx / d) * 14 * dt;
              a.vz += (dz / d) * 14 * dt;
            }
          }
        }
      }

      b.mesh.position.set(b.x, b.y, b.z);
      const spark = b.mesh.getObjectByName('spark');
      if (spark) spark.rotation.y += dt * 12;

      if (b.fuse <= 0 || b.y < -14) {
        if (b.y > -12) this.detonateBomb(b);
        this.matchGroup.remove(b.mesh);
        this.bombs.splice(i, 1);
      }
    }
  }

  private detonateBomb(b: BombEntity) {
    if (b.isFake) {
      this.spawnBurst(b.x, b.y + 0.3, b.z, '#e2e8f0', 8, 3.5);
      return;
    }

    const def = BOMB_MAP[b.type];
    const owner = b.ownerId ? this.actorMap.get(b.ownerId) || null : null;

    if (b.type === 'swap' && owner && owner.alive) {
      let nearest: ActorEntity | null = null;
      let bestDist = 999;
      for (const a of this.actors) {
        if (a.id === owner.id || !a.alive || a.isDecoy) continue;
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = a;
        }
      }
      if (nearest) {
        const ox = owner.x, oy = owner.y, oz = owner.z;
        owner.x = nearest.x; owner.y = nearest.y + 0.5; owner.z = nearest.z;
        nearest.x = ox; nearest.y = oy + 0.5; nearest.z = oz;
        this.spawnBurst(owner.x, owner.y + 1, owner.z, '#38bdf8', 14, 6);
        this.spawnBurst(nearest.x, nearest.y + 1, nearest.z, '#f59e0b', 14, 6);
        AudioManager.playSwap();
        this.pushFeed(`${owner.name} swapped with ${nearest.name}!`, '#38bdf8');
      }
      return;
    }

    AudioManager.playExplosion(b.type === 'giant');
    this.shakeAmp = Math.max(this.shakeAmp, b.type === 'giant' ? 0.95 : 0.55);
    const burstColor = b.type === 'freeze' ? '#67e8f9' : b.type === 'gravity' ? '#818cf8' : '#fb923c';
    const smokeColor = b.type === 'freeze' ? '#e0f2fe' : b.type === 'gravity' ? '#312e81' : '#334155';
    this.spawnShockwave(b.x, Math.max(0.12, b.y * 0.25), b.z, burstColor, def.radius * 1.12);
    this.spawnBurst(b.x, b.y + 0.5, b.z, '#fef08a', b.type === 'giant' ? 16 : 10, b.type === 'giant' ? 9 : 6.5);
    this.spawnBurst(b.x, b.y + 0.4, b.z, burstColor, b.type === 'giant' ? 28 : 18, b.type === 'giant' ? 13 : 9.2);
    this.spawnBurst(b.x, b.y + 0.7, b.z, smokeColor, b.type === 'giant' ? 12 : 8, b.type === 'giant' ? 5.5 : 4.2);

    for (const a of this.actors) {
      if (!a.alive || a.carriedById) continue;
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= def.radius) {
        const falloff = 1 - dist / (def.radius + 0.5);
        const len = Math.max(0.15, dist);
        const push = def.knockback * (0.45 + 0.55 * falloff);
        this.applyHit(a, (dx / len) * push, 9.5 * falloff + 4.5, (dz / len) * push, Math.round(def.damage * (0.5 + 0.5 * falloff)), owner);
        if (b.type === 'freeze') {
          a.frozenTimer = 2.6;
          AudioManager.playFreeze();
        }
      }
    }

    if (this.hockeyBall) {
      const dx = this.hockeyBall.x - b.x;
      const dz = this.hockeyBall.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d <= def.radius + 1.2) {
        const len = Math.max(0.2, d);
        this.hockeyBall.vx += (dx / len) * 26;
        this.hockeyBall.vz += (dz / len) * 26;
        this.hockeyBall.vy += 8.5;
      }
    }
  }

  private updateWeaponsAndCoins(dt: number) {
    for (const w of this.weaponPickups) {
      w.bobPhase += dt * 3;
      w.mesh.position.y = 0.85 + Math.sin(w.bobPhase) * 0.18;
      w.mesh.rotation.y += dt * 1.4;
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.phase += dt * 4.5;
      c.vy -= 20 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < 0.72) {
        c.y = 0.72;
        c.vy = 0;
        c.vx *= 0.82;
        c.vz *= 0.82;
      }
      c.mesh.position.set(c.x, c.y + Math.sin(c.phase) * 0.12, c.z);
      c.mesh.rotation.y += dt * 3;

      for (const a of this.actors) {
        if (!a.alive || a.isDecoy) continue;
        if (Math.hypot(a.x - c.x, a.z - c.z) < 1.35 && Math.abs(a.y + 0.6 - c.y) < 1.8) {
          a.coins++;
          a.score += 10;
          if (a.isLocal) AudioManager.playCoin();
          this.spawnBurst(c.x, c.y, c.z, '#fbbf24', 7, 3.5);
          this.matchGroup.remove(c.mesh);
          this.coins.splice(i, 1);
          break;
        }
      }
    }
  }

  private updateTraps(dt: number) {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.matchGroup.remove(tr.mesh);
        this.traps.splice(i, 1);
        continue;
      }
      if (tr.type === 'smoke_bomb') continue;
      for (const a of this.actors) {
        if (!a.alive || a.isDecoy || a.id === tr.ownerId) continue;
        if (Math.hypot(a.x - tr.x, a.z - tr.z) < 1.15 && Math.abs(a.y - tr.y) < 1.2) {
          if (tr.type === 'banana_trap') {
            a.ragdollTimer = 0.9;
            a.vy = 6.5;
            AudioManager.playSlip();
          } else if (tr.type === 'spring_trap') {
            a.vy = 20;
            a.grounded = false;
            AudioManager.playSpring();
          }
          this.spawnBurst(tr.x, tr.y + 0.4, tr.z, '#facc15', 10, 4);
          this.matchGroup.remove(tr.mesh);
          this.traps.splice(i, 1);
          break;
        }
      }
    }
  }

  private updateHockeyBall(dt: number) {
    if (!this.hockeyBall || !this.arena) return;
    const b = this.hockeyBall;
    b.vy -= 22 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.y < 1.08) {
      b.y = 1.08;
      b.vy = -b.vy * 0.45;
      b.vx *= 0.985;
      b.vz *= 0.985;
    }

    // Bounce off actors running into the ball
    for (const a of this.actors) {
      if (!a.alive) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.75) {
        const len = Math.max(0.15, d);
        b.vx += (dx / len) * 24 * dt + a.vx * 0.3;
        b.vz += (dz / len) * 24 * dt + a.vz * 0.3;
      }
    }

    // Goal checks
    const goalX = this.arena.radius - 1.5;
    if (Math.abs(b.z) < 3.6 && Math.abs(b.x) > goalX) {
      const scoringTeam = b.x > 0 ? 0 : 1;
      this.teamScores[scoringTeam]++;
      AudioManager.playGoal();
      this.spawnBurst(b.x, b.y + 1, b.z, scoringTeam === 0 ? '#ef4444' : '#3b82f6', 28, 12);
      this.pushFeed(scoringTeam === 0 ? 'RED TEAM SCORED!' : 'BLUE TEAM SCORED!', scoringTeam === 0 ? '#ef4444' : '#3b82f6');
      this.actors.filter((a) => a.team === scoringTeam && !a.isDecoy).forEach((a) => {
        a.score += 50;
        if (a.isLocal) a.goals++;
      });
      b.x = 0; b.y = 3; b.z = 0;
      b.vx = 0; b.vy = 0; b.vz = 0;
    }

    // Keep ball inside arena radius otherwise
    const dist = Math.hypot(b.x, b.z);
    if (dist > this.arena.radius - 1.0 && Math.abs(b.z) >= 3.6) {
      const nx = b.x / dist;
      const nz = b.z / dist;
      b.x = nx * (this.arena.radius - 1.0);
      b.z = nz * (this.arena.radius - 1.0);
      const dot = b.vx * nx + b.vz * nz;
      if (dot > 0) {
        b.vx -= 1.8 * dot * nx;
        b.vz -= 1.8 * dot * nz;
      }
    }

    b.mesh.position.set(b.x, b.y, b.z);
    b.mesh.rotation.z -= b.vx * dt * 0.6;
    b.mesh.rotation.x += b.vz * dt * 0.6;
  }

  private updateModeObjectives(dt: number) {
    if (!this.matchConfig) return;

    if (this.matchConfig.modeId === 'bomb_tag' || this.matchConfig.modeId === 'hot_potato') {
      this.tagTimer -= dt;
      if (this.tagTimer <= 0) {
        const holder = this.actors.find((a) => a.hasTagBomb && a.alive);
        if (holder) {
          AudioManager.playExplosion(true);
          this.spawnBurst(holder.x, holder.y + 1, holder.z, '#ef4444', 28, 12);
          holder.hasTagBomb = false;
          this.eliminateActor(holder, 'blew up with the bomb!');
        }
        this.assignRandomTagBomb();
      }
    }

    if (this.matchConfig.modeId === 'king_of_bomb') {
      const inside = this.actors.filter((a) => a.alive && !a.isDecoy && Math.hypot(a.x, a.z) <= 4.8);
      if (inside.length === 1) {
        this.controlOwner = inside[0].name;
        this.controlTeam = inside[0].team;
        this.controlScoreAccum += dt;
        if (this.controlScoreAccum >= 0.5) {
          this.controlScoreAccum = 0;
          inside[0].score += 10;
        }
        if (this.arena?.controlRing) {
          (this.arena.controlRing.material as THREE.MeshBasicMaterial).color.set(inside[0].color);
        }
      } else {
        this.controlOwner = inside.length > 1 ? 'Contested' : null;
        this.controlTeam = -1;
        if (this.arena?.controlRing) {
          (this.arena.controlRing.material as THREE.MeshBasicMaterial).color.set('#facc15');
        }
      }
    }
  }

  private computeBotInput(bot: ActorEntity, dt: number): PlayerInputState {
    bot.botThinkTimer -= dt;
    const out: PlayerInputState = {
      moveX: 0, moveZ: 0, cameraYaw: 0,
      jump: false, punch: false, kick: false, grab: false,
      throwAction: false, dodge: false, gadget: false, emote: false,
    };

    // Keep bots from walking off the edge
    const edgeDist = Math.hypot(bot.x, bot.z);
    if (edgeDist > (this.arena?.radius || 13) - 2.6) {
      bot.botGoalX = 0;
      bot.botGoalZ = 0;
    } else if (bot.botThinkTimer <= 0) {
      bot.botThinkTimer = 0.4 + Math.random() * 0.4;
      if (this.matchConfig?.modeId === 'treasure_chaos' && this.coins.length > 0) {
        const c = this.coins[Math.floor(Math.random() * this.coins.length)];
        bot.botGoalX = c.x;
        bot.botGoalZ = c.z;
      } else if (this.matchConfig?.modeId === 'king_of_bomb') {
        bot.botGoalX = (Math.random() - 0.5) * 4;
        bot.botGoalZ = (Math.random() - 0.5) * 4;
      } else if (this.matchConfig?.modeId === 'bomb_hockey' && this.hockeyBall) {
        bot.botGoalX = this.hockeyBall.x;
        bot.botGoalZ = this.hockeyBall.z;
      } else {
        const rivals = this.actors.filter((a) => a.id !== bot.id && a.alive && (!this.matchConfig || !MODE_MAP[this.matchConfig.modeId].isTeam || a.team !== bot.team));
        if (rivals.length > 0) {
          const tgt = rivals[Math.floor(Math.random() * rivals.length)];
          bot.botGoalX = tgt.x;
          bot.botGoalZ = tgt.z;
        }
      }
    }

    const dx = bot.botGoalX - bot.x;
    const dz = bot.botGoalZ - bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.6) {
      out.moveX = dx / dist;
      out.moveZ = dz / dist;
    }

    // Combat instincts
    if (bot.heldBombType && Math.random() < dt * 1.4) {
      out.throwAction = true;
    } else if (!bot.heldBombType) {
      for (const b of this.bombs) {
        if (!b.carried && Math.hypot(b.x - bot.x, b.z - bot.z) < 2.1 && Math.random() < dt * 2.5) {
          out.grab = true;
          break;
        }
      }
    }

    for (const r of this.actors) {
      if (r.id === bot.id || !r.alive || r.isDecoy) continue;
      if (MODE_MAP[this.matchConfig!.modeId].isTeam && r.team === bot.team) continue;
      const d = Math.hypot(r.x - bot.x, r.z - bot.z);
      if (d < 2.2) {
        if (Math.random() < dt * 3.8) out.punch = true;
        else if (Math.random() < dt * 1.4) out.kick = true;
      }
    }

    if (bot.gadgetCd <= 0 && Math.random() < dt * 0.25) out.gadget = true;
    if (bot.grounded && Math.random() < dt * 0.3) out.jump = true;
    return out;
  }

  private finishMatch() {
    if (this.matchPhase === 'ended' || !this.matchConfig) return;
    if (this.scoredRounds.has(this.matchConfig.playlistRound)) return;
    this.scoredRounds.add(this.matchConfig.playlistRound);
    this.matchPhase = 'ended';
    AudioManager.playVictory();

    const modeDef = MODE_MAP[this.matchConfig.modeId];
    const realActors = this.actors.filter((a) => !a.isDecoy);

    const winningTeam = modeDef.isTeam
      ? (this.teamScores[0] >= this.teamScores[1] ? 0 : 1)
      : null;

    const sorted = [...realActors].sort((a, b) => {
      if (modeDef.isTeam && winningTeam !== null && a.team !== b.team) {
        return a.team === winningTeam ? -1 : 1;
      }
      if (!modeDef.hasRespawn && a.alive !== b.alive) return a.alive ? -1 : 1;
      return b.score - a.score || b.kos - a.kos || b.coins - a.coins || b.goals - a.goals;
    });

    const prevStandings = this.matchConfig.tournamentStandings || {};
    const roundNumber = this.matchConfig.playlistRound || 1;
    const totalRounds = this.matchConfig.playlistTotalRounds || 5;

    const rows: MatchResultRow[] = sorted.map((a, idx) => {
      const placement = idx + 1;
      const placementPoints = modeDef.isTeam && winningTeam !== null
        ? (a.team === winningTeam ? 100 : 50)
        : computePlacementPoints(placement);
      const koBonus = Math.min(30, a.kos * 10);
      const objBonus = Math.min(15, a.goals * 5 + Math.floor(a.coins / 3) * 5);
      const bonusPoints = koBonus + objBonus;
      const addPts = placementPoints + bonusPoints;

      const prev = prevStandings[a.id];
      const prevPts = prev ? prev.points : (this.matchConfig!.playlistScores[a.id] || 0);
      const wonRound = modeDef.isTeam && winningTeam !== null ? a.team === winningTeam : placement === 1;
      const roundWins = (prev?.roundWins || 0) + (wonRound ? 1 : 0);
      const totalKos = (prev?.totalKos || 0) + a.kos;
      const totalRawScore = (prev?.totalRawScore || 0) + a.score;
      const previousOverallRank = prev?.lastRank || placement;

      return {
        id: a.id,
        name: a.name,
        characterId: a.loadout.characterId,
        loadout: a.loadout,
        color: a.color,
        team: a.team,
        score: a.score,
        kos: a.kos,
        coins: a.coins,
        goals: a.goals,
        survived: a.alive,
        isLocal: a.isLocal,
        isBot: a.isBot,
        placement,
        placementPoints,
        bonusPoints,
        playlistPointsAdded: addPts,
        playlistTotalPoints: prevPts + addPts,
        roundWins,
        totalKos,
        totalRawScore,
        overallRank: placement,
        previousOverallRank,
      };
    });

    const overallStandings = [...rows].sort((a, b) =>
      b.playlistTotalPoints - a.playlistTotalPoints ||
      b.roundWins - a.roundWins ||
      b.totalKos - a.totalKos ||
      b.totalRawScore - a.totalRawScore
    );
    overallStandings.forEach((row, i) => {
      row.overallRank = i + 1;
    });

    const localRow = rows.find((r) => r.isLocal);
    const coinsEarned = localRow
      ? Math.max(25, (localRow.placement === 1 ? 120 : localRow.placement === 2 ? 75 : 40) + localRow.kos * 15 + localRow.coins * 5)
      : 40;
    const tokensEarned = localRow && localRow.placement === 1 ? 1 : 0;

    const isPlaylistFinal = !this.matchConfig.isPlaylist || roundNumber >= totalRounds;
    const nextEntry = !isPlaylistFinal ? this.matchConfig.playlistQueue[roundNumber] : undefined;

    const champion = overallStandings[0] || rows[0];
    const result: MatchResultPayload = {
      config: this.matchConfig,
      winnerId: isPlaylistFinal ? champion.id : (rows[0]?.id || ''),
      winnerName: isPlaylistFinal
        ? champion.name
        : winningTeam !== null
          ? (winningTeam === 0 ? 'Red Team' : 'Blue Team')
          : (rows[0]?.name || 'Champion'),
      winningTeam,
      champion,
      rows,
      overallStandings,
      coinsEarned,
      tokensEarned,
      isPlaylistFinal,
      roundNumber,
      totalRounds,
      autoAdvanceSec: isPlaylistFinal ? 0 : 4,
      nextModeId: nextEntry?.modeId,
      nextArenaId: nextEntry?.arenaId,
    };

    if (this.matchConfig.source === 'lan' && this.matchConfig.isHost) {
      MultiplayerManager.sendGameEvent(
        'match_end',
        result,
        rows.map((r) => ({
          id: r.id,
          score: r.score,
          playlistDelta: r.playlistPointsAdded,
          wonRound: modeDef.isTeam && winningTeam !== null ? r.team === winningTeam : r.placement === 1,
          kos: r.kos,
        }))
      );
    }

    // Fireworks celebration particles
    for (let i = 0; i < 4; i++) {
      this.spawnBurst((Math.random() - 0.5) * 10, 4 + Math.random() * 3, (Math.random() - 0.5) * 8, i % 2 === 0 ? '#facc15' : '#ec4899', 16, 8);
    }

    this.onMatchEnd?.(result);
  }

  private buildWorldSnapshot(): NetWorldSnapshot {
    return {
      timeLeft: this.matchTimeLeft,
      phase: this.matchPhase,
      countdown: this.countdownTimer,
      teamScores: [...this.teamScores] as [number, number],
      controlTeam: this.controlTeam,
      controlOwner: this.controlOwner,
      tagTimer: this.tagTimer,
      actors: this.actors.map((a) => ({
        id: a.id,
        x: a.x, y: a.y, z: a.z,
        vx: a.vx, vy: a.vy, vz: a.vz,
        yaw: a.yaw,
        hp: a.hp,
        alive: a.alive,
        score: a.score,
        coins: a.coins,
        kos: a.kos,
        anim: a.animState,
        ragdoll: a.ragdollTimer,
        frozen: a.frozenTimer,
        shield: a.shieldActive,
        speed: a.speedBoostTimer,
        hasTag: a.hasTagBomb,
        heldKind: a.heldBombType ? 'bomb' : a.heldWeaponType ? 'weapon' : a.heldPlayerId ? 'player' : 'none',
        heldLabel: a.heldBombType || a.heldWeaponType || '',
        team: a.team,
      })),
      ball: this.hockeyBall
        ? { x: this.hockeyBall.x, y: this.hockeyBall.y, z: this.hockeyBall.z, vx: this.hockeyBall.vx, vy: this.hockeyBall.vy, vz: this.hockeyBall.vz }
        : undefined,
    };
  }

  private applyNetworkSnapshot(snap: NetWorldSnapshot) {
    this.matchTimeLeft = snap.timeLeft;
    this.matchPhase = snap.phase;
    this.countdownTimer = snap.countdown;
    this.teamScores = snap.teamScores;
    this.controlTeam = snap.controlTeam;
    this.controlOwner = snap.controlOwner;
    this.tagTimer = snap.tagTimer;

    for (const s of snap.actors) {
      const a = this.actorMap.get(s.id);
      if (!a) continue;
      a.x = THREE.MathUtils.lerp(a.x, s.x, 0.45);
      a.y = THREE.MathUtils.lerp(a.y, s.y, 0.45);
      a.z = THREE.MathUtils.lerp(a.z, s.z, 0.45);
      a.yaw = s.yaw;
      a.hp = s.hp;
      a.alive = s.alive;
      a.score = s.score;
      a.coins = s.coins;
      a.kos = s.kos;
      a.ragdollTimer = s.ragdoll;
      a.frozenTimer = s.frozen;
      a.shieldActive = s.shield;
      a.speedBoostTimer = s.speed;
      a.hasTagBomb = s.hasTag;
      a.rig.root.visible = s.alive;
      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.y = a.yaw;
      a.rig.shieldMesh.visible = s.shield;
      a.rig.freezeMesh.visible = s.frozen > 0;
      a.rig.tagHalo.visible = s.hasTag;
      animateCharacterRig(a.rig, Math.min(1, Math.hypot(s.vx, s.vz) / 8.5), true, s.ragdoll > 0 ? 'ragdoll' : s.anim, this.elapsed);
    }

    if (snap.ball && this.hockeyBall) {
      this.hockeyBall.x = THREE.MathUtils.lerp(this.hockeyBall.x, snap.ball.x, 0.5);
      this.hockeyBall.y = THREE.MathUtils.lerp(this.hockeyBall.y, snap.ball.y, 0.5);
      this.hockeyBall.z = THREE.MathUtils.lerp(this.hockeyBall.z, snap.ball.z, 0.5);
      this.hockeyBall.mesh.position.set(this.hockeyBall.x, this.hockeyBall.y, this.hockeyBall.z);
    }
  }

  private handleRemoteGameEvent(eventName: string, payload: unknown) {
    if (eventName === 'match_end' && payload) {
      this.matchPhase = 'ended';
      AudioManager.playVictory();
      this.onMatchEnd?.(payload as MatchResultPayload);
    }
  }

  private updateMatchCamera(dt: number) {
    const local = this.actors.find((a) => a.isLocal);
    const focusX = local ? local.x : 0;
    const focusY = local && local.alive ? Math.max(0.5, local.y + 1.6) : 2.2;
    const focusZ = local ? local.z : 0;

    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist + 1.6;
    const targetX = focusX + Math.sin(this.camYaw) * horiz;
    const targetY = Math.max(2.2, focusY + vert);
    const targetZ = focusZ + Math.cos(this.camYaw) * horiz;

    _tmpVec.set(targetX, targetY, targetZ);
    this.camera.position.lerp(_tmpVec, Math.min(1, dt * 8.5));

    if (this.shakeAmp > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmp;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmp * 0.7;
      this.shakeAmp *= Math.exp(-dt * 10);
    }

    this.camera.lookAt(focusX, focusY, focusZ);
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count: number, speed: number) {
    const maxP = GRAPHICS_CONFIGS[this.settings.graphics].maxParticles;
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= maxP) break;
      const m = new THREE.Mesh(this.particlePoolGeo, mat);
      m.position.set(x, y, z);
      const scale0 = 0.6 + Math.random() * 0.9;
      m.scale.setScalar(scale0);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.2) * Math.PI;
      const sp = speed * (0.4 + Math.random() * 0.7);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * Math.cos(elev) * sp,
        vy: Math.abs(Math.sin(elev)) * sp + 2.2,
        vz: Math.sin(a) * Math.cos(elev) * sp,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        scale0,
        gravity: 14,
      });
    }
  }

  private spawnShockwave(x: number, y: number, z: number, color: string, maxRadius: number) {
    if (this.shockwaves.length >= 10) return;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(this.shockwaveGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.setScalar(0.35);
    this.scene.add(m);
    this.shockwaves.push({ mesh: m, life: 0.42, maxLife: 0.42, maxScale: maxRadius });
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale0 * ratio);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(0.35 + sw.maxScale * Math.pow(progress, 0.72));
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.88;
    }
  }

  private emitHud() {
    if (!this.onHud || !this.matchConfig) return;
    const local = this.actors.find((a) => a.isLocal);
    const real = this.actors.filter((a) => !a.isDecoy);
    const gDef = GADGET_MAP[local?.loadout.gadgetId || 'shield'];

    const snapshot: MatchHudSnapshot = {
      phase: this.matchPhase,
      countdown: Math.max(0, Math.ceil(this.countdownTimer)),
      timeLeft: Math.ceil(this.matchTimeLeft),
      modeId: this.matchConfig.modeId,
      arenaId: this.matchConfig.arenaId,
      objectiveText: MODE_MAP[this.matchConfig.modeId].shortDesc,
      teamScores: [...this.teamScores] as [number, number],
      controlOwner: this.controlOwner,
      controlTeam: this.controlTeam,
      tagTimer: Math.ceil(this.tagTimer),
      localHp: Math.round(local?.hp ?? 0),
      localMaxHp: local?.maxHp ?? 100,
      localScore: local?.score ?? 0,
      localAlive: Boolean(local?.alive),
      localFrozen: (local?.frozenTimer ?? 0) > 0,
      localShield: Boolean(local?.shieldActive),
      localSpeedBoost: (local?.speedBoostTimer ?? 0) > 0,
      localHasTagBomb: Boolean(local?.hasTagBomb),
      localHeldLabel: local?.heldBombType
        ? BOMB_MAP[local.heldBombType].name
        : local?.heldWeaponType
          ? WEAPON_MAP[local.heldWeaponType].name
          : local?.heldPlayerId
            ? 'Opponent'
            : null,
      localHeldType: local?.heldBombType
        ? 'bomb'
        : local?.heldWeaponType
          ? 'weapon'
          : local?.heldPlayerId
            ? 'player'
            : 'none',
      localWeaponUses: local?.heldWeaponUses ?? 0,
      localGadgetId: local?.loadout.gadgetId || 'shield',
      localGadgetCd: Math.max(0, local?.gadgetCd ?? 0),
      localGadgetMaxCd: gDef.cooldownSec,
      localKickCd: Math.max(0, local?.kickCd ?? 0),
      localDodgeCd: Math.max(0, local?.dodgeCd ?? 0),
      localThrowCharge: this.throwCharge,
      players: real.map((a) => ({
        id: a.id,
        name: a.name,
        team: a.team,
        hp: Math.round(a.hp),
        maxHp: a.maxHp,
        score: a.score,
        coins: a.coins,
        kos: a.kos,
        alive: a.alive,
        hasTagBomb: a.hasTagBomb,
        hasShield: a.shieldActive,
        isFrozen: a.frozenTimer > 0,
        isBot: a.isBot,
        isLocal: a.isLocal,
        color: a.color,
      })),
      feed: this.feed,
      fps: Math.round(this.fps),
      aliveCount: real.filter((a) => a.alive).length,
      isPlaylist: this.matchConfig.isPlaylist,
      playlistRound: this.matchConfig.playlistRound,
      playlistTotalRounds: this.matchConfig.playlistTotalRounds,
    };

    this.onHud(snapshot);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.unsubMp?.();
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.boundContextMenu);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
