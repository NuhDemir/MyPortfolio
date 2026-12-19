/**
 * Procedural sound effects (no audio files). Single shared AudioContext,
 * created on the first user gesture (START). Everything is quiet by design —
 * SFX sit underneath the SoundCloud music, never on top of it.
 */
const STORAGE_KEY = "room:sfx";

class Sfx {
  constructor() {
    this.ctx = null;
    this.out = null;
    this.noise = null;
    try { this.enabled = localStorage.getItem(STORAGE_KEY) !== "off"; } catch { this.enabled = true; }
  }

  unlock() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.out = this.ctx.createGain();
    this.out.gain.value = 0.5;
    this.out.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
  }

  setEnabled(on) {
    this.enabled = on;
    try { localStorage.setItem(STORAGE_KEY, on ? "on" : "off"); } catch { /* private mode */ }
  }

  ready() { return this.enabled && this.ctx && this.ctx.state === "running"; }

  burst({ freq = 800, q = 1, dur = 0.08, gain = 0.2, type = "bandpass" }) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  tone({ from = 600, to = 600, dur = 0.12, gain = 0.12, type = "sine" }) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /* ── Vocabulary ── */
  step() { this.burst({ freq: 260 + Math.random() * 120, q: 0.8, dur: 0.07, gain: 0.08, type: "lowpass" }); }
  tick() { this.tone({ from: 1400, to: 900, dur: 0.05, gain: 0.05 }); }
  open() { this.tone({ from: 420, to: 760, dur: 0.16, gain: 0.06, type: "triangle" }); this.burst({ freq: 2400, q: 0.6, dur: 0.12, gain: 0.03 }); }
  close() { this.tone({ from: 700, to: 380, dur: 0.14, gain: 0.05, type: "triangle" }); }
  thud() { this.burst({ freq: 140, q: 0.7, dur: 0.12, gain: 0.12, type: "lowpass" }); }
  meow() {
    this.tone({ from: 520, to: 880, dur: 0.18, gain: 0.08, type: "sawtooth" });
    setTimeout(() => this.tone({ from: 880, to: 420, dur: 0.32, gain: 0.07, type: "sawtooth" }), 170);
  }
  purr() { for (let i = 0; i < 6; i += 1) setTimeout(() => this.burst({ freq: 90, q: 2, dur: 0.09, gain: 0.05, type: "lowpass" }), i * 110); }
  whoosh() { this.burst({ freq: 900, q: 0.4, dur: 0.6, gain: 0.05 }); }
}

export const sfx = new Sfx();
