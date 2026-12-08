import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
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

interface ImmersiveScene3DProps {
  theme: BrainwaveBandId;
  targetHz: number;
  status: PlaybackStatus;
  reducedMotion: boolean;
}

const SPHERE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uLow;
  uniform float uMid;
  uniform float uHigh;
  uniform float uRms;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisplacement;

  float gyroid(vec3 p) {
    return dot(sin(p), cos(p.yzx));
  }

  void main() {
    vec3 dir = normalize(position);
    float n1 = gyroid(dir * 2.4 + vec3(uTime * 0.45, -uTime * 0.3, uTime * 0.25));
    float n2 = gyroid(dir * 5.2 - vec3(uTime * 0.7, uTime * 0.55, 0.0));
    float disp = n1 * (0.11 + uLow * 0.36) + n2 * (0.04 + uMid * 0.20 + uHigh * 0.14);
    disp += sin(dir.y * 8.0 + uTime * 1.8) * (0.02 + uRms * 0.10);

    vec3 displaced = position + normal * disp;
    vDisplacement = disp;

    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform float uRms;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisplacement;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4);

    float mixBand = clamp(0.5 + vDisplacement * 2.2, 0.0, 1.0);
    vec3 coreColor = mix(uSecondary, uPrimary, mixBand);
    vec3 finalColor = coreColor * (0.65 + uRms * 0.65) + uPrimary * fresnel * (1.25 + uRms * 0.9);
    float alpha = clamp(0.86 + fresnel * 0.14, 0.0, 1.0);

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

const HALO_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uPrimary;
  uniform float uRms;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    float facing = max(0.0, dot(-normalize(vNormal), normalize(vViewPos)));
    float glow = pow(facing, 3.4);
    gl_FragColor = vec4(uPrimary * (1.1 + uRms * 0.7), glow * 0.62);
  }
`;

export const ImmersiveScene3D: React.FC<ImmersiveScene3DProps> = ({
  theme,
  targetHz,
  status,
  reducedMotion,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const [rendererMode, setRendererMode] = useState<'webgl' | '2d-fallback'>(() =>
    isLowEndHardware() || !isWebGLAvailable() ? '2d-fallback' : 'webgl'
  );

  const themeRef = useRef(theme);
  const hzRef = useRef(targetHz);
  const statusRef = useRef(status);
  const reducedRef = useRef(reducedMotion);

  themeRef.current = theme;
  hzRef.current = targetHz;
  statusRef.current = status;
  reducedRef.current = reducedMotion;

  useEffect(() => {
    setRendererMode(isLowEndHardware() || !isWebGLAvailable() ? '2d-fallback' : 'webgl');
  }, []);

  useEffect(() => {
    if (rendererMode !== 'webgl') return;
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const isSoftGl = detectSoftwareGl(renderer);
    if (isSoftGl) {
      renderer.setPixelRatio(1);
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('data-renderer', 'webgl');
    renderer.domElement.setAttribute('data-bloom', isSoftGl ? 'shader-halo' : 'unreal-bloom');
    renderer.domElement.setAttribute('data-testid', 'immersive-scene-3d');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialColors = getThreeThemeColors(themeRef.current);
    const activeBg = initialColors.bg.clone();
    const activePrimary = initialColors.primary.clone();
    const activeSecondary = initialColors.secondary.clone();
    scene.background = activeBg;
    scene.fog = new THREE.FogExp2(activeBg.getHex(), 0.045);

    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    camera.position.set(0, 0.4, 6.4);

    // Central Audio-Reactive Displaced Sphere
    const sphereGeo = new THREE.IcosahedronGeometry(1.52, isSoftGl ? 24 : 44);
    const sphereMat = new THREE.ShaderMaterial({
      vertexShader: SPHERE_VERTEX_SHADER,
      fragmentShader: SPHERE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uLow: { value: 0.1 },
        uMid: { value: 0.08 },
        uHigh: { value: 0.06 },
        uRms: { value: 0.1 },
        uPrimary: { value: activePrimary.clone() },
        uSecondary: { value: activeSecondary.clone() },
      },
      transparent: true,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    scene.add(sphere);

    // Additive Outer Glow Shell (preserves lush bloom look even under software WebGL)
    const haloGeo = new THREE.SphereGeometry(2.15, 32, 32);
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERTEX_SHADER,
      fragmentShader: HALO_FRAGMENT_SHADER,
      uniforms: {
        uPrimary: { value: activePrimary.clone() },
        uRms: { value: 0.1 },
      },
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    scene.add(halo);

    // Orbiting Harmonic Ring Particles
    const glowTex = createSoftGlowTexture();
    const orbitCount = isSoftGl ? 120 : 240;
    const orbitPositions = new Float32Array(orbitCount * 3);
    for (let i = 0; i < orbitCount; i++) {
      const a = (i / orbitCount) * Math.PI * 2;
      const r = 2.4 + ((i % 7) - 3) * 0.18;
      orbitPositions[i * 3] = Math.cos(a) * r;
      orbitPositions[i * 3 + 1] = Math.sin(a * 3) * 0.35;
      orbitPositions[i * 3 + 2] = Math.sin(a) * r;
    }
    const orbitGeo = new THREE.BufferGeometry();
    orbitGeo.setAttribute('position', new THREE.BufferAttribute(orbitPositions, 3));
    const orbitMat = new THREE.PointsMaterial({
      size: 0.18,
      map: glowTex,
      color: activePrimary,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbitPoints = new THREE.Points(orbitGeo, orbitMat);
    scene.add(orbitPoints);

    // Depth Parallax Starfield Nebula
    const starCount = isSoftGl ? 220 : 480;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const seedA = ((i * 6133) % 1000) / 1000;
      const seedB = ((i * 9371) % 1000) / 1000;
      const seedC = ((i * 4219) % 1000) / 1000;
      starPositions[i * 3] = (seedA - 0.5) * 32;
      starPositions[i * 3 + 1] = (seedB - 0.5) * 24;
      starPositions[i * 3 + 2] = -4 - seedC * 24;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTex,
      color: activeSecondary,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Real UnrealBloomPass Post-Processing on hardware GPU (bypassed on SwiftShader per Three.js skill §3.1)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(800, 600), 0.72, 0.55, 0.25);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (composer) {
        composer.setSize(w, h);
        bloomPass?.setSize(w, h);
      }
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
      const playing = statusRef.current === 'playing';
      const low = playing ? audio.lowEnergy : 0.14;
      const mid = playing ? audio.midEnergy : 0.1;
      const high = playing ? audio.highEnergy : 0.08;
      const rms = playing ? audio.rms : 0.12;

      if (!reducedRef.current) {
        elapsed += dt * (0.75 + Math.min(1.5, hzRef.current / 35) * 0.35 + rms * 0.8);
      }

      // Dramatic 800ms theme color interpolation across sky, sphere, halo, and particles
      const targetColors = getThreeThemeColors(themeRef.current);
      const lerpAlpha = 1 - Math.exp(-dt * (1 / 0.28));
      activeBg.lerp(targetColors.bg, lerpAlpha);
      activePrimary.lerp(targetColors.primary, lerpAlpha);
      activeSecondary.lerp(targetColors.secondary, lerpAlpha);

      scene.background = activeBg;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(activeBg);
      }

      sphereMat.uniforms.uTime.value = elapsed;
      sphereMat.uniforms.uLow.value = THREE.MathUtils.lerp(sphereMat.uniforms.uLow.value, low, 0.18);
      sphereMat.uniforms.uMid.value = THREE.MathUtils.lerp(sphereMat.uniforms.uMid.value, mid, 0.18);
      sphereMat.uniforms.uHigh.value = THREE.MathUtils.lerp(sphereMat.uniforms.uHigh.value, high, 0.18);
      sphereMat.uniforms.uRms.value = THREE.MathUtils.lerp(sphereMat.uniforms.uRms.value, rms, 0.18);
      sphereMat.uniforms.uPrimary.value.copy(activePrimary);
      sphereMat.uniforms.uSecondary.value.copy(activeSecondary);

      haloMat.uniforms.uPrimary.value.copy(activePrimary);
      haloMat.uniforms.uRms.value = sphereMat.uniforms.uRms.value;

      orbitMat.color.copy(activePrimary);
      starMat.color.copy(activeSecondary);

      if (!reducedRef.current) {
        sphere.rotation.y = elapsed * 0.18;
        sphere.rotation.x = Math.sin(elapsed * 0.12) * 0.15;
        orbitPoints.rotation.y = -elapsed * 0.25;
        orbitPoints.rotation.z = 0.28 + Math.sin(elapsed * 0.15) * 0.08;
        stars.rotation.y = elapsed * 0.025;

        // Slow parallax camera orbit
        camera.position.x = Math.sin(elapsed * 0.14) * 1.15;
        camera.position.y = 0.35 + Math.cos(elapsed * 0.11) * 0.45;
        camera.position.z = 6.4 - Math.sin(elapsed * 0.09) * 0.45;
        camera.lookAt(0, 0, 0);
      }

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      cancelPendingFrame = scheduleNextFrame(renderer.getContext(), isSoftGl, tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelPendingFrame();
      ro.disconnect();
      sphereGeo.dispose();
      sphereMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      orbitGeo.dispose();
      orbitMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      glowTex.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [rendererMode]);

  // 2D fallback ONLY when hardwareConcurrency < 4
  useEffect(() => {
    if (rendererMode !== '2d-fallback') return;
    const canvas = canvas2dRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    const draw = () => {
      t += 0.02;
      canvas.width = canvas.clientWidth || 400;
      const w = canvas.width;
      canvas.height = canvas.clientHeight || 400;
      const h = canvas.height;
      const meta = THEME_META[themeRef.current];
      ctx.fillStyle = meta.bgPrimary;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.24 + Math.sin(t) * 10;
      const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.8);
      grad.addColorStop(0, meta.primary);
      grad.addColorStop(0.5, `${meta.secondary}88`);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [rendererMode]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      {rendererMode === '2d-fallback' && (
        <canvas
          ref={canvas2dRef}
          data-renderer="2d-fallback"
          data-testid="immersive-scene-3d"
          className="h-full w-full block"
        />
      )}
    </div>
  );
};
