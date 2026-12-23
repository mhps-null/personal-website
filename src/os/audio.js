// Pure Web Audio API 8-Bit Lo-Fi Chiptune Synth + Tactile OS SFX
// 0 KB external audio assets · STRICTLY OFF BY DEFAULT · Live 16-band AnalyserNode

export const TRACKS = [
  {
    id: "bandung-dusk",
    title: "01 · Bandung Dusk",
    bpm: 84,
    mood: "Warm Lo-Fi Triangle & Soft Pulse",
    // MIDI note numbers (0 = rest)
    lead:  [64, 0, 67, 71, 0, 69, 67, 64, 62, 0, 64, 67, 0, 64, 62, 59],
    bass:  [48, 0, 48, 0, 45, 0, 45, 0, 43, 0, 43, 0, 47, 0, 47, 0],
    chord: [[60,64,67], null, null, null, [57,60,64], null, null, null, [55,59,62], null, null, null, [59,62,67], null, null, null],
  },
  {
    id: "kernel-loop",
    title: "02 · Kernel Loop",
    bpm: 98,
    mood: "Crisp x86 Arpeggio & Chip Bass",
    lead:  [69, 72, 76, 72, 69, 0, 74, 72, 67, 71, 74, 71, 67, 0, 72, 71],
    bass:  [45, 45, 0, 45, 48, 0, 48, 0, 43, 43, 0, 43, 47, 0, 43, 0],
    chord: [[57,60,64], null, null, null, [60,64,67], null, null, null, [55,59,62], null, null, null, [55,59,62], null, null, null],
  },
  {
    id: "rainy-itb",
    title: "03 · Rainy ITB",
    bpm: 76,
    mood: "Nocturnal Chill Sine & Retro Keys",
    lead:  [62, 0, 66, 69, 74, 0, 73, 69, 66, 0, 69, 71, 0, 69, 66, 62],
    bass:  [50, 0, 0, 50, 47, 0, 0, 47, 45, 0, 0, 45, 43, 0, 45, 0],
    chord: [[62,66,69], null, null, null, [59,62,66], null, null, null, [57,61,64], null, null, null, [55,59,62], null, null, null],
  },
];

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

export class RetroAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.analyser = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.playing = false;
    this.sfxEnabled = true;
    this.userInteracted = false;
    this.trackIndex = 0;
    this.step = 0;
    this.timer = null;
    this.volume = 0.45;
    this.listeners = new Set();

    // Unlock Web Audio cleanly on first user gesture (0 autoplay console warnings!)
    const unlock = () => { this.userInteracted = true; };
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    window.addEventListener("keydown", unlock, { once: true, capture: true });
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.getState());
  }

  getState() {
    return {
      playing: this.playing,
      sfxEnabled: this.sfxEnabled,
      trackIndex: this.trackIndex,
      track: TRACKS[this.trackIndex],
      volume: this.volume,
    };
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;

      // Warm lo-fi lowpass filter so 8-bit square waves sound silky, never harsh
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.frequency.value = 2400;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.76;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.52;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.30;

      this.musicGain.connect(this.filter);
      this.filter.connect(this.analyser);
      this.analyser.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
    this.emit();
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxEnabled) {
      this.ensureContext();
      this.playSfx("click");
    }
    this.emit();
    return this.sfxEnabled;
  }

  playSfx(type = "click") {
    if (!this.sfxEnabled || !this.userInteracted) return;
    this.ensureContext();
    const now = this.ctx.currentTime;

    const note = (freq, dur, wave = "square", delay = 0, gainPeak = 0.16) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + delay);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    if (type === "click") {
      note(720, 0.045, "triangle", 0, 0.14);
    } else if (type === "open") {
      note(523.25, 0.06, "triangle", 0, 0.14);
      note(659.25, 0.08, "triangle", 0.05, 0.15);
    } else if (type === "close") {
      note(523.25, 0.05, "triangle", 0, 0.12);
      note(392.0, 0.07, "triangle", 0.045, 0.12);
    } else if (type === "crown") {
      note(880, 0.07, "sine", 0, 0.16);
      note(1174.66, 0.09, "triangle", 0.04, 0.12);
    } else if (type === "error") {
      note(210, 0.11, "sawtooth", 0, 0.08);
    } else if (type === "win") {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        note(f, 0.18, "triangle", i * 0.08, 0.18);
      });
    }
  }

  playVoice(midi, dur, type, gainPeak) {
    if (!midi || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  startMusic(index = this.trackIndex) {
    this.ensureContext();
    this.trackIndex = (index + TRACKS.length) % TRACKS.length;
    this.stopTimerOnly();
    this.playing = true;
    this.step = 0;

    const runStep = () => {
      if (!this.playing) return;
      const track = TRACKS[this.trackIndex];
      const stepSec = 60 / track.bpm / 2; // eighth notes
      const i = this.step % 16;

      if (track.lead[i]) this.playVoice(track.lead[i], stepSec * 1.15, "square", 0.12);
      if (track.bass[i]) this.playVoice(track.bass[i], stepSec * 1.4, "triangle", 0.24);
      if (track.chord[i]) {
        for (const n of track.chord[i]) {
          this.playVoice(n, stepSec * 3.4, "sine", 0.07);
        }
      }
      this.step = (this.step + 1) % 16;
      this.timer = window.setTimeout(runStep, stepSec * 1000);
    };

    runStep();
    this.emit();
  }

  stopTimerOnly() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  stopMusic() {
    this.stopTimerOnly();
    this.playing = false;
    this.emit();
  }

  toggleMusic() {
    if (this.playing) this.stopMusic();
    else this.startMusic(this.trackIndex);
    return this.playing;
  }

  nextTrack() {
    this.trackIndex = (this.trackIndex + 1) % TRACKS.length;
    if (this.playing) this.startMusic(this.trackIndex);
    else this.emit();
  }

  selectTrack(idx) {
    this.trackIndex = (idx + TRACKS.length) % TRACKS.length;
    if (this.playing) this.startMusic(this.trackIndex);
    else this.emit();
  }

  getSpectrumBars(count = 16) {
    if (!this.analyser || !this.playing) {
      return new Array(count).fill(0);
    }
    const bins = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(bins);
    const out = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.min(bins.length - 1, Math.floor((i / count) * (bins.length * 0.72)));
      out.push(bins[idx] / 255);
    }
    return out;
  }
}
