import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { THEME_META } from '../../data/brainwaves';
import type { BrainwaveBandId } from '../../types/audio';
import {
  detectSoftwareGl,
  getThreeThemeColors,
  isLowEndHardware,
  isWebGLAvailable,
  scheduleNextFrame,
} from '../../utils/threeUtils';

interface RhythmMini3DProps {
  band: BrainwaveBandId;
  reducedMotion: boolean;
}

interface MiniCardEntry {
  band: BrainwaveBandId;
  canvas: HTMLCanvasElement;
}

/**
 * Shared singleton Three.js WebGL renderer pool for all 5 Brainwave Rhythm mini canvases.
 * Keeps a single WebGL context alive and blits each band's unique 3D geometry smoothly onto its card canvas.
 */
class RhythmMiniRendererHub {
  private renderer: THREE.WebGLRenderer | null = null;
  private isSoftGl = false;
  private entries = new Map<string, MiniCardEntry>();
  private scenes = new Map<
    BrainwaveBandId,
    {
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      update: (t: number) => void;
    }
  >();
  private cancelFrame: (() => void) | null = null;
  private running = false;
  private t = 0;

  private ensureInitialized() {
    if (this.renderer) return;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.isSoftGl = detectSoftwareGl(renderer);
    renderer.setPixelRatio(1);
    renderer.setSize(128, 96, false);
    this.renderer = renderer;

    const bands: BrainwaveBandId[] = ['delta', 'theta', 'alpha', 'beta', 'gamma'];
    for (const band of bands) {
      this.scenes.set(band, this.createSceneForBand(band));
    }
  }

  private createSceneForBand(band: BrainwaveBandId) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 128 / 96, 0.1, 30);
    camera.position.set(0, 0.25, 3.6);
    camera.lookAt(0, 0, 0);

    const colors = getThreeThemeColors(band);
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    const keyLight = new THREE.DirectionalLight(colors.primary, 2.2);
    keyLight.position.set(2.5, 3.0, 4.0);
    const rimLight = new THREE.PointLight(colors.secondary, 2.4, 12);
    rimLight.position.set(-2.5, -1.5, 2.5);
    scene.add(ambient, keyLight, rimLight);

    if (band === 'delta') {
      // Delta: Deep midnight starlight sphere + tilted orbital ring
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.72, 24, 24),
        new THREE.MeshStandardMaterial({
          color: colors.secondary,
          emissive: colors.tertiary,
          emissiveIntensity: 0.45,
          roughness: 0.35,
          metalness: 0.2,
        })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.12, 0.045, 12, 48),
        new THREE.MeshBasicMaterial({ color: colors.primary })
      );
      ring.rotation.x = Math.PI * 0.36;
      scene.add(sphere, ring);
      return {
        scene,
        camera,
        update: (t: number) => {
          sphere.rotation.y = t * 0.45;
          ring.rotation.z = t * 0.3;
          ring.rotation.y = Math.sin(t * 0.4) * 0.3;
        },
      };
    }

    if (band === 'theta') {
      // Theta: Violet floating torus knot
      const knot = new THREE.Mesh(
        new THREE.TorusKnotGeometry(0.58, 0.19, 64, 12),
        new THREE.MeshStandardMaterial({
          color: colors.primary,
          emissive: colors.secondary,
          emissiveIntensity: 0.38,
          roughness: 0.25,
          metalness: 0.4,
        })
      );
      scene.add(knot);
      return {
        scene,
        camera,
        update: (t: number) => {
          knot.rotation.x = t * 0.5;
          knot.rotation.y = t * 0.7;
          knot.position.y = Math.sin(t * 1.2) * 0.1;
        },
      };
    }

    if (band === 'alpha') {
      // Alpha: Fluid turquoise harmonic wave mesh
      const geo = new THREE.PlaneGeometry(2.5, 1.9, 20, 14);
      const basePos = new Float32Array((geo.attributes.position as THREE.BufferAttribute).array);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color: colors.primary,
          emissive: colors.secondary,
          emissiveIntensity: 0.25,
          wireframe: true,
        })
      );
      mesh.rotation.x = -0.75;
      scene.add(mesh);
      return {
        scene,
        camera,
        update: (t: number) => {
          const pos = geo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) {
            const bx = basePos[i * 3];
            const by = basePos[i * 3 + 1];
            const z = Math.sin(bx * 2.2 + t * 1.8) * 0.24 + Math.cos(by * 2.4 + t * 1.4) * 0.16;
            pos.setZ(i, z);
          }
          pos.needsUpdate = true;
          mesh.rotation.z = Math.sin(t * 0.35) * 0.18;
        },
      };
    }

    if (band === 'beta') {
      // Beta: Sharp electric-blue geometric icosahedron/octahedron pulse
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.84, 0),
        new THREE.MeshStandardMaterial({
          color: colors.primary,
          emissive: colors.secondary,
          emissiveIntensity: 0.35,
          roughness: 0.2,
          metalness: 0.65,
        })
      );
      const cage = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.08, 0),
        new THREE.MeshBasicMaterial({ color: colors.secondary, wireframe: true })
      );
      scene.add(core, cage);
      return {
        scene,
        camera,
        update: (t: number) => {
          core.rotation.y = t * 1.1;
          core.rotation.x = t * 0.6;
          cage.rotation.y = -t * 0.7;
          const pulse = 1 + Math.sin(t * 2.5) * 0.08;
          cage.scale.setScalar(pulse);
        },
      };
    }

    // Gamma: Gold & Violet multi-ring energetic burst
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({
        color: colors.primary,
        emissive: colors.primary,
        emissiveIntensity: 0.55,
      })
    );
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.055, 12, 48),
      new THREE.MeshBasicMaterial({ color: colors.primary })
    );
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.045, 12, 48),
      new THREE.MeshBasicMaterial({ color: colors.secondary })
    );
    group.add(core, ring1, ring2);
    scene.add(group);
    return {
      scene,
      camera,
      update: (t: number) => {
        ring1.rotation.x = t * 1.3;
        ring1.rotation.y = t * 0.9;
        ring2.rotation.y = -t * 1.1;
        ring2.rotation.z = t * 0.8;
        core.scale.setScalar(1 + Math.sin(t * 3.4) * 0.12);
      },
    };
  }

  register(id: string, entry: MiniCardEntry) {
    this.ensureInitialized();
    this.entries.set(id, entry);
    // Immediate first paint so newly mounted cards never flash empty
    if (this.renderer) {
      const sceneItem = this.scenes.get(entry.band);
      if (sceneItem) {
        sceneItem.update(this.t);
        this.renderer.render(sceneItem.scene, sceneItem.camera);
        const ctx = entry.canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
          ctx.drawImage(this.renderer.domElement, 0, 0, entry.canvas.width, entry.canvas.height);
        }
      }
    }
    if (!this.running) {
      this.running = true;
      this.loop();
    }
  }

  unregister(id: string) {
    this.entries.delete(id);
    if (this.entries.size === 0) {
      this.running = false;
      this.cancelFrame?.();
      this.cancelFrame = null;
    }
  }

  private loop = () => {
    if (!this.running || !this.renderer) return;
    this.t += this.isSoftGl ? 0.08 : 0.025;

    for (const entry of this.entries.values()) {
      const sceneItem = this.scenes.get(entry.band);
      if (!sceneItem) continue;
      sceneItem.update(this.t);
      this.renderer.render(sceneItem.scene, sceneItem.camera);

      const ctx = entry.canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
        ctx.drawImage(this.renderer.domElement, 0, 0, entry.canvas.width, entry.canvas.height);
      }
    }

    this.cancelFrame = scheduleNextFrame(this.renderer.getContext(), this.isSoftGl, this.loop);
  };
}

const sharedMiniHub = new RhythmMiniRendererHub();

export const RhythmMini3D: React.FC<RhythmMini3DProps> = ({ band, reducedMotion }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const idRef = useRef(`mini-${band}-${Math.random().toString(36).slice(2, 9)}`);
  const [useWebGL] = useState(() => !reducedMotion && !isLowEndHardware() && isWebGLAvailable());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 128;
    canvas.height = 96;

    if (useWebGL) {
      const id = idRef.current;
      sharedMiniHub.register(id, { band, canvas });
      return () => sharedMiniHub.unregister(id);
    }

    // Fallback 2D miniature ONLY on reducedMotion or hardwareConcurrency < 4
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const meta = THEME_META[band];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const grad = ctx.createRadialGradient(64, 48, 4, 64, 48, 42);
    grad.addColorStop(0, meta.primary);
    grad.addColorStop(0.55, `${meta.secondary}88`);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(64, 48, 42, 0, Math.PI * 2);
    ctx.fill();
  }, [band, useWebGL]);

  return (
    <canvas
      ref={canvasRef}
      width={128}
      height={96}
      data-renderer={useWebGL ? 'webgl' : '2d-fallback'}
      data-rhythm={band}
      aria-hidden="true"
      tabIndex={-1}
      className="h-[48px] w-[64px] shrink-0 rounded-[8px] bg-black/45 border border-white/10"
    />
  );
};
