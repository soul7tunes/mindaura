import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { mindAuraEngine } from '../../audio/MindAuraEngine';
import { THEME_META } from '../../data/brainwaves';
import type { BrainwaveBandId, PlaybackStatus } from '../../types/audio';
import {
  createSoftGlowTexture,
  detectSoftwareGl,
  getThreeThemeColors,
  isLowEndHardware,
  isWebGLAvailable,
  scheduleNextFrame,
} from '../../utils/threeUtils';

interface StudioParticleField3DProps {
  theme: BrainwaveBandId;
  targetHz: number;
  status: PlaybackStatus;
  reducedMotion: boolean;
}

function buildFormationPositions(
  count: number,
  band: BrainwaveBandId,
  hz: number
): Float32Array {
  const out = new Float32Array(count * 3);
  const freqFactor = Math.max(0.5, Math.min(40, hz));

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const t = i / count;
    const angle = t * Math.PI * 2 * (3 + (freqFactor % 5));
    const seed = ((i * 7919) % 1000) / 1000;

    if (band === 'delta') {
      // Wide slow star specks drifting across deep field
      out[idx] = (seed - 0.5) * 14;
      out[idx + 1] = (((i * 3571) % 1000) / 1000 - 0.5) * 9;
      out[idx + 2] = -2 - (t * 4);
    } else if (band === 'theta') {
      // Floating orbital torus cloud
      const r = 2.6 + Math.sin(t * Math.PI * 8) * 1.1;
      out[idx] = Math.cos(angle) * r;
      out[idx + 1] = Math.sin(angle * 0.7) * 2.1;
      out[idx + 2] = Math.sin(angle) * r * 0.6 - 1.5;
    } else if (band === 'alpha') {
      // Fluid sinusoidal wave lattice
      const col = (i % 18) - 8.5;
      const row = Math.floor(i / 18) - 6;
      out[idx] = col * 0.75;
      out[idx + 1] = Math.sin(col * 0.55 + freqFactor * 0.25) * 1.4 + row * 0.28;
      out[idx + 2] = row * 0.35 - 1.5;
    } else if (band === 'beta') {
      // Sharp geometric concentric lattice
      const ring = 1.4 + (i % 4) * 1.1;
      const snapA = Math.floor(t * 24) * ((Math.PI * 2) / 24);
      out[idx] = Math.cos(snapA) * ring;
      out[idx + 1] = Math.sin(snapA) * ring * 0.8;
      out[idx + 2] = ((i % 3) - 1) * 0.9 - 1.2;
    } else {
      // Gamma: energetic spiral burst
      const spiralR = 0.5 + t * 5.2;
      const spin = t * Math.PI * 14 + (freqFactor % 7);
      out[idx] = Math.cos(spin) * spiralR;
      out[idx + 1] = Math.sin(spin) * spiralR * 0.85;
      out[idx + 2] = Math.cos(t * Math.PI * 4) * 1.4 - 1.0;
    }
  }
  return out;
}

export const StudioParticleField3D: React.FC<StudioParticleField3DProps> = ({
  theme,
  targetHz,
  status,
  reducedMotion,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const [rendererMode, setRendererMode] = useState<'webgl' | '2d-fallback' | 'reduced-motion'>(() => {
    if (reducedMotion) return 'reduced-motion';
    if (isLowEndHardware() || !isWebGLAvailable()) return '2d-fallback';
    return 'webgl';
  });

  const themeRef = useRef(theme);
  const hzRef = useRef(targetHz);
  const statusRef = useRef(status);

  themeRef.current = theme;
  hzRef.current = targetHz;
  statusRef.current = status;

  useEffect(() => {
    if (reducedMotion) {
      setRendererMode('reduced-motion');
    } else if (isLowEndHardware() || !isWebGLAvailable()) {
      setRendererMode('2d-fallback');
    } else {
      setRendererMode('webgl');
    }
  }, [reducedMotion]);

  // WebGL 3D Particle Field
  useEffect(() => {
    if (rendererMode !== 'webgl') return;
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
    const isSoftGl = detectSoftwareGl(renderer);
    renderer.setPixelRatio(isSoftGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('data-renderer', 'webgl');
    renderer.domElement.setAttribute('data-testid', 'studio-particle-field-3d');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 40);
    camera.position.set(0, 0, 7.5);

    const count = isSoftGl ? 160 : 280;
    const initialPositions = buildFormationPositions(count, themeRef.current, hzRef.current);
    const currentPositions = Float32Array.from(initialPositions);
    let sourcePositions = Float32Array.from(initialPositions);
    let targetPositions = Float32Array.from(initialPositions);
    let formationElapsed = 0.6;
    const formationDuration = 0.6; // 600ms particle lerp on frequency change

    let lastBand = themeRef.current;
    let lastHz = hzRef.current;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(currentPositions, 3));

    const glowTex = createSoftGlowTexture();
    const initialTheme = getThreeThemeColors(themeRef.current);
    const activeColor = initialTheme.primary.clone();
    const targetColor = initialTheme.primary.clone();

    const material = new THREE.PointsMaterial({
      size: 0.24,
      map: glowTex,
      color: activeColor,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let disposed = false;
    let cancelPendingFrame: () => void = () => {};
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000 || 0.016);
      lastTime = now;

      const audio = mindAuraEngine.getAudioMetrics();
      const energy = statusRef.current === 'playing' ? audio.rms : 0.05;
      elapsed += dt * (0.4 + energy * 1.4);

      // Detect frequency or theme change -> trigger 600ms particle formation morph + 800ms color lerp
      if (lastBand !== themeRef.current || Math.abs(lastHz - hzRef.current) > 0.01) {
        lastBand = themeRef.current;
        lastHz = hzRef.current;
        sourcePositions = Float32Array.from(currentPositions);
        targetPositions = Float32Array.from(buildFormationPositions(count, lastBand, lastHz));
        formationElapsed = 0;
        targetColor.copy(getThreeThemeColors(lastBand).primary);
      }

      // Smooth 800ms color interpolation
      const colorAlpha = 1 - Math.exp(-dt * (1 / 0.28)); // settles ~95% in 800ms
      activeColor.lerp(targetColor, colorAlpha);
      material.color.copy(activeColor);

      // Smooth 600ms particle formation lerp + subtle harmonic drift
      formationElapsed = Math.min(formationDuration, formationElapsed + dt);
      const u = formationElapsed / formationDuration;
      const eased = 1 - Math.pow(1 - u, 3);

      const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const bx = sourcePositions[ix] + (targetPositions[ix] - sourcePositions[ix]) * eased;
        const by = sourcePositions[ix + 1] + (targetPositions[ix + 1] - sourcePositions[ix + 1]) * eased;
        const bz = sourcePositions[ix + 2] + (targetPositions[ix + 2] - sourcePositions[ix + 2]) * eased;

        const drift = Math.sin(elapsed * 1.2 + i * 0.37) * (0.07 + energy * 0.25);
        currentPositions[ix] = bx + Math.cos(elapsed * 0.7 + i) * 0.04;
        currentPositions[ix + 1] = by + drift;
        currentPositions[ix + 2] = bz;
      }
      posAttr.needsUpdate = true;

      points.rotation.y = Math.sin(elapsed * 0.2) * 0.14;
      points.rotation.x = Math.cos(elapsed * 0.15) * 0.06;

      renderer.render(scene, camera);
      cancelPendingFrame = scheduleNextFrame(renderer.getContext(), isSoftGl, tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelPendingFrame();
      ro.disconnect();
      geometry.dispose();
      material.dispose();
      glowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [rendererMode]);

  // Lightweight 2D fallback ONLY when hardwareConcurrency < 4
  useEffect(() => {
    if (rendererMode !== '2d-fallback') return;
    const canvas = canvas2dRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    const draw = () => {
      t += 0.015;
      canvas.width = canvas.clientWidth || 320;
      const w = canvas.width;
      canvas.height = canvas.clientHeight || 240;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const color = THEME_META[themeRef.current].primary;
      ctx.fillStyle = color;
      for (let i = 0; i < 42; i++) {
        const px = ((Math.sin(i * 1.7 + t * 0.4) * 0.42) + 0.5) * w;
        const py = ((Math.cos(i * 2.3 + t * 0.5) * 0.42) + 0.5) * h;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [rendererMode]);

  if (rendererMode === 'reduced-motion') {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-[0.16] overflow-hidden"
    >
      {rendererMode === '2d-fallback' && (
        <canvas
          ref={canvas2dRef}
          data-renderer="2d-fallback"
          data-testid="studio-particle-field-3d"
          className="h-full w-full block"
        />
      )}
    </div>
  );
};
