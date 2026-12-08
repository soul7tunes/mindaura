import type { SoundId } from '../types/audio';

export interface ActiveSoundInstance {
  gainNode: GainNode;
  setVolume: (vol: number) => void;
  dispose: () => void;
}

type NoiseFlavor = 'white' | 'pink' | 'brown';

function createNoiseBuffer(
  ctx: AudioContext,
  flavor: NoiseFlavor,
  durationSeconds = 4
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const output = buffer.getChannelData(ch);

    if (flavor === 'white') {
      for (let i = 0; i < length; i++) {
        output[i] = (Math.random() * 2 - 1) * 0.45;
      }
    } else if (flavor === 'pink') {
      // Paul Kellet refined pink noise filter
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
        output[i] = Math.max(-0.95, Math.min(0.95, pink * 0.08));
      }
    } else {
      // Brown noise with gentle DC leak
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        output[i] = Math.max(-0.95, Math.min(0.95, lastOut * 2.8));
      }
    }

    // Crossfade last 2048 samples with first 2048 samples for seamless looping
    const fadeSamples = Math.min(2048, Math.floor(length / 8));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      const tailIdx = length - fadeSamples + i;
      output[tailIdx] = output[tailIdx] * (1 - t) + output[i] * t;
    }
  }

  return buffer;
}

function createDropletBuffer(ctx: AudioContext, durationSeconds = 4, density = 18): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    const totalDrops = Math.floor(durationSeconds * density);
    for (let d = 0; d < totalDrops; d++) {
      const start = Math.floor(Math.random() * (length - 600));
      const amp = 0.15 + Math.random() * 0.35;
      const decay = 0.008 + Math.random() * 0.018;
      for (let k = 0; k < 500 && start + k < length; k++) {
        const env = Math.exp(-k / (sampleRate * decay));
        out[start + k] += (Math.random() * 2 - 1) * amp * env;
      }
    }
  }

  return buffer;
}

export class AmbientSynthesizer {
  private bufferCache = new Map<string, AudioBuffer>();

  private getCachedBuffer(ctx: AudioContext, key: string, factory: () => AudioBuffer): AudioBuffer {
    const existing = this.bufferCache.get(key);
    if (existing && existing.sampleRate === ctx.sampleRate) {
      return existing;
    }
    const created = factory();
    this.bufferCache.set(key, created);
    return created;
  }

  public createSound(
    ctx: AudioContext,
    soundId: SoundId,
    destination: AudioNode,
    initialVolume: number
  ): ActiveSoundInstance {
    const masterLayerGain = ctx.createGain();
    masterLayerGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterLayerGain.gain.setTargetAtTime(Math.max(0, initialVolume), ctx.currentTime, 0.08);
    masterLayerGain.connect(destination);

    const nodesToDispose: AudioNode[] = [masterLayerGain];
    const sourcesToStop: Array<{ stop: () => void }> = [];
    const intervals: number[] = [];
    let disposed = false;

    const addLoopSource = (buffer: AudioBuffer, target: AudioNode, rate = 1) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.playbackRate.value = rate;
      src.connect(target);
      src.start();
      sourcesToStop.push(src);
      nodesToDispose.push(src);
      return src;
    };

    const pinkBuf = () => this.getCachedBuffer(ctx, 'pink', () => createNoiseBuffer(ctx, 'pink', 5));
    const brownBuf = () => this.getCachedBuffer(ctx, 'brown', () => createNoiseBuffer(ctx, 'brown', 5));
    const whiteBuf = () => this.getCachedBuffer(ctx, 'white', () => createNoiseBuffer(ctx, 'white', 4));

    switch (soundId) {
      case 'white-noise': {
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.value = 9500;
        lpf.connect(masterLayerGain);
        addLoopSource(whiteBuf(), lpf);
        nodesToDispose.push(lpf);
        break;
      }

      case 'pink-noise': {
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.value = 7200;
        lpf.connect(masterLayerGain);
        addLoopSource(pinkBuf(), lpf);
        nodesToDispose.push(lpf);
        break;
      }

      case 'brown-noise': {
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.value = 900;
        lpf.connect(masterLayerGain);
        addLoopSource(brownBuf(), lpf);
        nodesToDispose.push(lpf);
        break;
      }

      case 'rain': {
        const bodyFilter = ctx.createBiquadFilter();
        bodyFilter.type = 'bandpass';
        bodyFilter.frequency.value = 1350;
        bodyFilter.Q.value = 0.45;
        bodyFilter.connect(masterLayerGain);
        addLoopSource(pinkBuf(), bodyFilter);

        const dropletFilter = ctx.createBiquadFilter();
        dropletFilter.type = 'bandpass';
        dropletFilter.frequency.value = 3400;
        dropletFilter.Q.value = 1.2;
        const dropGain = ctx.createGain();
        dropGain.gain.value = 0.55;
        dropletFilter.connect(dropGain);
        dropGain.connect(masterLayerGain);
        const dropBuf = this.getCachedBuffer(ctx, 'rain-drops', () => createDropletBuffer(ctx, 4, 24));
        addLoopSource(dropBuf, dropletFilter);

        nodesToDispose.push(bodyFilter, dropletFilter, dropGain);
        break;
      }

      case 'ocean': {
        const surfFilter = ctx.createBiquadFilter();
        surfFilter.type = 'lowpass';
        surfFilter.frequency.value = 420;
        surfFilter.Q.value = 0.7;

        const surfGain = ctx.createGain();
        surfGain.gain.value = 0.6;

        const waveLfo = ctx.createOscillator();
        waveLfo.type = 'sine';
        waveLfo.frequency.value = 0.11; // ~9s ocean swell
        const lfoFilterGain = ctx.createGain();
        lfoFilterGain.gain.value = 320;
        const lfoAmpGain = ctx.createGain();
        lfoAmpGain.gain.value = 0.35;

        waveLfo.connect(lfoFilterGain);
        lfoFilterGain.connect(surfFilter.frequency);
        waveLfo.connect(lfoAmpGain);
        lfoAmpGain.connect(surfGain.gain);

        surfFilter.connect(surfGain);
        surfGain.connect(masterLayerGain);
        addLoopSource(brownBuf(), surfFilter);
        waveLfo.start();
        sourcesToStop.push(waveLfo);

        nodesToDispose.push(surfFilter, surfGain, waveLfo, lfoFilterGain, lfoAmpGain);
        break;
      }

      case 'wind': {
        const bp1 = ctx.createBiquadFilter();
        bp1.type = 'bandpass';
        bp1.frequency.value = 380;
        bp1.Q.value = 2.6;

        const bp2 = ctx.createBiquadFilter();
        bp2.type = 'bandpass';
        bp2.frequency.value = 720;
        bp2.Q.value = 2.0;

        const lfo1 = ctx.createOscillator();
        lfo1.frequency.value = 0.08;
        const lfo1Gain = ctx.createGain();
        lfo1Gain.gain.value = 160;
        lfo1.connect(lfo1Gain);
        lfo1Gain.connect(bp1.frequency);

        const lfo2 = ctx.createOscillator();
        lfo2.frequency.value = 0.13;
        const lfo2Gain = ctx.createGain();
        lfo2Gain.gain.value = 220;
        lfo2.connect(lfo2Gain);
        lfo2Gain.connect(bp2.frequency);

        const mix1 = ctx.createGain();
        mix1.gain.value = 0.65;
        const mix2 = ctx.createGain();
        mix2.gain.value = 0.35;

        bp1.connect(mix1);
        bp2.connect(mix2);
        mix1.connect(masterLayerGain);
        mix2.connect(masterLayerGain);

        addLoopSource(pinkBuf(), bp1);
        addLoopSource(pinkBuf(), bp2, 0.93);
        lfo1.start();
        lfo2.start();
        sourcesToStop.push(lfo1, lfo2);
        nodesToDispose.push(bp1, bp2, lfo1, lfo2, lfo1Gain, lfo2Gain, mix1, mix2);
        break;
      }

      case 'stream': {
        const bpLow = ctx.createBiquadFilter();
        bpLow.type = 'bandpass';
        bpLow.frequency.value = 480;
        bpLow.Q.value = 1.4;

        const bpHigh = ctx.createBiquadFilter();
        bpHigh.type = 'bandpass';
        bpHigh.frequency.value = 1380;
        bpHigh.Q.value = 1.9;

        const flutter = ctx.createOscillator();
        flutter.frequency.value = 1.6;
        const flutterGain = ctx.createGain();
        flutterGain.gain.value = 240;
        flutter.connect(flutterGain);
        flutterGain.connect(bpHigh.frequency);

        const gLow = ctx.createGain();
        gLow.gain.value = 0.55;
        const gHigh = ctx.createGain();
        gHigh.gain.value = 0.5;

        bpLow.connect(gLow);
        bpHigh.connect(gHigh);
        gLow.connect(masterLayerGain);
        gHigh.connect(masterLayerGain);

        addLoopSource(pinkBuf(), bpLow);
        addLoopSource(pinkBuf(), bpHigh, 1.07);
        flutter.start();
        sourcesToStop.push(flutter);
        nodesToDispose.push(bpLow, bpHigh, flutter, flutterGain, gLow, gHigh);
        break;
      }

      case 'fireplace': {
        const rumble = ctx.createBiquadFilter();
        rumble.type = 'lowpass';
        rumble.frequency.value = 185;
        rumble.connect(masterLayerGain);
        addLoopSource(brownBuf(), rumble);

        const crackleFilter = ctx.createBiquadFilter();
        crackleFilter.type = 'bandpass';
        crackleFilter.frequency.value = 2200;
        crackleFilter.Q.value = 1.5;
        const crackleGain = ctx.createGain();
        crackleGain.gain.value = 0.7;
        crackleFilter.connect(crackleGain);
        crackleGain.connect(masterLayerGain);

        const crackleBuf = this.getCachedBuffer(ctx, 'fire-crackle', () => createDropletBuffer(ctx, 4, 14));
        addLoopSource(crackleBuf, crackleFilter);
        nodesToDispose.push(rumble, crackleFilter, crackleGain);
        break;
      }

      case 'forest': {
        const canopy = ctx.createBiquadFilter();
        canopy.type = 'bandpass';
        canopy.frequency.value = 540;
        canopy.Q.value = 0.9;
        const canopyGain = ctx.createGain();
        canopyGain.gain.value = 0.45;
        canopy.connect(canopyGain);
        canopyGain.connect(masterLayerGain);
        addLoopSource(pinkBuf(), canopy);

        // Gentle sparse woodland chirps
        const scheduleChirp = () => {
          if (disposed || ctx.state !== 'running') return;
          const now = ctx.currentTime;
          const base = 1900 + Math.random() * 1400;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base, now);
          osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.08);
          osc.frequency.exponentialRampToValueAtTime(base * 0.95, now + 0.16);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.055, now + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
          osc.connect(g);
          g.connect(masterLayerGain);
          osc.start(now);
          osc.stop(now + 0.25);
        };
        const timerId = window.setInterval(() => {
          if (Math.random() < 0.7) scheduleChirp();
        }, 2600);
        intervals.push(timerId);
        nodesToDispose.push(canopy, canopyGain);
        break;
      }

      case 'birds': {
        const air = ctx.createBiquadFilter();
        air.type = 'bandpass';
        air.frequency.value = 600;
        const airGain = ctx.createGain();
        airGain.gain.value = 0.22;
        air.connect(airGain);
        airGain.connect(masterLayerGain);
        addLoopSource(pinkBuf(), air);

        const triggerSongPhrase = () => {
          if (disposed || ctx.state !== 'running') return;
          const now = ctx.currentTime;
          const notes = 2 + Math.floor(Math.random() * 3);
          for (let i = 0; i < notes; i++) {
            const t = now + i * 0.14;
            const f0 = 2200 + Math.random() * 1600;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f0, t);
            osc.frequency.exponentialRampToValueAtTime(f0 * (1.15 + Math.random() * 0.25), t + 0.06);
            osc.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + 0.11);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(0.08, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
            osc.connect(g);
            g.connect(masterLayerGain);
            osc.start(t);
            osc.stop(t + 0.14);
          }
        };
        triggerSongPhrase();
        const timerId = window.setInterval(triggerSongPhrase, 2100);
        intervals.push(timerId);
        nodesToDispose.push(air, airGain);
        break;
      }

      case 'night': {
        const nightAir = ctx.createBiquadFilter();
        nightAir.type = 'lowpass';
        nightAir.frequency.value = 340;
        const airGain = ctx.createGain();
        airGain.gain.value = 0.38;
        nightAir.connect(airGain);
        airGain.connect(masterLayerGain);
        addLoopSource(brownBuf(), nightAir);

        const triggerCricket = () => {
          if (disposed || ctx.state !== 'running') return;
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = 4150 + (Math.random() - 0.5) * 140;
          for (let p = 0; p < 4; p++) {
            const pt = now + p * 0.055;
            g.gain.setValueAtTime(0.0001, pt);
            g.gain.linearRampToValueAtTime(0.04, pt + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, pt + 0.045);
          }
          osc.connect(g);
          g.connect(masterLayerGain);
          osc.start(now);
          osc.stop(now + 0.28);
        };
        const timerId = window.setInterval(() => {
          if (Math.random() < 0.8) triggerCricket();
        }, 1600);
        intervals.push(timerId);
        nodesToDispose.push(nightAir, airGain);
        break;
      }

      case 'ambient-pad': {
        // Warm suspended fifth harmonic pad (C3, G3, D4, E4)
        const chordFreqs = [130.81, 196.0, 293.66, 329.63];
        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.value = 820;
        padFilter.Q.value = 0.8;

        const breathLfo = ctx.createOscillator();
        breathLfo.frequency.value = 0.09;
        const breathGain = ctx.createGain();
        breathGain.gain.value = 360;
        breathLfo.connect(breathGain);
        breathGain.connect(padFilter.frequency);
        breathLfo.start();
        sourcesToStop.push(breathLfo);

        const padSum = ctx.createGain();
        padSum.gain.value = 0.16;
        padFilter.connect(padSum);
        padSum.connect(masterLayerGain);
        nodesToDispose.push(padFilter, breathLfo, breathGain, padSum);

        chordFreqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.value = freq;
          osc.detune.value = (idx - 1.5) * 5;
          const voiceGain = ctx.createGain();
          voiceGain.gain.value = idx === 0 ? 0.55 : 0.32;
          osc.connect(voiceGain);
          voiceGain.connect(padFilter);
          osc.start();
          sourcesToStop.push(osc);
          nodesToDispose.push(osc, voiceGain);
        });
        break;
      }

      case 'piano-ambience': {
        // Soft felt piano pentatonic notes into gentle feedback echo
        const delay = ctx.createDelay(1.0);
        delay.delayTime.value = 0.42;
        const feedback = ctx.createGain();
        feedback.gain.value = 0.45;
        const echoFilter = ctx.createBiquadFilter();
        echoFilter.type = 'lowpass';
        echoFilter.frequency.value = 1400;

        delay.connect(echoFilter);
        echoFilter.connect(feedback);
        feedback.connect(delay);
        echoFilter.connect(masterLayerGain);

        const dry = ctx.createGain();
        dry.gain.value = 0.7;
        dry.connect(masterLayerGain);
        dry.connect(delay);

        // C major / A minor pentatonic contemplative pitches
        const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
        let step = 0;

        const playNote = () => {
          if (disposed || ctx.state !== 'running') return;
          const now = ctx.currentTime;
          const freq = notes[(step * 3 + Math.floor(Math.random() * 2)) % notes.length];
          step++;

          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          osc1.type = 'triangle';
          osc2.type = 'sine';
          osc1.frequency.value = freq;
          osc2.frequency.value = freq * 2;

          const voiceFilter = ctx.createBiquadFilter();
          voiceFilter.type = 'lowpass';
          voiceFilter.frequency.setValueAtTime(1600, now);
          voiceFilter.frequency.exponentialRampToValueAtTime(420, now + 1.4);

          const env = ctx.createGain();
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(0.18, now + 0.03);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

          const osc2Gain = ctx.createGain();
          osc2Gain.gain.value = 0.25;

          osc1.connect(voiceFilter);
          osc2.connect(osc2Gain);
          osc2Gain.connect(voiceFilter);
          voiceFilter.connect(env);
          env.connect(dry);

          osc1.start(now);
          osc2.start(now);
          osc1.stop(now + 2.5);
          osc2.stop(now + 2.5);
        };

        playNote();
        const timerId = window.setInterval(playNote, 2400);
        intervals.push(timerId);
        nodesToDispose.push(delay, feedback, echoFilter, dry);
        break;
      }
    }

    return {
      gainNode: masterLayerGain,
      setVolume: (vol: number) => {
        if (disposed) return;
        masterLayerGain.gain.setTargetAtTime(Math.max(0, vol), ctx.currentTime, 0.05);
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        intervals.forEach((id) => { window.clearInterval(id); });
        const now = ctx.currentTime;
        try {
          masterLayerGain.gain.cancelScheduledValues(now);
          masterLayerGain.gain.setTargetAtTime(0.0001, now, 0.03);
        } catch {
          // Ignore
        }
        window.setTimeout(() => {
          sourcesToStop.forEach((src) => {
            try {
              src.stop();
            } catch {
              // Ignore already stopped
            }
          });
          nodesToDispose.forEach((node) => {
            try {
              node.disconnect();
            } catch {
              // Ignore
            }
          });
        }, 140);
      },
    };
  }
}
