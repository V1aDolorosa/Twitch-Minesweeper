// Short interactive cues share a mixer so muting and skipping a scene are immediate.
class Mixer {
  ctx?: AudioContext;
  fx?: GainNode;
  score?: GainNode;
  music = Number(localStorage.getItem("music") ?? 35);
  effects = Number(localStorage.getItem("effects") ?? 45);
  muted = localStorage.getItem("mute") === "1";
  march = new Audio("/credits.mp3");
  loop = 0;
  siren = 0;
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.fx = this.ctx.createGain();
      this.score = this.ctx.createGain();
      this.fx.connect(this.ctx.destination);
      this.score.connect(this.ctx.destination);
      this.volume();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  volume() {
    if (this.fx) this.fx.gain.value = this.muted ? 0 : this.effects / 100;
    if (this.score) this.score.gain.value = this.muted ? 0 : this.music / 100;
    this.march.volume = this.muted ? 0 : this.music / 100;
    localStorage.setItem("effects", String(this.effects));
    localStorage.setItem("music", String(this.music));
    localStorage.setItem("mute", this.muted ? "1" : "0");
  }
  tone(
    hz: number,
    end: number,
    len: number,
    amp = 0.13,
    delay = 0,
    wave: OscillatorType = "sine",
    song = false,
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator(),
      v = ctx.createGain(),
      start = ctx.currentTime + delay;
    o.type = wave;
    o.frequency.setValueAtTime(hz, start);
    o.frequency.exponentialRampToValueAtTime(end, start + len);
    v.gain.setValueAtTime(0, start);
    v.gain.linearRampToValueAtTime(amp, start + 0.012);
    v.gain.exponentialRampToValueAtTime(0.0001, start + len);
    o.connect(v);
    v.connect(song ? this.score! : this.fx!);
    o.start(start);
    o.stop(start + len);
  }
  noise(duration: number, amp: number, cutoff: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const data = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * duration),
      ctx.sampleRate,
    );
    const channel = data.getChannelData(0);
    for (let i = 0; i < channel.length; i++)
      channel[i] = (Math.random() * 2 - 1) * (1 - i / channel.length) ** 3;
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      v = ctx.createGain();
    v.gain.value = amp;
    src.buffer = data;
    filter.frequency.value = cutoff;
    src.connect(filter).connect(v).connect(this.fx!);
    src.start();
  }
  private ambience?: GainNode;
  private ambienceLevel = 0;
  atmosphere(level: number) {
    const ctx = this.ctx;
    if (!ctx || this.ambienceLevel === level) return;
    this.ambienceLevel = level;
    if (!this.ambience) {
      const gain = (this.ambience = ctx.createGain());
      gain.gain.value = 0;
      gain.connect(this.score!);
      for (const frequency of [65, 65.27, 98]) {
        const osc = ctx.createOscillator();
        osc.frequency.value = frequency;
        osc.connect(gain);
        osc.start();
      }
      const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        lfo = ctx.createOscillator(),
        sweep = ctx.createGain();
      wind.buffer = buf;
      wind.loop = true;
      lfo.frequency.value = 0.073;
      sweep.gain.value = 330;
      filter.frequency.value = 440;
      filter.Q.value = 4;
      lfo.connect(sweep).connect(filter.frequency);
      wind.connect(filter).connect(gain);
      lfo.start();
      wind.start();
    }
    this.ambience.gain.setTargetAtTime(
      [0, 0.009, 0.029, 0.052][level],
      ctx.currentTime,
      level ? 0.62 : 0.08,
    );
  }
  box(complete: boolean) {
    clearInterval(this.loop);
    const notes = [784, 659, 988, 880, 0, 659, 784, 587, 523, 494, 0, 392, 523];
    let i = 0;
    this.loop = window.setInterval(() => {
      const f = notes[i++];
      if (f) {
        this.tone(f, f, 0.98, 0.14, 0, "sine", true);
        this.tone(f * 2, f * 2, 0.24, 0.046, 0, "triangle", true);
      }
      if (i === (complete ? notes.length : 8)) {
        clearInterval(this.loop);
        if (!complete) this.noise(0.22, 0.39, 940);
      }
    }, 320);
  }
  pop(loud = false) {
    this.noise(loud ? 0.83 : 0.44, 1, 1450 - this.ambienceLevel * 225);
    this.tone(loud ? 120 : 225, 30, 0.55, 0.42, 0, "triangle");
    if (Math.random() < 0.54)
      this.tone(1050, 420, 0.29, 0.12, 0.07, "triangle");
  }
  metal() {
    this.tone(920, 770, 0.27);
    this.tone(1430, 1520, 0.17, 0.07);
    this.noise(0.17, 0.28, 2600);
  }
  alert(on: boolean) {
    if (!on) {
      clearInterval(this.siren);
      this.siren = 0;
      return;
    }
    if (this.siren) return;
    const warn = () => {
      this.tone(475, 895, 0.76, 0.14, 0, "triangle");
      this.tone(895, 475, 0.75, 0.14, 0.53, "triangle");
    };
    warn();
    this.siren = window.setInterval(warn, 1700);
  }
  tune(key: "solo" | "crew" | "alone" | "credits" | "none") {
    clearInterval(this.loop);
    this.march.pause();
    if (key === "none") return;
    if (key === "credits") {
      this.march.currentTime = 0;
      this.march.loop = true;
      void this.march.play().catch(() => {});
      return;
    }
    const notes = {
      solo: [
        330, 311, 294, 220, 0, 196, 220, 0, 294, 277, 262, 196, 0, 165, 0, 0,
      ],
      crew: [523, 660, 784, 1047, 784, 880, 988, 1047, 0, 784, 1047, 0],
      alone: [494, 370, 330, 247, 0],
    }[key];
    let i = 0;
    const play = () => {
      const f = notes[i++ % notes.length];
      if (f)
        this.tone(
          f,
          key === "alone" ? f * 0.74 : f,
          key === "solo" ? 0.8 : 0.41,
          0.17,
          0,
          key === "alone" ? "sawtooth" : "triangle",
          true,
        );
      if (i === notes.length && key !== "solo") clearInterval(this.loop);
    };
    play();
    this.loop = window.setInterval(
      play,
      key === "solo" ? 510 : key === "crew" ? 140 : 260,
    );
  }
}
export const sound = new Mixer();
