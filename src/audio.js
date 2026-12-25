// 100% Procedural Web Audio API soundscape & Foley engine (zero external audio files needed!).
export class HanamiAudio {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.volumes = { master: 0.85, ambience: 1.0, music: 0.7, effects: 1.0 };
    this.ambGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.masterGain = null;
    this.bellTimer = 0;
    this.chordTimer = 2.0;
    this.birdTimer = 6.0;
    this.stepAccum = 0;
    this.chordIdx = 0;
    this.lastCaption = "";
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.ambGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.ambGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.startAmbienceBeds();
      this.unlocked = true;
    } catch {
      // gracefully ignore audio failures
    }
  }

  applyVolumes() {
    if (!this.masterGain) return;
    this.masterGain.gain.value = this.volumes.master;
    this.ambGain.gain.value = this.volumes.ambience * 0.4;
    this.musicGain.gain.value = this.volumes.music * 0.25;
    this.sfxGain.gain.value = this.volumes.effects * 0.7;
  }

  startAmbienceBeds() {
    // Filtered noise bed for gentle Seto Inland Sea waves & breeze
    const sr = this.ctx.sampleRate;
    const bufLen = sr * 4;
    const buf = this.ctx.createBuffer(1, bufLen, sr);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufLen; i++) {
      const w = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.025 * w) / 1.025;
      lastOut = data[i];
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 180;
    lfo.connect(lfoG);
    lfoG.connect(filter.frequency);

    noise.connect(filter);
    filter.connect(this.ambGain);
    noise.start();
    lfo.start();
  }

  playTone(freq, dur, type = "sine", vol = 0.15, target = "sfx") {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(target === "music" ? this.musicGain : this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  playCrossingBell() {
    // Classic Japanese dual-harmonic kan-kan crossing bell
    this.playTone(1046, 0.28, "triangle", 0.22);
    this.playTone(1396, 0.25, "sine", 0.14);
  }

  playShutter() {
    if (!this.unlocked || !this.ctx) return;
    this.playTone(420, 0.04, "square", 0.2);
    setTimeout(() => this.playTone(210, 0.05, "sawtooth", 0.16), 45);
  }

  playDoorSlide() {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.35, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 260;
    const g = this.ctx.createGain();
    g.gain.value = 0.26;
    s.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    s.start(now);
  }

  playCoinClink() {
    this.playTone(2200, 0.16, "sine", 0.14);
    setTimeout(() => this.playTone(2960, 0.22, "sine", 0.12), 55);
  }

  playMeow() {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(520, now);
    o.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    o.frequency.exponentialRampToValueAtTime(440, now + 0.42);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.48);
  }

  playPourTick() {
    if (!this.unlocked || !this.ctx) return;
    this.playTone(760 + Math.random() * 340, 0.06, "sine", 0.035);
  }

  playFootstep(surface = "asphalt") {
    if (!this.unlocked || !this.ctx) return;
    const freq = surface === "wood" ? 130 : surface === "granite" ? 240 : 170;
    this.playTone(freq + Math.random() * 35, 0.055, "triangle", 0.08);
  }

  update(dt, { crossingActive, trainPassing, nearSea, moving, speed, surface }) {
    if (!this.unlocked) return;

    // Sparse peaceful Rhodes/piano chords (Harunagi afternoon motif)
    this.chordTimer -= dt;
    if (this.chordTimer <= 0) {
      const chords = [
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 261.63, 329.63, 392.0],  // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0],  // G6
      ];
      const ch = chords[this.chordIdx % chords.length];
      ch.forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 3.6, "sine", 0.065, "music"), idx * 240);
      });
      this.chordIdx++;
      this.chordTimer = 9.5 + Math.random() * 3.0;
    }

    // Occasional distant songbird
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.playTone(2350, 0.14, "sine", 0.03);
      setTimeout(() => this.playTone(2780, 0.18, "sine", 0.025), 140);
      this.birdTimer = 8 + Math.random() * 11;
    }

    // Crossing bell kan-kan-kan!
    if (crossingActive) {
      this.bellTimer -= dt;
      if (this.bellTimer <= 0) {
        this.playCrossingBell();
        this.bellTimer = 0.46;
      }
    } else {
      this.bellTimer = 0;
    }

    // Footsteps while walking
    if (moving) {
      this.stepAccum += dt * (speed > 4.2 ? 1.55 : 1.0);
      if (this.stepAccum >= 0.48) {
        this.playFootstep(surface);
        this.stepAccum = 0;
      }
    }

    // Return atmospheric sound caption
    if (trainPassing) this.lastCaption = "[Train passing]";
    else if (crossingActive) this.lastCaption = "[Crossing bell ringing]";
    else if (nearSea) this.lastCaption = "[Calm waves lapping]";
    else this.lastCaption = "";
  }
}
