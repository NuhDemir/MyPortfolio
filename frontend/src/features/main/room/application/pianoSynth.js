/**
 * PianoSynth — tiny Web Audio piano-ish voice (SRP: sound only, no UI).
 * Two detuned oscillators + low-pass + percussive envelope; created lazily on
 * the first user gesture (autoplay policy).
 */
export class PianoSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.voices = new Map();
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(this.ctx.destination);
    return this.ctx;
  }

  static freq(midi) {
    return 440 * 2 ** ((midi - 69) / 12);
  }

  noteOn(midi, velocity = 0.9) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    this.noteOff(midi, 0.02);

    const t = ctx.currentTime;
    const f = PianoSynth.freq(midi);
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(9000, f * 9), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2), t + 1.4);

    const oscs = [
      Object.assign(ctx.createOscillator(), { type: "triangle" }),
      Object.assign(ctx.createOscillator(), { type: "sine" }),
    ];
    oscs[0].frequency.value = f;
    oscs[1].frequency.value = f * 2.001;
    const partial = ctx.createGain();
    partial.gain.value = 0.18;

    oscs[0].connect(filter);
    oscs[1].connect(partial).connect(filter);
    filter.connect(gain).connect(this.master);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(velocity, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(velocity * 0.35, t + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);

    oscs.forEach((o) => { o.start(t); o.stop(t + 2.7); });
    this.voices.set(midi, { gain, oscs });
  }

  noteOff(midi, release = 0.35) {
    const v = this.voices.get(midi);
    if (!v || !this.ctx) return;
    const t = this.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(Math.max(0.0001, v.gain.gain.value), t);
    v.gain.gain.exponentialRampToValueAtTime(0.0001, t + release);
    v.oscs.forEach((o) => { try { o.stop(t + release + 0.05); } catch { /* already stopped */ } });
    this.voices.delete(midi);
  }

  dispose() {
    this.voices.forEach((_, m) => this.noteOff(m, 0.05));
    this.ctx?.close();
    this.ctx = null;
  }
}

/** C4..E5 — white/black layout + computer-keyboard mapping (Ableton style). */
export const PIANO_KEYS = [
  { midi: 60, name: "C4", key: "a" }, { midi: 61, name: "C#4", key: "w", black: true },
  { midi: 62, name: "D4", key: "s" }, { midi: 63, name: "D#4", key: "e", black: true },
  { midi: 64, name: "E4", key: "d" },
  { midi: 65, name: "F4", key: "f" }, { midi: 66, name: "F#4", key: "t", black: true },
  { midi: 67, name: "G4", key: "g" }, { midi: 68, name: "G#4", key: "y", black: true },
  { midi: 69, name: "A4", key: "h" }, { midi: 70, name: "A#4", key: "u", black: true },
  { midi: 71, name: "B4", key: "j" },
  { midi: 72, name: "C5", key: "k" }, { midi: 73, name: "C#5", key: "o", black: true },
  { midi: 74, name: "D5", key: "l" }, { midi: 75, name: "D#5", key: "p", black: true },
  { midi: 76, name: "E5", key: ";" },
];
