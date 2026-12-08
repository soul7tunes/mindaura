import type {
  AudioMethod,
  BinauralConfig,
  IsochronicConfig,
  MixerLayer,
  PlaybackStatus,
  PureToneConfig,
  SoundId,
} from '../types/audio';
import { clamp, clampFrequency, clampVolume, computeChannelBalances, SAFE_DEFAULT_VOLUME } from '../utils/audioMath';
import { AmbientSynthesizer, type ActiveSoundInstance } from './AmbientSynthesizer';

export interface AudioEngineMetrics {
  rms: number;
  peak: number;
  dominantHz: number;
  lowEnergy: number;
  midEnergy: number;
  highEnergy: number;
  sampleRate: number;
  activeMethod: AudioMethod;
  status: PlaybackStatus;
}

export interface EngineStateSnapshot {
  method: AudioMethod;
  binaural: BinauralConfig;
  isochronic: IsochronicConfig;
  pure: PureToneConfig;
  masterVolume: number;
  layers: MixerLayer[];
  fadeInSeconds: number;
  fadeOutSeconds: number;
}

export class MindAuraEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private toneBusGain: GainNode | null = null;
  private ambientBusGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  private ambientSynth = new AmbientSynthesizer();
  private activeLayers = new Map<string, ActiveSoundInstance>();
  private previewInstance: { soundId: SoundId; instance: ActiveSoundInstance } | null = null;

  // Active tone nodes
  private binauralNodes: {
    leftOsc: OscillatorNode;
    rightOsc: OscillatorNode;
    leftGain: GainNode;
    rightGain: GainNode;
    merger: ChannelMergerNode;
    busGain: GainNode;
  } | null = null;

  private isochronicNodes: {
    carrierOsc: OscillatorNode;
    lfoOsc: OscillatorNode;
    depthGain: GainNode;
    modGain: GainNode;
    busGain: GainNode;
  } | null = null;

  private pureNodes: {
    osc: OscillatorNode;
    busGain: GainNode;
  } | null = null;

  private status: PlaybackStatus = 'stopped';
  private activeMethod: AudioMethod = 'binaural';
  private activePulseShape: string = 'sine';
  private masterVolume = SAFE_DEFAULT_VOLUME;
  private stopCleanupTimer: number | null = null;
  private sleepFadeTimer: number | null = null;
  private isSleepFading = false;

  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private timeBuffer: Uint8Array<ArrayBuffer> | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.toneBusGain = this.ctx.createGain();
      this.toneBusGain.gain.value = 1;

      this.ambientBusGain = this.ctx.createGain();
      this.ambientBusGain.gain.value = 1;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;

      // Safety dynamics limiter prevents unexpected clipping or loud spikes
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -4;
      this.limiter.knee.value = 8;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.15;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.82;

      this.toneBusGain.connect(this.masterGain);
      this.ambientBusGain.connect(this.masterGain);
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.timeBuffer = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    }
    return this.ctx;
  }

  public getStatus(): PlaybackStatus {
    return this.status;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  private cancelPendingStopCleanup(): void {
    if (this.stopCleanupTimer !== null) {
      window.clearTimeout(this.stopCleanupTimer);
      this.stopCleanupTimer = null;
    }
  }

  public cancelSleepFade(): void {
    if (this.sleepFadeTimer !== null) {
      window.clearTimeout(this.sleepFadeTimer);
      this.sleepFadeTimer = null;
    }
    this.isSleepFading = false;
  }

  private createSmoothSquareWave(ctx: AudioContext): PeriodicWave {
    const harmonics = 9;
    const real = new Float32Array(harmonics + 1);
    const imag = new Float32Array(harmonics + 1);
    for (let k = 1; k <= harmonics; k += 2) {
      // Lanczos sigma factor softens Gibbs ringing for click-free pulses
      const sigma = Math.sin((Math.PI * k) / (harmonics + 1)) / ((Math.PI * k) / (harmonics + 1));
      imag[k] = (4 / (Math.PI * k)) * sigma;
    }
    return ctx.createPeriodicWave(real, imag);
  }

  private disposeToneNodes(): void {
    if (this.binauralNodes) {
      const n = this.binauralNodes;
      this.binauralNodes = null;
      try {
        n.leftOsc.stop();
        n.rightOsc.stop();
      } catch {
        // Ignore
      }
      n.leftOsc.disconnect();
      n.rightOsc.disconnect();
      n.leftGain.disconnect();
      n.rightGain.disconnect();
      n.merger.disconnect();
      n.busGain.disconnect();
    }

    if (this.isochronicNodes) {
      const n = this.isochronicNodes;
      this.isochronicNodes = null;
      try {
        n.carrierOsc.stop();
        n.lfoOsc.stop();
      } catch {
        // Ignore
      }
      n.carrierOsc.disconnect();
      n.lfoOsc.disconnect();
      n.depthGain.disconnect();
      n.modGain.disconnect();
      n.busGain.disconnect();
    }

    if (this.pureNodes) {
      const n = this.pureNodes;
      this.pureNodes = null;
      try {
        n.osc.stop();
      } catch {
        // Ignore
      }
      n.osc.disconnect();
      n.busGain.disconnect();
    }
  }

  private setupToneGenerator(snapshot: EngineStateSnapshot): void {
    const ctx = this.ensureContext();
    if (!this.toneBusGain) return;

    this.disposeToneNodes();
    this.activeMethod = snapshot.method;
    const now = ctx.currentTime;

    if (snapshot.method === 'binaural') {
      const leftOsc = ctx.createOscillator();
      const rightOsc = ctx.createOscillator();
      leftOsc.type = 'sine';
      rightOsc.type = 'sine';
      leftOsc.frequency.setValueAtTime(clampFrequency(snapshot.binaural.leftFrequency), now);
      rightOsc.frequency.setValueAtTime(clampFrequency(snapshot.binaural.rightFrequency, 40, 1300), now);

      const { leftGain: balL, rightGain: balR } = computeChannelBalances(snapshot.binaural.balance);
      const leftGain = ctx.createGain();
      const rightGain = ctx.createGain();
      leftGain.gain.setValueAtTime(balL, now);
      rightGain.gain.setValueAtTime(balR, now);

      const merger = ctx.createChannelMerger(2);
      const busGain = ctx.createGain();
      busGain.gain.setValueAtTime(clampVolume(snapshot.binaural.volume), now);

      leftOsc.connect(leftGain);
      rightOsc.connect(rightGain);
      leftGain.connect(merger, 0, 0);
      rightGain.connect(merger, 0, 1);
      merger.connect(busGain);
      busGain.connect(this.toneBusGain);

      leftOsc.start(now);
      rightOsc.start(now);

      this.binauralNodes = { leftOsc, rightOsc, leftGain, rightGain, merger, busGain };
    } else if (snapshot.method === 'isochronic') {
      const carrierOsc = ctx.createOscillator();
      carrierOsc.type = 'sine';
      carrierOsc.frequency.setValueAtTime(clampFrequency(snapshot.isochronic.carrierFrequency), now);

      const lfoOsc = ctx.createOscillator();
      this.activePulseShape = snapshot.isochronic.pulseShape;
      if (snapshot.isochronic.pulseShape === 'smooth-square') {
        lfoOsc.setPeriodicWave(this.createSmoothSquareWave(ctx));
      } else {
        lfoOsc.type = snapshot.isochronic.pulseShape;
      }
      lfoOsc.frequency.setValueAtTime(clamp(snapshot.isochronic.pulseFrequency, 0.5, 100), now);

      const depth = clampVolume(snapshot.isochronic.pulseDepth);
      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(1 - depth * 0.5, now);

      const depthGain = ctx.createGain();
      depthGain.gain.setValueAtTime(depth * 0.5, now);

      const busGain = ctx.createGain();
      busGain.gain.setValueAtTime(clampVolume(snapshot.isochronic.volume), now);

      lfoOsc.connect(depthGain);
      depthGain.connect(modGain.gain);
      carrierOsc.connect(modGain);
      modGain.connect(busGain);
      busGain.connect(this.toneBusGain);

      carrierOsc.start(now);
      lfoOsc.start(now);

      this.isochronicNodes = { carrierOsc, lfoOsc, depthGain, modGain, busGain };
    } else {
      const osc = ctx.createOscillator();
      osc.type = snapshot.pure.waveform;
      osc.frequency.setValueAtTime(clampFrequency(snapshot.pure.frequency, 20, 2000), now);

      const busGain = ctx.createGain();
      busGain.gain.setValueAtTime(clampVolume(snapshot.pure.volume), now);

      osc.connect(busGain);
      busGain.connect(this.toneBusGain);
      osc.start(now);

      this.pureNodes = { osc, busGain };
    }
  }

  private syncAmbientLayers(layers: MixerLayer[]): void {
    const ctx = this.ensureContext();
    if (!this.ambientBusGain) return;

    const desiredIds = new Set(layers.filter((l) => l.enabled).map((l) => l.id));

    // Dispose layers no longer enabled or removed
    for (const [id, inst] of this.activeLayers.entries()) {
      if (!desiredIds.has(id)) {
        inst.dispose();
        this.activeLayers.delete(id);
      }
    }

    // Create or update enabled layers
    for (const layer of layers) {
      if (!layer.enabled) continue;
      const existing = this.activeLayers.get(layer.id);
      if (existing) {
        existing.setVolume(clampVolume(layer.volume));
      } else {
        const instance = this.ambientSynth.createSound(
          ctx,
          layer.soundId,
          this.ambientBusGain,
          clampVolume(layer.volume)
        );
        this.activeLayers.set(layer.id, instance);
      }
    }
  }

  public async play(snapshot: EngineStateSnapshot): Promise<void> {
    this.cancelPendingStopCleanup();
    this.cancelSleepFade();
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.masterVolume = clampVolume(snapshot.masterVolume);

    if (this.status === 'paused' && this.activeMethod === snapshot.method) {
      // Resume existing nodes smoothly
      this.updateLiveParameters(snapshot);
    } else {
      this.setupToneGenerator(snapshot);
    }

    this.syncAmbientLayers(snapshot.layers);

    if (this.masterGain) {
      const now = ctx.currentTime;
      const fadeTime = Math.max(0.08, snapshot.fadeInSeconds);
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.masterVolume), now + fadeTime);
    }

    this.status = 'playing';
  }

  public async pause(): Promise<void> {
    this.cancelSleepFade();
    if (!this.ctx || !this.masterGain || this.status !== 'playing') return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.14);
    this.status = 'paused';
  }

  /**
   * Smart Sleep Timer: smoothly ramps masterGain down exponentially over `durationSeconds`
   * (default 30s) and then pauses the audio engine cleanly without jarring stop clicks.
   */
  public fadeOutAndPause(durationSeconds = 30, onComplete?: () => void): void {
    this.cancelSleepFade();
    if (!this.ctx || !this.masterGain || this.status !== 'playing') {
      onComplete?.();
      return;
    }

    const fade = clamp(durationSeconds, 1, 120);
    const now = this.ctx.currentTime;
    const currentGain = Math.max(0.0001, this.masterGain.gain.value);

    this.isSleepFading = true;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(currentGain, now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + fade);

    this.sleepFadeTimer = window.setTimeout(() => {
      this.sleepFadeTimer = null;
      this.isSleepFading = false;
      if (this.status === 'playing') {
        this.status = 'paused';
      }
      onComplete?.();
    }, Math.round(fade * 1000));
  }

  public stop(fadeOutSeconds = 0.25): void {
    this.status = 'stopped';
    this.cancelPendingStopCleanup();
    this.cancelSleepFade();

    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const fade = clamp(fadeOutSeconds, 0.1, 10);

    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + fade);

    this.stopCleanupTimer = window.setTimeout(() => {
      this.disposeToneNodes();
      for (const [, inst] of this.activeLayers.entries()) {
        inst.dispose();
      }
      this.activeLayers.clear();
      this.stopCleanupTimer = null;
    }, Math.round(fade * 1000) + 60);
  }

  public updateLiveParameters(snapshot: EngineStateSnapshot): void {
    if (!this.ctx || this.status === 'stopped') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    this.masterVolume = clampVolume(snapshot.masterVolume);
    if (this.status === 'playing' && this.masterGain && !this.isSleepFading) {
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.masterVolume), now, 0.05);
    }

    if (this.activeMethod !== snapshot.method) {
      this.setupToneGenerator(snapshot);
    } else if (snapshot.method === 'binaural' && this.binauralNodes) {
      this.binauralNodes.leftOsc.frequency.setTargetAtTime(
        clampFrequency(snapshot.binaural.leftFrequency),
        now,
        0.03
      );
      this.binauralNodes.rightOsc.frequency.setTargetAtTime(
        clampFrequency(snapshot.binaural.rightFrequency, 40, 1300),
        now,
        0.03
      );
      const { leftGain, rightGain } = computeChannelBalances(snapshot.binaural.balance);
      this.binauralNodes.leftGain.gain.setTargetAtTime(leftGain, now, 0.03);
      this.binauralNodes.rightGain.gain.setTargetAtTime(rightGain, now, 0.03);
      this.binauralNodes.busGain.gain.setTargetAtTime(clampVolume(snapshot.binaural.volume), now, 0.03);
    } else if (snapshot.method === 'isochronic' && this.isochronicNodes) {
      if (this.activePulseShape !== snapshot.isochronic.pulseShape) {
        this.setupToneGenerator(snapshot);
      } else {
        this.isochronicNodes.carrierOsc.frequency.setTargetAtTime(
          clampFrequency(snapshot.isochronic.carrierFrequency),
          now,
          0.03
        );
        this.isochronicNodes.lfoOsc.frequency.setTargetAtTime(
          clamp(snapshot.isochronic.pulseFrequency, 0.5, 100),
          now,
          0.03
        );
        const depth = clampVolume(snapshot.isochronic.pulseDepth);
        this.isochronicNodes.modGain.gain.setTargetAtTime(1 - depth * 0.5, now, 0.03);
        this.isochronicNodes.depthGain.gain.setTargetAtTime(depth * 0.5, now, 0.03);
        this.isochronicNodes.busGain.gain.setTargetAtTime(clampVolume(snapshot.isochronic.volume), now, 0.03);
      }
    } else if (snapshot.method === 'pure' && this.pureNodes) {
      this.pureNodes.osc.frequency.setTargetAtTime(
        clampFrequency(snapshot.pure.frequency, 20, 2000),
        now,
        0.03
      );
      if (this.pureNodes.osc.type !== snapshot.pure.waveform) {
        this.pureNodes.osc.type = snapshot.pure.waveform;
      }
      this.pureNodes.busGain.gain.setTargetAtTime(clampVolume(snapshot.pure.volume), now, 0.03);
    }

    this.syncAmbientLayers(snapshot.layers);
  }

  public async toggleSoundPreview(soundId: SoundId, volume = 0.35): Promise<SoundId | null> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (this.previewInstance && this.previewInstance.soundId === soundId) {
      this.stopSoundPreview();
      return null;
    }

    this.stopSoundPreview();
    if (!this.limiter) return null;

    // Preview routes into limiter -> analyser -> destination directly so user can preview even when Studio is stopped
    const instance = this.ambientSynth.createSound(ctx, soundId, this.limiter, clampVolume(volume));
    this.previewInstance = { soundId, instance };
    return soundId;
  }

  public stopSoundPreview(): void {
    if (this.previewInstance) {
      this.previewInstance.instance.dispose();
      this.previewInstance = null;
    }
  }

  public getFrequencyData(): Uint8Array | null {
    if (!this.analyser || !this.freqBuffer) return null;
    this.analyser.getByteFrequencyData(this.freqBuffer);
    return this.freqBuffer;
  }

  public getTimeDomainData(): Uint8Array | null {
    if (!this.analyser || !this.timeBuffer) return null;
    this.analyser.getByteTimeDomainData(this.timeBuffer);
    return this.timeBuffer;
  }

  public getAudioMetrics(): AudioEngineMetrics {
    if (!this.analyser || !this.freqBuffer || !this.timeBuffer || !this.ctx) {
      return {
        rms: 0,
        peak: 0,
        dominantHz: 0,
        lowEnergy: 0,
        midEnergy: 0,
        highEnergy: 0,
        sampleRate: 48000,
        activeMethod: this.activeMethod,
        status: this.status,
      };
    }

    this.analyser.getByteFrequencyData(this.freqBuffer);
    this.analyser.getByteTimeDomainData(this.timeBuffer);

    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < this.timeBuffer.length; i++) {
      const sample = (this.timeBuffer[i] - 128) / 128;
      sumSq += sample * sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }
    const rms = Math.sqrt(sumSq / this.timeBuffer.length);

    let maxBin = 0;
    let maxVal = 0;
    let low = 0;
    let mid = 0;
    let high = 0;
    const nyquist = this.ctx.sampleRate / 2;
    const binHz = nyquist / this.freqBuffer.length;

    for (let i = 0; i < this.freqBuffer.length; i++) {
      const v = this.freqBuffer[i];
      if (v > maxVal) {
        maxVal = v;
        maxBin = i;
      }
      const hz = i * binHz;
      if (hz < 250) low += v;
      else if (hz < 2000) mid += v;
      else high += v;
    }

    return {
      rms: Math.min(1, rms * 2.2),
      peak: Math.min(1, peak),
      dominantHz: maxVal > 6 ? Math.round(maxBin * binHz) : 0,
      lowEnergy: low / (Math.max(1, Math.floor(250 / binHz)) * 255),
      midEnergy: mid / (Math.max(1, Math.floor(1750 / binHz)) * 255),
      highEnergy: high / (Math.max(1, Math.floor((nyquist - 2000) / binHz)) * 255),
      sampleRate: this.ctx.sampleRate,
      activeMethod: this.activeMethod,
      status: this.status,
    };
  }

  public disposeAll(): void {
    this.stop(0.1);
    this.stopSoundPreview();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const mindAuraEngine = new MindAuraEngine();
