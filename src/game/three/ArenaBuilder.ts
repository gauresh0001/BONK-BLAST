import * as THREE from 'three';
import { ARENA_MAP } from '../catalog';
import type { ArenaId, GameModeId } from '../types';
import {
  getArenaFloorTextures,
  getConveyorTexture,
  getHazardStripeTexture,
  getLavaTexture,
  getLollipopSwirlTexture,
  getPlanetTexture,
  getRadialGlowTexture,
  getSkyDomeTexture,
  getToyBlockTexture,
  getWaterTexture,
} from './textures';

export interface ArenaPlatform {
  x: number;
  y: number;
  z: number;
  radius?: number;
  halfW?: number;
  halfD?: number;
  mesh?: THREE.Object3D;
  moving?: { baseX: number; baseY: number; baseZ: number; ampX: number; ampZ: number; speed: number; phase: number };
  crumble?: boolean;
  crumbleTimer?: number;
  fallen?: boolean;
}

export interface ArenaZone {
  type: 'conveyor' | 'bounce' | 'sticky' | 'wind';
  x: number;
  z: number;
  radius: number;
  halfW?: number;
  halfD?: number;
  dirX?: number;
  dirZ?: number;
  strength: number;
}

export interface ArenaObstacle {
  kind: 'cylinder' | 'box';
  x: number;
  z: number;
  radius?: number;
  halfW?: number;
  halfD?: number;
  height: number;
}

export interface ArenaHazardMesh {
  mesh: THREE.Object3D;
  kind: 'sweeper' | 'pendulum' | 'spinner' | 'wall';
  speed: number;
  radius: number;
  phase: number;
  angle: number;
  hitX: number;
  hitY: number;
  hitZ: number;
  hitR: number;
  hitVx?: number;
  hitVz?: number;
  // Sweeper capsule segment (from center hub out to arm tip)
  armLength?: number;
  armRadius?: number;
  segStartX?: number;
  segStartZ?: number;
  segEndX?: number;
  segEndZ?: number;
  hitMinY?: number;
  hitMaxY?: number;
  // Wall / box collider bounds
  halfW?: number;
  halfD?: number;
  hitHeight?: number;
}

export interface BuiltArena {
  group: THREE.Group;
  platforms: ArenaPlatform[];
  zones: ArenaZone[];
  obstacles: ArenaObstacle[];
  hazards: ArenaHazardMesh[];
  animatedProps: Array<{ obj: THREE.Object3D; rotY?: number; rotZ?: number; bobBaseY?: number; bobSpeed?: number; bobAmp?: number }>;
  conveyorTex?: THREE.Texture;
  controlRing?: THREE.Mesh;
  goalMeshes: THREE.Group[];
  radius: number;
  friction: number;
  gravityScale: number;
  update: (time: number, dt: number) => void;
}

const std = (color: string | number, roughness = 0.55, metalness = 0.08) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const glossy = (color: string | number, roughness = 0.24, metalness = 0.16, clearcoat = 0.72) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat, clearcoatRoughness: 0.16 });

const metal = (color: string | number, roughness = 0.24, metalness = 0.86) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function makeToothedGear(outerR: number, innerR: number, teeth: number, depth: number, color: string): THREE.Mesh {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.35;
    const a3 = a0 + step * 0.65;
    const a4 = a0 + step * 0.78;
    const rBase = outerR * 0.84;
    if (i === 0) shape.moveTo(Math.cos(a0) * rBase, Math.sin(a0) * rBase);
    else shape.lineTo(Math.cos(a0) * rBase, Math.sin(a0) * rBase);
    shape.lineTo(Math.cos(a1) * rBase, Math.sin(a1) * rBase);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rBase, Math.sin(a4) * rBase);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 2 });
  geo.center();
  return new THREE.Mesh(geo, glossy(color, 0.28, 0.55, 0.6));
}

function buildSkyBackdrop(group: THREE.Group, topHex: string, bottomHex: string, accentHex: string) {
  const tex = getSkyDomeTexture(topHex, bottomHex, accentHex);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(125, 28, 18),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
  group.add(sky);
}

export function buildArena(arenaId: ArenaId, modeId: GameModeId): BuiltArena {
  const def = ARENA_MAP[arenaId] || ARENA_MAP.volcano;
  const group = new THREE.Group();
  const platforms: ArenaPlatform[] = [];
  const zones: ArenaZone[] = [];
  const obstacles: ArenaObstacle[] = [];
  const hazards: ArenaHazardMesh[] = [];
  const animatedProps: BuiltArena['animatedProps'] = [];
  const goalMeshes: THREE.Group[] = [];
  let conveyorTex: THREE.Texture | undefined;
  let scrollingSeaTex: THREE.Texture | undefined;

  buildSkyBackdrop(group, def.skyTop, def.skyBottom, def.accent);

  // Main playable circular/octagonal deck with full PBR albedo + bump + roughness maps
  const pbr = getArenaFloorTextures(arenaId);
  const segs = arenaId === 'space_station' ? 8 : 48;
  const topMat =
    arenaId === 'ice_kingdom' || arenaId === 'candy_land'
      ? new THREE.MeshPhysicalMaterial({
          map: pbr.map,
          bumpMap: pbr.bumpMap,
          bumpScale: 0.08,
          roughnessMap: pbr.roughnessMap,
          roughness: arenaId === 'ice_kingdom' ? 0.18 : 0.42,
          metalness: arenaId === 'ice_kingdom' ? 0.14 : 0.06,
          clearcoat: arenaId === 'ice_kingdom' ? 0.92 : 0.55,
          clearcoatRoughness: 0.14,
        })
      : new THREE.MeshStandardMaterial({
          map: pbr.map,
          bumpMap: pbr.bumpMap,
          bumpScale: arenaId === 'space_station' ? 0.06 : 0.12,
          roughnessMap: pbr.roughnessMap,
          roughness: arenaId === 'space_station' ? 0.42 : 0.65,
          metalness: arenaId === 'space_station' ? 0.58 : 0.12,
        });

  const sideMat = std(
    arenaId === 'volcano' ? '#291e1c' :
    arenaId === 'pirate_ship' ? '#5c3310' :
    arenaId === 'ice_kingdom' ? '#38bdf8' :
    arenaId === 'candy_land' ? '#ec4899' :
    arenaId === 'desert_temple' ? '#92400e' :
    arenaId === 'sky_islands' ? '#78350f' :
    arenaId === 'space_station' ? '#1e293b' :
    '#475569',
    0.72,
    arenaId === 'space_station' ? 0.6 : 0.12
  );

  const mainDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(def.radius, def.radius * 0.91, 2.4, segs),
    [sideMat, topMat, sideMat]
  );
  mainDeck.position.y = -1.2;
  mainDeck.receiveShadow = true;
  group.add(mainDeck);

  // Tapered sculptural pedestal underside
  const underside = new THREE.Mesh(
    new THREE.CylinderGeometry(def.radius * 0.88, def.radius * 0.55, 3.6, segs),
    std(arenaId === 'space_station' ? '#0f172a' : '#27272a', 0.82, arenaId === 'space_station' ? 0.55 : 0.1)
  );
  underside.position.y = -4.2;
  group.add(underside);

  // Crisp hazard/accent outer rim trim + thin inner glowing edge
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(def.radius - 0.12, 0.36, 12, arenaId === 'space_station' ? 8 : 56),
    new THREE.MeshStandardMaterial({
      map: getHazardStripeTexture(def.accent, '#1e293b'),
      roughness: 0.35,
      metalness: 0.25,
    })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.04;
  group.add(rim);

  const centerRing = new THREE.Mesh(
    new THREE.RingGeometry(def.radius * 0.34, def.radius * 0.365, 48),
    new THREE.MeshBasicMaterial({ color: def.accent, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.025;
  group.add(centerRing);

  platforms.push({ x: 0, y: 0, z: 0, radius: def.radius, mesh: mainDeck });

  // Extended lower sea / magma / cloud plane
  let seaMat: THREE.Material;
  if (arenaId === 'volcano') {
    scrollingSeaTex = getLavaTexture();
    seaMat = new THREE.MeshBasicMaterial({ map: scrollingSeaTex });
  } else if (arenaId === 'pirate_ship') {
    scrollingSeaTex = getWaterTexture();
    seaMat = new THREE.MeshStandardMaterial({ map: scrollingSeaTex, roughness: 0.18, metalness: 0.38 });
  } else {
    const lowerColor =
      arenaId === 'ice_kingdom' ? '#38bdf8' :
      arenaId === 'candy_land' ? '#f472b6' :
      arenaId === 'desert_temple' ? '#d97706' :
      arenaId === 'sky_islands' ? '#e0f2fe' :
      arenaId === 'space_station' ? '#090d1a' :
      '#1e293b';
    seaMat = new THREE.MeshStandardMaterial({ color: lowerColor, roughness: 0.72, metalness: 0.08 });
  }
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -12;
  group.add(sea);

  // ---- ARENA-SPECIFIC PROPS, LANDMARKS & HAZARDS ----
  if (arenaId === 'volcano') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(4.8 + (i % 2) * 2.2, 17 + (i % 3) * 5, 8),
        std('#3b1c12', 0.88)
      );
      spire.position.set(Math.cos(a) * 32, -4, Math.sin(a) * 32);
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(2.8, 10, 7), std('#572414', 0.85));
      ridge.position.set(Math.cos(a + 0.14) * 28, -6.5, Math.sin(a + 0.14) * 28);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: getRadialGlowTexture('#fb923c'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      glow.scale.set(5.5, 5.5, 1);
      glow.position.set(Math.cos(a) * 20, -9.5, Math.sin(a) * 20);
      group.add(spire, ridge, glow);
      animatedProps.push({ obj: glow, bobBaseY: -9.5, bobSpeed: 2.2 + i * 0.3, bobAmp: 1.1 });
    }
    const lavaRing = new THREE.Mesh(
      new THREE.TorusGeometry(def.radius + 3.2, 0.95, 8, 44),
      new THREE.MeshBasicMaterial({ color: '#ff6b1a', transparent: true, opacity: 0.78 })
    );
    lavaRing.rotation.x = Math.PI / 2;
    lavaRing.position.y = -4.2;
    group.add(lavaRing);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const ledge = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.3, 1.5, 12), std('#57534e', 0.82));
      ledge.position.set(side * 17.5, -0.75, 0);
      ledge.receiveShadow = true;
      group.add(ledge);
      platforms.push({ x: side * 17.5, y: 0, z: 0, radius: 3.1, mesh: ledge, crumble: true, crumbleTimer: 0 });
    }
    // Iron-riveted glowing magma sweeper
    const sweeper = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 2.2, 14), metal('#1c1917', 0.35, 0.78));
    pole.position.y = 1.1;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ color: '#fb923c' }));
    cap.position.y = 2.25;
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 11, 14),
      new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#ea580c', emissiveIntensity: 0.95, roughness: 0.3 })
    );
    arm.rotation.z = Math.PI / 2;
    arm.position.set(5.5, 0.85, 0);
    sweeper.add(pole, cap, arm);
    group.add(sweeper);
    obstacles.push({ kind: 'cylinder', x: 0, z: 0, radius: 0.65, height: 2.25 });
    hazards.push({
      mesh: sweeper,
      kind: 'sweeper',
      speed: 0.65,
      radius: 11.0,
      armLength: 11.0,
      armRadius: 0.42,
      phase: 0,
      angle: 0,
      hitX: 5.5,
      hitY: 0.85,
      hitZ: 0,
      hitR: 0.42,
      segStartX: 0,
      segStartZ: 0,
      segEndX: 11.0,
      segEndZ: 0,
      hitMinY: 0.15,
      hitMaxY: 1.55,
    });
  } else if (arenaId === 'sky_islands') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const cloud = new THREE.Group();
      const cMat = std('#ffffff', 0.88);
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.0 + (j % 2) * 0.8, 12, 10), cMat);
        puff.position.set((j - 1.5) * 1.9, (j % 2) * 0.75, 0);
        cloud.add(puff);
      }
      cloud.position.set(Math.cos(a) * (28 + (i % 2) * 10), -5.5 + (i % 3) * 4, Math.sin(a) * (28 + (i % 2) * 10));
      group.add(cloud);
      animatedProps.push({ obj: cloud, bobBaseY: cloud.position.y, bobSpeed: 0.6 + i * 0.1, bobAmp: 0.8 });
    }
    // Floating scenic islets with layered cartoon trees
    for (const [ix, iy, iz] of [[22, 2.5, -14], [-22, 1.5, 12]]) {
      const islet = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 1.8, 2.4, 12), std('#4ade80', 0.7));
      islet.position.set(ix, iy, iz);
      const rock = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.8, 8), std('#92400e', 0.85));
      rock.rotation.x = Math.PI;
      rock.position.set(ix, iy - 3.0, iz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.8, 8), std('#78350f', 0.82));
      trunk.position.set(ix, iy + 1.9, iz);
      const crown = new THREE.Group();
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), glossy('#22c55e', 0.52, 0.02, 0.25));
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), glossy('#4ade80', 0.52, 0.02, 0.25));
      c2.position.set(0.6, 0.75, 0.3);
      crown.add(c1, c2);
      crown.position.set(ix, iy + 3.2, iz);
      group.add(islet, rock, trunk, crown);
      animatedProps.push({ obj: crown, bobBaseY: iy + 3.2, bobSpeed: 1.2, bobAmp: 0.12 });
    }
    // Moving floating platform
    const mover = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.2, 1.1, 16), glossy('#f59e0b', 0.35, 0.15, 0.55));
    mover.position.set(0, -0.5, 16.5);
    group.add(mover);
    platforms.push({
      x: 0, y: 0, z: 16.5, radius: 2.8, mesh: mover,
      moving: { baseX: 0, baseY: 0, baseZ: 16.5, ampX: 6.5, ampZ: 0, speed: 0.9, phase: 0 },
    });
    // Spinning Dutch windmill landmark
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 10.5, 12), std('#fef3c7', 0.65));
    tower.position.set(-22, 1, -18);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.4, 12), glossy('#dc2626', 0.42));
    roof.position.set(-22, 7.2, -18);
    const blades = new THREE.Group();
    blades.position.set(-22, 5.2, -16.1);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 6.6, 0.2), std('#ef4444', 0.45));
      b.rotation.z = (i * Math.PI) / 2;
      b.position.set(Math.sin((i * Math.PI) / 2) * 3.3, Math.cos((i * Math.PI) / 2) * 3.3, 0);
      blades.add(b);
    }
    group.add(tower, roof, blades);
    animatedProps.push({ obj: blades, rotZ: 0.9 });
    zones.push({ type: 'wind', x: 0, z: 0, radius: 5.5, dirX: 1, dirZ: 0.3, strength: 3.5 });
  } else if (arenaId === 'toy_factory') {
    conveyorTex = getConveyorTexture();
    const beltL = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, 18.5), new THREE.MeshStandardMaterial({ map: conveyorTex, roughness: 0.5 }));
    beltL.position.set(-5.5, 0.05, 0);
    beltL.rotation.y = Math.PI;
    const beltR = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, 18.5), new THREE.MeshStandardMaterial({ map: conveyorTex, roughness: 0.5 }));
    beltR.position.set(5.5, 0.05, 0);
    group.add(beltL, beltR);
    zones.push({ type: 'conveyor', x: -5.5, z: 0, radius: 9.5, halfW: 1.75, halfD: 9.25, dirX: 0, dirZ: 1, strength: 8.5 });
    zones.push({ type: 'conveyor', x: 5.5, z: 0, radius: 9.5, halfW: 1.75, halfD: 9.25, dirX: 0, dirZ: -1, strength: 8.5 });

    // Giant toothed extruded gears meshing in background
    const gearColors = ['#facc15', '#38bdf8', '#fb7185'];
    for (let i = 0; i < 3; i++) {
      const gear = makeToothedGear(5.2, 1.9, 10, 1.1, gearColors[i]);
      gear.position.set(-20 + i * 20, 4.2 + (i % 2) * 1.5, -22);
      group.add(gear);
      animatedProps.push({ obj: gear, rotZ: i % 2 === 0 ? 0.55 : -0.55 });
    }
    // Giant lettered toy blocks A / B / C / D / E
    const blocks: Array<[string, string]> = [['A', '#ef4444'], ['B', '#38bdf8'], ['C', '#22c55e'], ['D', '#facc15'], ['E', '#a855f7']];
    blocks.forEach(([letter, color], i) => {
      const a = (i / blocks.length) * Math.PI * 2 + 0.3;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 3.1, 3.1),
        new THREE.MeshPhysicalMaterial({ map: getToyBlockTexture(letter, color), roughness: 0.28, clearcoat: 0.65 })
      );
      box.position.set(Math.cos(a) * 19.6, 0.35, Math.sin(a) * 19.6);
      box.rotation.y = -a + 0.5;
      group.add(box);
    });
    // Foam-padded caution sweeper arm
    const sweeper = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.0, 14), metal('#334155', 0.3, 0.8));
    pole.position.y = 1.0;
    const foam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 10.2, 16),
      new THREE.MeshPhysicalMaterial({ map: getHazardStripeTexture('#ef4444', '#ffffff'), roughness: 0.32, clearcoat: 0.6 })
    );
    foam.rotation.z = Math.PI / 2;
    foam.position.set(5.1, 0.85, 0);
    sweeper.add(pole, foam);
    group.add(sweeper);
    obstacles.push({ kind: 'cylinder', x: 0, z: 0, radius: 0.55, height: 2.0 });
    hazards.push({
      mesh: sweeper,
      kind: 'sweeper',
      speed: -0.78,
      radius: 10.2,
      armLength: 10.2,
      armRadius: 0.48,
      phase: 1.5,
      angle: 0,
      hitX: 5.1,
      hitY: 0.85,
      hitZ: 0,
      hitR: 0.48,
      segStartX: 0,
      segStartZ: 0,
      segEndX: 10.2,
      segEndZ: 0,
      hitMinY: 0.15,
      hitMaxY: 1.6,
    });
  } else if (arenaId === 'pirate_ship') {
    for (const s of [-1, 1]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, 13.5, 14), std('#78350f', 0.78));
      mast.position.set(s * 14.5, 5.7, -11);
      const sail = new THREE.Mesh(
        new THREE.PlaneGeometry(7.4, 6.4),
        new THREE.MeshStandardMaterial({
          map: getHazardStripeTexture('#fef9c3', '#dc2626'),
          side: THREE.DoubleSide,
          roughness: 0.82,
        })
      );
      sail.position.set(s * 14.5, 7.6, -9.8);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.05, 0.12), std('#ef4444', 0.5));
      flag.position.set(s * 14.5 + 1.5, 11.7, -11);
      group.add(mast, sail, flag);
      animatedProps.push({ obj: flag, rotY: 0.38 });
    }
    // Bulwark wooden posts, cannons & brass-hooped barrels
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * (def.radius - 0.15);
      const pz = Math.sin(a) * (def.radius - 0.15);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.45, 10), std('#78350f', 0.75));
      post.position.set(px, 0.72, pz);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), metal('#fbbf24', 0.22, 0.88));
      knob.position.set(px, 1.52, pz);
      group.add(post, knob);
      obstacles.push({ kind: 'cylinder', x: px, z: pz, radius: 0.3, height: 1.6 });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const cx = Math.cos(a) * (def.radius - 0.85);
      const cz = Math.sin(a) * (def.radius - 0.85);
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 2.2, 14), metal('#1e293b', 0.28, 0.86));
      cannon.rotation.z = Math.PI / 2;
      cannon.rotation.y = -a;
      cannon.position.set(cx, 0.78, cz);
      const bx = Math.cos(a + 0.18) * (def.radius - 1.25);
      const bz = Math.sin(a + 0.18) * (def.radius - 1.25);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.08, 12), std('#92400e', 0.72));
      barrel.position.set(bx, 0.54, bz);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 6, 16), metal('#fbbf24', 0.22, 0.9));
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(bx, 0.82, bz);
      group.add(cannon, barrel, hoop);
      // Two overlapping cylinders along the cannon length + barrel collider
      obstacles.push({ kind: 'cylinder', x: Math.cos(a) * (def.radius - 1.4), z: Math.sin(a) * (def.radius - 1.4), radius: 0.5, height: 1.25 });
      obstacles.push({ kind: 'cylinder', x: Math.cos(a) * (def.radius - 0.35), z: Math.sin(a) * (def.radius - 0.35), radius: 0.5, height: 1.25 });
      obstacles.push({ kind: 'cylinder', x: bx, z: bz, radius: 0.48, height: 1.12 });
    }
    // Swinging spiked iron anchor pendulum
    const pendulum = new THREE.Group();
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6.2, 8), metal('#94a3b8', 0.24, 0.88));
    chain.position.y = -3.1;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.98, 18, 14), metal('#1e293b', 0.22, 0.88));
    ball.position.y = -6.2;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.07, 8, 20), metal('#fbbf24', 0.2, 0.9));
    band.position.y = -6.2;
    pendulum.position.set(0, 7.6, 0);
    pendulum.add(chain, ball, band);
    group.add(pendulum);
    hazards.push({ mesh: pendulum, kind: 'pendulum', speed: 1.5, radius: 6.2, phase: 0, angle: 0, hitX: 0, hitY: 1.4, hitZ: 0, hitR: 1.05, hitVx: 0, hitVz: 0 });
  } else if (arenaId === 'ice_kingdom') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const crystal = new THREE.Mesh(
        new THREE.ConeGeometry(1.6 + (i % 2) * 0.85, 7.5 + (i % 3) * 3.2, 6),
        new THREE.MeshPhysicalMaterial({ color: '#7dd3fc', roughness: 0.1, metalness: 0.18, clearcoat: 1, transparent: true, opacity: 0.88 })
      );
      crystal.position.set(Math.cos(a) * 20, 1.8, Math.sin(a) * 20);
      crystal.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.16;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.6, 8), std('#78350f', 0.85));
      trunk.position.set(Math.cos(a + 0.35) * 24, -0.4, Math.sin(a + 0.35) * 24);
      const bough1 = new THREE.Mesh(new THREE.ConeGeometry(1.65, 3.0, 9), glossy('#e0f2fe', 0.45, 0.04, 0.45));
      bough1.position.set(Math.cos(a + 0.35) * 24, 1.4, Math.sin(a + 0.35) * 24);
      const bough2 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.4, 9), glossy('#bae6fd', 0.42, 0.04, 0.5));
      bough2.position.set(Math.cos(a + 0.35) * 24, 3.1, Math.sin(a + 0.35) * 24);
      group.add(crystal, trunk, bough1, bough2);
    }
    // Dual shimmering Aurora Borealis arcs
    for (const [col, yOff, r] of [['#67e8f9', 12, 32], ['#a855f7', 15, 35]] as const) {
      const aurora = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.9, 8, 48, Math.PI),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.36 })
      );
      aurora.position.set(0, yOff, -26);
      aurora.rotation.x = 0.25;
      group.add(aurora);
    }
  } else if (arenaId === 'candy_land') {
    const lolliColors = ['#ec4899', '#38bdf8', '#facc15', '#a855f7'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 6.8, 12), glossy('#f8fafc', 0.3));
      stick.position.set(Math.cos(a) * 18.8, 2.3, Math.sin(a) * 18.8);
      const swirlTex = getLollipopSwirlTexture(lolliColors[i % lolliColors.length]);
      const candy = new THREE.Mesh(
        new THREE.CylinderGeometry(2.25, 2.25, 0.72, 24),
        new THREE.MeshPhysicalMaterial({ map: swirlTex, roughness: 0.16, clearcoat: 1 })
      );
      candy.rotation.x = Math.PI / 2;
      candy.rotation.y = a;
      candy.position.set(Math.cos(a) * 18.8, 6.0, Math.sin(a) * 18.8);
      group.add(stick, candy);

      const donut = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.56, 12, 22),
        glossy(lolliColors[(i + 2) % lolliColors.length], 0.2, 0.08, 0.92)
      );
      donut.position.set(Math.cos(a + 0.5) * 23, 3.2 + (i % 2) * 1.4, Math.sin(a + 0.5) * 23);
      group.add(donut);
      animatedProps.push({ obj: donut, rotY: 0.58, bobBaseY: donut.position.y, bobSpeed: 1.5 + i * 0.2, bobAmp: 0.5 });
    }
    for (const [bx, bz] of [[-6, 0], [6, 0]]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.15, 0.38, 22), glossy('#22c55e', 0.18, 0.08, 0.95));
      pad.position.set(bx, 0.19, bz);
      const padRing = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.12, 8, 26), new THREE.MeshBasicMaterial({ color: '#bbf7d0' }));
      padRing.rotation.x = Math.PI / 2;
      padRing.position.set(bx, 0.38, bz);
      group.add(pad, padRing);
      zones.push({ type: 'bounce', x: bx, z: bz, radius: 2.0, strength: 17 });
    }
    const patch = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.08, 24), glossy('#b45309', 0.12, 0.1, 1));
    patch.position.set(0, 0.04, 6);
    group.add(patch);
    zones.push({ type: 'sticky', x: 0, z: 6, radius: 2.7, strength: 0.45 });
  } else if (arenaId === 'space_station') {
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(12.5, 28, 22),
      std(0xffffff, 0.55)
    );
    (planet.material as THREE.MeshStandardMaterial).map = getPlanetTexture();
    planet.position.set(-28, 14, -44);
    const pRing = new THREE.Mesh(
      new THREE.TorusGeometry(18.8, 2.1, 6, 44),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.62 })
    );
    pRing.rotation.x = Math.PI * 0.42;
    pRing.rotation.y = 0.3;
    pRing.position.copy(planet.position);
    group.add(planet, pRing);
    animatedProps.push({ obj: planet, rotY: 0.06 });

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.76, 4.8, 10), metal('#475569', 0.24, 0.88));
      pylon.position.set(Math.cos(a) * (def.radius + 1.8), 1.5, Math.sin(a) * (def.radius + 1.8));
      const core = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: getRadialGlowTexture('#22d3ee'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      core.scale.set(2.4, 2.4, 1);
      core.position.set(Math.cos(a) * (def.radius + 1.8), 4.1, Math.sin(a) * (def.radius + 1.8));
      group.add(pylon, core);
      animatedProps.push({ obj: core, bobBaseY: 4.1, bobSpeed: 2.4, bobAmp: 0.35 });
    }
    const starGeo = new THREE.BufferGeometry();
    const verts: number[] = [];
    for (let i = 0; i < 360; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 82 + Math.random() * 20;
      verts.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    group.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#e2e8f0', size: 0.82 })));

    const sweeper = new THREE.Group();
    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.0, 12), metal('#334155', 0.24, 0.88));
    emitter.position.y = 1.0;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 11.5, 10), new THREE.MeshBasicMaterial({ color: '#22d3ee' }));
    beam.rotation.z = Math.PI / 2;
    beam.position.set(5.75, 0.85, 0);
    sweeper.add(emitter, beam);
    group.add(sweeper);
    obstacles.push({ kind: 'cylinder', x: 0, z: 0, radius: 0.55, height: 2.0 });
    hazards.push({
      mesh: sweeper,
      kind: 'sweeper',
      speed: 0.72,
      radius: 11.5,
      armLength: 11.5,
      armRadius: 0.28,
      phase: 0,
      angle: 0,
      hitX: 5.75,
      hitY: 0.85,
      hitZ: 0,
      hitR: 0.28,
      segStartX: 0,
      segStartZ: 0,
      segEndX: 11.5,
      segEndZ: 0,
      hitMinY: 0.25,
      hitMaxY: 1.45,
    });
  } else {
    // desert_temple
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 11.5, 2.4), std('#eab875', 0.78));
      pillar.position.set(Math.cos(a) * 18.8, 3.7, Math.sin(a) * 18.8);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.8, 4), metal('#fbbf24', 0.18, 0.92));
      cap.position.set(Math.cos(a) * 18.8, 10.6, Math.sin(a) * 18.8);
      cap.rotation.y = Math.PI / 4;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.45, 0.8, 10), metal('#451a03', 0.4, 0.7));
      bowl.position.set(Math.cos(a) * (def.radius + 1.25), 1.4, Math.sin(a) * (def.radius + 1.25));
      const flame = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: getRadialGlowTexture('#fb923c'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      flame.scale.set(2.4, 2.4, 1);
      flame.position.set(Math.cos(a) * (def.radius + 1.25), 2.35, Math.sin(a) * (def.radius + 1.25));
      group.add(pillar, cap, bowl, flame);
      animatedProps.push({ obj: flame, bobBaseY: 2.35, bobSpeed: 5.5 + i, bobAmp: 0.16 });
    }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 1.45), std('#b45309', 0.72));
    wall.position.set(0, 1.1, -5.5);
    wall.castShadow = true;
    const rune = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 1.52), new THREE.MeshBasicMaterial({ color: '#facc15' }));
    wall.add(rune);
    group.add(wall);
    hazards.push({
      mesh: wall,
      kind: 'wall',
      speed: 1.15,
      radius: 7.5,
      phase: 0,
      angle: 0,
      hitX: 0,
      hitY: 1.1,
      hitZ: -5.5,
      hitR: 1.7,
      halfW: 1.7,
      halfD: 0.725,
      hitHeight: 2.25,
      hitVx: 0,
    });
  }

  // ---- MODE-SPECIFIC ARENA OVERLAYS ----
  let controlRing: THREE.Mesh | undefined;
  if (modeId === 'king_of_bomb') {
    controlRing = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 4.8, 40),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    controlRing.rotation.x = -Math.PI / 2;
    controlRing.position.y = 0.06;
    group.add(controlRing);
  }

  if (modeId === 'bomb_hockey') {
    for (const side of [-1, 1]) {
      const teamColor = side === -1 ? '#ef4444' : '#3b82f6';
      const goal = new THREE.Group();
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 3.2, 12), glossy(teamColor, 0.2, 0.4, 0.9));
      postL.position.set(0, 1.6, -3.5);
      const postR = postL.clone();
      postR.position.z = 3.5;
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 7.45), glossy(teamColor, 0.2, 0.4, 0.9));
      cross.position.set(0, 3.1, 0);
      const floorZone = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 7.0),
        new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
      );
      floorZone.rotation.x = -Math.PI / 2;
      floorZone.position.set(side * 0.9, 0.07, 0);
      const gx = side * (def.radius - 1.2);
      goal.position.set(gx, 0, 0);
      goal.add(postL, postR, cross, floorZone);
      group.add(goal);
      goalMeshes.push(goal);
      obstacles.push({ kind: 'cylinder', x: gx, z: -3.5, radius: 0.3, height: 3.2 });
      obstacles.push({ kind: 'cylinder', x: gx, z: 3.5, radius: 0.3, height: 3.2 });
    }
  }

  const update = (time: number, dt: number) => {
    if (conveyorTex) {
      conveyorTex.offset.y -= dt * 0.9;
    }
    if (scrollingSeaTex) {
      scrollingSeaTex.offset.x += dt * (arenaId === 'volcano' ? 0.03 : 0.02);
      scrollingSeaTex.offset.y += dt * (arenaId === 'volcano' ? 0.015 : 0.012);
    }

    for (const p of animatedProps) {
      if (p.rotY) p.obj.rotation.y += p.rotY * dt;
      if (p.rotZ) p.obj.rotation.z += p.rotZ * dt;
      if (p.bobBaseY !== undefined && p.bobSpeed && p.bobAmp) {
        p.obj.position.y = p.bobBaseY + Math.sin(time * p.bobSpeed) * p.bobAmp;
      }
    }

    for (const plat of platforms) {
      if (plat.moving && plat.mesh) {
        plat.x = plat.moving.baseX + Math.sin(time * plat.moving.speed + plat.moving.phase) * plat.moving.ampX;
        plat.z = plat.moving.baseZ + Math.cos(time * plat.moving.speed + plat.moving.phase) * plat.moving.ampZ;
        plat.mesh.position.x = plat.x;
        plat.mesh.position.z = plat.z;
      }
      if (plat.crumble && plat.mesh) {
        if (plat.fallen) {
          plat.mesh.position.y = Math.max(-16, plat.mesh.position.y - dt * 14);
        } else if ((plat.crumbleTimer || 0) > 0) {
          plat.mesh.position.x = plat.x + Math.sin(time * 48) * 0.14;
        }
      }
    }

    for (const h of hazards) {
      if (h.kind === 'sweeper') {
        h.angle += h.speed * dt;
        h.mesh.rotation.y = h.angle;
        const len = h.armLength ?? h.radius;
        const dirX = Math.cos(-h.angle);
        const dirZ = Math.sin(-h.angle);
        h.segStartX = 0;
        h.segStartZ = 0;
        h.segEndX = dirX * len;
        h.segEndZ = dirZ * len;
        h.hitX = dirX * (len * 0.5);
        h.hitZ = dirZ * (len * 0.5);
      } else if (h.kind === 'pendulum') {
        const swing = Math.sin(time * h.speed + h.phase) * 0.95;
        h.mesh.rotation.x = swing;
        const prevZ = h.hitZ;
        h.hitX = 0;
        h.hitY = 7.6 - Math.cos(swing) * 6.2;
        // Three.js rotation.x rotates (0, -L, 0) to (0, -L*cos(s), -L*sin(s))
        h.hitZ = -Math.sin(swing) * 6.2;
        h.hitVz = dt > 0.0001 ? (h.hitZ - prevZ) / dt : 0;
      } else if (h.kind === 'wall') {
        const prevX = h.hitX;
        const wx = Math.sin(time * h.speed + h.phase) * h.radius;
        h.mesh.position.x = wx;
        h.hitX = wx;
        h.hitZ = -5.5;
        h.hitVx = dt > 0.0001 ? (wx - prevX) / dt : 0;
      }
    }
  };

  return {
    group,
    platforms,
    zones,
    obstacles,
    hazards,
    animatedProps,
    conveyorTex,
    controlRing,
    goalMeshes,
    radius: def.radius,
    friction: def.friction,
    gravityScale: def.gravityScale,
    update,
  };
}
