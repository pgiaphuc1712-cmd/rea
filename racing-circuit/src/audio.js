// Procedural audio: engine, transmission whine, tyres, wind, kerbs, crowd.
export class RaceAudio {
  constructor() {
    this.ok = false;
    this.muted = false;
  }

  start() {
    if (this.ok) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);
    this.master = master;

    // ---------- engine: three detuned saws + sub, through a moving lowpass
    const engGain = ctx.createGain(); engGain.gain.value = 0.0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 3.2;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 2.2);
    }
    shaper.curve = curve;
    engGain.connect(shaper); shaper.connect(lp); lp.connect(master);

    this.oscs = [];
    for (const [mult, gain, type] of [[1, 0.55, 'sawtooth'], [2, 0.22, 'sawtooth'], [0.5, 0.5, 'square'], [3.01, 0.10, 'sawtooth']]) {
      const o = ctx.createOscillator();
      o.type = type;
      const g = ctx.createGain(); g.gain.value = gain;
      o.connect(g); g.connect(engGain);
      o.start();
      this.oscs.push({ o, mult });
    }
    this.engGain = engGain; this.engLP = lp;

    // intake / exhaust noise
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf; noiseSrc.loop = true;
    const nGain = ctx.createGain(); nGain.gain.value = 0;
    const nBP = ctx.createBiquadFilter(); nBP.type = 'bandpass'; nBP.frequency.value = 420; nBP.Q.value = 0.9;
    noiseSrc.connect(nBP); nBP.connect(nGain); nGain.connect(master);
    noiseSrc.start();
    this.intakeGain = nGain;

    // tyres
    const tyreSrc = ctx.createBufferSource(); tyreSrc.buffer = noiseBuf; tyreSrc.loop = true;
    const tBP = ctx.createBiquadFilter(); tBP.type = 'bandpass'; tBP.frequency.value = 1750; tBP.Q.value = 5.5;
    this.tyreGain = ctx.createGain(); this.tyreGain.gain.value = 0;
    tyreSrc.connect(tBP); tBP.connect(this.tyreGain); this.tyreGain.connect(master);
    tyreSrc.start();
    this.tyreBP = tBP;

    // wind
    const windSrc = ctx.createBufferSource(); windSrc.buffer = noiseBuf; windSrc.loop = true;
    const wLP = ctx.createBiquadFilter(); wLP.type = 'lowpass'; wLP.frequency.value = 700;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    windSrc.connect(wLP); wLP.connect(this.windGain); this.windGain.connect(master);
    windSrc.start();

    // kerb rumble
    const kerbSrc = ctx.createBufferSource(); kerbSrc.buffer = noiseBuf; kerbSrc.loop = true;
    const kLP = ctx.createBiquadFilter(); kLP.type = 'lowpass'; kLP.frequency.value = 220;
    this.kerbGain = ctx.createGain(); this.kerbGain.gain.value = 0;
    kerbSrc.connect(kLP); kLP.connect(this.kerbGain); this.kerbGain.connect(master);
    kerbSrc.start();

    // crowd ambience
    const crowdSrc = ctx.createBufferSource(); crowdSrc.buffer = noiseBuf; crowdSrc.loop = true;
    const cBP = ctx.createBiquadFilter(); cBP.type = 'bandpass'; cBP.frequency.value = 620; cBP.Q.value = 0.5;
    this.crowdGain = ctx.createGain(); this.crowdGain.gain.value = 0.05;
    crowdSrc.connect(cBP); cBP.connect(this.crowdGain); this.crowdGain.connect(master);
    crowdSrc.start();

    master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 1.6);
    this.ok = true;
  }

  setMuted(m) {
    this.muted = m;
    if (this.ok) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.08);
  }

  update(veh, camera = 'chase') {
    if (!this.ok || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = veh.rpm;
    const f = Math.max(28, (rpm / 60) * 4);
    for (const { o, mult } of this.oscs) {
      o.frequency.setTargetAtTime(f * mult, t, 0.035);
    }
    const near = camera === 'cockpit' ? 1.0 : 0.72;
    const load = Math.min(1, veh.u / 60) * 0.5 + (veh.gear - 1) * 0.02;
    this.engGain.gain.setTargetAtTime((0.10 + load * 0.20 + veh.slip * 0.05) * near, t, 0.06);
    this.engLP.frequency.setTargetAtTime(700 + rpm * 0.16 + veh.u * 6, t, 0.08);
    this.intakeGain.gain.setTargetAtTime(0.012 + Math.min(1, veh.u / 55) * 0.035, t, 0.1);
    this.tyreGain.gain.setTargetAtTime(Math.min(0.09, veh.slip * veh.slip * 0.14), t, 0.05);
    this.tyreBP.frequency.setTargetAtTime(1500 + veh.slip * 1400, t, 0.08);
    this.windGain.gain.setTargetAtTime(Math.min(0.05, (veh.u / 90) ** 2 * 0.05), t, 0.12);
    this.kerbGain.gain.setTargetAtTime(veh.onKerb ? Math.min(0.08, veh.u / 700) : 0, t, 0.02);
    this.crowdGain.gain.setTargetAtTime(0.045, t, 0.2);
  }

  shift() {
    if (!this.ok || this.muted) return;
    const t = this.ctx.currentTime;
    this.engGain.gain.setTargetAtTime(0.02, t, 0.01);
    this.engGain.gain.setTargetAtTime(0.16, t + 0.06, 0.05);
  }

  impact(strength = 1) {
    if (!this.ok || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    g.gain.setValueAtTime(0.22 * Math.min(1, strength), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.32);
  }
}
