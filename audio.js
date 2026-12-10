// =============================================================================
// audio.js — Procedural Web Audio Synthesizer (Engine, Tires, Wind, Curbs, Crash)
// =============================================================================

export const AudioSys = (() => {
  let ctx = null;
  let master = null;
  let engOsc1 = null, engOsc2 = null, engFilter = null, engGain = null;
  let tireNoise = null, tireFilter = null, tireGain = null;
  let windGain = null, windFilter = null;
  let crowdGain = null;
  let curbGain = null;
  let muted = false;
  let started = false;
  let lastLimBeep = 0;

  function createNoiseBuffer(audioCtx, secs = 2) {
    const len = audioCtx.sampleRate * secs;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function init() {
    if (started) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.36;
    master.connect(ctx.destination);

    engOsc1 = ctx.createOscillator(); engOsc1.type = 'sawtooth';
    engOsc2 = ctx.createOscillator(); engOsc2.type = 'triangle';
    engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.Q.value = 3.2;
    engGain = ctx.createGain(); engGain.gain.value = 0.0;
    engOsc1.connect(engFilter); engOsc2.connect(engFilter);
    engFilter.connect(engGain); engGain.connect(master);
    engOsc1.start(); engOsc2.start();

    const nBuf = createNoiseBuffer(ctx, 2);

    tireNoise = ctx.createBufferSource(); tireNoise.buffer = nBuf; tireNoise.loop = true;
    tireFilter = ctx.createBiquadFilter(); tireFilter.type = 'bandpass'; tireFilter.frequency.value = 1080; tireFilter.Q.value = 4.2;
    tireGain = ctx.createGain(); tireGain.gain.value = 0;
    tireNoise.connect(tireFilter); tireFilter.connect(tireGain); tireGain.connect(master);
    tireNoise.start();

    const windSrc = ctx.createBufferSource(); windSrc.buffer = nBuf; windSrc.loop = true;
    windFilter = ctx.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 450;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSrc.start();

    const curbSrc = ctx.createBufferSource(); curbSrc.buffer = nBuf; curbSrc.loop = true;
    const curbF = ctx.createBiquadFilter(); curbF.type = 'lowpass'; curbF.frequency.value = 140;
    curbGain = ctx.createGain(); curbGain.gain.value = 0;
    curbSrc.connect(curbF); curbF.connect(curbGain); curbGain.connect(master);
    curbSrc.start();

    const crSrc = ctx.createBufferSource(); crSrc.buffer = nBuf; crSrc.loop = true;
    const crF = ctx.createBiquadFilter(); crF.type = 'bandpass'; crF.frequency.value = 520; crF.Q.value = 0.8;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.015;
    crSrc.connect(crF); crF.connect(crowdGain); crowdGain.connect(master);
    crSrc.start();

    started = true;
  }

  function update(car, camMode, paused) {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    if (paused || muted) {
      engGain.gain.setTargetAtTime(0, t, 0.05);
      tireGain.gain.setTargetAtTime(0, t, 0.05);
      windGain.gain.setTargetAtTime(0, t, 0.05);
      curbGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    const rpmNorm = Math.max(0, Math.min(1, (car.rpm - 3500) / 11500));
    const baseFreq = 68 + rpmNorm * 290;
    engOsc1.frequency.setTargetAtTime(baseFreq, t, 0.02);
    engOsc2.frequency.setTargetAtTime(baseFreq * 1.5, t, 0.02);
    engFilter.frequency.setTargetAtTime(320 + rpmNorm * 2200 + car.throttle * 650, t, 0.03);
    engGain.gain.setTargetAtTime((0.11 + car.throttle * 0.14) * (camMode === 0 ? 1.1 : 0.85), t, 0.03);

    const slipMag = Math.max(Math.abs(car.slipF), Math.abs(car.slipR));
    const speedKmh = car.speed * 3.6;
    const squeal = (slipMag > 0.075 && speedKmh > 25 && car.surface === 'ASPHALT') ? Math.min(0.18, (slipMag - 0.075) * 0.8) : 0;
    tireGain.gain.setTargetAtTime(squeal, t, 0.04);
    tireFilter.frequency.setTargetAtTime(880 + slipMag * 1200, t, 0.04);

    const windLevel = Math.min(0.22, Math.pow(Math.min(1, speedKmh / 330), 2) * (camMode === 0 ? 0.22 : 0.11));
    windGain.gain.setTargetAtTime(windLevel, t, 0.05);
    windFilter.frequency.setTargetAtTime(300 + speedKmh * 4.5, t, 0.05);

    const onCurb = car.surface === 'CURB' && speedKmh > 25;
    curbGain.gain.setTargetAtTime(onCurb ? 0.16 : 0, t, 0.02);

    const crowdLevel = (car.frac < 0.12 || car.frac > 0.90) ? 0.035 : 0.008;
    crowdGain.gain.setTargetAtTime(crowdLevel, t, 0.2);

    if (car.pitLimiter && performance.now() - lastLimBeep > 520) {
      lastLimBeep = performance.now();
      playTone(980, 0.06, 0.045, 'square');
    }
  }

  function playTone(freq, dur, vol = 0.08, type = 'sine') {
    if (!started || !ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g); g.connect(master);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }

  function playShift() { playTone(125, 0.065, 0.09, 'triangle'); }
  function playCrash(intensity = 1) { playTone(75, 0.22, Math.min(0.25, 0.1 * intensity), 'sawtooth'); }
  function playBeep(high = false) { playTone(high ? 880 : 440, 0.14, 0.12, 'sine'); }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.36, ctx.currentTime, 0.03);
    return muted;
  }

  return { init, update, playShift, playCrash, playBeep, toggleMute, isMuted: () => muted };
})();
