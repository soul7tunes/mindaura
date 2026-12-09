import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { mindAuraEngine, type AudioEngineMetrics } from '../audio/MindAuraEngine';
import type { AnimationIntensity, BrainwaveBandId, PlaybackStatus, VisualizerMode } from '../types/audio';
import { lerp } from '../utils/audioMath';
import { triggerHaptic } from '../utils/haptics';
import { IOS_SPRING_RELEASE, IOS_TAP_GESTURE } from './ios/IOSSpringControls';
import { useStudio } from '../context/StudioContext';

interface AudioVisualizerProps {
  mode: VisualizerMode;
  onModeChange?: (mode: VisualizerMode) => void;
  theme: BrainwaveBandId;
  intensity: AnimationIntensity;
  reducedMotion: boolean;
  lightweight: boolean;
  status: PlaybackStatus;
  compact?: boolean;
  immersive?: boolean;
  showControls?: boolean;
  idleTitle?: string;
  idleSubtitle?: string;
}

const VISUALIZER_LABELS: Array<{ id: VisualizerMode; label: string }> = [
  { id: 'circular', label: 'Circular' },
  { id: 'oscilloscope', label: 'Waveform' },
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'particles', label: 'Particles' },
  { id: 'sphere', label: 'Sphere' },
  { id: 'fluid', label: 'Fluid' },
  { id: 'cosmic', label: 'Cosmic' },
];

/* Muted matte luxury palette per brainwave band (no neon, e.g. sage teal for Alpha, muted amber for Gamma) */
const MUTED_SIGNAL_PALETTE: Record<
  BrainwaveBandId,
  { primary: string; secondary: string; highlight: string; glowRgba: string }
> = {
  delta: {
    primary: '#7876C8',
    secondary: '#4E4C8D',
    highlight: '#A2A0DC',
    glowRgba: 'rgba(120, 118, 200, 0.36)',
  },
  theta: {
    primary: '#A876C6',
    secondary: '#724C8B',
    highlight: '#C79EE0',
    glowRgba: 'rgba(168, 118, 198, 0.36)',
  },
  alpha: {
    primary: '#5DA89D', // Sage Teal
    secondary: '#3D756D',
    highlight: '#8CC4BB',
    glowRgba: 'rgba(93, 168, 157, 0.38)',
  },
  beta: {
    primary: '#5D92C7', // Muted Steel Blue
    secondary: '#3E658D',
    highlight: '#8DB6DF',
    glowRgba: 'rgba(93, 146, 199, 0.36)',
  },
  gamma: {
    primary: '#CA944B', // Muted Amber
    secondary: '#8F6731',
    highlight: '#DFB67C',
    glowRgba: 'rgba(202, 148, 75, 0.38)',
  },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  mode,
  onModeChange,
  theme,
  intensity,
  reducedMotion,
  lightweight,
  status,
  compact = false,
  immersive = false,
  showControls = true,
  idleTitle,
  idleSubtitle,
}) => {
  const { playSession } = useStudio();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const smoothedBinsRef = useRef<Float32Array>(new Float32Array(128));
  const smoothedMetricsRef = useRef({ rms: 0.02, low: 0.02, mid: 0.02, high: 0.02, bassGlow: 0.08 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [metrics, setMetrics] = useState<AudioEngineMetrics>(() => mindAuraEngine.getAudioMetrics());

  const modeRef = useRef(mode);
  const themeRef = useRef(theme);
  const intensityRef = useRef(intensity);
  const reducedRef = useRef(reducedMotion);
  const lightweightRef = useRef(lightweight);
  const statusRef = useRef(status);

  modeRef.current = mode;
  themeRef.current = theme;
  intensityRef.current = intensity;
  reducedRef.current = reducedMotion;
  lightweightRef.current = lightweight;
  statusRef.current = status;

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    triggerHaptic(10);
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on restricted iframes
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (particlesRef.current.length === 0) {
      const count = 56;
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          x: Math.random(),
          y: Math.random(),
          vx: (Math.random() - 0.5) * 0.001,
          vy: (Math.random() - 0.5) * 0.001,
          size: 1.1 + Math.random() * 2.0,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    let rafId = 0;
    let lastDraw = 0;
    let lastMetricUpdate = 0;
    let t = 0;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, lightweightRef.current ? 1 : 2);
      const w = Math.max(200, Math.floor(rect.width * dpr));
      const h = Math.max(120, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(canvas);

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);

      const minInterval = lightweightRef.current || reducedRef.current ? 42 : 16;
      if (now - lastDraw < minInterval) return;
      const dt = Math.min(0.05, (now - lastDraw) / 1000 || 0.016);
      lastDraw = now;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const palette = MUTED_SIGNAL_PALETTE[themeRef.current];
      const mult =
        reducedRef.current ? 0.35 : intensityRef.current === 'high' ? 1.3 : intensityRef.current === 'low' ? 0.7 : 1.0;

      // Read real-time AnalyserNode byte frequency & time domain data
      const freqData = mindAuraEngine.getFrequencyData();
      const timeData = mindAuraEngine.getTimeDomainData();
      const m = mindAuraEngine.getAudioMetrics();

      if (now - lastMetricUpdate > 160) {
        lastMetricUpdate = now;
        setMetrics(m);
      }

      // Extract low-end bass energy directly from AnalyserNode.getByteFrequencyData (bins 0..7)
      let bassRaw = 0.06;
      if (freqData && statusRef.current === 'playing') {
        const bassBins = Math.min(8, freqData.length);
        let sum = 0;
        for (let b = 0; b < bassBins; b++) {
          sum += freqData[b];
        }
        bassRaw = Math.max(0.06, sum / (bassBins * 255));
      }

      const smoothFactor = 1 - Math.exp(-dt * 11);
      const sm = smoothedMetricsRef.current;
      const isPlaying = statusRef.current === 'playing';
      sm.rms = lerp(sm.rms, isPlaying ? m.rms : 0.03, smoothFactor);
      sm.low = lerp(sm.low, isPlaying ? m.lowEnergy : 0.04, smoothFactor);
      sm.mid = lerp(sm.mid, isPlaying ? m.midEnergy : 0.03, smoothFactor);
      sm.high = lerp(sm.high, isPlaying ? m.highEnergy : 0.03, smoothFactor);
      sm.bassGlow = lerp(sm.bassGlow, bassRaw, smoothFactor);

      const energy = sm.rms;
      if (!reducedRef.current) {
        t += dt * (0.55 + energy * 1.25) * mult;
      }

      // Deep matte black backdrop
      ctx.fillStyle = '#060608';
      ctx.fillRect(0, 0, w, h);

      // Subtle bass-synced breathing radial bloom (matte & restrained, zero neon)
      const idleBreath = reducedRef.current ? 0 : Math.sin(t * 1.2) * 0.06;
      const glowFactor = Math.min(1, sm.bassGlow + idleBreath);
      const glowRadius = Math.min(w, h) * (0.42 + glowFactor * 0.22);
      const breathGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowRadius);
      breathGrad.addColorStop(0, `${palette.primary}${Math.round((0.12 + glowFactor * 0.16) * 255)
        .toString(16)
        .padStart(2, '0')}`);
      breathGrad.addColorStop(0.55, `${palette.secondary}14`);
      breathGrad.addColorStop(1, 'rgba(6, 6, 8, 0)');
      ctx.fillStyle = breathGrad;
      ctx.fillRect(0, 0, w, h);

      // Ambient aurora ribbons: panel stays alive even when idle.
      ctx.save();
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        const yBase = h * (0.3 + r * 0.18);
        for (let i = 0; i <= 48; i++) {
          const x = (i / 48) * w;
          const y = yBase + Math.sin((i / 48) * Math.PI * 2.4 + t * (0.35 + r * 0.13) + r * 1.7) * h * 0.07;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = r === 1 ? `${palette.highlight}2E` : `${palette.primary}24`;
        ctx.lineWidth = h * 0.09;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();

      const currentMode = modeRef.current;
      const bins = smoothedBinsRef.current;
      const softGlowBlur = reducedRef.current ? 0 : (10 + sm.bassGlow * 26) * mult;

      // Soft muted gradient stroke shared across waveform modes
      const strokeGrad = ctx.createLinearGradient(0, cy - h * 0.3, w, cy + h * 0.3);
      strokeGrad.addColorStop(0, palette.secondary);
      strokeGrad.addColorStop(0.5, palette.highlight);
      strokeGrad.addColorStop(1, palette.primary);

      if (currentMode === 'spectrum') {
        const bars = lightweightRef.current ? 36 : 64;
        const barW = (w * 0.86) / bars;
        const startX = w * 0.07;
        const baseY = h * 0.84;
        const maxH = h * 0.64;

        ctx.save();
        ctx.shadowColor = palette.glowRgba;
        ctx.shadowBlur = softGlowBlur * 0.6;
        for (let i = 0; i < bars; i++) {
          const binIdx = freqData
            ? Math.min(freqData.length - 1, Math.floor(Math.pow(i / bars, 1.75) * (freqData.length * 0.45)))
            : i;
          const rawVal = freqData && isPlaying ? freqData[binIdx] / 255
            : 0.16 + 0.3 * Math.pow(0.5 + 0.5 * Math.sin(i * 0.42 - t * 1.6), 2) * (0.45 + 0.55 * Math.sin((i / bars) * Math.PI));
          bins[i] = lerp(bins[i], rawVal, smoothFactor);
          const barH = Math.max(3, bins[i] * maxH * mult);
          const x = startX + i * barW;

          const grad = ctx.createLinearGradient(0, baseY - barH, 0, baseY);
          grad.addColorStop(0, palette.highlight);
          grad.addColorStop(0.45, palette.primary);
          grad.addColorStop(1, `${palette.secondary}33`);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x + 1.5, baseY - barH, Math.max(2, barW - 3.5), barH, 4);
          ctx.fill();
        }
        ctx.restore();

        // Ultra-faint 0.05 baseline
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(startX, baseY + 2);
        ctx.lineTo(w - startX, baseY + 2);
        ctx.stroke();
      } else if (currentMode === 'oscilloscope') {
        // Ultra-faint 0.05 center reference line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(w, cy);
        ctx.stroke();

        ctx.save();
        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = Math.max(2.2, w / 360);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = palette.glowRgba;
        ctx.shadowBlur = softGlowBlur;
        ctx.beginPath();

        const len = timeData ? timeData.length : 256;
        const step = Math.max(1, Math.floor(len / (lightweightRef.current ? 160 : 300)));
        let trigger = 0;
        if (timeData && isPlaying) {
          for (let i = 1; i < len / 2; i++) {
            if (timeData[i - 1] < 128 && timeData[i] >= 128) {
              trigger = i;
              break;
            }
          }
        }
        const drawSamples = Math.floor(len * 0.5);
        for (let i = 0; i < drawSamples; i += step) {
          const idx = (trigger + i) % len;
          const v = timeData && isPlaying ? (timeData[idx] - 128) / 128 : Math.sin((i / drawSamples) * Math.PI * 4 + t) * 0.22 + Math.sin((i / drawSamples) * Math.PI * 9 - t * 1.4) * 0.08;
          const x = (i / drawSamples) * w;
          const y = cy + v * (h * 0.34) * mult;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      } else if (currentMode === 'circular') {
        const baseR = Math.min(w, h) * (0.24 + sm.bassGlow * 0.035);
        const points = lightweightRef.current ? 64 : 120;

        // Ultra-faint 0.05 concentric reference ring
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
        ctx.stroke();

        // Outer smooth glowing muted waveform ring
        ctx.save();
        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.shadowColor = palette.glowRgba;
        ctx.shadowBlur = softGlowBlur;
        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2 - Math.PI / 2;
          const bin = freqData ? Math.floor(((i % points) / points) * (freqData.length * 0.25)) : 0;
          const rawAmp = freqData && isPlaying ? freqData[bin] / 255 : 0.045 + Math.sin(angle * 3 + t) * 0.015;
          const bufIdx = i % bins.length;
          bins[bufIdx] = lerp(bins[bufIdx], rawAmp, smoothFactor);
          const r = baseR + bins[bufIdx] * baseR * 0.72 * mult;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        // Inner breathing harmonic ring
        ctx.save();
        ctx.strokeStyle = `${palette.highlight}88`;
        ctx.lineWidth = 1.5;
        ctx.shadowColor = palette.glowRgba;
        ctx.shadowBlur = softGlowBlur * 0.5;
        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2 + (reducedRef.current ? 0 : t * 0.14);
          const td = timeData && isPlaying ? (timeData[i * 4] - 128) / 128 : Math.sin(angle * 2 - t) * 0.04;
          const r = baseR * 0.65 + td * baseR * 0.24 * mult;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      } else if (currentMode === 'particles') {
        const list = particlesRef.current;
        const activeCount = lightweightRef.current ? 28 : list.length;
        const speedBoost = 1 + energy * 3.5 * mult;

        ctx.save();
        ctx.shadowColor = palette.glowRgba;
        ctx.shadowBlur = softGlowBlur * 0.45;
        for (let i = 0; i < activeCount; i++) {
          const p = list[i];
          if (!reducedRef.current) {
            p.x = (p.x + p.vx * speedBoost + 1) % 1;
            p.y = (p.y + p.vy * speedBoost + 1) % 1;
          }
          const px = p.x * w;
          const py = p.y * h;
          const rad = p.size * (1 + energy * 1.25 * mult);

          ctx.fillStyle = i % 3 === 0 ? palette.highlight : palette.primary;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();

          for (let j = i + 1; j < activeCount; j++) {
            const q = list[j];
            const dist = Math.hypot((p.x - q.x) * w, (p.y - q.y) * h);
            if (dist < Math.min(w, h) * 0.17) {
              ctx.strokeStyle = `${palette.primary}22`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(q.x * w, q.y * h);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      } else if (currentMode === 'sphere') {
        const coreR = Math.min(w, h) * (0.18 + (energy + sm.bassGlow * 0.4) * 0.08 * mult);
        const halo = ctx.createRadialGradient(cx, cy, coreR * 0.12, cx, cy, coreR * 2.1);
        halo.addColorStop(0, palette.highlight);
        halo.addColorStop(0.32, palette.primary);
        halo.addColorStop(0.68, `${palette.secondary}44`);
        halo.addColorStop(1, 'transparent');

        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR * 2.1, 0, Math.PI * 2);
        ctx.fill();

        const rings = [
          { scale: 1.15 + sm.low * 0.45 * mult, color: palette.primary },
          { scale: 1.45 + sm.mid * 0.5 * mult, color: palette.highlight },
          { scale: 1.75 + sm.high * 0.55 * mult, color: palette.secondary },
        ];
        ctx.save();
        ctx.shadowColor = palette.glowRgba;
        ctx.shadowBlur = softGlowBlur * 0.6;
        rings.forEach((ring, idx) => {
          ctx.strokeStyle = `${ring.color}77`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(
            cx,
            cy,
            coreR * ring.scale,
            coreR * ring.scale * (0.85 + Math.sin(t + idx) * 0.08),
            t * 0.18 * (idx + 1),
            0,
            Math.PI * 2
          );
          ctx.stroke();
        });
        ctx.restore();
      } else if (currentMode === 'fluid') {
        const layers = 4;
        ctx.save();
        ctx.shadowColor = palette.glowRgba;
        ctx.shadowBlur = softGlowBlur * 0.65;
        for (let l = 0; l < layers; l++) {
          ctx.beginPath();
          const yBase = h * (0.44 + l * 0.09);
          const pts = 48;
          for (let i = 0; i <= pts; i++) {
            const x = (i / pts) * w;
            const bin = freqData ? Math.floor((i / pts) * (freqData.length * 0.2)) : i;
            const rawAmp = freqData && isPlaying ? freqData[bin] / 255 : 0.22 + 0.18 * Math.sin(i * 0.35 + t + l);
            const bufIdx = (i + l * 17) % bins.length;
            bins[bufIdx] = lerp(bins[bufIdx], rawAmp, smoothFactor);
            const wave =
              Math.sin((i / pts) * Math.PI * 3 + t * (0.75 + l * 0.22) + l) *
              (12 + (bins[bufIdx] + sm.bassGlow * 0.25) * 64 * mult);
            const y = yBase + wave;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fillStyle = l % 2 === 0 ? `${palette.primary}1A` : `${palette.secondary}18`;
          ctx.fill();
          ctx.strokeStyle = l === 0 ? palette.highlight : `${palette.primary}66`;
          ctx.lineWidth = l === 0 ? 2 : 1.4;
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Cosmic visualization
        const list = particlesRef.current;
        const starCount = lightweightRef.current ? 26 : list.length;
        for (let i = 0; i < starCount; i++) {
          const p = list[i];
          const sx = p.x * w;
          const sy = p.y * h;
          const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + p.phase));
          ctx.fillStyle = `rgba(226, 232, 240, ${0.22 + twinkle * 0.48 * (0.5 + energy)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, p.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }

        const orbitR = Math.min(w, h) * 0.27;
        ctx.save();
        ctx.shadowColor = palette.glowRgba;
        ctx.shadowBlur = softGlowBlur * 0.65;
        for (let r = 0; r < 3; r++) {
          const rad = orbitR * (0.65 + r * 0.28) + (energy + sm.bassGlow * 0.3) * 24 * mult;
          ctx.strokeStyle = r === 1 ? `${palette.highlight}80` : `${palette.primary}55`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rad, rad * 0.45, (r * Math.PI) / 3 + t * 0.12, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const heightClass = immersive
    ? 'h-full w-full'
    : compact
    ? 'h-48 sm:h-56 w-full'
    : 'absolute inset-0 h-full w-full';

  return (
    <div
      ref={containerRef}
      data-testid="signal-monitor-container"
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[12px] bg-[#060608] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ${
        immersive ? 'h-full w-full rounded-none shadow-none' : ''
      }`}
    >
      <div className={compact ? "immersive-dark relative" : "immersive-dark relative min-h-[16rem] flex-1 sm:min-h-[18rem]"}>
        <canvas
          ref={canvasRef}
          data-testid="audio-visualizer-canvas"
          aria-label="Real-time audio signal visualizer"
          className={`block ${heightClass}`}
        />
        {/* 3% Subtle Analog Film Grain Overlay */}
        <div aria-hidden="true" data-testid="visualizer-noise-layer" className="visualizer-noise-overlay" />
        {status !== 'playing' && !immersive && (
          <div className="absolute inset-0 flex items-center justify-center px-6"><div className="flex flex-col items-center gap-1 rounded-2xl bg-black/45 px-5 py-3 text-center backdrop-blur-md ring-1 ring-white/10">
            <span className="ios-caption font-semibold uppercase tracking-[0.18em] text-white/55">Ready</span>
            {idleTitle && <span className="font-display-serif text-[22px] leading-tight text-white/92">{idleTitle}</span>}
            {idleSubtitle && <span className="ios-caption text-white/60">{idleSubtitle}</span>}
            <button type="button" onClick={() => { triggerHaptic(10); void playSession(); }} className="mt-1 min-h-[44px] cursor-pointer rounded-full bg-white px-5 py-2 text-[14px] font-semibold text-slate-950 shadow-lg transition-transform active:scale-95">▶ Play to start</button>
          </div></div>
        )}
      </div>

      {showControls && !immersive && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--ios-bg-secondary)] px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] theme-morph">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Visualizer mode">
            {VISUALIZER_LABELS.map((item) => {
              const active = mode === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => {
                    triggerHaptic(10);
                    onModeChange?.(item.id);
                  }}
                  className={`min-h-[44px] min-w-[44px] rounded-[9px] px-3 py-1 text-[12px] whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'selected-glass-tint text-white font-semibold specular-sheen'
                      : 'text-white/60 font-medium hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  {item.label}
                </motion.button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-[12px] font-mono-ios tabular-nums text-white/65">
            <span>
              Signal {status === 'playing' ? `${Math.round(metrics.rms * 100)}%` : 'Idle'}
            </span>
            {metrics.dominantHz > 0 && status === 'playing' && (
              <span>Peak {metrics.dominantHz} Hz</span>
            )}
            <motion.button
              type="button"
              whileTap={IOS_TAP_GESTURE}
              transition={IOS_SPRING_RELEASE}
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit visualizer fullscreen' : 'Enter visualizer fullscreen'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[9px] bg-[var(--ios-bg-tertiary)] text-white/80 hover:text-white specular-sheen cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </motion.button>
          </div>
        </div>
      )}
    </div>
  );
};
