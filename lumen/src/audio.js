const CHORDS = [
  [110.0, 164.81, 220.0, 261.63],
  [87.31, 130.81, 174.61, 220.0],
  [98.0, 146.83, 196.0, 246.94],
  [82.41, 123.47, 164.81, 207.65],
];

const BELLS = [440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.intensity = 'calm';
    this.volumes = { master: 0.8, music: 0.55, sfx: 0.8 };
    this.nextChordAt = 0;
    this.chordIndex = 0;
    this.nextBellAt = 0;
    this.nextPulseAt = 0;
    this.lastHitAt = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volumes.master;
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.volumes.music;
    this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.volumes.sfx;
    this.sfxBus.connect(this.master);
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.6, 2.4);
    this.reverbGain = this.ctx.createGain();
    this.reverbGain.gain.value = 0.5;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);
    this.noise = this.makeNoise(2);
    this.ready = true;
    this.startPad();
    this.nextChordAt = this.ctx.currentTime + 8;
    this.nextBellAt = this.ctx.currentTime + 3;
    this.nextPulseAt = this.ctx.currentTime + 1;
  }

  makeNoise(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  makeImpulse(seconds, decay) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  }

  startPad() {
    const ctx = this.ctx;
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 620;
    this.padFilter.Q.value = 0.6;
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.16;
    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.musicBus);
    this.padGain.connect(this.reverb);
    this.padVoices = [];
    const chord = CHORDS[0];
    for (let i = 0; i < chord.length; i += 1) {
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = chord[i];
        osc.detune.value = detune;
        const gain = ctx.createGain();
        gain.gain.value = i === 0 ? 0.5 : 0.22;
        osc.connect(gain);
        gain.connect(this.padFilter);
        osc.start();
        this.padVoices.push({ osc, index: i });
      }
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(this.padFilter.frequency);
    lfo.start();
    this.padLfo = lfo;
  }

  setIntensity(mode) {
    if (!this.ready || this.intensity === mode) return;
    this.intensity = mode;
    const target = mode === 'surge' ? 1400 : mode === 'win' ? 2600 : 620;
    this.padFilter.frequency.cancelScheduledValues(this.ctx.currentTime);
    this.padFilter.frequency.linearRampToValueAtTime(target, this.ctx.currentTime + 2.5);
    this.padGain.gain.linearRampToValueAtTime(mode === 'win' ? 0.3 : 0.16, this.ctx.currentTime + 2);
  }

  setVolumes(volumes) {
    this.volumes = { ...this.volumes, ...volumes };
    if (!this.ready) return;
    this.master.gain.value = this.muted ? 0 : this.volumes.master;
    this.musicBus.gain.value = this.volumes.music;
    this.sfxBus.gain.value = this.volumes.sfx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ready) this.master.gain.value = muted ? 0 : this.volumes.master;
  }

  update() {
    if (!this.ready || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now >= this.nextChordAt) {
      this.chordIndex = (this.chordIndex + 1) % CHORDS.length;
      const chord = CHORDS[this.chordIndex];
      for (const voice of this.padVoices) {
        voice.osc.frequency.linearRampToValueAtTime(chord[voice.index], now + 3.5);
      }
      this.nextChordAt = now + 8;
    }
    const bellGap = this.intensity === 'surge' ? 1.6 : this.intensity === 'win' ? 0.9 : 5.5;
    if (now >= this.nextBellAt) {
      const freq = BELLS[Math.floor(Math.random() * BELLS.length)];
      this.bell(freq, 0.05 + Math.random() * 0.04, 3.2);
      this.nextBellAt = now + bellGap * (0.7 + Math.random() * 0.6);
    }
    if (this.intensity === 'surge' && now >= this.nextPulseAt) {
      this.pulse();
      this.nextPulseAt = now + 0.5;
    }
  }

  pulse() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(70, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  bell(freq = 220, volume = 0.2, duration = 4) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const partials = [1, 2.02, 2.98, 4.16, 5.43];
    const gains = [1, 0.5, 0.32, 0.18, 0.1];
    for (let i = 0; i < partials.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * partials[i];
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume * gains[i], now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration * (1 - i * 0.12));
      osc.connect(gain);
      gain.connect(this.sfxBus);
      gain.connect(this.reverb);
      osc.start(now);
      osc.stop(now + duration);
    }
  }

  noiseBurst({ duration = 0.3, from = 1800, to = 200, volume = 0.25, type = 'bandpass' } = {}) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), now + duration);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  tone({ freq = 440, to = null, duration = 0.25, volume = 0.2, type = 'sine', delay = 0 } = {}) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    gain.connect(this.reverb);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  dash() {
    this.noiseBurst({ duration: 0.35, from: 2600, to: 300, volume: 0.3 });
    this.tone({ freq: 520, to: 130, duration: 0.28, volume: 0.16, type: 'triangle' });
  }

  pickup() {
    this.bell(880, 0.14, 1.6);
    this.tone({ freq: 1320, duration: 0.5, volume: 0.08, delay: 0.06 });
  }

  ignite() {
    this.noiseBurst({ duration: 0.9, from: 300, to: 2400, volume: 0.22, type: 'lowpass' });
    this.tone({ freq: 90, to: 45, duration: 0.7, volume: 0.3, type: 'sine' });
    this.bell(330, 0.2, 3.4);
    this.tone({ freq: 660, duration: 1.2, volume: 0.1, delay: 0.12 });
  }

  hit() {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHitAt < 0.18) return;
    this.lastHitAt = now;
    this.noiseBurst({ duration: 0.18, from: 900, to: 120, volume: 0.3, type: 'lowpass' });
    this.tone({ freq: 160, to: 60, duration: 0.2, volume: 0.2, type: 'sawtooth' });
  }

  banish() {
    this.noiseBurst({ duration: 0.45, from: 1400, to: 90, volume: 0.24 });
    this.tone({ freq: 300, to: 70, duration: 0.4, volume: 0.14, type: 'triangle' });
  }

  fade() {
    this.tone({ freq: 220, to: 55, duration: 1.4, volume: 0.22, type: 'sine' });
    this.noiseBurst({ duration: 1.2, from: 800, to: 60, volume: 0.16, type: 'lowpass' });
  }

  respawn() {
    this.bell(523.25, 0.12, 2.2);
  }

  win() {
    this.setIntensity('win');
    this.bell(110, 0.34, 7);
    const notes = [220, 277.18, 329.63, 440, 554.37, 659.25];
    notes.forEach((freq, i) => this.tone({ freq, duration: 3.4, volume: 0.1, delay: i * 0.16, type: 'triangle' }));
    this.noiseBurst({ duration: 2.4, from: 200, to: 4000, volume: 0.16, type: 'bandpass' });
  }

  ui() {
    this.tone({ freq: 660, to: 880, duration: 0.09, volume: 0.08, type: 'sine' });
  }
}
