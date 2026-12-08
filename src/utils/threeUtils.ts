import * as THREE from 'three';
import { THEME_META } from '../data/brainwaves';
import type { BrainwaveBandId } from '../types/audio';

export function isLowEndHardware(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency;
  return typeof cores === 'number' && cores > 0 && cores < 4;
}

let cachedWebGLAvailable: boolean | null = null;

export function isWebGLAvailable(): boolean {
  if (cachedWebGLAvailable !== null) return cachedWebGLAvailable;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    cachedWebGLAvailable = Boolean(gl);
    if (gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    return cachedWebGLAvailable;
  } catch {
    cachedWebGLAvailable = false;
    return false;
  }
}

export function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

/**
 * Software-GL safe frame pacing (Three.js skill §3.1).
 * On hardware GPU runs standard 60fps requestAnimationFrame.
 * On software WebGL uses WebGL2 fenceSync + 80ms cooldown so headless screenshots never starve.
 */
export function scheduleNextFrame(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  isSoftwareGl: boolean,
  onTick: () => void
): () => void {
  let cancelled = false;
  let rafId = 0;
  let timeoutId = 0;

  if (!isSoftwareGl) {
    rafId = window.requestAnimationFrame(() => {
      if (!cancelled) onTick();
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }

  const gl2 = gl as WebGL2RenderingContext;
  if (typeof gl2.fenceSync === 'function' && gl2.SYNC_GPU_COMMANDS_COMPLETE) {
    const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl2.flush();
    const poll = () => {
      if (cancelled) {
        if (sync) gl2.deleteSync(sync);
        return;
      }
      const status = sync ? gl2.clientWaitSync(sync, 0, 0) : gl2.ALREADY_SIGNALED;
      if (status === gl2.TIMEOUT_EXPIRED) {
        rafId = window.requestAnimationFrame(poll);
      } else {
        if (sync) gl2.deleteSync(sync);
        timeoutId = window.setTimeout(() => {
          if (!cancelled) onTick();
        }, 80);
      }
    };
    rafId = window.requestAnimationFrame(poll);
  } else {
    timeoutId = window.setTimeout(() => {
      if (!cancelled) onTick();
    }, 80);
  }

  return () => {
    cancelled = true;
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(timeoutId);
  };
}

export function getThreeThemeColors(band: BrainwaveBandId) {
  const meta = THEME_META[band];
  return {
    bg: new THREE.Color(meta.bgPrimary),
    primary: new THREE.Color(meta.primary),
    secondary: new THREE.Color(meta.secondary),
    tertiary: new THREE.Color(meta.tertiary),
  };
}

/**
 * Creates a soft circular radial sprite texture for glowing Three.js Points.
 */
export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.8)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.2)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
