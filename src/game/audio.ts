import { SurfaceType } from './track';
import { clamp } from './types';

export interface EngineAudioTelemetry {
  rpmRatio: number;
  throttle: number;
  brake: number;
  slipAmount: number;
  speedKmh: number;
  gear: string;
  surface: SurfaceType;
  drsActive: boolean;
  active: boolean;
}

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const nSamples = 1024;
  const buffer = new ArrayBuffer(nSamples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < nSamples; i++) {
    const x = (i * 2) / nSamples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Multi-harmonic F1 Power Unit oscillators
  private subOsc: OscillatorNode | null = null;
  private fundOsc: OscillatorNode | null = null;
  private harm2Osc: OscillatorNode | null = null;
  private harm3Osc: OscillatorNode | null = null;
  private screamOsc: OscillatorNode | null = null;
  private turboOsc: OscillatorNode | null = null;

  private subGain: GainNode | null = null;
  private fundGain: GainNode | null = null;
  private harm2Gain: GainNode | null = null;
  private harm3Gain: GainNode | null = null;
  private screamGain: GainNode | null = null;
  private turboGain: GainNode | null = null;

  private shaper: WaveShaperNode | null = null;
  private exhaustLowpass: BiquadFilterNode | null = null;
  private exhaustFormant: BiquadFilterNode | null = null;
  private engineMasterGain: GainNode | null = null;

  // Tire screech, aero/DRS rush, gravel & kerb rumble
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private gravelFilter: BiquadFilterNode | null = null;
  private gravelGain: GainNode | null = null;

  private kerbOsc: OscillatorNode | null = null;
  private kerbGain: GainNode | null = null;

  public muted = false;
  private initialized = false;

  // State trackers for discrete F1 audio events
  private prevGear = 'N';
  private prevDrs = false;
  private prevThrottle = 0;
  private cutMultiplier = 1;
  private cutRecoveryEnd = 0;
  private lastPopTime = 0;

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;

      // Master dynamics compressor prevents clipping during intense collisions/shifts
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      // 1. F1 Engine Harmonic Bus -> Asymmetric Exhaust Saturation -> Formant Filters
      this.engineMasterGain = this.ctx.createGain();
      this.engineMasterGain.gain.value = 0;

      this.shaper = this.ctx.createWaveShaper();
      this.shaper.curve = makeDistortionCurve(26);
      this.shaper.oversample = '2x';

      this.exhaustFormant = this.ctx.createBiquadFilter();
      this.exhaustFormant.type = 'peaking';
      this.exhaustFormant.frequency.value = 880;
      this.exhaustFormant.Q.value = 2.2;
      this.exhaustFormant.gain.value = 6.5;

      this.exhaustLowpass = this.ctx.createBiquadFilter();
      this.exhaustLowpass.type = 'lowpass';
      this.exhaustLowpass.frequency.value = 1400;
      this.exhaustLowpass.Q.value = 2.4;

      this.shaper.connect(this.exhaustFormant);
      this.exhaustFormant.connect(this.exhaustLowpass);
      this.exhaustLowpass.connect(this.engineMasterGain);
      this.engineMasterGain.connect(this.masterGain);

      const makeOsc = (type: OscillatorType, freq: number, initialGain: number): [OscillatorNode, GainNode] => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.value = initialGain;
        osc.connect(gain);
        gain.connect(this.shaper!);
        osc.start();
        return [osc, gain];
      };

      // Sub-crank growl (0.5x), Primary firing fundamental (1x), V6/V10 harmonics (1.5x, 2x, 3x)
      [this.subOsc, this.subGain] = makeOsc('triangle', 55, 0.34);
      [this.fundOsc, this.fundGain] = makeOsc('sawtooth', 110, 0.48);
      [this.harm2Osc, this.harm2Gain] = makeOsc('sawtooth', 165, 0.28);
      [this.harm3Osc, this.harm3Gain] = makeOsc('sawtooth', 220, 0.30);
      [this.screamOsc, this.screamGain] = makeOsc('triangle', 330, 0.16);

      // MGU-H / Turbocharger high-pitched turbine whine (bypasses exhaust distortion for clean whine)
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 2200;
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.value = 0;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.masterGain);
      this.turboOsc.start();

      // 2. Shared Noise Buffer for Tire Screech, Aero Wind/DRS & Gravel Crunch
      const bufSize = Math.floor(this.ctx.sampleRate * 2.0);
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const startNoise = (filterType: BiquadFilterType, freq: number, q: number): [BiquadFilterNode, GainNode] => {
        const src = this.ctx!.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const filter = this.ctx!.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.value = freq;
        filter.Q.value = q;
        const gain = this.ctx!.createGain();
        gain.gain.value = 0;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        src.start();
        return [filter, gain];
      };

      [this.screechFilter, this.screechGain] = startNoise('bandpass', 1350, 5.2);
      [this.windFilter, this.windGain] = startNoise('bandpass', 620, 0.85);
      [this.gravelFilter, this.gravelGain] = startNoise('bandpass', 920, 1.4);

      // 3. Kerb Rumble Thump Oscillator
      this.kerbOsc = this.ctx.createOscillator();
      this.kerbOsc.type = 'triangle';
      this.kerbOsc.frequency.value = 44;
      this.kerbGain = this.ctx.createGain();
      this.kerbGain.gain.value = 0;
      this.kerbOsc.connect(this.kerbGain);
      this.kerbGain.connect(this.masterGain);
      this.kerbOsc.start();

      this.initialized = true;
    } catch {
      this.initialized = false;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.48, this.ctx.currentTime, 0.03);
    }
  }

  private triggerShiftEffect(isUpshift: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Brief ignition-cut dip + V10 mechanical upshift bark / downshift throttle blip
    this.cutMultiplier = isUpshift ? 0.42 : 0.82;
    this.cutRecoveryEnd = now + (isUpshift ? 0.042 : 0.085);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isUpshift ? 290 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(isUpshift ? 115 : 260, now + (isUpshift ? 0.055 : 0.095));

    gain.gain.setValueAtTime(isUpshift ? 0.14 : 0.21, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isUpshift ? 0.06 : 0.105));

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  private triggerExhaustPop(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPopTime < 0.085) return;
    this.lastPopTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public updateTelemetry(t: EngineAudioTelemetry): void {
    if (!this.initialized || !this.ctx || !this.engineMasterGain) return;
    const now = this.ctx.currentTime;

    if (!t.active) {
      this.engineMasterGain.gain.setTargetAtTime(0, now, 0.05);
      this.turboGain?.gain.setTargetAtTime(0, now, 0.05);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.04);
      this.windGain?.gain.setTargetAtTime(0, now, 0.05);
      this.gravelGain?.gain.setTargetAtTime(0, now, 0.04);
      this.kerbGain?.gain.setTargetAtTime(0, now, 0.03);
      return;
    }

    // Gearshift & DRS transitions
    const curGearNum = Number(t.gear);
    const prevGearNum = Number(this.prevGear);
    if (!Number.isNaN(curGearNum) && !Number.isNaN(prevGearNum) && curGearNum !== prevGearNum) {
      this.triggerShiftEffect(curGearNum > prevGearNum);
    }
    this.prevGear = t.gear;

    if (t.drsActive && !this.prevDrs) {
      this.playTone(1180, 0.055, 'sine', 0.08);
    }
    this.prevDrs = t.drsActive;

    // Overrun exhaust crackles on sharp throttle lift-off at high RPM
    if (this.prevThrottle > 0.6 && t.throttle < 0.15 && t.rpmRatio > 0.55) {
      this.triggerExhaustPop();
    }
    if (t.brake > 0.45 && t.rpmRatio > 0.62 && Math.random() < 0.14) {
      this.triggerExhaustPop();
    }
    this.prevThrottle = t.throttle;

    if (now >= this.cutRecoveryEnd) {
      this.cutMultiplier = 1;
    }

    // Authentic 19,000 RPM Naturally Aspirated F1 V10 Firing Scream (~92Hz idle -> ~465Hz fundamental, 1.4kHz scream)
    const f0 = 92 + Math.pow(clamp(t.rpmRatio, 0, 1), 1.12) * 375;

    this.subOsc?.frequency.setTargetAtTime(f0 * 0.5, now, 0.016);
    this.fundOsc?.frequency.setTargetAtTime(f0, now, 0.016);
    this.harm2Osc?.frequency.setTargetAtTime(f0 * 1.5, now, 0.016);
    this.harm3Osc?.frequency.setTargetAtTime(f0 * 2.008, now, 0.016);
    this.screamOsc?.frequency.setTargetAtTime(f0 * 3.015, now, 0.016);

    // Exhaust formant & high-frequency brightness open wide on the screaming V10
    this.exhaustFormant?.frequency.setTargetAtTime(720 + t.rpmRatio * 1850, now, 0.025);
    this.exhaustLowpass?.frequency.setTargetAtTime(1100 + t.rpmRatio * 3400 + t.throttle * 1500, now, 0.025);

    const loadLevel = (0.12 + t.throttle * 0.14 + t.rpmRatio * 0.11) * this.cutMultiplier;
    this.engineMasterGain.gain.setTargetAtTime(loadLevel, now, 0.022);

    // Piercing V10 top-end scream rises dramatically above 65% RPM
    this.screamGain?.gain.setTargetAtTime(0.06 + Math.pow(t.rpmRatio, 1.35) * 0.28, now, 0.025);

    // Subtle straight-cut gearbox & induction whine (replaces heavy turbo hiss for authentic V10)
    const gearWhineFreq = 1650 + t.rpmRatio * 2900 + (t.drsActive ? 420 : 0);
    this.turboOsc?.frequency.setTargetAtTime(gearWhineFreq, now, 0.035);
    this.turboGain?.gain.setTargetAtTime(
      (0.004 + t.rpmRatio * 0.011 + (t.drsActive ? 0.008 : 0)) * (0.35 + t.throttle * 0.65),
      now,
      0.035
    );

    // Tire screech on lateral slip
    const screechLvl =
      t.surface === 'asphalt' || t.surface === 'curb' ? clamp(t.slipAmount, 0, 1) * 0.16 : 0;
    this.screechFilter?.frequency.setTargetAtTime(1180 + clamp(t.speedKmh / 320, 0, 1) * 520, now, 0.04);
    this.screechGain?.gain.setTargetAtTime(screechLvl, now, 0.03);

    // Open-cockpit helmet visor wind rush at high speed
    const speedRatio = clamp((t.speedKmh - 80) / 260, 0, 1);
    const windLvl = speedRatio * speedRatio * (t.drsActive ? 0.15 : 0.085);
    this.windFilter?.frequency.setTargetAtTime(480 + speedRatio * 1180 + (t.drsActive ? 360 : 0), now, 0.045);
    this.windGain?.gain.setTargetAtTime(windLvl, now, 0.045);

    // Gravel / off-track crunch
    const offTrack = t.surface === 'gravel' || t.surface === 'grass';
    const offTrackLvl = offTrack ? clamp(t.speedKmh / 160, 0.05, 1) * (t.surface === 'gravel' ? 0.22 : 0.11) : 0;
    this.gravelFilter?.frequency.setTargetAtTime(t.surface === 'gravel' ? 1120 : 620, now, 0.04);
    this.gravelGain?.gain.setTargetAtTime(offTrackLvl, now, 0.04);

    // 3D Sawtooth Kerb Rumble
    const onCurb = t.surface === 'curb' && t.speedKmh > 25;
    if (onCurb) {
      this.kerbOsc?.frequency.setTargetAtTime(32 + clamp(t.speedKmh / 240, 0, 1) * 34, now, 0.02);
      this.kerbGain?.gain.setTargetAtTime(0.14 * clamp(t.speedKmh / 180, 0.25, 1), now, 0.02);
    } else {
      this.kerbGain?.gain.setTargetAtTime(0, now, 0.025);
    }
  }

  public playTone(freq: number, duration: number, type: OscillatorType = 'sine', vol = 0.22, delay = 0): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + duration);
  }

  public playCrash(intensity = 0.6): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    gain.gain.setValueAtTime(clamp(intensity, 0.2, 1) * 0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playPitWrench(): void {
    // Pneumatic wheel-gun rapid bursts
    this.playTone(620, 0.07, 'sawtooth', 0.14, 0);
    this.playTone(790, 0.07, 'sawtooth', 0.14, 0.09);
    this.playTone(640, 0.07, 'sawtooth', 0.14, 0.22);
    this.playTone(840, 0.09, 'sawtooth', 0.14, 0.31);
  }

  public playLapChime(isBest: boolean): void {
    this.playTone(660, 0.12, 'triangle', 0.16, 0);
    this.playTone(isBest ? 1046 : 880, 0.22, 'triangle', 0.18, 0.1);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.initialized = false;
    }
  }
}
