/**
 * Procedural Web Audio synthesizer for realistic engine hum, gear shifts,
 * turbo nitro, wind rush, tire screech, stereo Doppler near-miss whoosh,
 * dual-tone horn, cash chimes, and crash crunch.
 */
export class SoundEngine {
  constructor(muted = false) {
    this.ctx = null;
    this.master = null;
    this.muted = muted;
    this.initialized = false;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.windGain = null;
    this.windFilter = null;
    this.nitroGain = null;
    this.nitroFilter = null;
    this.screechGain = null;
    this.noiseBuffer = null;
    this.lastGear = 1;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.45;
    this.master.connect(this.ctx.destination);

    // Reusable white noise buffer
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Engine dual-oscillator synth
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;
    this.engineFilter.Q.value = 3.2;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 60;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 120;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.engineOsc1.start();
    this.engineOsc2.start();

    // Wind noise loop
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 450;
    this.windFilter.Q.value = 0.8;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSrc.start();

    // Nitro jet roar loop
    const nitroSrc = this.ctx.createBufferSource();
    nitroSrc.buffer = this.noiseBuffer;
    nitroSrc.loop = true;
    this.nitroFilter = this.ctx.createBiquadFilter();
    this.nitroFilter.type = 'bandpass';
    this.nitroFilter.frequency.value = 800;
    this.nitroFilter.Q.value = 1.6;
    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0;
    nitroSrc.connect(this.nitroFilter);
    this.nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.master);
    nitroSrc.start();

    // Brake tire screech loop
    const screechSrc = this.ctx.createBufferSource();
    screechSrc.buffer = this.noiseBuffer;
    screechSrc.loop = true;
    const screechFilter = this.ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1650;
    screechFilter.Q.value = 9;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;
    screechSrc.connect(screechFilter);
    screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.master);
    screechSrc.start();

    this.initialized = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
  }

  updateContinuous({ active, speedKmh, topSpeedKmh, braking, nitroActive, crashed }) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!active || crashed) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      this.windGain.gain.setTargetAtTime(0, now, 0.12);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const ratio = Math.max(0, Math.min(1.35, speedKmh / Math.max(180, topSpeedKmh)));
    const gear = Math.min(6, Math.max(1, Math.floor(ratio * 5.2) + 1));
    const gearBase = (gear - 1) / 5.2;
    const gearProgress = Math.max(0.15, Math.min(1, (ratio - gearBase * 0.85) / 0.34));

    const baseFreq = 58 + gearProgress * 92 + (nitroActive ? 28 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(260 + gearProgress * 650 + (nitroActive ? 450 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.12 + ratio * 0.075, now, 0.06);

    // Subtle shift blip
    if (gear > this.lastGear && speedKmh > 40) {
      this.playGearShift();
    }
    this.lastGear = gear;

    // Wind rush
    this.windFilter.frequency.setTargetAtTime(300 + ratio * 1100, now, 0.08);
    this.windGain.gain.setTargetAtTime(Math.max(0, (speedKmh - 50) / 300) * 0.15, now, 0.08);

    // Nitro roar
    this.nitroFilter.frequency.setTargetAtTime(650 + ratio * 900, now, 0.06);
    this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.22 : 0, now, 0.06);

    // Tire screech
    const screechAmt = braking && speedKmh > 55 ? Math.min(0.14, (speedKmh - 45) / 1400) : 0;
    this.screechGain.gain.setTargetAtTime(screechAmt, now, 0.05);
  }

  playGearShift() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0.06, now, 0.02);
    this.engineGain.gain.setTargetAtTime(0.18, now + 0.07, 0.04);
  }

  playNearMiss(combo = 1, pan = 0) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Doppler whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.26);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      panner.connect(this.master);
    } else {
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
    }
    src.start(now);
    src.stop(now + 0.3);

    // Rising reward chime
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const note = 520 + Math.min(8, combo - 1) * 75;
    osc.frequency.setValueAtTime(note, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(note * 1.25, now + 0.16);
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.001, now + 0.04);
    cGain.gain.linearRampToValueAtTime(0.14, now + 0.07);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(cGain);
    cGain.connect(this.master);
    osc.start(now + 0.04);
    osc.stop(now + 0.28);
  }

  playHorn() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 493.88].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1500;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
      gain.gain.setValueAtTime(0.11, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.32);
    });
  }

  playCrash() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Low impact punch
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.35);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.55, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(oGain);
    oGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.42);

    // Metal crunch noise
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.55);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.42, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.master);
    src.start(now);
    src.stop(now + 0.6);
  }

  playCheckpoint() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const t = now + i * 0.065;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playClick() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playPurchase() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 987.77].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      const t = now + i * 0.055;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }
}
