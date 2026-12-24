// Table sounds, made in the browser with Web Audio. No files. Off until the switch is turned on.
export type SoundName = "tick" | "slide" | "clang" | "thud" | "tear" | "click";

export class Sounds {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  on = false;

  set(on: boolean) {
    this.on = on;
    if (on && !this.ctx) {
      this.ctx = new AudioContext();
      const n = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, n, n);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (on) void this.ctx?.resume();
  }

  private burst(dur: number, type: BiquadFilterType, freq: number, gain: number, q = 1) {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(c.currentTime, Math.random() * 0.5, dur);
  }

  private tone(freq: number, dur: number, gain: number, type: OscillatorType = "sine", to?: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (to) o.frequency.exponentialRampToValueAtTime(to, c.currentTime + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  }

  play(name: SoundName) {
    if (!this.on || !this.ctx) return;
    if (name === "tick") this.tone(2100, 0.025, 0.05, "square");
    else if (name === "slide") this.burst(0.45, "bandpass", 900, 0.16, 0.7);
    else if (name === "clang") {
      for (const f of [212, 331, 547, 803]) this.tone(f, 0.7, 0.09, "triangle");
      this.burst(0.08, "highpass", 2500, 0.2);
    } else if (name === "thud") {
      this.tone(110, 0.16, 0.4, "sine", 55);
      this.burst(0.09, "lowpass", 500, 0.3);
    } else if (name === "tear") this.burst(0.5, "highpass", 3200, 0.13);
    else if (name === "click") {
      this.tone(1300, 0.03, 0.12, "square");
      this.burst(0.03, "highpass", 4000, 0.15);
    }
  }
}
