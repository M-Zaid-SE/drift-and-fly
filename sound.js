// SOUND: engine, wind, skids, crashes and beeps. They are all made by code; there are no sound files.
'use strict';

// ---------- sound ----------
const sound = {
  on: false,
  // Browsers only allow sound after the first tap, so this runs when you press a button.
  start() {
    if (!settings.snd && !settings.mus) {
      return;
    }
    try {
      if (!this.c) {
        const c = (this.c = new (window.AudioContext || window.webkitAudioContext)());
        const g = (v, to) => {
          const n = c.createGain();
          n.gain.value = v;
          n.connect(to);
          return n;
        };
        this.m = g(0.5, c.destination);
        this.lp = c.createBiquadFilter();
        this.lp.type = 'lowpass';
        this.lp.frequency.value = 700;
        this.eg = g(0, this.m);
        this.lp.connect(this.eg);
        this.o = ['sawtooth', 'square', 'sawtooth'].map((t, i) => {
          const o = c.createOscillator();
          o.type = t;
          o.frequency.value = 50;
          const q = g([0.34, 0.16, 0.2][i], this.lp);
          o.connect(q);
          o.start();
          return o;
        });
        const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) {
          d[i] = Math.random() * 2 - 1;
        }
        this.buf = b;
        const ns = (f, q) => {
          const s = c.createBufferSource();
          s.buffer = b;
          s.loop = true;
          const l = c.createBiquadFilter();
          l.type = 'bandpass';
          l.frequency.value = f;
          l.Q.value = q;
          const a = g(0, this.m);
          s.connect(l);
          l.connect(a);
          s.start();
          return { a, l };
        };
        this.wind = ns(480, 0.5);
        this.skid = ns(1500, 0.8);
      }
      this.c.resume();
      this.on = true;
    } catch {
      this.on = false;
    }
  },
  // Silence, for pause and menus.
  quiet() {
    if (this.c) {
      this.eg.gain.value = this.wind.a.gain.value = this.skid.a.gain.value = 0;
    }
  },
  // Every frame: the engine tone follows the speed, and wind and skids get louder or softer.
  step(driver, rpm) {
    if (!this.on || !settings.snd) {
      this.quiet();
      return;
    }
    const time = this.c.currentTime;
    const fly = world.fly;
    const f = fly ? (driver.type === 0 ? 92 : 58) + driver.v * 0.5 + driver.thr * 20 : 38 + rpm * 125;
    const set = (p, v) => p.setTargetAtTime(v, time, 0.05);
    set(this.o[0].frequency, f);
    set(this.o[1].frequency, f * 0.501);
    set(this.o[2].frequency, f * 1.506);
    set(this.lp.frequency, 320 + rpm * 1100 + driver.thr * 700);
    set(this.eg.gain, 0.1 + driver.thr * 0.1);
    set(this.wind.a.gain, Math.min(0.28, Math.abs(driver.v) * (fly ? 0.0019 : 0.0035)));
    set(
      this.skid.a.gain,
      fly || driver.air ? 0 : Math.min(0.24, Math.abs(driver.slip || 0) * 0.014 + Math.abs(driver.v) * 0.0012)
    );
    set(this.skid.l.frequency, driver.sf && driver.sf.kind === 'tar' ? 1700 : 800);
  },
  // Coins that you take in a row climb up a scale.
  coin(k) {
    if (!this.on || !settings.snd) {
      return;
    }
    const s = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][k];
    const f = 784 * Math.pow(2, s / 12);
    this.beep(f, 0.09);
    setTimeout(() => this.beep(f * 1.335, 0.16), 55);
  },
  // Boost and speed pads.
  whoosh() {
    if (!this.on || !settings.snd) {
      return;
    }
    const c = this.c;
    const s = c.createBufferSource();
    const g = c.createGain();
    const f = c.createBiquadFilter();
    s.buffer = this.buf;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(400, c.currentTime);
    f.frequency.exponentialRampToValueAtTime(3200, c.currentTime + 0.35);
    g.gain.setValueAtTime(0.5, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.45);
    s.connect(f);
    f.connect(g);
    g.connect(this.m);
    s.start(0, Math.random());
    s.stop(c.currentTime + 0.5);
  },
  music() {
    if (!this.on || !settings.mus || !this.c || document.hidden) {
      return;
    }
    if (!this.mg) {
      this.mg = this.c.createGain();
      this.mg.gain.value = 0.55;
      this.mg.connect(this.c.destination);
    }
    Music.tick(this.c, this.mg);
  },
  // A short beep. f = tone, d = seconds.
  beep(f, d) {
    if (!this.on || !settings.snd) {
      return;
    }
    const c = this.c;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.35, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + d);
    o.connect(g);
    g.connect(this.m);
    o.start();
    o.stop(c.currentTime + d);
  },
  // CRASH SOUND. A low thud that is louder the harder you hit (v = speed of the hit).
  hit(v) {
    if (!this.on || !settings.snd || v < 2 || this.c.currentTime - (this.lh || 0) < 0.12) {
      return;
    }
    const c = this.c;
    this.lh = c.currentTime;
    const s = c.createBufferSource();
    const g = c.createGain();
    const l = c.createBiquadFilter();
    s.buffer = this.buf;
    l.type = 'lowpass';
    l.frequency.value = 420;
    g.gain.setValueAtTime(Math.min(0.9, v / 18), c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.28);
    s.connect(l);
    l.connect(g);
    g.connect(this.m);
    s.start(0, Math.random());
    s.stop(c.currentTime + 0.3);
  }
};
