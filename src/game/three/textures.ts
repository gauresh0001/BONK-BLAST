import * as THREE from 'three';
import type { ArenaId } from '../types';

const textureCache = new Map<string, THREE.Texture>();
let maxAnisotropy = 8;

export function setMaxTextureAnisotropy(val: number) {
  maxAnisotropy = Math.max(1, Math.min(16, val || 4));
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w = 512, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 4,
  repeatY = 4,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawNoiseOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  alpha: number,
  seed: number,
  size = 2
) {
  const rnd = seededRand(seed);
  for (let i = 0; i < count; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const light = rnd() > 0.5;
    ctx.fillStyle = light ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.15})`;
    ctx.fillRect(x, y, size + rnd() * size, size + rnd() * size);
  }
}

function drawBeveledRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  highlight: string,
  shadow: string,
  bevel = 6
) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);

  // Top & left highlight
  ctx.fillStyle = highlight;
  ctx.fillRect(x, y, w, bevel);
  ctx.fillRect(x, y, bevel, h);

  // Bottom & right shadow
  ctx.fillStyle = shadow;
  ctx.fillRect(x, y + h - bevel, w, bevel);
  ctx.fillRect(x + w - bevel, y, bevel, h);
}

export interface ArenaPbrTextures {
  map: THREE.Texture;
  bumpMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export function getArenaFloorTextures(arenaId: ArenaId): ArenaPbrTextures {
  const key = `floor_pbr_${arenaId}`;
  if (
    textureCache.has(`${key}_map`) &&
    textureCache.has(`${key}_bump`) &&
    textureCache.has(`${key}_rough`)
  ) {
    return {
      map: textureCache.get(`${key}_map`)!,
      bumpMap: textureCache.get(`${key}_bump`)!,
      roughnessMap: textureCache.get(`${key}_rough`)!,
    };
  }

  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);
  const rnd = seededRand(arenaId.length * 1337 + arenaId.charCodeAt(0) * 19);

  // Base bump/roughness defaults
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#a0a0a0';
  rctx.fillRect(0, 0, size, size);

  if (arenaId === 'volcano') {
    ctx.fillStyle = '#291e1c';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#d4d4d4';
    rctx.fillRect(0, 0, size, size);
    const tile = 128;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const shade = (x + y) % 2 === 0 ? '#4a3d39' : '#3a2f2c';
        drawBeveledRect(
          ctx,
          x * tile + 5,
          y * tile + 5,
          tile - 10,
          tile - 10,
          shade,
          'rgba(255,210,175,0.16)',
          'rgba(10,5,5,0.45)',
          8
        );
        drawBeveledRect(bctx, x * tile + 5, y * tile + 5, tile - 10, tile - 10, '#cfcfcf', '#efefef', '#404040', 9);
        rctx.fillStyle = (x + y) % 2 === 0 ? '#c8c8c8' : '#b2b2b2';
        rctx.fillRect(x * tile + 5, y * tile + 5, tile - 10, tile - 10);
      }
    }
    // Glowing magma fissures
    ctx.save();
    ctx.strokeStyle = '#ff4d00';
    ctx.lineWidth = 10;
    ctx.shadowColor = '#ff7b00';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.lineTo(256, 384);
    ctx.lineTo(512, 384);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    drawNoiseOverlay(ctx, size, size, 900, 0.08, 11, 3);
    drawNoiseOverlay(bctx, size, size, 700, 0.16, 12, 4);
  } else if (arenaId === 'sky_islands') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#4ade80');
    grad.addColorStop(1, '#22c55e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#cfcfcf';
    rctx.fillRect(0, 0, size, size);
    const tile = 128;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#5ce68a' : '#32ba68';
        ctx.fillRect(x * tile, y * tile, tile, tile);
        bctx.fillStyle = (x + y) % 2 === 0 ? '#a8a8a8' : '#969696';
        bctx.fillRect(x * tile, y * tile, tile, tile);
      }
    }
    // Stylized grass tufts & tiny daisies
    for (let i = 0; i < 420; i++) {
      const gx = rnd() * size;
      const gy = rnd() * size;
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(22,101,52,0.32)' : 'rgba(220,252,231,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (rnd() - 0.5) * 8, gy - 8 - rnd() * 6);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const fx = rnd() * size;
      const fy = rnd() * size;
      ctx.fillStyle = '#fefce8';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    drawNoiseOverlay(bctx, size, size, 900, 0.14, 22, 3);
  } else if (arenaId === 'toy_factory') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#686868';
    rctx.fillRect(0, 0, size, size);
    const tile = 128;
    const palette = ['#facc15', '#f1f5f9', '#38bdf8', '#f1f5f9'];
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const col = (x + y) % 2 === 0 ? palette[(x * 2 + y) % palette.length] : '#e2e8f0';
        drawBeveledRect(
          ctx,
          x * tile + 4,
          y * tile + 4,
          tile - 8,
          tile - 8,
          col,
          'rgba(255,255,255,0.45)',
          'rgba(15,23,42,0.22)',
          8
        );
        drawBeveledRect(bctx, x * tile + 4, y * tile + 4, tile - 8, tile - 8, '#d4d4d4', '#f8f8f8', '#525252', 10);
        // Glossy corner rivets
        for (const [rx, ry] of [
          [16, 16],
          [tile - 16, 16],
          [16, tile - 16],
          [tile - 16, tile - 16],
        ]) {
          ctx.fillStyle = 'rgba(15,23,42,0.32)';
          ctx.beginPath();
          ctx.arc(x * tile + rx, y * tile + ry, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.arc(x * tile + rx - 1, y * tile + ry - 1, 2, 0, Math.PI * 2);
          ctx.fill();
          bctx.fillStyle = '#ffffff';
          bctx.beginPath();
          bctx.arc(x * tile + rx, y * tile + ry, 5, 0, Math.PI * 2);
          bctx.fill();
        }
      }
    }
    drawNoiseOverlay(ctx, size, size, 450, 0.04, 33, 2);
  } else if (arenaId === 'pirate_ship') {
    ctx.fillStyle = '#7c4419';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#b4b4b4';
    rctx.fillRect(0, 0, size, size);
    const plankH = 64;
    for (let y = 0; y < 8; y++) {
      const base = y % 2 === 0 ? '#a96830' : '#945826';
      ctx.fillStyle = base;
      ctx.fillRect(0, y * plankH, size, plankH - 3);
      // Warm wood grain lines
      for (let g = 0; g < 18; g++) {
        ctx.strokeStyle = g % 3 === 0 ? 'rgba(69,26,3,0.22)' : 'rgba(254,240,138,0.12)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const gy = y * plankH + 5 + rnd() * (plankH - 12);
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(170, gy + (rnd() - 0.5) * 8, 340, gy + (rnd() - 0.5) * 8, size, gy);
        ctx.stroke();
      }
      // Dark plank seam
      ctx.fillStyle = '#47250c';
      ctx.fillRect(0, y * plankH + plankH - 3, size, 3);
      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(0, y * plankH, size, plankH - 4);
      bctx.fillStyle = '#262626';
      bctx.fillRect(0, y * plankH + plankH - 4, size, 4);
      // Cross seam & brass deck nails
      const seamX = (y * 149 + 80) % (size - 40) + 20;
      ctx.fillStyle = '#3f200a';
      ctx.fillRect(seamX, y * plankH, 3, plankH);
      bctx.fillStyle = '#262626';
      bctx.fillRect(seamX, y * plankH, 3, plankH);
      for (const nx of [seamX - 14, seamX + 16]) {
        for (const ny of [y * plankH + 16, y * plankH + plankH - 18]) {
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.arc(nx, ny, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(nx - 1, ny - 1, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    drawNoiseOverlay(bctx, size, size, 800, 0.1, 44, 2);
  } else if (arenaId === 'ice_kingdom') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.5, '#bae6fd');
    grad.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#282828';
    rctx.fillRect(0, 0, size, size);
    const tile = 128;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(56,189,248,0.22)';
        ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
        bctx.fillStyle = (x + y) % 2 === 0 ? '#dcdcdc' : '#b8b8b8';
        bctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
        rctx.fillStyle = (x + y) % 2 === 0 ? '#181818' : '#3d3d3d';
        rctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
      }
    }
    // Crisp crystalline cracks & sheen streaks
    for (let i = 0; i < 10; i++) {
      const sx = rnd() * size;
      const sy = rnd() * size;
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rnd() - 0.5) * 140, sy + (rnd() - 0.5) * 140);
      ctx.lineTo(sx + (rnd() - 0.5) * 200, sy + (rnd() - 0.5) * 200);
      ctx.stroke();
      bctx.strokeStyle = '#383838';
      bctx.lineWidth = 3;
      bctx.stroke();
    }
  } else if (arenaId === 'candy_land') {
    ctx.fillStyle = '#fdf2f8';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#4f4f4f';
    rctx.fillRect(0, 0, size, size);
    const tile = 128;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const isPink = (x + y) % 2 === 1;
        drawBeveledRect(
          ctx,
          x * tile + 3,
          y * tile + 3,
          tile - 6,
          tile - 6,
          isPink ? '#f472b6' : '#fef3c7',
          'rgba(255,255,255,0.55)',
          isPink ? 'rgba(190,24,93,0.22)' : 'rgba(217,119,6,0.16)',
          8
        );
        drawBeveledRect(bctx, x * tile + 3, y * tile + 3, tile - 6, tile - 6, '#d8d8d8', '#f5f5f5', '#686868', 9);
      }
    }
    // Glossy colorful sprinkles
    const spr = ['#facc15', '#38bdf8', '#4ade80', '#a855f7', '#fb7185'];
    for (let i = 0; i < 120; i++) {
      const sx = rnd() * size;
      const sy = rnd() * size;
      const ang = rnd() * Math.PI;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      ctx.fillStyle = spr[i % spr.length];
      ctx.beginPath();
      ctx.roundRect(-8, -3, 16, 6, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(-5, -2, 10, 1.5);
      ctx.restore();
      bctx.save();
      bctx.translate(sx, sy);
      bctx.rotate(ang);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(-7, -2.5, 14, 5);
      bctx.restore();
    }
  } else if (arenaId === 'space_station') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#484848';
    rctx.fillRect(0, 0, size, size);
    const tile = 256;
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        drawBeveledRect(
          ctx,
          x * tile + 6,
          y * tile + 6,
          tile - 12,
          tile - 12,
          (x + y) % 2 === 0 ? '#475569' : '#334155',
          'rgba(148,163,184,0.35)',
          'rgba(2,6,23,0.5)',
          10
        );
        drawBeveledRect(bctx, x * tile + 6, y * tile + 6, tile - 12, tile - 12, '#cfcfcf', '#f0f0f0', '#383838', 12);
        // Glowing cyan circuit border
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 4;
        ctx.strokeRect(x * tile + 22, y * tile + 22, tile - 44, tile - 44);
        // Brushed metal horizontal sheen
        ctx.fillStyle = 'rgba(226,232,240,0.06)';
        for (let line = 0; line < tile; line += 8) {
          ctx.fillRect(x * tile + 12, y * tile + line, tile - 24, 2);
        }
        // Corner bolts
        for (const [bx, by] of [
          [16, 16],
          [tile - 16, 16],
          [16, tile - 16],
          [tile - 16, tile - 16],
        ]) {
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(x * tile + bx, y * tile + by, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    drawNoiseOverlay(rctx, size, size, 600, 0.14, 77, 2);
  } else {
    // desert_temple
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#cbcbcb';
    rctx.fillRect(0, 0, size, size);
    const tile = 128;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        drawBeveledRect(
          ctx,
          x * tile + 4,
          y * tile + 4,
          tile - 8,
          tile - 8,
          (x + y) % 2 === 0 ? '#f0be73' : '#d89b4f',
          'rgba(255,247,205,0.38)',
          'rgba(120,53,15,0.38)',
          8
        );
        drawBeveledRect(bctx, x * tile + 4, y * tile + 4, tile - 8, tile - 8, '#cfcfcf', '#efefef', '#404040', 10);
        // Carved diamond motif
        ctx.strokeStyle = 'rgba(146,64,14,0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x * tile + 64, y * tile + 28);
        ctx.lineTo(x * tile + 100, y * tile + 64);
        ctx.lineTo(x * tile + 64, y * tile + 100);
        ctx.lineTo(x * tile + 28, y * tile + 64);
        ctx.closePath();
        ctx.stroke();
      }
    }
    // Golden temple border accent
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    drawNoiseOverlay(ctx, size, size, 1100, 0.08, 88, 3);
    drawNoiseOverlay(bctx, size, size, 900, 0.16, 89, 3);
  }

  const map = finalizeTexture(c, 4, 4, true);
  const bumpMap = finalizeTexture(bc, 4, 4, false);
  const roughnessMap = finalizeTexture(rc, 4, 4, false);

  textureCache.set(`${key}_map`, map);
  textureCache.set(`${key}_bump`, bumpMap);
  textureCache.set(`${key}_rough`, roughnessMap);
  return { map, bumpMap, roughnessMap };
}

export function getArenaFloorTexture(arenaId: ArenaId): THREE.Texture {
  return getArenaFloorTextures(arenaId).map;
}

export function getConveyorTexture(): THREE.Texture {
  const key = 'conveyor';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);
  // Tread bars
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, y, 256, 8);
  }
  // Glowing yellow directional chevrons
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 38; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(32, y + 20);
    ctx.lineTo(128, y - 18);
    ctx.lineTo(224, y + 20);
    ctx.stroke();
  }
  const tex = finalizeTexture(c, 1, 3, true);
  textureCache.set(key, tex);
  return tex;
}

export function getLavaTexture(): THREE.Texture {
  const key = 'lava_sea';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, 0, 512, 512);
  const rnd = seededRand(909);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 28 + rnd() * 68;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.45, '#f97316');
    g.addColorStop(1, 'rgba(124,45,18,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = finalizeTexture(c, 6, 6, true);
  textureCache.set(key, tex);
  return tex;
}

export function getWaterTexture(): THREE.Texture {
  const key = 'ocean_sea';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 512, 512);
  const rnd = seededRand(404);
  for (let y = 0; y < 512; y += 22) {
    ctx.strokeStyle = y % 44 === 0 ? 'rgba(186,230,253,0.42)' : 'rgba(14,165,233,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const wy = y + Math.sin((x / 512) * Math.PI * 4 + y) * 8;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(rnd() * 512, rnd() * 512, 14 + rnd() * 20, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = finalizeTexture(c, 8, 8, true);
  textureCache.set(key, tex);
  return tex;
}

export function getLollipopSwirlTexture(colorA: string, colorB = '#ffffff'): THREE.Texture {
  const key = `swirl_${colorA}_${colorB}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 256, 256);
  ctx.save();
  ctx.translate(128, 128);
  const slices = 10;
  for (let i = 0; i < slices; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = colorA;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 140, (i / slices) * Math.PI * 2, ((i + 1) / slices) * Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Glossy spiral highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 82, -2.4, -0.7);
  ctx.stroke();
  ctx.restore();
  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getToyBlockTexture(letter: string, bg: string): THREE.Texture {
  const key = `toy_${letter}_${bg}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#fefce8';
  ctx.beginPath();
  ctx.roundRect(22, 22, 212, 212, 26);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(15,23,42,0.18)';
  ctx.stroke();
  ctx.fillStyle = bg;
  ctx.font = 'bold 148px "Fredoka", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 128, 134);
  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getPlanetTexture(): THREE.Texture {
  const key = 'space_planet';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#312e81');
  g.addColorStop(0.22, '#6366f1');
  g.addColorStop(0.38, '#38bdf8');
  g.addColorStop(0.55, '#4f46e5');
  g.addColorStop(0.75, '#a855f7');
  g.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, i * 16 + 4, 512, 7 + (i % 3) * 3);
  }
  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getHockeyBallTexture(): THREE.Texture {
  const key = 'hockey_ball';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 8;
  for (let x = 0; x < 512; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      ctx.strokeRect(x + 6, y + 6, 52, 52);
      ctx.fillStyle = (x / 64 + y / 64) % 2 === 0 ? '#1e293b' : '#334155';
      ctx.fillRect(x + 12, y + 12, 40, 40);
    }
  }
  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getCoinFaceTexture(): THREE.Texture {
  const key = 'coin_face';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(100, 90, 12, 128, 128, 128);
  g.addColorStop(0, '#fef9c3');
  g.addColorStop(0.5, '#facc15');
  g.addColorStop(1, '#d97706');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, Math.PI * 2);
  ctx.stroke();
  // Star emblem
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 58 : 26;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getSkyDomeTexture(topHex: string, bottomHex: string, accentHex: string): THREE.Texture {
  const key = `sky_${topHex}_${bottomHex}_${accentHex}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.52, bottomHex);
  grad.addColorStop(0.76, bottomHex);
  grad.addColorStop(1, topHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft stylized sun glow near upper horizon
  const sunG = ctx.createRadialGradient(340, 175, 8, 340, 175, 110);
  sunG.addColorStop(0, 'rgba(255,255,240,0.85)');
  sunG.addColorStop(0.25, 'rgba(255,255,240,0.35)');
  sunG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sunG;
  ctx.fillRect(210, 50, 260, 260);

  // Wispy stylized sky bands
  const rnd = seededRand(topHex.charCodeAt(1) * 77 + 19);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.beginPath();
    ctx.ellipse(rnd() * 512, 120 + rnd() * 140, 48 + rnd() * 90, 6 + rnd() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getEyeIrisTexture(irisColor = '#0f172a'): THREE.Texture {
  const key = `eye_${irisColor}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  // Dark outer iris ring
  ctx.fillStyle = irisColor;
  ctx.beginPath();
  ctx.arc(64, 66, 36, 0, Math.PI * 2);
  ctx.fill();
  // Inner pupil
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(64, 66, 22, 0, Math.PI * 2);
  ctx.fill();
  // Dual cartoon sparkle highlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(52, 52, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(76, 78, 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getMalletStripeTexture(colorA: string, colorB: string): THREE.Texture {
  const key = `mallet_${colorA}_${colorB}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 96, 256, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 28, 256, 24);
  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getContactShadowTexture(): THREE.Texture {
  const key = 'contact_shadow';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.28)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getHazardStripeTexture(colorA = '#facc15', colorB = '#1e293b'): THREE.Texture {
  const key = `hazard_${colorA}_${colorB}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = colorA;
  for (let i = -128; i < 384; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i - 40, 128);
    ctx.lineTo(i - 64, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = finalizeTexture(c, 8, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getRadialGlowTexture(color = '#fef08a'): THREE.Texture {
  const key = `glow_${color}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createNameSprite(text: string, badgeColor = '#facc15', isHost = false): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  ctx.roundRect(18, 12, 220, 40, 14);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = badgeColor;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = isHost ? `★ ${text.slice(0, 12)}` : text.slice(0, 14);
  ctx.fillText(label, 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 0.58, 1);
  sprite.renderOrder = 10;
  return sprite;
}
