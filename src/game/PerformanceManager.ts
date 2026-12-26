import type { GraphicsPreset } from './types';

export interface GraphicsConfig {
  pixelRatioCap: number;
  shadows: boolean;
  shadowMapSize: number;
  maxParticles: number;
  antialias: boolean;
}

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const GRAPHICS_CONFIGS: Record<GraphicsPreset, GraphicsConfig> = {
  low: {
    pixelRatioCap: 1.0,
    shadows: false,
    shadowMapSize: 512,
    maxParticles: 32,
    antialias: false,
  },
  medium: {
    pixelRatioCap: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    maxParticles: 64,
    antialias: true,
  },
  high: {
    pixelRatioCap: 1.75,
    shadows: true,
    shadowMapSize: 1024,
    maxParticles: 96,
    antialias: true,
  },
  ultra: {
    pixelRatioCap: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    maxParticles: 140,
    antialias: true,
  },
};
