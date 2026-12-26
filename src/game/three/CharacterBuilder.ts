import * as THREE from 'three';
import { CHARACTER_MAP } from '../catalog';
import type { PlayerLoadout } from '../types';
import { createNameSprite, getContactShadowTexture, getRadialGlowTexture } from './textures';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  carryMount: THREE.Group;
  shieldMesh: THREE.Mesh;
  freezeMesh: THREE.Mesh;
  tagHalo: THREE.Group;
  dizzyStars: THREE.Group;
  crownMesh: THREE.Group;
  readyRing: THREE.Mesh;
  shadow: THREE.Mesh;
  nameSprite?: THREE.Sprite;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  propeller?: THREE.Group;
}

const stdMat = (color: string | number, roughness = 0.45, metalness = 0.08) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const glossyMat = (color: string | number, roughness = 0.24, metalness = 0.14, clearcoat = 0.72) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness: 0.18,
  });

const metalMat = (color: string | number, roughness = 0.22, metalness = 0.88) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function makeTorsoGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, 0.36),
    new THREE.Vector2(0.28, 0.38),
    new THREE.Vector2(0.38, 0.48),
    new THREE.Vector2(0.41, 0.65),
    new THREE.Vector2(0.37, 0.88),
    new THREE.Vector2(0.27, 1.02),
    new THREE.Vector2(0.16, 1.07),
    new THREE.Vector2(0.01, 1.08),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.computeVertexNormals();
  return geo;
}

function makeBootGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.02),
    new THREE.Vector2(0.15, -0.01),
    new THREE.Vector2(0.17, 0.06),
    new THREE.Vector2(0.14, 0.16),
    new THREE.Vector2(0.11, 0.2),
    new THREE.Vector2(0.01, 0.2),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

let cachedTorsoGeo: THREE.LatheGeometry | null = null;
let cachedBootGeo: THREE.LatheGeometry | null = null;

function buildHat(hatId: string, headGroup: THREE.Group, primaryHex: string): THREE.Group | undefined {
  let propeller: THREE.Group | undefined;
  if (hatId === 'hat_cap') {
    const cap = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.495, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      glossyMat('#ef4444', 0.32, 0.08, 0.5)
    );
    dome.position.y = 0.06;
    const panel = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 14),
      stdMat('#ffffff', 0.45)
    );
    panel.position.set(0, 0.29, 0.415);
    panel.rotation.x = -0.35;
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.42, 0.06, 18, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
      glossyMat('#facc15', 0.28, 0.1, 0.55)
    );
    brim.position.set(0, 0.08, 0.32);
    brim.rotation.x = 0.16;
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), glossyMat('#facc15', 0.25));
    button.position.y = 0.56;
    cap.add(dome, panel, brim, button);
    cap.position.y = 0.08;
    headGroup.add(cap);
  } else if (hatId === 'hat_crown') {
    const crown = new THREE.Group();
    const goldMat = metalMat('#fbbf24', 0.18, 0.92);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.2, 16), goldMat);
    const liner = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), stdMat('#dc2626', 0.72));
    liner.position.y = 0.02;
    crown.add(band, liner);
    const gemColors = ['#ef4444', '#38bdf8', '#22c55e', '#a855f7', '#ec4899'];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.25, 8), goldMat);
      tip.position.set(Math.sin(a) * 0.28, 0.2, Math.cos(a) * 0.28);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), glossyMat('#fef9c3', 0.15, 0.3, 1));
      pearl.position.set(Math.sin(a) * 0.28, 0.33, Math.cos(a) * 0.28);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), glossyMat(gemColors[i], 0.1, 0.2, 1));
      gem.position.set(Math.sin(a) * 0.34, 0.01, Math.cos(a) * 0.34);
      crown.add(tip, pearl, gem);
    }
    crown.position.y = 0.49;
    headGroup.add(crown);
  } else if (hatId === 'hat_propeller') {
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.475, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      glossyMat('#38bdf8', 0.4, 0.05, 0.35)
    );
    beanie.position.y = 0.11;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 22), stdMat('#ef4444', 0.55));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.14;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 8), metalMat('#facc15', 0.22, 0.8));
    stem.position.y = 0.63;
    propeller = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), metalMat('#f8fafc', 0.2, 0.85));
    const blade1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.52, 4, 8), glossyMat('#ef4444', 0.28));
    blade1.rotation.z = Math.PI / 2;
    const blade2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.52, 4, 8), glossyMat('#facc15', 0.28));
    blade2.rotation.x = Math.PI / 2;
    propeller.add(hub, blade1, blade2);
    propeller.position.y = 0.72;
    headGroup.add(beanie, band, stem, propeller);
  } else if (hatId === 'hat_tophat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.065, 24), glossyMat('#1e293b', 0.38, 0.15, 0.45));
    brim.position.y = 0.44;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.29, 0.48, 22), stdMat('#0f172a', 0.45, 0.12));
    top.position.y = 0.7;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.312, 0.305, 0.1, 22), glossyMat(primaryHex, 0.28, 0.15, 0.7));
    ribbon.position.y = 0.52;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), metalMat('#fbbf24', 0.2, 0.92));
    buckle.position.set(0, 0.52, 0.31);
    headGroup.add(brim, top, ribbon, buckle);
  } else if (hatId === 'hat_bucket') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.58), glossyMat('#f97316', 0.36, 0.08, 0.5));
    base.position.y = 0.43;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.58, 18), glossyMat('#f97316', 0.36, 0.08, 0.5));
    cone.position.y = 0.73;
    const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.09, 18), stdMat('#f8fafc', 0.25, 0.35));
    stripe1.position.y = 0.72;
    const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.08, 18), stdMat('#f8fafc', 0.25, 0.35));
    stripe2.position.y = 0.57;
    headGroup.add(base, cone, stripe1, stripe2);
  }
  return propeller;
}

function buildFaceAccessory(faceId: string, headGroup: THREE.Group) {
  if (faceId === 'face_shades') {
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: '#09090b',
      roughness: 0.08,
      metalness: 0.75,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    });
    const frameMat = metalMat('#f8fafc', 0.2, 0.75);
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.12, 0.06, 14), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.scale.set(1.12, 1, 0.78);
      lens.position.set(s * 0.165, 0.06, 0.45);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.018, 6, 16), frameMat);
      rim.scale.set(1.12, 0.78, 1);
      rim.position.set(s * 0.165, 0.06, 0.47);
      headGroup.add(lens, rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.04), frameMat);
    bridge.position.set(0, 0.08, 0.46);
    headGroup.add(bridge);
  } else if (faceId === 'face_visor') {
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.47, 0.46, 0.2, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
      new THREE.MeshPhysicalMaterial({
        color: '#06b6d4',
        emissive: '#0891b2',
        emissiveIntensity: 0.35,
        roughness: 0.1,
        metalness: 0.45,
        clearcoat: 1,
        side: THREE.DoubleSide,
      })
    );
    visor.position.set(0, 0.06, 0.04);
    const topBar = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.025, 6, 18, Math.PI * 0.68), metalMat('#e2e8f0', 0.2, 0.85));
    topBar.rotation.x = Math.PI / 2;
    topBar.rotation.z = Math.PI * 0.16;
    topBar.position.set(0, 0.16, 0.04);
    headGroup.add(visor, topBar);
  } else if (faceId === 'face_mustache') {
    const mMat = stdMat('#3f2305', 0.72);
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.08, 0.455),
        new THREE.Vector3(s * 0.11, -0.075, 0.465),
        new THREE.Vector3(s * 0.23, -0.11, 0.42),
        new THREE.Vector3(s * 0.28, -0.04, 0.39),
      ]);
      const geo = new THREE.TubeGeometry(curve, 12, 0.042, 8, false);
      headGroup.add(new THREE.Mesh(geo, mMat));
    }
  } else if (faceId === 'face_monocle') {
    const goldMat = metalMat('#fbbf24', 0.16, 0.94);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 20), goldMat);
    rim.position.set(0.165, 0.06, 0.46);
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.115, 18),
      new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.38, roughness: 0.06, clearcoat: 1 })
    );
    glass.position.set(0.165, 0.06, 0.465);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.01, 6, 12, Math.PI), goldMat);
    chain.position.set(0.29, -0.06, 0.42);
    chain.rotation.z = -0.6;
    headGroup.add(rim, glass, chain);
  }
}

export function buildCharacter(
  loadout: PlayerLoadout,
  options?: { name?: string; isHost?: boolean; showName?: boolean; showReadyRing?: boolean }
): CharacterRig {
  const def = CHARACTER_MAP[loadout.characterId] || CHARACTER_MAP.rookie;
  const primary = loadout.skinColor || def.defaultColor;
  const secondary = def.secondaryColor;
  const accent = def.accentColor;

  if (!cachedTorsoGeo) cachedTorsoGeo = makeTorsoGeometry();
  if (!cachedBootGeo) cachedBootGeo = makeBootGeometry();

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Crisp grounded contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 1.48),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Lobby ready ring
  const readyRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.88, 32),
    new THREE.MeshBasicMaterial({ color: '#22c55e', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  readyRing.rotation.x = -Math.PI / 2;
  readyRing.position.y = 0.05;
  readyRing.visible = Boolean(options?.showReadyRing);
  root.add(readyRing);

  // ---- SCULPTED VINYL-TOY TORSO ----
  const torsoMat =
    loadout.characterId === 'robot'
      ? metalMat(primary, 0.24, 0.82)
      : glossyMat(primary, 0.3, 0.1, 0.68);
  const torso = new THREE.Mesh(cachedTorsoGeo, torsoMat);
  torso.scale.set(1.06, 1.0, 0.94);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Sculpted neck collar rim
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.06, 10, 20),
    glossyMat(secondary, 0.42, 0.15, 0.45)
  );
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 1.05;
  bodyPivot.add(collarRing);

  // Puffy layered shoulder pads with metallic trim
  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 14, 10),
      glossyMat(accent, 0.26, 0.35, 0.8)
    );
    pad.position.set(s * 0.4, 0.93, 0);
    pad.scale.set(1.08, 0.72, 1.0);
    pad.castShadow = true;
    bodyPivot.add(pad);
  }

  // Sculpted utility belt + beveled gold/accent buckle
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.058, 10, 24),
    stdMat(secondary, 0.58, 0.12)
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.05, 0.94, 1);
  belt.position.y = 0.54;
  bodyPivot.add(belt);

  const buckleFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.14, 0.08),
    metalMat(accent, 0.2, 0.88)
  );
  buckleFrame.position.set(0, 0.54, 0.37);
  const buckleCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.07, 0.09),
    stdMat(secondary, 0.45)
  );
  buckleCore.position.set(0, 0.54, 0.375);
  bodyPivot.add(buckleFrame, buckleCore);

  // Layered chest emblem badge
  const badgeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.04, 18), metalMat(accent, 0.2, 0.88));
  badgeRim.rotation.x = Math.PI / 2;
  badgeRim.position.set(0, 0.8, 0.36);
  const badgeCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 16), glossyMat(secondary, 0.25, 0.2, 0.85));
  badgeCenter.rotation.x = Math.PI / 2;
  badgeCenter.position.set(0, 0.8, 0.365);
  bodyPivot.add(badgeRim, badgeCenter);

  // Costume extras
  if (loadout.costumeId === 'costume_cape') {
    const capeShape = new THREE.Shape();
    capeShape.moveTo(-0.26, 0);
    capeShape.lineTo(0.26, 0);
    capeShape.lineTo(0.38, -0.68);
    capeShape.quadraticCurveTo(0, -0.78, -0.38, -0.68);
    capeShape.closePath();
    const capeGeo = new THREE.ExtrudeGeometry(capeShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
    const cape = new THREE.Mesh(capeGeo, stdMat('#dc2626', 0.68));
    cape.position.set(0, 1.0, -0.31);
    cape.rotation.x = 0.24;
    cape.castShadow = true;
    const claspL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), metalMat('#fbbf24', 0.2, 0.92));
    claspL.position.set(-0.24, 0.99, -0.27);
    const claspR = claspL.clone();
    claspR.position.x = 0.24;
    bodyPivot.add(cape, claspL, claspR);
  } else if (loadout.costumeId === 'costume_backpack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.22), metalMat('#64748b', 0.28, 0.78));
    pack.position.set(0, 0.77, -0.34);
    for (const s of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.24, 6, 10), metalMat('#e2e8f0', 0.22, 0.85));
      tank.position.set(s * 0.14, 0.74, -0.44);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 0.12, 10), metalMat('#1e293b', 0.3, 0.8));
      nozzle.position.set(s * 0.14, 0.54, -0.44);
      const glow = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 8), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      glow.rotation.x = Math.PI;
      glow.position.set(s * 0.14, 0.41, -0.44);
      bodyPivot.add(tank, nozzle, glow);
    }
    bodyPivot.add(pack);
  } else if (loadout.costumeId === 'costume_bowtie') {
    const bowMat = glossyMat('#ec4899', 0.28, 0.08, 0.65);
    const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.19, 10), bowMat);
    bowL.rotation.z = -Math.PI / 2;
    bowL.position.set(-0.095, 0.96, 0.36);
    const bowR = bowL.clone();
    bowR.rotation.z = Math.PI / 2;
    bowR.position.x = 0.095;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glossyMat('#facc15', 0.25, 0.15, 0.7));
    knot.position.set(0, 0.96, 0.37);
    bodyPivot.add(bowL, bowR, knot);
  }

  // ---- OVERSIZED EXPRESSIVE HEAD ----
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.42;
  bodyPivot.add(headGroup);

  const headMat =
    loadout.characterId === 'robot'
      ? metalMat('#cbd5e1', 0.2, 0.88)
      : glossyMat(def.skinTone, 0.48, 0.02, 0.28);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.47, 26, 20), headMat);
  head.scale.set(1.06, 0.98, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  // Cute rounded ears (skipped for robot/astronaut helmet interiors)
  if (loadout.characterId !== 'robot' && loadout.characterId !== 'ninja') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), headMat);
      ear.scale.set(0.65, 1.05, 0.8);
      ear.position.set(s * 0.49, 0.01, -0.02);
      headGroup.add(ear);
    }
  }

  // Subtle cute button nose
  if (loadout.characterId !== 'robot') {
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      glossyMat(loadout.characterId === 'monster' ? '#16a34a' : '#f4a288', 0.38, 0.02, 0.45)
    );
    nose.scale.set(1.15, 0.85, 0.95);
    nose.position.set(0, -0.02, 0.465);
    headGroup.add(nose);
  }

  // Glossy layered cartoon eyes with iris color variety
  const irisHex =
    loadout.characterId === 'monster' ? '#facc15' :
    loadout.characterId === 'pirate' ? '#92400e' :
    loadout.characterId === 'ninja' ? '#ef4444' :
    loadout.characterId === 'astronaut' ? '#0284c7' :
    '#1e293b';

  const eyeWhiteMat = glossyMat('#ffffff', 0.12, 0.02, 1.0);
  const irisMat = glossyMat(irisHex, 0.1, 0.05, 1.0);
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#09090b' });
  const cheekMat = new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.48 });

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 12), eyeWhiteMat);
  eyeL.position.set(-0.16, 0.06, 0.385);
  eyeL.scale.set(0.95, 1.18, 0.65);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.16;

  const irisL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), irisMat);
  irisL.position.set(-0.15, 0.06, 0.435);
  irisL.scale.set(1, 1.08, 0.45);
  const irisR = irisL.clone();
  irisR.position.x = 0.15;

  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), pupilMat);
  pupilL.position.set(-0.15, 0.06, 0.46);
  const pupilR = pupilL.clone();
  pupilR.position.x = 0.15;

  const glintL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  glintL.position.set(-0.13, 0.095, 0.495);
  const glintR = glintL.clone();
  glintR.position.x = 0.17;

  // Eyelids for blinking animation
  const lidMat = stdMat(loadout.characterId === 'robot' ? '#94a3b8' : def.skinTone, 0.5);
  const leftEyelid = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    lidMat
  );
  leftEyelid.position.set(-0.16, 0.065, 0.39);
  leftEyelid.scale.set(0.98, 0.08, 0.72);
  const rightEyelid = leftEyelid.clone();
  rightEyelid.position.x = 0.16;

  // Rosy cheeks & cheeky smile
  const cheekL = new THREE.Mesh(new THREE.CircleGeometry(0.082, 14), cheekMat);
  cheekL.position.set(-0.285, -0.06, 0.378);
  cheekL.rotation.y = -0.5;
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.285;
  cheekR.rotation.y = 0.5;

  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.024, 8, 16, Math.PI), stdMat('#450a0a', 0.45));
  mouth.position.set(0, -0.1, 0.43);
  mouth.rotation.z = Math.PI;

  // Curved expressive eyebrows
  const browMat = stdMat(loadout.characterId === 'monster' ? '#064e3b' : '#1e293b', 0.65);
  const browL = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 6, 12, Math.PI * 0.8), browMat);
  browL.position.set(-0.16, 0.18, 0.415);
  browL.rotation.z = 0.28;
  const browR = browL.clone();
  browR.position.x = 0.16;
  browR.rotation.z = -0.28;

  headGroup.add(
    eyeL, eyeR, irisL, irisR, pupilL, pupilR, glintL, glintR,
    leftEyelid, rightEyelid, cheekL, cheekR, mouth, browL, browR
  );

  // ---- SIGNATURE CHARACTER SILHOUETTES ----
  if (loadout.characterId === 'rookie') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.055, 8, 24), glossyMat(primary, 0.35));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.22;
    const hairMat = glossyMat('#78350f', 0.55, 0.04, 0.28);
    const tuft1 = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.36, 10), hairMat);
    tuft1.position.set(0, 0.52, 0.08);
    tuft1.rotation.x = 0.42;
    const tuft2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 10), hairMat);
    tuft2.position.set(-0.19, 0.46, -0.02);
    tuft2.rotation.z = 0.55;
    const tuft3 = tuft2.clone();
    tuft3.position.x = 0.19;
    tuft3.rotation.z = -0.55;
    const tuftBack = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 10), hairMat);
    tuftBack.position.set(0, 0.45, -0.19);
    tuftBack.rotation.x = -0.55;
    headGroup.add(band, tuft1, tuft2, tuft3, tuftBack);
  } else if (loadout.characterId === 'bomber') {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      metalMat('#0f172a', 0.25, 0.85)
    );
    helm.position.y = 0.08;
    const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.495, 0.04, 8, 24), metalMat('#fb923c', 0.24, 0.82));
    helmRim.rotation.x = Math.PI / 2;
    helmRim.position.y = 0.09;
    const fuseBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.16, 14), metalMat('#fb923c', 0.25, 0.8));
    fuseBase.position.y = 0.56;
    const fuseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.62, 0),
      new THREE.Vector3(0.08, 0.78, -0.04),
      new THREE.Vector3(0.2, 0.84, 0.02),
    ]);
    const fuse = new THREE.Mesh(new THREE.TubeGeometry(fuseCurve, 12, 0.032, 8, false), stdMat('#fde68a', 0.88));
    const spark = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: getRadialGlowTexture('#facc15'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    spark.scale.set(0.38, 0.38, 1);
    spark.position.set(0.2, 0.84, 0.02);
    // Aviator goggles on forehead
    const gogStrap = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 6, 22), stdMat('#451a03', 0.7));
    gogStrap.rotation.x = Math.PI / 2;
    gogStrap.position.y = 0.24;
    for (const s of [-1, 1]) {
      const gRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 16), metalMat('#fb923c', 0.22, 0.82));
      gRim.position.set(s * 0.155, 0.24, 0.43);
      const gLens = new THREE.Mesh(
        new THREE.CircleGeometry(0.1, 14),
        glossyMat('#38bdf8', 0.08, 0.4, 1)
      );
      gLens.position.set(s * 0.155, 0.24, 0.45);
      headGroup.add(gRim, gLens);
    }
    headGroup.add(helm, helmRim, fuseBase, fuse, spark, gogStrap);
  } else if (loadout.characterId === 'ninja') {
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.485, 22, 16), stdMat('#0f172a', 0.72));
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.21, 0.18), stdMat(def.skinTone, 0.55));
    slot.position.set(0, 0.06, 0.37);
    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.475, 0.048, 8, 22), stdMat('#dc2626', 0.5));
    headband.rotation.x = Math.PI / 2;
    headband.position.y = 0.21;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.06), metalMat('#cbd5e1', 0.16, 0.94));
    plate.position.set(0, 0.22, 0.46);
    const tailCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.2, -0.45),
      new THREE.Vector3(-0.18, 0.15, -0.68),
      new THREE.Vector3(-0.26, 0.04, -0.92),
    ]);
    const tailCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 0.2, -0.45),
      new THREE.Vector3(0.18, 0.22, -0.68),
      new THREE.Vector3(0.26, 0.14, -0.9),
    ]);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 8, 20), stdMat('#dc2626', 0.6));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.02;
    headGroup.add(
      wrap, slot, headband, plate,
      new THREE.Mesh(new THREE.TubeGeometry(tailCurveL, 10, 0.042, 6, false), stdMat('#dc2626', 0.6)),
      new THREE.Mesh(new THREE.TubeGeometry(tailCurveR, 10, 0.042, 6, false), stdMat('#dc2626', 0.6))
    );
    bodyPivot.add(scarf);
    eyeL.position.z = 0.455;
    eyeR.position.z = 0.455;
    irisL.position.z = 0.49;
    irisR.position.z = 0.49;
    pupilL.position.z = 0.505;
    pupilR.position.z = 0.505;
    glintL.position.z = 0.53;
    glintR.position.z = 0.53;
  } else if (loadout.characterId === 'astronaut') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 24, 18),
      new THREE.MeshPhysicalMaterial({
        color: '#e0f2fe',
        roughness: 0.08,
        metalness: 0.18,
        transparent: true,
        opacity: 0.34,
        clearcoat: 1,
        depthWrite: false,
      })
    );
    shell.position.set(0, 0.02, 0.02);
    const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 10, 22), metalMat('#0ea5e9', 0.22, 0.78));
    helmRim.rotation.x = Math.PI / 2;
    helmRim.position.y = -0.34;
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), metalMat('#f97316', 0.26, 0.55));
      pod.rotation.z = Math.PI / 2;
      pod.position.set(s * 0.56, 0.04, 0);
      headGroup.add(pod);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 8), metalMat('#cbd5e1', 0.2, 0.9));
    antenna.position.set(0.38, 0.49, -0.04);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: '#fb923c' }));
    tip.position.set(0.38, 0.67, -0.04);
    // Chest life-support unit with LEDs
    const chestBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.1), metalMat('#e2e8f0', 0.25, 0.72));
    chestBox.position.set(0, 0.8, 0.37);
    const led1 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
    led1.position.set(-0.08, 0.82, 0.425);
    const led2 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    led2.position.set(0.08, 0.82, 0.425);
    headGroup.add(shell, helmRim, antenna, tip);
    bodyPivot.add(chestBox, led1, led2);
  } else if (loadout.characterId === 'pirate') {
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.46, 0.26, 3), stdMat('#1c1917', 0.65));
    hat.position.set(0, 0.44, 0.02);
    hat.rotation.y = Math.PI / 6;
    const goldTrim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.038, 8, 22), metalMat('#fbbf24', 0.2, 0.92));
    goldTrim.rotation.x = Math.PI / 2;
    goldTrim.position.y = 0.32;
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 8), stdMat('#ef4444', 0.6));
    plume.position.set(-0.28, 0.62, -0.05);
    plume.rotation.z = 0.52;
    const patch = new THREE.Mesh(new THREE.CircleGeometry(0.115, 14), stdMat('#0f172a', 0.5));
    patch.position.set(0.165, 0.06, 0.46);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.02, 6, 22), stdMat('#0f172a', 0.65));
    strap.rotation.set(0.38, 0.52, 0);
    const earring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 14), metalMat('#fbbf24', 0.16, 0.94));
    earring.position.set(-0.5, -0.1, 0);
    headGroup.add(hat, goldTrim, plume, patch, strap, earring);
  } else if (loadout.characterId === 'robot') {
    const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.36, 0.16), metalMat('#334155', 0.24, 0.85));
    visorFrame.position.set(0, 0.06, 0.38);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.28, 0.18), glossyMat('#09090b', 0.08, 0.7, 1));
    screen.position.set(0, 0.06, 0.385);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 16), metalMat('#14b8a6', 0.22, 0.82));
      ear.rotation.z = Math.PI / 2;
      ear.position.set(s * 0.52, 0.05, 0);
      const earCore = new THREE.Mesh(new THREE.CircleGeometry(0.085, 12), new THREE.MeshBasicMaterial({ color: '#fde047' }));
      earCore.rotation.y = s * (Math.PI / 2);
      earCore.position.set(s * 0.615, 0.05, 0);
      headGroup.add(ear, earCore);
    }
    const coilCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.46, 0),
      new THREE.Vector3(0.07, 0.55, 0),
      new THREE.Vector3(-0.07, 0.64, 0),
      new THREE.Vector3(0, 0.73, 0),
    ]);
    const antenna = new THREE.Mesh(new THREE.TubeGeometry(coilCurve, 14, 0.028, 8, false), metalMat('#cbd5e1', 0.18, 0.92));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshBasicMaterial({ color: '#fde047' }));
    bulb.position.y = 0.78;
    const bulbGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: getRadialGlowTexture('#fde047'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    bulbGlow.scale.set(0.45, 0.45, 1);
    bulbGlow.position.y = 0.78;
    headGroup.add(visorFrame, screen, antenna, bulb, bulbGlow);
    const robotEyeMat = new THREE.MeshPhysicalMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.5, roughness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.1 });
    eyeL.material = robotEyeMat;
    eyeR.material = robotEyeMat;
    eyeL.position.z = 0.475;
    eyeR.position.z = 0.475;
    irisL.visible = false;
    irisR.visible = false;
    pupilL.visible = false;
    pupilR.visible = false;
    glintL.visible = false;
    glintR.visible = false;
  } else if (loadout.characterId === 'chef') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.28, 18), stdMat('#f8fafc', 0.65));
    band.position.y = 0.46;
    const puffMat = stdMat('#ffffff', 0.7);
    const centerPuff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), puffMat);
    centerPuff.position.set(0, 0.74, 0);
    headGroup.add(band, centerPuff);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), puffMat);
      p.position.set(Math.cos(a) * 0.25, 0.67, Math.sin(a) * 0.25);
      headGroup.add(p);
    }
    // Curled handlebar mustache
    for (const s of [-1, 1]) {
      const mc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.09, 0.46),
        new THREE.Vector3(s * 0.12, -0.08, 0.465),
        new THREE.Vector3(s * 0.24, -0.12, 0.42),
        new THREE.Vector3(s * 0.29, -0.04, 0.39),
      ]);
      headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(mc, 10, 0.045, 8, false), stdMat('#451a03', 0.76)));
    }
    const neckerchief = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.065, 8, 18), stdMat('#e11d48', 0.58));
    neckerchief.rotation.x = Math.PI / 2;
    neckerchief.position.y = 1.03;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.08), stdMat('#ffffff', 0.68));
    apron.position.set(0, 0.62, 0.35);
    bodyPivot.add(neckerchief, apron);
  } else if (loadout.characterId === 'monster') {
    const hornMat = glossyMat('#a855f7', 0.26, 0.12, 0.75);
    for (const s of [-1, 1]) {
      const hc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.24, 0.36, 0.02),
        new THREE.Vector3(s * 0.36, 0.54, 0.05),
        new THREE.Vector3(s * 0.31, 0.72, -0.02),
      ]);
      headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hc, 10, 0.078, 10, false), hornMat));
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 7), glossyMat('#fefce8', 0.25));
      tusk.position.set(s * 0.085, -0.1, 0.455);
      tusk.rotation.x = Math.PI;
      headGroup.add(tusk);
    }
    // Cute spotted belly patch & dorsal spines
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), stdMat('#86efac', 0.55));
    belly.scale.set(1.0, 1.1, 0.45);
    belly.position.set(0, 0.72, 0.31);
    bodyPivot.add(belly);
    for (let i = 0; i < 3; i++) {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 7), glossyMat('#a855f7', 0.3));
      spine.position.set(0, 0.92 - i * 0.18, -0.36);
      spine.rotation.x = -0.85;
      bodyPivot.add(spine);
    }
  }

  // Optional equipped cosmetic hat & face accessory
  const propeller = buildHat(loadout.hatId, headGroup, primary);
  buildFaceAccessory(loadout.faceId, headGroup);

  // ---- ARMS & SCULPTED OVERSIZED GLOVE HANDS (WITH THUMB!) ----
  const makeArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.46, 0.9, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.24, 8, 12), glossyMat(primary, 0.34, 0.08, 0.55));
    arm.position.set(side * 0.04, -0.15, 0);
    arm.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.044, 8, 16), glossyMat(accent, 0.28, 0.3, 0.65));
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.055, -0.25, 0.02);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 12), glossyMat('#f8fafc', 0.24, 0.08, 0.72));
    glove.position.set(side * 0.06, -0.35, 0.06);
    glove.scale.set(1.06, 0.94, 1.18);
    glove.castShadow = true;
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), glossyMat('#f8fafc', 0.24, 0.08, 0.72));
    thumb.position.set(side * -0.09, -0.32, 0.14);
    g.add(arm, cuff, glove, thumb);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.06, -0.34, 0.15);
  rightArm.add(weaponMount);

  const carryMount = new THREE.Group();
  carryMount.position.set(0, 2.12, 0.15);
  bodyPivot.add(carryMount);

  // ---- LEGS & SCULPTED CHUNKY BOOTS ----
  const makeLeg = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.2, 0.42, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.16, 8, 12), stdMat(secondary, 0.48, 0.1));
    leg.position.set(0, -0.14, 0);
    leg.castShadow = true;
    const boot = new THREE.Mesh(cachedBootGeo!, glossyMat('#1e293b', 0.28, 0.2, 0.6));
    boot.scale.set(0.95, 1.0, 1.45);
    boot.position.set(0, -0.4, 0.08);
    boot.castShadow = true;
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14), glossyMat(accent, 0.35, 0.2));
    sole.scale.set(1.0, 1.0, 1.48);
    sole.position.set(0, -0.41, 0.08);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.09), glossyMat(accent, 0.3, 0.35));
    strap.position.set(0, -0.27, 0.15);
    g.add(leg, boot, sole, strap);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // ---- STATUS EFFECTS ----
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.16, 22, 16),
    new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      clearcoat: 1,
      depthWrite: false,
    })
  );
  shieldMesh.position.y = 1.04;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const freezeMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.12, 0),
    new THREE.MeshPhysicalMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.5,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1,
      depthWrite: false,
    })
  );
  freezeMesh.position.y = 1.04;
  freezeMesh.scale.set(0.95, 1.15, 0.95);
  freezeMesh.visible = false;
  root.add(freezeMesh);

  // Ticking bomb-tag warning halo above head
  const tagHalo = new THREE.Group();
  const tagOrb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), glossyMat('#ef4444', 0.2, 0.3, 0.9));
  const tagRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 8, 24), new THREE.MeshBasicMaterial({ color: '#facc15' }));
  tagRing.rotation.x = Math.PI / 2;
  tagHalo.add(tagOrb, tagRing);
  tagHalo.position.y = 2.45;
  tagHalo.visible = false;
  root.add(tagHalo);

  // Dizzy cartoon stars orbiting when ragdolled
  const dizzyStars = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), starMat);
    star.position.set(Math.cos(a) * 0.58, 0, Math.sin(a) * 0.58);
    dizzyStars.add(star);
  }
  dizzyStars.position.y = 2.12;
  dizzyStars.visible = false;
  root.add(dizzyStars);

  // Jeweled Host / Champion crown
  const crownMesh = new THREE.Group();
  const cgMat = metalMat('#fbbf24', 0.16, 0.94);
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.14, 12), cgMat);
  crownMesh.add(cBase);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.19, 6), cgMat);
    sp.position.set(Math.sin(a) * 0.18, 0.14, Math.cos(a) * 0.18);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), glossyMat('#ef4444', 0.15, 0.3, 1));
    pearl.position.set(Math.sin(a) * 0.18, 0.24, Math.cos(a) * 0.18);
    crownMesh.add(sp, pearl);
  }
  crownMesh.position.y = 2.3;
  crownMesh.visible = Boolean(options?.isHost);
  root.add(crownMesh);

  let nameSprite: THREE.Sprite | undefined;
  if (options?.showName && options.name) {
    nameSprite = createNameSprite(options.name, primary, options.isHost);
    nameSprite.position.y = options.isHost ? 2.82 : 2.42;
    root.add(nameSprite);
  }

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    carryMount,
    shieldMesh,
    freezeMesh,
    tagHalo,
    dizzyStars,
    crownMesh,
    readyRing,
    shadow,
    nameSprite,
    leftEyelid,
    rightEyelid,
    propeller,
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  speedNorm: number,
  grounded: boolean,
  animState: string,
  time: number,
  isCarrying = false
) {
  if (rig.propeller) {
    rig.propeller.rotation.y += 0.28;
  }

  // Natural blinking
  const blinkPhase = (time * 0.7 + rig.root.id * 0.37) % 4.0;
  const lidScale = blinkPhase > 3.85 ? 1.1 : 0.08;
  rig.leftEyelid.scale.y = lidScale;
  rig.rightEyelid.scale.y = lidScale;

  if (animState === 'ragdoll') {
    rig.dizzyStars.visible = true;
    rig.dizzyStars.rotation.y = time * 8;
    rig.dizzyStars.position.y = 2.05 + Math.sin(time * 12) * 0.08;
    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, Math.PI * 0.45, 0.25);
    rig.bodyPivot.rotation.z = Math.sin(time * 18) * 0.55;
    rig.leftArm.rotation.x = -2.2;
    rig.rightArm.rotation.x = -2.2;
    rig.leftLeg.rotation.x = 0.6;
    rig.rightLeg.rotation.x = -0.6;
    return;
  }
  rig.dizzyStars.visible = false;

  if (animState === 'victory') {
    const hop = Math.abs(Math.sin(time * 6.5));
    rig.bodyPivot.position.y = hop * 0.42;
    rig.bodyPivot.rotation.y = Math.sin(time * 2.2) * 0.4;
    rig.leftArm.rotation.z = -2.45 + Math.sin(time * 12) * 0.28;
    rig.rightArm.rotation.z = 2.45 - Math.sin(time * 12) * 0.28;
    rig.leftArm.rotation.x = -0.2;
    rig.rightArm.rotation.x = -0.2;
    rig.leftLeg.rotation.x = hop * 0.35;
    rig.rightLeg.rotation.x = -hop * 0.35;
    rig.headGroup.rotation.z = Math.sin(time * 5.2) * 0.14;
    return;
  }

  rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.25);
  rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, 0.25);

  if (animState === 'punch') {
    rig.rightArm.rotation.x = -Math.PI * 0.58;
    rig.leftArm.rotation.x = 0.45;
    rig.bodyPivot.rotation.y = 0.45;
    return;
  }
  if (animState === 'kick') {
    rig.rightLeg.rotation.x = -1.35;
    rig.leftLeg.rotation.x = 0.2;
    rig.bodyPivot.rotation.x = -0.22;
    rig.leftArm.rotation.x = -0.7;
    rig.rightArm.rotation.x = 0.6;
    return;
  }
  if (animState === 'emote') {
    rig.bodyPivot.position.y = Math.abs(Math.sin(time * 10)) * 0.28;
    rig.leftArm.rotation.z = -2.35 + Math.sin(time * 14) * 0.35;
    rig.rightArm.rotation.z = 2.35 - Math.sin(time * 14) * 0.35;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
    rig.headGroup.rotation.z = Math.sin(time * 7) * 0.14;
    return;
  }
  if (animState === 'pose_flex') {
    rig.leftArm.rotation.z = -1.45;
    rig.rightArm.rotation.z = 1.45;
    rig.leftArm.rotation.x = -0.3;
    rig.rightArm.rotation.x = -0.3;
    rig.bodyPivot.position.y = Math.sin(time * 3) * 0.04;
    return;
  }
  if (animState === 'pose_wave') {
    rig.rightArm.rotation.z = 2.2 + Math.sin(time * 7) * 0.35;
    rig.leftArm.rotation.z = -0.2;
    rig.bodyPivot.position.y = Math.sin(time * 3.5) * 0.04;
    return;
  }

  rig.bodyPivot.rotation.y = THREE.MathUtils.lerp(rig.bodyPivot.rotation.y, 0, 0.22);
  rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, -0.14, 0.22);
  rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0.14, 0.22);
  rig.headGroup.rotation.z = THREE.MathUtils.lerp(rig.headGroup.rotation.z, 0, 0.2);

  if (!grounded) {
    rig.leftLeg.rotation.x = 0.55;
    rig.rightLeg.rotation.x = -0.45;
    rig.leftArm.rotation.x = isCarrying ? -2.4 : -0.8;
    rig.rightArm.rotation.x = isCarrying ? -2.4 : -0.8;
    rig.bodyPivot.position.y = 0;
    return;
  }

  if (speedNorm > 0.08) {
    const cycle = time * (9 + speedNorm * 5);
    rig.leftLeg.rotation.x = Math.sin(cycle) * 0.85 * speedNorm;
    rig.rightLeg.rotation.x = -Math.sin(cycle) * 0.85 * speedNorm;
    rig.leftArm.rotation.x = isCarrying ? -2.3 : -Math.sin(cycle) * 0.72 * speedNorm;
    rig.rightArm.rotation.x = isCarrying ? -2.3 : Math.sin(cycle) * 0.72 * speedNorm;
    rig.bodyPivot.position.y = Math.abs(Math.sin(cycle)) * 0.14 * speedNorm;
    rig.headGroup.rotation.x = 0.08 * speedNorm;
  } else {
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, 0, 0.25);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0, 0.25);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, isCarrying ? -2.3 : 0, 0.22);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, isCarrying ? -2.3 : 0, 0.22);
    rig.bodyPivot.position.y = Math.sin(time * 3.0) * 0.035;
    rig.headGroup.rotation.x = Math.sin(time * 1.5) * 0.04;
  }
}
