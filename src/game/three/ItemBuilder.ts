import * as THREE from 'three';
import { BOMB_MAP, WEAPON_MAP } from '../catalog';
import type { BombType, GadgetType, WeaponType } from '../types';
import {
  getCoinFaceTexture,
  getHockeyBallTexture,
  getMalletStripeTexture,
  getRadialGlowTexture,
} from './textures';

const stdMat = (color: string | number, roughness = 0.4, metalness = 0.2) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const glossyMat = (color: string | number, roughness = 0.18, metalness = 0.25, clearcoat = 0.85) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat, clearcoatRoughness: 0.14 });

const metalMat = (color: string | number, roughness = 0.2, metalness = 0.9) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export function buildBombMesh(type: BombType): THREE.Group {
  const def = BOMB_MAP[type];
  const g = new THREE.Group();
  const scale = type === 'giant' ? 1.56 : 1.0;

  // Glossy painted enamel / forged metal shell
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.43 * scale, 22, 18),
    type === 'freeze'
      ? glossyMat(def.color, 0.12, 0.15, 1.0)
      : type === 'normal' || type === 'giant'
        ? glossyMat(def.color, 0.22, 0.72, 0.85)
        : glossyMat(def.color, 0.22, 0.25, 0.9)
  );
  body.castShadow = true;
  g.add(body);

  // Equator trim band for strong silhouette readability
  const eqBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.435 * scale, 0.032 * scale, 8, 24),
    metalMat(def.accent, 0.22, 0.82)
  );
  eqBand.rotation.x = Math.PI / 2;
  g.add(eqBand);

  // Type-signature details
  if (type === 'sticky') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const elev = Math.sin(a * 2) * 0.22;
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.14, 10), glossyMat(def.accent, 0.2, 0.1, 1));
      knob.position.set(Math.cos(a) * 0.41, elev, Math.sin(a) * 0.41);
      knob.lookAt(0, 0, 0);
      knob.rotateX(Math.PI / 2);
      g.add(knob);
    }
  } else if (type === 'bouncy') {
    for (const rot of [0, Math.PI / 2]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.062, 10, 22), glossyMat(def.accent, 0.25, 0.1, 0.85));
      ring.rotation.y = rot;
      g.add(ring);
    }
  } else if (type === 'freeze') {
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.56,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), iceMat);
      spike.position.set(Math.cos(a) * 0.42, (i % 2 === 0 ? 0.12 : -0.12), Math.sin(a) * 0.42);
      spike.lookAt(Math.cos(a) * 2, 0, Math.sin(a) * 2);
      spike.rotateX(Math.PI / 2);
      g.add(spike);
    }
  } else if (type === 'gravity') {
    const ringMat = new THREE.MeshBasicMaterial({ color: '#a5b4fc' });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.036, 8, 28), ringMat);
    ring1.rotation.x = Math.PI / 3;
    const ring2 = ring1.clone();
    ring2.rotation.y = Math.PI / 2;
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: getRadialGlowTexture('#818cf8'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.scale.set(1.2, 1.2, 1);
    g.add(ring1, ring2, glow);
  } else if (type === 'clone') {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 8, 22), glossyMat('#fef08a', 0.2, 0.2, 0.9));
    stripe.rotation.y = Math.PI / 2;
    g.add(stripe);
  } else if (type === 'swap') {
    const half = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 12, 0, Math.PI), glossyMat('#38bdf8', 0.18, 0.45, 0.95));
    g.add(half);
  } else if (type === 'giant') {
    // Reinforced steel cross bands
    const bandV = new THREE.Mesh(new THREE.TorusGeometry(0.44 * scale, 0.042 * scale, 8, 26), metalMat('#fef08a', 0.2, 0.9));
    g.add(bandV);
  }

  // Riveted collar cap + braided curved TubeGeometry fuse + glowing spark sprite
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.18 * scale, 0.15 * scale, 14),
    metalMat(def.accent, 0.2, 0.88)
  );
  cap.position.y = 0.4 * scale;
  const capLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.155 * scale, 0.025 * scale, 8, 16),
    metalMat('#cbd5e1', 0.2, 0.9)
  );
  capLip.rotation.x = Math.PI / 2;
  capLip.position.y = 0.47 * scale;

  const fuseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.46 * scale, 0),
    new THREE.Vector3(0.08 * scale, 0.62 * scale, 0),
    new THREE.Vector3(0.18 * scale, 0.69 * scale, 0.04 * scale),
  ]);
  const fuse = new THREE.Mesh(
    new THREE.TubeGeometry(fuseCurve, 12, 0.032 * scale, 8, false),
    stdMat('#d6c29f', 0.88)
  );

  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'spark';
  sparkGroup.position.set(0.18 * scale, 0.69 * scale, 0.04 * scale);
  const sparkCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.095 * scale, 0),
    new THREE.MeshBasicMaterial({ color: '#ffffff' })
  );
  const sparkHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getRadialGlowTexture(type === 'freeze' ? '#67e8f9' : '#facc15'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sparkHalo.scale.set(0.45 * scale, 0.45 * scale, 1);
  sparkGroup.add(sparkCore, sparkHalo);

  g.add(cap, capLip, fuse, sparkGroup);
  return g;
}

export function buildWeaponMesh(type: WeaponType): THREE.Group {
  const def = WEAPON_MAP[type];
  const g = new THREE.Group();

  if (type === 'foam_hammer' || type === 'spring_mallet') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.98, 12), stdMat('#92400e', 0.62));
    handle.position.y = 0.4;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.3, 12), stdMat('#1e293b', 0.72));
    grip.position.y = 0.08;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12), metalMat('#cbd5e1', 0.2, 0.9));
    collar.position.y = 0.66;
    const headTex = getMalletStripeTexture(def.color, def.accent);
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.68, 20),
      new THREE.MeshPhysicalMaterial({ map: headTex, roughness: 0.32, metalness: 0.08, clearcoat: 0.55 })
    );
    head.rotation.z = Math.PI / 2;
    head.position.y = 0.88;
    head.castShadow = true;
    const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.08, 20), glossyMat(def.accent, 0.22, 0.25, 0.85));
    capL.rotation.z = Math.PI / 2;
    capL.position.set(-0.35, 0.88, 0);
    const capR = capL.clone();
    capR.position.x = 0.35;
    g.add(handle, grip, collar, head, capL, capR);
    if (type === 'spring_mallet') {
      for (let i = 0; i < 3; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 16), metalMat('#e2e8f0', 0.18, 0.92));
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.56 + i * 0.06;
        g.add(coil);
      }
    }
  } else if (type === 'boxing_glove') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.68, 12), metalMat('#cbd5e1', 0.2, 0.9));
    stick.position.y = 0.25;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.22, 12), stdMat('#0f172a', 0.7));
    grip.position.y = 0.05;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.17, 16), glossyMat(def.accent, 0.32, 0.1, 0.55));
    cuff.position.y = 0.48;
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), glossyMat(def.color, 0.18, 0.12, 0.92));
    fist.scale.set(1.06, 0.94, 1.24);
    fist.position.y = 0.72;
    fist.castShadow = true;
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), glossyMat(def.color, 0.18, 0.12, 0.92));
    thumb.position.set(-0.24, 0.66, 0.14);
    g.add(stick, grip, cuff, fist, thumb);
  } else if (type === 'toy_bat') {
    const pts = [
      new THREE.Vector2(0.01, -0.08),
      new THREE.Vector2(0.085, -0.04),
      new THREE.Vector2(0.058, 0.04),
      new THREE.Vector2(0.062, 0.3),
      new THREE.Vector2(0.11, 0.72),
      new THREE.Vector2(0.155, 0.98),
      new THREE.Vector2(0.12, 1.12),
      new THREE.Vector2(0.01, 1.14),
    ];
    const batGeo = new THREE.LatheGeometry(pts, 18);
    batGeo.computeVertexNormals();
    const bat = new THREE.Mesh(batGeo, glossyMat(def.color, 0.24, 0.12, 0.85));
    bat.castShadow = true;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.28, 12), stdMat(def.accent, 0.62));
    grip.position.y = 0.12;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.128, 0.12, 18), glossyMat('#ffffff', 0.24));
    band.position.y = 0.82;
    g.add(bat, grip, band);
  } else if (type === 'rubber_chicken') {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.5, 10, 14), glossyMat(def.color, 0.28, 0.05, 0.65));
    body.position.y = 0.4;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), glossyMat(def.color, 0.28, 0.05, 0.65));
    head.position.set(0, 0.82, 0.06);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), glossyMat('#ef4444', 0.25));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.8, 0.19);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), glossyMat('#ffffff', 0.1));
      eye.position.set(s * 0.085, 0.88, 0.15);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), new THREE.MeshBasicMaterial({ color: '#09090b' }));
      pup.position.set(s * 0.085, 0.88, 0.185);
      g.add(eye, pup);
    }
    const comb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), glossyMat('#ef4444', 0.3));
    comb.scale.set(0.65, 1.2, 1.4);
    comb.position.set(0, 0.96, 0.05);
    g.add(body, head, beak, comb);
  } else {
    // Sculpted cartoon plunger using LatheGeometry
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.92, 12), stdMat('#a16207', 0.62));
    handle.position.y = 0.38;
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), metalMat('#cbd5e1', 0.2, 0.9));
    flange.position.y = 0.78;
    const cupPts = [
      new THREE.Vector2(0.05, 0.0),
      new THREE.Vector2(0.14, 0.08),
      new THREE.Vector2(0.24, 0.2),
      new THREE.Vector2(0.26, 0.28),
      new THREE.Vector2(0.21, 0.29),
    ];
    const cup = new THREE.Mesh(
      new THREE.LatheGeometry(cupPts, 20),
      new THREE.MeshPhysicalMaterial({ color: def.color, roughness: 0.24, clearcoat: 0.85, side: THREE.DoubleSide })
    );
    cup.position.y = 0.76;
    g.add(handle, flange, cup);
  }

  return g;
}

export function buildTrapMesh(type: GadgetType): THREE.Group {
  const g = new THREE.Group();
  if (type === 'banana_trap') {
    const peelMat = glossyMat('#facc15', 0.28, 0.05, 0.65);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.22, 0),
        new THREE.Vector3(Math.cos(a) * 0.16, 0.14, Math.sin(a) * 0.16),
        new THREE.Vector3(Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36),
      ]);
      const petal = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.068, 8, false), peelMat);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), stdMat('#78350f', 0.78));
      tip.position.set(Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36);
      g.add(petal, tip);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.16, 10), stdMat('#78350f', 0.72));
    stem.position.y = 0.28;
    g.add(stem);
  } else if (type === 'spring_trap') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.12, 22), metalMat('#334155', 0.3, 0.8));
    base.position.y = 0.06;
    for (let i = 0; i < 2; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 22), metalMat('#cbd5e1', 0.18, 0.92));
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.15 + i * 0.09;
      g.add(coil);
    }
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.09, 22), glossyMat('#22c55e', 0.22, 0.15, 0.85));
    pad.position.y = 0.31;
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.04, 8, 22), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.35;
    g.add(base, pad, padRing);
  } else if (type === 'smoke_bomb') {
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.8, roughness: 0.92 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.12 + (i % 2) * 0.35, 12, 10), cloudMat);
      puff.position.set(Math.cos(a) * 1.05, 1.08 + (i % 3) * 0.42, Math.sin(a) * 1.05);
      g.add(puff);
    }
  }
  return g;
}

export function buildHockeyBallMesh(): THREE.Group {
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 28, 22),
    new THREE.MeshPhysicalMaterial({
      map: getHockeyBallTexture(),
      roughness: 0.24,
      metalness: 0.62,
      clearcoat: 0.9,
    })
  );
  sphere.castShadow = true;
  const band1 = new THREE.Mesh(new THREE.TorusGeometry(1.11, 0.085, 10, 28), new THREE.MeshBasicMaterial({ color: '#f97316' }));
  const band2 = band1.clone();
  band2.rotation.y = Math.PI / 2;
  const beacon = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: getRadialGlowTexture('#facc15'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  beacon.scale.set(2.2, 2.2, 1);
  beacon.position.y = 1.1;
  g.add(sphere, band1, band2, beacon);
  return g;
}

export function buildCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const coinTex = getCoinFaceTexture();
  const edgeMat = metalMat('#f59e0b', 0.16, 0.95);
  const faceMat = new THREE.MeshStandardMaterial({
    map: coinTex,
    roughness: 0.18,
    metalness: 0.88,
    emissive: '#d97706',
    emissiveIntensity: 0.18,
  });
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.13, 24),
    [edgeMat, faceMat, faceMat]
  );
  coin.rotation.x = Math.PI / 2;
  coin.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 24), metalMat('#fef08a', 0.16, 0.94));
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: getRadialGlowTexture('#fde047'), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  glow.scale.set(1.15, 1.15, 1);
  g.add(coin, rim, glow);
  return g;
}
