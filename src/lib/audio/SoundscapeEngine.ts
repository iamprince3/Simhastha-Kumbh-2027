import {
  GHAT_ANCHOR_IDS,
  LANDMARK_WORLD_COORDS,
  type GhatAnchorId,
} from "@/lib/scene/landmarkCoords";

export type UiClickVariant = "soft" | "primary" | "nav";

export interface AudioMixWeights {
  river: number;
  birds: number;
  bells: number;
  drone: number;
  shankh: number;
}

interface MixAnchor {
  phase: number;
  weights: AudioMixWeights;
}

const AUDIO_MIX_ANCHORS: MixAnchor[] = [
  {
    phase: 0.08, // Dawn
    weights: { river: 0.75, birds: 0.85, bells: 0.25, drone: 0.0, shankh: 0.0 },
  },
  {
    phase: 0.35, // Noon
    weights: { river: 0.9, birds: 0.15, bells: 0.05, drone: 0.0, shankh: 0.0 },
  },
  {
    phase: 0.68, // Sunset
    weights: { river: 0.75, birds: 0.1, bells: 0.7, drone: 0.3, shankh: 0.0 },
  },
  {
    phase: 0.96, // Maha Aarti
    weights: { river: 0.65, birds: 0.0, bells: 0.95, drone: 0.85, shankh: 0.8 },
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sampleAudioWeightsAtPhase(rawPhase: number): AudioMixWeights {
  const phase = clamp01(rawPhase);
  if (phase <= AUDIO_MIX_ANCHORS[0].phase) {
    return { ...AUDIO_MIX_ANCHORS[0].weights };
  }
  const last = AUDIO_MIX_ANCHORS[AUDIO_MIX_ANCHORS.length - 1];
  if (phase >= last.phase) {
    return { ...last.weights };
  }

  let idx = 0;
  for (let i = 0; i < AUDIO_MIX_ANCHORS.length - 1; i++) {
    if (
      phase >= AUDIO_MIX_ANCHORS[i].phase &&
      phase <= AUDIO_MIX_ANCHORS[i + 1].phase
    ) {
      idx = i;
      break;
    }
  }

  const a = AUDIO_MIX_ANCHORS[idx];
  const b = AUDIO_MIX_ANCHORS[idx + 1];
  const t = clamp01((phase - a.phase) / Math.max(0.0001, b.phase - a.phase));

  return {
    river: lerpNum(a.weights.river, b.weights.river, t),
    birds: lerpNum(a.weights.birds, b.weights.birds, t),
    bells: lerpNum(a.weights.bells, b.weights.bells, t),
    drone: lerpNum(a.weights.drone, b.weights.drone, t),
    shankh: lerpNum(a.weights.shankh, b.weights.shankh, t),
  };
}

function finiteOr(val: number, fallback: number): number {
  return Number.isFinite(val) ? val : fallback;
}

/**
 * 100% procedural Web Audio API soundscape engine with HRTF 3D spatialization synced
 * cleanly to Three.js camera transforms & TimeOfDayContext.
 */
export class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private cueMasterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: GainNode | null = null;
  private reverbReturn: GainNode | null = null;
  private convolver: ConvolverNode | null = null;

  // Spatial Mix vs Centered Stereo Bypass for toggle & Lite mode safety
  private spatialMixGain: GainNode | null = null;
  private stereoBypassGain: GainNode | null = null;
  private landmarkPanners: Record<GhatAnchorId, PannerNode> | null = null;
  private ramkundEmitterGain: GainNode | null = null;
  private panchavatiEmitterGain: GainNode | null = null;
  private tapovanEmitterGain: GainNode | null = null;
  private trimbakEmitterGain: GainNode | null = null;

  private riverGain: GainNode | null = null;
  private riverLapGain: GainNode | null = null;
  private birdsGain: GainNode | null = null;
  private bellsGain: GainNode | null = null;
  private bellsReverbSend: GainNode | null = null;
  private aartiGain: GainNode | null = null;
  private droneGain: GainNode | null = null;

  private riverSource: AudioBufferSourceNode | null = null;
  private riverDeepLfo: OscillatorNode | null = null;
  private riverLapLfo: OscillatorNode | null = null;
  private riverFoamLfo: OscillatorNode | null = null;

  private droneOscs: OscillatorNode[] = [];
  private droneLfo: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private birdTimer: number | null = null;
  private bellTimer: number | null = null;
  private shankhTimer: number | null = null;
  private shankhEntryTimer: number | null = null;
  private suspendTimer: number | null = null;
  private uiClickSuspendTimer: number | null = null;

  private isDisposed = false;
  private isPlaying = false;
  private isHidden = false;
  private spatialEnabled = true;
  private volume = 0.65;
  private phase = 0.08;
  private focusedGhat: GhatAnchorId | null = null;
  private lastWeights: AudioMixWeights = sampleAudioWeightsAtPhase(0.08);
  private lastFocusCueAt = 0;
  private lastDropletCueAt = 0;
  private lastUiClickAt = 0;
  private lastRemoteDiyaCueAt = 0;
  private lastShankhAt = -999999;
  private wasInMahaAartiBand = false;

  private ensureGraph(): AudioContext | null {
    if (this.isDisposed || typeof window === "undefined") return null;
    if (this.ctx) return this.ctx;

    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return null;

    const ctx = new AudioCtor();
    this.ctx = ctx;

    // Master chain: dry/reverb -> compressor -> masterGain -> destination
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(3.5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.22, ctx.currentTime);
    compressor.connect(masterGain);
    this.compressor = compressor;

    const ambientGain = ctx.createGain();
    ambientGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    ambientGain.connect(compressor);
    this.ambientGain = ambientGain;

    const cueMasterGain = ctx.createGain();
    cueMasterGain.gain.setValueAtTime(0.85, ctx.currentTime);
    cueMasterGain.connect(compressor);
    this.cueMasterGain = cueMasterGain;

    const dryBus = ctx.createGain();
    dryBus.gain.setValueAtTime(0.9, ctx.currentTime);
    dryBus.connect(ambientGain);
    this.dryBus = dryBus;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createReverbImpulse(ctx, 2.6);
    this.convolver = convolver;

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.56, ctx.currentTime);
    convolver.connect(reverbReturn);
    reverbReturn.connect(compressor);
    this.reverbReturn = reverbReturn;

    const reverbBus = ctx.createGain();
    reverbBus.gain.setValueAtTime(1.0, ctx.currentTime);
    reverbBus.connect(convolver);
    this.reverbBus = reverbBus;

    // Spatial vs Centered Stereo switch gains
    const spatialMixGain = ctx.createGain();
    spatialMixGain.gain.setValueAtTime(this.spatialEnabled ? 1.0 : 0.0001, ctx.currentTime);
    spatialMixGain.connect(dryBus);
    this.spatialMixGain = spatialMixGain;

    const stereoBypassGain = ctx.createGain();
    stereoBypassGain.gain.setValueAtTime(this.spatialEnabled ? 0.32 : 1.0, ctx.currentTime);
    stereoBypassGain.connect(dryBus);
    this.stereoBypassGain = stereoBypassGain;

    // Build 4 HRTF PannerNodes aligned identically to LANDMARK_WORLD_COORDS
    const createAnchorPanner = (
      id: GhatAnchorId,
      refDist: number,
      maxDist: number,
      rolloff: number
    ) => {
      const p = ctx.createPanner();
      p.panningModel = "HRTF";
      p.distanceModel = "inverse";
      p.refDistance = refDist;
      p.maxDistance = maxDist;
      p.rolloffFactor = rolloff;
      const [ax, ay, az] = LANDMARK_WORLD_COORDS[id].audioAnchor;
      this.setPannerPos(p, ax, ay, az);
      p.connect(spatialMixGain);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.36, ctx.currentTime);
      p.connect(wet);
      wet.connect(reverbBus);
      return p;
    };

    const panners: Record<GhatAnchorId, PannerNode> = {
      ramkund: createAnchorPanner("ramkund", 18, 190, 0.52),
      panchavati: createAnchorPanner("panchavati", 20, 210, 0.56),
      tapovan: createAnchorPanner("tapovan", 20, 200, 0.54),
      "kushavarta-kund": createAnchorPanner("kushavarta-kund", 24, 240, 0.45),
    };
    this.landmarkPanners = panners;

    this.ramkundEmitterGain = ctx.createGain();
    this.ramkundEmitterGain.connect(panners.ramkund);

    this.panchavatiEmitterGain = ctx.createGain();
    this.panchavatiEmitterGain.connect(panners.panchavati);

    this.tapovanEmitterGain = ctx.createGain();
    this.tapovanEmitterGain.connect(panners.tapovan);

    this.trimbakEmitterGain = ctx.createGain();
    this.trimbakEmitterGain.connect(panners["kushavarta-kund"]);

    // Sub-buses routed into BOTH centered ambient bed and spatial landmark nodes
    const riverGain = ctx.createGain();
    riverGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    riverGain.connect(stereoBypassGain);
    riverGain.connect(this.tapovanEmitterGain);
    this.riverGain = riverGain;

    const riverLapGain = ctx.createGain();
    riverLapGain.gain.setValueAtTime(0.85, ctx.currentTime);
    riverLapGain.connect(this.ramkundEmitterGain);
    riverLapGain.connect(stereoBypassGain);
    this.riverLapGain = riverLapGain;

    const birdsGain = ctx.createGain();
    birdsGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    birdsGain.connect(this.panchavatiEmitterGain);
    birdsGain.connect(this.tapovanEmitterGain);
    birdsGain.connect(stereoBypassGain);
    this.birdsGain = birdsGain;

    const bellsGain = ctx.createGain();
    bellsGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    bellsGain.connect(stereoBypassGain);
    const bellsReverbSend = ctx.createGain();
    bellsReverbSend.gain.setValueAtTime(0.45, ctx.currentTime);
    bellsGain.connect(bellsReverbSend);
    bellsReverbSend.connect(reverbBus);
    this.bellsGain = bellsGain;
    this.bellsReverbSend = bellsReverbSend;

    const aartiGain = ctx.createGain();
    aartiGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    aartiGain.connect(this.ramkundEmitterGain);
    aartiGain.connect(stereoBypassGain);
    const aartiReverbSend = ctx.createGain();
    aartiReverbSend.gain.setValueAtTime(0.48, ctx.currentTime);
    aartiGain.connect(aartiReverbSend);
    aartiReverbSend.connect(reverbBus);
    this.aartiGain = aartiGain;

    // Seamless looping brown/pink river noise
    const noiseBuffer = this.createSeamlessRiverNoiseBuffer(ctx, 5.0);
    this.noiseBuffer = noiseBuffer;

    const riverSrc = ctx.createBufferSource();
    riverSrc.buffer = noiseBuffer;
    riverSrc.loop = true;

    const deepFilter = ctx.createBiquadFilter();
    deepFilter.type = "lowpass";
    deepFilter.frequency.setValueAtTime(340, ctx.currentTime);
    deepFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    const deepGain = ctx.createGain();
    deepGain.gain.setValueAtTime(0.32, ctx.currentTime);
    riverSrc.connect(deepFilter);
    deepFilter.connect(deepGain);
    deepGain.connect(riverGain);

    const deepLfo = ctx.createOscillator();
    deepLfo.type = "sine";
    deepLfo.frequency.setValueAtTime(0.09, ctx.currentTime);
    const deepLfoDepth = ctx.createGain();
    deepLfoDepth.gain.setValueAtTime(90, ctx.currentTime);
    deepLfo.connect(deepLfoDepth);
    deepLfoDepth.connect(deepFilter.frequency);
    deepLfo.start();
    this.riverDeepLfo = deepLfo;

    const lapFilter = ctx.createBiquadFilter();
    lapFilter.type = "bandpass";
    lapFilter.frequency.setValueAtTime(850, ctx.currentTime);
    lapFilter.Q.setValueAtTime(1.2, ctx.currentTime);

    const lapGain = ctx.createGain();
    lapGain.gain.setValueAtTime(0.11, ctx.currentTime);
    riverSrc.connect(lapFilter);
    lapFilter.connect(lapGain);
    lapGain.connect(riverLapGain);

    const lapLfo = ctx.createOscillator();
    lapLfo.type = "sine";
    lapLfo.frequency.setValueAtTime(0.17, ctx.currentTime);
    const lapLfoDepth = ctx.createGain();
    lapLfoDepth.gain.setValueAtTime(175, ctx.currentTime);
    lapLfo.connect(lapLfoDepth);
    lapLfoDepth.connect(lapFilter.frequency);
    lapLfo.start();
    this.riverLapLfo = lapLfo;

    // Crystalline water ripple & ghat-step foam sparkle
    const foamFilter = ctx.createBiquadFilter();
    foamFilter.type = "bandpass";
    foamFilter.frequency.setValueAtTime(2450, ctx.currentTime);
    foamFilter.Q.setValueAtTime(1.65, ctx.currentTime);

    const foamGain = ctx.createGain();
    foamGain.gain.setValueAtTime(0.038, ctx.currentTime);
    riverSrc.connect(foamFilter);
    foamFilter.connect(foamGain);
    foamGain.connect(riverLapGain);

    const foamLfo = ctx.createOscillator();
    foamLfo.type = "sine";
    foamLfo.frequency.setValueAtTime(0.27, ctx.currentTime);
    const foamLfoDepth = ctx.createGain();
    foamLfoDepth.gain.setValueAtTime(620, ctx.currentTime);
    foamLfo.connect(foamLfoDepth);
    foamLfoDepth.connect(foamFilter.frequency);
    foamLfo.start();
    this.riverFoamLfo = foamLfo;

    riverSrc.start();
    this.riverSource = riverSrc;

    // Meditative Tanpura-inspired Drone -> Ramkund anchor + gentle stereo bed
    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.setValueAtTime(420, ctx.currentTime);
    droneGain.connect(droneFilter);
    droneFilter.connect(aartiGain);
    this.droneGain = droneGain;

    const droneSpecs: { freq: number; type: OscillatorType; amp: number }[] = [
      { freq: 130.81, type: "triangle", amp: 0.045 },
      { freq: 131.18, type: "sine", amp: 0.032 },
      { freq: 196.0, type: "sine", amp: 0.036 },
      { freq: 261.63, type: "sine", amp: 0.018 },
    ];
    droneSpecs.forEach((spec) => {
      const osc = ctx.createOscillator();
      osc.type = spec.type;
      osc.frequency.setValueAtTime(spec.freq, ctx.currentTime);
      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(spec.amp, ctx.currentTime);
      osc.connect(voiceGain);
      voiceGain.connect(droneGain);
      osc.start();
      this.droneOscs.push(osc);
    });

    const droneLfo = ctx.createOscillator();
    droneLfo.type = "sine";
    droneLfo.frequency.setValueAtTime(0.06, ctx.currentTime);
    const droneLfoDepth = ctx.createGain();
    droneLfoDepth.gain.setValueAtTime(55, ctx.currentTime);
    droneLfo.connect(droneLfoDepth);
    droneLfoDepth.connect(droneFilter.frequency);
    droneLfo.start();
    this.droneLfo = droneLfo;

    this.resetListenerToNeutral();
    return ctx;
  }

  private setPannerPos(
    p: PannerNode,
    x: number,
    y: number,
    z: number
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (p.positionX) {
      p.positionX.setValueAtTime(x, now);
      p.positionY.setValueAtTime(y, now);
      p.positionZ.setValueAtTime(z, now);
    } else if (typeof p.setPosition === "function") {
      p.setPosition(x, y, z);
    }
  }

  /**
   * Real-time camera-to-WebAudio listener sync (~30Hz from Godavari3DScene).
   * Supports modern AudioParam automation and legacy listener.setPosition/setOrientation.
   */
  public updateListenerTransform(
    posX: number,
    posY: number,
    posZ: number,
    fwdX: number,
    fwdY: number,
    fwdZ: number,
    upX: number,
    upY: number,
    upZ: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.isPlaying || !this.spatialEnabled) return;

    const px = finiteOr(posX, 0);
    const py = finiteOr(posY, 3.1);
    const pz = finiteOr(posZ, 29);
    const fx = finiteOr(fwdX, 0);
    const fy = finiteOr(fwdY, 0);
    const fz = finiteOr(fwdZ, -1);
    const ux = finiteOr(upX, 0);
    const uy = finiteOr(upY, 1);
    const uz = finiteOr(upZ, 0);

    const l = ctx.listener;
    const now = ctx.currentTime;

    if (l.positionX && l.forwardX && l.upX) {
      l.positionX.setTargetAtTime(px, now, 0.04);
      l.positionY.setTargetAtTime(py, now, 0.04);
      l.positionZ.setTargetAtTime(pz, now, 0.04);
      l.forwardX.setTargetAtTime(fx, now, 0.04);
      l.forwardY.setTargetAtTime(fy, now, 0.04);
      l.forwardZ.setTargetAtTime(fz, now, 0.04);
      l.upX.setTargetAtTime(ux, now, 0.04);
      l.upY.setTargetAtTime(uy, now, 0.04);
      l.upZ.setTargetAtTime(uz, now, 0.04);
    } else if (typeof l.setPosition === "function") {
      l.setPosition(px, py, pz);
      if (typeof l.setOrientation === "function") {
        l.setOrientation(fx, fy, fz, ux, uy, uz);
      }
    }
  }

  public resetListenerToNeutral(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const l = ctx.listener;
    const now = ctx.currentTime;

    if (l.positionX && l.forwardX && l.upX) {
      l.positionX.setTargetAtTime(0, now, 0.12);
      l.positionY.setTargetAtTime(3.0, now, 0.12);
      l.positionZ.setTargetAtTime(10, now, 0.12);
      l.forwardX.setTargetAtTime(0, now, 0.12);
      l.forwardY.setTargetAtTime(0, now, 0.12);
      l.forwardZ.setTargetAtTime(-1, now, 0.12);
      l.upX.setTargetAtTime(0, now, 0.12);
      l.upY.setTargetAtTime(1, now, 0.12);
      l.upZ.setTargetAtTime(0, now, 0.12);
    } else if (typeof l.setPosition === "function") {
      l.setPosition(0, 3.0, 10);
      if (typeof l.setOrientation === "function") {
        l.setOrientation(0, 0, -1, 0, 1, 0);
      }
    }
  }

  public setSpatialEnabled(enabled: boolean): void {
    this.spatialEnabled = enabled;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.spatialMixGain?.gain.setTargetAtTime(
      enabled ? 1.0 : 0.0001,
      now,
      0.16
    );
    this.stereoBypassGain?.gain.setTargetAtTime(
      enabled ? 0.32 : 1.0,
      now,
      0.16
    );
    if (!enabled) {
      this.resetListenerToNeutral();
    }
  }

  private createSeamlessRiverNoiseBuffer(
    ctx: AudioContext,
    durationSec: number
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(sampleRate * durationSec);
    const fadeSamples = Math.floor(sampleRate * 0.2);
    const genSamples = totalSamples + fadeSamples;
    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const temp = new Float32Array(genSamples);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      let brown = 0;

      for (let i = 0; i < genSamples; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;

        brown = (brown + 0.02 * white) / 1.02;
        temp[i] = Math.max(-0.95, Math.min(0.95, pink * 0.45 + brown * 1.65));
      }

      const out = buffer.getChannelData(ch);
      for (let i = 0; i < totalSamples; i++) {
        if (i < fadeSamples) {
          const alpha = i / fadeSamples;
          const fadeIn = Math.sin(alpha * Math.PI * 0.5);
          const fadeOut = Math.cos(alpha * Math.PI * 0.5);
          out[i] = temp[i] * fadeIn + temp[totalSamples + i] * fadeOut;
        } else {
          out[i] = temp[i];
        }
      }
    }

    return buffer;
  }

  private createReverbImpulse(
    ctx: AudioContext,
    durationSec: number
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      const alpha = 0.18;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, 2.45);
        const white = (Math.random() * 2 - 1) * env;
        lp = lp + alpha * (white - lp);
        data[i] = lp * 0.65;
      }
    }

    return impulse;
  }

  public async start(): Promise<void> {
    if (this.isDisposed) return;
    const ctx = this.ensureGraph();
    if (!ctx) return;

    if (this.suspendTimer !== null) {
      window.clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }

    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }

    this.isPlaying = true;
    const now = ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.volume, now, 0.16);
    this.ambientGain?.gain.setTargetAtTime(1.0, now, 0.18);
    this.setSpatialEnabled(this.spatialEnabled);
    this.applyMixWeights();
    this.scheduleNextBird();
    this.scheduleNextBell();
    this.checkShankhTransition();
  }

  public mute(): void {
    this.isPlaying = false;
    this.clearSchedulers();

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.ambientGain?.gain.setTargetAtTime(0.0001, now, 0.12);
    this.masterGain?.gain.setTargetAtTime(0.0001, now, 0.14);

    if (this.suspendTimer !== null) {
      window.clearTimeout(this.suspendTimer);
    }
    this.suspendTimer = window.setTimeout(() => {
      if (!this.isPlaying && this.ctx && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
    }, 520);
  }

  public setVolume(nextVol: number): void {
    this.volume = clamp01(nextVol);
    if (!this.ctx || !this.isPlaying || this.isHidden) return;
    this.masterGain?.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
  }

  public setPhase(nextPhase: number): void {
    this.phase = clamp01(nextPhase);
    this.lastWeights = sampleAudioWeightsAtPhase(this.phase);
    if (!this.ctx || !this.isPlaying) return;
    this.applyMixWeights();
    this.checkShankhTransition();
  }

  public setFocusedGhat(ghatId: GhatAnchorId | null): void {
    this.focusedGhat = ghatId;
    if (!this.ctx || !this.isPlaying) return;
    this.applyMixWeights();
  }

  public setDocumentHidden(hidden: boolean): void {
    this.isHidden = hidden;
    if (!this.ctx) return;

    if (hidden) {
      this.clearSchedulers();
      if (this.isPlaying) {
        const now = this.ctx.currentTime;
        this.masterGain?.gain.setTargetAtTime(0.0001, now, 0.05);
        window.setTimeout(() => {
          if (this.isHidden && this.ctx?.state === "running") {
            this.ctx.suspend().catch(() => {});
          }
        }, 200);
      }
    } else if (this.isPlaying) {
      this.ctx
        .resume()
        .then(() => {
          if (!this.isHidden && this.isPlaying && this.ctx) {
            this.masterGain?.gain.setTargetAtTime(
              this.volume,
              this.ctx.currentTime,
              0.16
            );
            this.applyMixWeights();
            this.scheduleNextBird();
            this.scheduleNextBell();
            this.checkShankhTransition();
          }
        })
        .catch(() => {});
    }
  }

  private applyMixWeights(): void {
    const ctx = this.ctx;
    if (!ctx || !this.isPlaying) return;
    const now = ctx.currentTime;
    const w = this.lastWeights;

    const riverFocusMult =
      this.focusedGhat === "kushavarta-kund"
        ? 0.65
        : this.focusedGhat === "ramkund"
          ? 1.1
          : 1.0;

    const bellFocusReverb =
      this.focusedGhat === "kushavarta-kund" ? 0.68 : 0.45;
    const aartiFocusMult = this.focusedGhat === "ramkund" ? 1.15 : 1.0;

    this.riverGain?.gain.setTargetAtTime(
      Math.max(0.0001, w.river * riverFocusMult),
      now,
      0.16
    );
    this.riverLapGain?.gain.setTargetAtTime(
      Math.max(0.0001, w.river * 0.9),
      now,
      0.16
    );
    this.birdsGain?.gain.setTargetAtTime(
      Math.max(0.0001, w.birds),
      now,
      0.16
    );
    this.bellsGain?.gain.setTargetAtTime(
      Math.max(0.0001, w.bells),
      now,
      0.16
    );
    this.bellsReverbSend?.gain.setTargetAtTime(bellFocusReverb, now, 0.2);
    this.aartiGain?.gain.setTargetAtTime(
      Math.max(0.0001, Math.max(w.drone, w.shankh * 0.9) * aartiFocusMult),
      now,
      0.18
    );
    this.droneGain?.gain.setTargetAtTime(
      Math.max(0.0001, w.drone * 0.95),
      now,
      0.24
    );
  }

  private scheduleNextBird(): void {
    if (this.birdTimer !== null) {
      window.clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (!this.isPlaying || this.isHidden || this.isDisposed) return;

    const delayMs = 3500 + Math.random() * 5000;
    this.birdTimer = window.setTimeout(() => {
      if (
        this.isPlaying &&
        !this.isHidden &&
        !this.isDisposed &&
        this.lastWeights.birds > 0.04
      ) {
        this.triggerBirdChirp();
      }
      this.scheduleNextBird();
    }, delayMs);
  }

  private triggerBirdChirp(): void {
    const ctx = this.ctx;
    const reverbBus = this.reverbBus;
    if (!ctx || !reverbBus) return;

    // Route birds predominantly from Panchavati & Tapovan anchors
    const targetBus =
      this.spatialEnabled && this.panchavatiEmitterGain && this.tapovanEmitterGain
        ? Math.random() > 0.4
          ? this.panchavatiEmitterGain
          : this.tapovanEmitterGain
        : this.birdsGain;
    if (!targetBus) return;

    const now = ctx.currentTime;
    const transpose = 0.92 + Math.random() * 0.24;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2450 * transpose, now);
    bp.Q.setValueAtTime(1.1, now);

    const chirpMaster = ctx.createGain();
    chirpMaster.gain.setValueAtTime(Math.max(0.05, this.lastWeights.birds), now);

    const wetSend = ctx.createGain();
    wetSend.gain.setValueAtTime(0.35, now);

    bp.connect(chirpMaster);
    chirpMaster.connect(targetBus);
    chirpMaster.connect(wetSend);
    wetSend.connect(reverbBus);

    const noteCount = Math.random() > 0.45 ? 3 : 2;
    const patterns = [
      [1950, 2950, 2380],
      [2200, 3150, 2600],
      [1820, 2480, 2100],
    ];
    const pattern = patterns[Math.floor(Math.random() * patterns.length)];

    let offset = 0;
    for (let i = 0; i < noteCount; i++) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "sine" : "triangle";

      const startF = pattern[i] * transpose;
      const peakF = startF * (1.16 + Math.random() * 0.1);
      const dur = 0.075 + Math.random() * 0.08;
      const t0 = now + offset;

      osc.frequency.setValueAtTime(startF, t0);
      osc.frequency.exponentialRampToValueAtTime(peakF, t0 + dur * 0.55);
      osc.frequency.exponentialRampToValueAtTime(startF * 0.92, t0 + dur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(0.05, t0 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(env);
      env.connect(bp);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);

      offset += dur + 0.045 + Math.random() * 0.04;
    }

    window.setTimeout(() => {
      bp.disconnect();
      chirpMaster.disconnect();
      wetSend.disconnect();
    }, 900);
  }

  private scheduleNextBell(): void {
    if (this.bellTimer !== null) {
      window.clearTimeout(this.bellTimer);
      this.bellTimer = null;
    }
    if (!this.isPlaying || this.isHidden || this.isDisposed) return;

    const activeWeight = this.lastWeights.bells;
    const delayMs =
      activeWeight >= 0.45
        ? 5000 + Math.random() * 7000
        : 14000 + Math.random() * 8000;

    this.bellTimer = window.setTimeout(() => {
      if (
        this.isPlaying &&
        !this.isHidden &&
        !this.isDisposed &&
        this.lastWeights.bells >= 0.1
      ) {
        const fundamentals = [392.0, 440.0, 523.25];
        const f = fundamentals[Math.floor(Math.random() * fundamentals.length)];
        const anchorPool = [
          this.ramkundEmitterGain,
          this.panchavatiEmitterGain,
          this.trimbakEmitterGain,
        ].filter((n): n is GainNode => n !== null);
        const spatialTarget =
          this.spatialEnabled && anchorPool.length > 0
            ? anchorPool[Math.floor(Math.random() * anchorPool.length)]
            : this.bellsGain;
        this.synthesizeBronzeBell(
          f,
          0.075 * Math.max(0.25, this.lastWeights.bells),
          spatialTarget
        );
      }
      this.scheduleNextBell();
    }, delayMs);
  }

  private synthesizeBronzeBell(
    fundamentalHz: number,
    peakAmp: number,
    targetNode: GainNode | null
  ): void {
    const ctx = this.ctx;
    if (!ctx || !targetNode) return;

    const now = ctx.currentTime;
    // Cast bronze (kansa) inharmonic partials with slight asymmetric beating
    const ratios = [1.0, 1.0032, 2.0, 2.756, 4.07, 5.43];
    const amps = [0.92, 0.34, 0.52, 0.32, 0.16, 0.08];
    const decays = [4.8, 4.2, 3.6, 2.8, 2.0, 1.4];

    ratios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(fundamentalHz * ratio, now);

      const env = ctx.createGain();
      const partialPeak = Math.max(0.0005, peakAmp * amps[idx]);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(partialPeak, now + 0.0045);
      env.gain.exponentialRampToValueAtTime(0.0001, now + decays[idx]);

      osc.connect(env);
      env.connect(targetNode);
      osc.start(now);
      osc.stop(now + decays[idx] + 0.08);
    });

    // Soft wooden/brass clapper strike transient (2ms)
    if (this.noiseBuffer) {
      const strike = ctx.createBufferSource();
      strike.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(Math.min(4800, fundamentalHz * 4.5), now);
      bp.Q.setValueAtTime(2.4, now);

      const sEnv = ctx.createGain();
      sEnv.gain.setValueAtTime(0.0001, now);
      sEnv.gain.linearRampToValueAtTime(Math.max(0.001, peakAmp * 0.42), now + 0.0015);
      sEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

      strike.connect(bp);
      bp.connect(sEnv);
      sEnv.connect(targetNode);
      strike.start(now);
      strike.stop(now + 0.025);
    }
  }

  public playGhatFocusCue(ghatId: GhatAnchorId): void {
    if (!this.isPlaying || this.isHidden || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastFocusCueAt < 450) return;
    this.lastFocusCueAt = nowMs;

    const notes: Record<GhatAnchorId, number> = {
      ramkund: 440.0,
      panchavati: 493.88,
      tapovan: 392.0,
      "kushavarta-kund": 523.25,
    };
    const emitters: Record<GhatAnchorId, GainNode | null> = {
      ramkund: this.ramkundEmitterGain,
      panchavati: this.panchavatiEmitterGain,
      tapovan: this.tapovanEmitterGain,
      "kushavarta-kund": this.trimbakEmitterGain,
    };
    const target =
      (this.spatialEnabled ? emitters[ghatId] : null) ?? this.bellsGain;
    this.synthesizeBronzeBell(notes[ghatId], 0.052, target);
  }

  /**
   * Realistic Minnaert water-bubble resonance chirp + crisp micro-splash
   * when tapping directly on the Godavari river.
   */
  public playWaterDropletCue(): void {
    if (!this.isPlaying || this.isHidden || !this.ctx || !this.reverbBus) return;
    const nowMs = performance.now();
    if (nowMs - this.lastDropletCueAt < 320) return;
    this.lastDropletCueAt = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    const fStart = 440 + Math.random() * 190;
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(fStart * 2.35, now + 0.044);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.036, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);

    const wetSend = ctx.createGain();
    wetSend.gain.setValueAtTime(0.7, now);

    osc.connect(env);
    env.connect(this.cueMasterGain ?? ctx.destination);
    env.connect(wetSend);
    wetSend.connect(this.reverbBus);

    osc.start(now);
    osc.stop(now + 0.08);

    // Subtle secondary micro-splash foam burst
    if (this.noiseBuffer) {
      const splash = ctx.createBufferSource();
      splash.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(3200 + Math.random() * 600, now);
      bp.Q.setValueAtTime(1.8, now);

      const sEnv = ctx.createGain();
      sEnv.gain.setValueAtTime(0.0001, now);
      sEnv.gain.linearRampToValueAtTime(0.022, now + 0.003);
      sEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

      splash.connect(bp);
      bp.connect(sEnv);
      sEnv.connect(this.cueMasterGain ?? ctx.destination);
      sEnv.connect(wetSend);
      splash.start(now);
      splash.stop(now + 0.04);
    }

    window.setTimeout(() => {
      wetSend.disconnect();
    }, 280);
  }

  /**
   * Tactile acoustic UI click cue modeled after dampened teakwood/sandstone
   * with a delicate cast-bronze shimmer on primary calls-to-action.
   */
  public playUiClickCue(
    variant: UiClickVariant = "soft",
    volumeOverride?: number
  ): void {
    if (this.isDisposed || this.isHidden) return;
    const nowMs = performance.now();
    if (nowMs - this.lastUiClickAt < 45) return;
    this.lastUiClickAt = nowMs;

    const ctx = this.ensureGraph();
    if (!ctx || !this.cueMasterGain) return;

    if (this.uiClickSuspendTimer !== null) {
      window.clearTimeout(this.uiClickSuspendTimer);
      this.uiClickSuspendTimer = null;
    }

    const triggerCue = () => {
      if (this.isDisposed || !this.ctx || !this.cueMasterGain) return;
      const c = this.ctx;
      const now = c.currentTime;
      const clickVol = clamp01(volumeOverride ?? this.volume);
      if (!this.isPlaying) {
        this.masterGain?.gain.setTargetAtTime(clickVol, now, 0.008);
      }

      const clickBus = c.createGain();
      clickBus.gain.setValueAtTime(1.0, now);
      clickBus.connect(this.cueMasterGain);

      // 1. Acoustic body resonance (sandstone / teakwood tap)
      const bodyOsc = c.createOscillator();
      bodyOsc.type = "triangle";
      const startHz = variant === "nav" ? 360 : variant === "primary" ? 290 : 250;
      const endHz = variant === "nav" ? 135 : 95;
      bodyOsc.frequency.setValueAtTime(startHz, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(endHz, now + 0.016);

      const bodyEnv = c.createGain();
      const bodyAmp = variant === "primary" ? 0.085 : 0.068;
      bodyEnv.gain.setValueAtTime(0.0001, now);
      bodyEnv.gain.linearRampToValueAtTime(bodyAmp, now + 0.0015);
      bodyEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

      bodyOsc.connect(bodyEnv);
      bodyEnv.connect(clickBus);
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.028);

      // 2. Crisp finger-contact transient (2ms filtered noise burst)
      if (this.noiseBuffer) {
        const tick = c.createBufferSource();
        tick.buffer = this.noiseBuffer;
        const bp = c.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(variant === "nav" ? 2650 : 1950, now);
        bp.Q.setValueAtTime(1.9, now);

        const tEnv = c.createGain();
        tEnv.gain.setValueAtTime(0.0001, now);
        tEnv.gain.linearRampToValueAtTime(0.065, now + 0.001);
        tEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.011);

        tick.connect(bp);
        bp.connect(tEnv);
        tEnv.connect(clickBus);
        tick.start(now);
        tick.stop(now + 0.015);
      }

      // 3. Delicate kansa bronze harmonic shimmer for primary actions
      if (variant === "primary") {
        const chimeOsc = c.createOscillator();
        chimeOsc.type = "sine";
        chimeOsc.frequency.setValueAtTime(1046.5, now);
        const chimeEnv = c.createGain();
        chimeEnv.gain.setValueAtTime(0.0001, now);
        chimeEnv.gain.linearRampToValueAtTime(0.022, now + 0.004);
        chimeEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        chimeOsc.connect(chimeEnv);
        chimeEnv.connect(clickBus);
        if (this.reverbBus) {
          const wet = c.createGain();
          wet.gain.setValueAtTime(0.35, now);
          chimeEnv.connect(wet);
          wet.connect(this.reverbBus);
          window.setTimeout(() => wet.disconnect(), 260);
        }
        chimeOsc.start(now);
        chimeOsc.stop(now + 0.18);
      }

      window.setTimeout(() => {
        clickBus.disconnect();
      }, 240);

      if (!this.isPlaying) {
        this.uiClickSuspendTimer = window.setTimeout(() => {
          if (!this.isPlaying && this.ctx?.state === "running") {
            this.ctx.suspend().catch(() => {});
          }
        }, 320);
      }
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(triggerCue).catch(() => {});
    } else {
      triggerCue();
    }
  }

  /**
   * Distant gentle overtone + water shimmer when a fellow visitor floats a diya.
   * Plays only if Soundscape is ON, throttled strictly to at most once per 8 seconds.
   */
  public playRemoteDiyaCue(): void {
    if (!this.isPlaying || this.isHidden || !this.ctx || !this.reverbBus) return;
    const nowMs = performance.now();
    if (nowMs - this.lastRemoteDiyaCueAt < 8000) return;
    this.lastRemoteDiyaCueAt = nowMs;

    const targetBus = this.bellsGain ?? this.cueMasterGain;
    if (!targetBus) return;
    this.synthesizeBronzeBell(659.25, 0.015, targetBus);
  }

  private checkShankhTransition(): void {
    if (!this.isPlaying || this.isHidden || this.isDisposed) return;

    const inBand = this.phase >= 0.84;
    if (inBand && !this.wasInMahaAartiBand) {
      this.wasInMahaAartiBand = true;
      if (this.shankhEntryTimer !== null) {
        window.clearTimeout(this.shankhEntryTimer);
      }
      this.shankhEntryTimer = window.setTimeout(() => {
        if (this.isPlaying && !this.isHidden && this.phase >= 0.82) {
          this.triggerShankhIfCooled();
        }
        this.scheduleNextShankh();
      }, 1500);
    } else if (!inBand) {
      this.wasInMahaAartiBand = false;
      if (this.shankhEntryTimer !== null) {
        window.clearTimeout(this.shankhEntryTimer);
        this.shankhEntryTimer = null;
      }
      if (this.shankhTimer !== null) {
        window.clearTimeout(this.shankhTimer);
        this.shankhTimer = null;
      }
    }
  }

  private scheduleNextShankh(): void {
    if (this.shankhTimer !== null) {
      window.clearTimeout(this.shankhTimer);
      this.shankhTimer = null;
    }
    if (!this.isPlaying || this.isHidden || this.phase < 0.82 || this.isDisposed) {
      return;
    }

    const delayMs = 28000 + Math.random() * 17000;
    this.shankhTimer = window.setTimeout(() => {
      if (this.isPlaying && !this.isHidden && this.phase >= 0.82) {
        this.triggerShankhIfCooled();
        this.scheduleNextShankh();
      }
    }, delayMs);
  }

  private triggerShankhIfCooled(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastShankhAt < 22000) return;
    this.lastShankhAt = nowMs;
    this.triggerShankh();
  }

  private triggerShankh(): void {
    const ctx = this.ctx;
    const reverbBus = this.reverbBus;
    // Sacred distant Shankh resonates from the Trimbakeshwar horizon anchor
    const targetBus =
      (this.spatialEnabled ? this.trimbakEmitterGain : null) ?? this.aartiGain;
    if (!ctx || !targetBus || !reverbBus) return;

    const now = ctx.currentTime;
    const baseFreq = 293.66; // D4

    const shankhBus = ctx.createGain();
    shankhBus.gain.setValueAtTime(0.0001, now);
    shankhBus.gain.exponentialRampToValueAtTime(0.115, now + 0.9);
    shankhBus.gain.setValueAtTime(0.115, now + 2.0);
    shankhBus.gain.exponentialRampToValueAtTime(0.0001, now + 4.9);
    shankhBus.connect(targetBus);

    const wetSend = ctx.createGain();
    wetSend.gain.setValueAtTime(0.65, now);
    shankhBus.connect(wetSend);
    wetSend.connect(reverbBus);

    const oscSaw = ctx.createOscillator();
    oscSaw.type = "sawtooth";
    oscSaw.frequency.setValueAtTime(baseFreq * 0.993, now);
    oscSaw.frequency.linearRampToValueAtTime(baseFreq * 1.0045, now + 1.15);
    oscSaw.frequency.linearRampToValueAtTime(baseFreq, now + 3.2);

    const oscTri = ctx.createOscillator();
    oscTri.type = "triangle";
    oscTri.frequency.setValueAtTime(baseFreq * 0.993, now);
    oscTri.frequency.linearRampToValueAtTime(baseFreq * 1.0045, now + 1.15);
    oscTri.frequency.linearRampToValueAtTime(baseFreq, now + 3.2);

    const f1 = ctx.createBiquadFilter();
    f1.type = "bandpass";
    f1.frequency.setValueAtTime(580, now);
    f1.Q.setValueAtTime(3.4, now);

    const f2 = ctx.createBiquadFilter();
    f2.type = "bandpass";
    f2.frequency.setValueAtTime(1150, now);
    f2.Q.setValueAtTime(4.1, now);

    const f2Gain = ctx.createGain();
    f2Gain.gain.setValueAtTime(0.55, now);

    oscSaw.connect(f1);
    oscTri.connect(f1);
    oscSaw.connect(f2);
    f1.connect(shankhBus);
    f2.connect(f2Gain);
    f2Gain.connect(shankhBus);

    if (this.noiseBuffer) {
      const breathSrc = ctx.createBufferSource();
      breathSrc.buffer = this.noiseBuffer;
      const breathBp = ctx.createBiquadFilter();
      breathBp.type = "bandpass";
      breathBp.frequency.setValueAtTime(900, now);
      breathBp.Q.setValueAtTime(1.6, now);
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.0001, now);
      breathGain.gain.exponentialRampToValueAtTime(0.025, now + 0.45);
      breathGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
      breathSrc.connect(breathBp);
      breathBp.connect(breathGain);
      breathGain.connect(shankhBus);
      breathSrc.start(now);
      breathSrc.stop(now + 1.5);
    }

    oscSaw.start(now);
    oscTri.start(now);
    oscSaw.stop(now + 5.1);
    oscTri.stop(now + 5.1);

    window.setTimeout(() => {
      shankhBus.disconnect();
      wetSend.disconnect();
      f1.disconnect();
      f2.disconnect();
      f2Gain.disconnect();
    }, 5400);
  }

  public async playDiyaOfferingCue(volumeOverride?: number): Promise<void> {
    if (this.isDisposed) return;
    const ctx = this.ensureGraph();
    if (!ctx || !this.cueMasterGain || !this.reverbBus) return;

    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const cueVol = clamp01(volumeOverride ?? this.volume);
    if (!this.isPlaying) {
      this.masterGain?.gain.setTargetAtTime(cueVol, now, 0.02);
    }

    const cueBus = ctx.createGain();
    cueBus.gain.setValueAtTime(1.0, now);
    cueBus.connect(this.cueMasterGain);

    const cueReverbSend = ctx.createGain();
    cueReverbSend.gain.setValueAtTime(0.55, now);
    cueBus.connect(cueReverbSend);
    cueReverbSend.connect(this.reverbBus);

    const ratios = [1.0, 2.0, 2.76, 4.07];
    const amps = [1.0, 0.52, 0.3, 0.16];
    const decays = [3.6, 2.9, 2.2, 1.5];

    ratios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25 * ratio, now);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.08 * amps[idx], now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + decays[idx]);
      osc.connect(env);
      env.connect(cueBus);
      osc.start(now);
      osc.stop(now + decays[idx] + 0.1);
    });

    if (this.noiseBuffer) {
      const shimmerStart = now + 0.12;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1800, shimmerStart);
      bp.frequency.exponentialRampToValueAtTime(920, shimmerStart + 0.4);
      bp.Q.setValueAtTime(2.0, shimmerStart);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, shimmerStart);
      env.gain.linearRampToValueAtTime(0.045, shimmerStart + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, shimmerStart + 0.42);

      src.connect(bp);
      bp.connect(env);
      env.connect(cueBus);
      src.start(shimmerStart);
      src.stop(shimmerStart + 0.46);
    }

    window.setTimeout(() => {
      cueBus.disconnect();
      cueReverbSend.disconnect();
      if (!this.isPlaying && this.ctx?.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
    }, 4200);
  }

  private clearSchedulers(): void {
    if (this.birdTimer !== null) {
      window.clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.bellTimer !== null) {
      window.clearTimeout(this.bellTimer);
      this.bellTimer = null;
    }
    if (this.shankhTimer !== null) {
      window.clearTimeout(this.shankhTimer);
      this.shankhTimer = null;
    }
    if (this.shankhEntryTimer !== null) {
      window.clearTimeout(this.shankhEntryTimer);
      this.shankhEntryTimer = null;
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    this.isPlaying = false;
    this.clearSchedulers();
    if (this.suspendTimer !== null) {
      window.clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
    if (this.uiClickSuspendTimer !== null) {
      window.clearTimeout(this.uiClickSuspendTimer);
      this.uiClickSuspendTimer = null;
    }

    try {
      this.riverSource?.stop();
      this.riverDeepLfo?.stop();
      this.riverLapLfo?.stop();
      this.riverFoamLfo?.stop();
      this.droneLfo?.stop();
      this.droneOscs.forEach((osc) => osc.stop());
    } catch {
      // Ignore already stopped nodes
    }

    if (this.landmarkPanners) {
      GHAT_ANCHOR_IDS.forEach((id) => {
        try {
          this.landmarkPanners?.[id].disconnect();
        } catch {
          // ignore
        }
      });
    }

    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
