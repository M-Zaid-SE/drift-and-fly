// SOUND: engines, turbo, rotors, wind, skids, crashes, splashes and beeps.
// They are all made by code; there are no sound files.
'use strict';

// HOW EACH ENGINE SOUNDS. gears = how many; idle and range = the tone at low and at full revs;
// buzz = how loud each of its three tones is; open = how bright it sounds; turbo = how loud the turbo is.
const ENGINES = {
  car: { gears: 6, idle: 38, range: 125, buzz: [0.34, 0.16, 0.2], open: 1100, turbo: 0.5 },
  bike: { gears: 6, idle: 52, range: 215, buzz: [0.3, 0.2, 0.16], open: 1900, turbo: 0 },
  f1: { gears: 8, idle: 85, range: 440, buzz: [0.34, 0.1, 0.24], open: 3600, turbo: 1 },
  electric: { gears: 1, idle: 90, range: 620, buzz: [0.05, 0.02, 0.09], open: 2600, turbo: 0 },
  boat: { gears: 1, idle: 36, range: 92, buzz: [0.36, 0.26, 0.12], open: 800, turbo: 0 },
  sub: { gears: 1, idle: 31, range: 26, buzz: [0.16, 0.24, 0.05], open: 60, turbo: 0 },
  plane: { gears: 1, idle: 58, range: 90, buzz: [0.34, 0.16, 0.2], open: 1100, turbo: 0 },
  heli: { gears: 1, idle: 64, range: 26, buzz: [0.2, 0.14, 0.12], open: 420, turbo: 0 }
};
const engineOf = driver => ENGINES[driver.model.style === 'electric' ? 'electric' : driver.kind];

// REVS AND GEARS. Works out how fast the engine turns (rpm, 0 to 1) from the speed and the gear.
function updateEngine(driver, dt) {
  const engine = engineOf(driver);
  const speed = Math.abs(driver.v);
  const top = driver.model.vmax || driver.model.v * driver.model.boost;
  let target;
  if (driver.free) {
    target = clamp(speed / top, 0, 1);
  } else if (speed < 2.5) {
    // Standing still: you can rev the engine. At the top it bounces, like a real one.
    target = driver.thr ? 0.86 + Math.sin(performance.now() / 28) * 0.1 : 0.1;
  } else {
    // Low gears are short and high gears are long.
    const share = clamp(speed / (top * 1.03), 0, 0.999);
    const place = Math.pow(share, 0.8) * engine.gears;
    const gear = Math.floor(place);
    if (gear !== driver.gear && !driver.air) {
      if (driver.gear != null && driver === player) {
        gear > driver.gear ? sound.shiftUp(engine) : sound.shiftDown(engine);
      }
      driver.gear = gear;
    }
    const low = gear === 0 ? 0.2 : 0.52;
    target = low + (place - gear) * (0.96 - low) + (driver.thr ? 0.03 : -0.05);
  }
  driver.rpm = clamp((driver.rpm || 0) + (target - (driver.rpm || 0)) * (1 - Math.exp(-dt * 14)), 0, 1);
  // The turbo needs a moment to spin up. Let go of the gas and it blows off: "pssh".
  const spool = driver.spool || 0;
  const wanted = driver.thr ? driver.rpm : 0;
  if (engine.turbo && !driver.thr && driver.wasThr && spool > 0.45 && driver === player) {
    sound.blowOff(engine.turbo * spool);
  }
  driver.wasThr = driver.thr;
  driver.spool = spool + (wanted - spool) * (1 - Math.exp(-dt * (driver.thr ? 1.6 : 5)));
}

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
        this.tones = [];
        this.o = ['sawtooth', 'square', 'sawtooth'].map((t, i) => {
          const o = c.createOscillator();
          o.type = t;
          o.frequency.value = 50;
          const q = g([0.34, 0.16, 0.2][i], this.lp);
          this.tones.push(q);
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
        // The turbo whistle.
        this.turbo = c.createOscillator();
        this.turbo.type = 'triangle';
        this.turboGain = g(0, this.m);
        this.turbo.connect(this.turboGain);
        this.turbo.start();
        // The helicopter rotor: low noise that gets louder and softer 11 times a second.
        this.chop = ns(150, 0.7);
        const beat = c.createOscillator();
        beat.type = 'sawtooth';
        beat.frequency.value = 11;
        const pulse = c.createGain();
        pulse.gain.value = 0.35;
        this.chop.l.disconnect();
        this.chop.l.connect(pulse);
        pulse.connect(this.chop.a);
        const pump = g(0.5, pulse.gain);
        beat.connect(pump);
        beat.start();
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
      for (const gain of [this.eg, this.wind.a, this.skid.a, this.turboGain, this.chop.a]) {
        gain.gain.cancelScheduledValues(0);
        gain.gain.value = 0;
      }
    }
  },
  // Every frame: the engine tone follows the speed, and wind and skids get louder or softer.
  step(driver, rpm) {
    if (!this.on || !settings.snd) {
      this.quiet();
      return;
    }
    const time = this.c.currentTime;
    const engine = engineOf(driver);
    const set = (p, v) => p.setTargetAtTime(v, time, 0.05);
    const free = driver.free;
    const jet = driver.kind === 'plane' && driver.type !== 1 && driver.type !== 2;
    const f =
      driver.kind === 'plane'
        ? (jet ? 92 : 58) + driver.v * 0.5 + driver.thr * 20
        : engine.idle + rpm * engine.range;
    set(this.o[0].frequency, f);
    set(this.o[1].frequency, f * 0.501);
    set(this.o[2].frequency, f * 1.506);
    this.tones.forEach((tone, i) => set(tone.gain, engine.buzz[i]));
    set(this.lp.frequency, 300 + rpm * engine.open + driver.thr * engine.open * 0.6);
    // Under water everything sounds far away.
    set(this.eg.gain, (0.09 + driver.thr * 0.1) * (underWater ? 0.8 : 1));
    // Turbo: a high whistle that climbs with the revs.
    const spool = engine.turbo * (driver.spool || 0);
    set(this.turbo.frequency, 2200 + spool * 5200);
    set(this.turboGain.gain, spool * spool * 0.035);
    // Crackle: small bangs when you let go of the gas at high revs.
    if (
      !driver.thr &&
      rpm > 0.5 &&
      (driver.kind === 'f1' || driver.kind === 'bike') &&
      Math.random() < 0.16
    ) {
      this.noiseHit(900, 0.05, 0.16 + Math.random() * 0.12, 'bandpass');
    }
    // Helicopter: the rotor chops the air about 11 times a second.
    set(this.chop.a.gain, driver.kind === 'heli' ? 0.5 + driver.thr * 0.15 : 0);
    // Submarine: a sonar ping every few seconds, and water rushing past.
    if (driver.kind === 'sub' && time > (this.nextPing || 0)) {
      this.nextPing = time + 5.5;
      this.ping();
    }
    const windPower = { plane: 0.0019, heli: 0.0016, sub: 0.0025, boat: 0.005 }[driver.kind] || 0.0035;
    set(this.wind.a.gain, Math.min(0.28, Math.abs(driver.v) * windPower));
    set(this.wind.l.frequency, driver.kind === 'sub' ? 190 : driver.kind === 'boat' ? 900 : 480);
    set(
      this.skid.a.gain,
      free || driver.air
        ? 0
        : Math.min(0.24, Math.abs(driver.slip || 0) * 0.014 + Math.abs(driver.v) * 0.0012)
    );
    set(this.skid.l.frequency, driver.sf && driver.sf.kind === 'tar' ? 1700 : 800);
  },
  // Plays a short piece of noise. cut = tone, length in seconds, type = which filter.
  noiseHit(cut, length, loud, type = 'lowpass', endCut = cut) {
    if (!this.on || !settings.snd) {
      return;
    }
    const c = this.c;
    const source = c.createBufferSource();
    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    source.buffer = this.buf;
    filter.type = type;
    filter.frequency.setValueAtTime(cut, c.currentTime);
    filter.frequency.exponentialRampToValueAtTime(endCut, c.currentTime + length);
    gain.gain.setValueAtTime(loud, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.m);
    source.start(0, Math.random());
    source.stop(c.currentTime + length + 0.02);
  },
  // A tone that slides from one pitch to another.
  slide(from, to, length, loud, type = 'sine') {
    if (!this.on || !settings.snd) {
      return;
    }
    const c = this.c;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(to, c.currentTime + length);
    g.gain.setValueAtTime(loud, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + length);
    o.connect(g);
    g.connect(this.m);
    o.start();
    o.stop(c.currentTime + length + 0.02);
  },
  // Gear changes: a short cut in the engine and a small bang.
  shiftUp(engine) {
    if (engine.gears < 2 || !this.on) {
      return;
    }
    this.noiseHit(engine.open * 0.5, 0.07, engine === ENGINES.f1 ? 0.3 : 0.14, 'bandpass');
    if (engine.turbo) {
      this.noiseHit(5200, 0.12, 0.07 * engine.turbo, 'highpass');
    }
  },
  shiftDown(engine) {
    if (engine.gears < 2 || !this.on) {
      return;
    }
    this.noiseHit(engine.open * 0.35, 0.08, engine === ENGINES.f1 ? 0.24 : 0.08, 'bandpass');
  },
  // The turbo lets its air out: "pssh-sh-sh".
  blowOff(loud) {
    this.noiseHit(6500, 0.32, 0.3 * loud, 'bandpass', 2400);
    setTimeout(() => this.noiseHit(4200, 0.14, 0.14 * loud, 'bandpass', 2600), 110);
    setTimeout(() => this.noiseHit(3600, 0.12, 0.08 * loud, 'bandpass', 2200), 200);
  },
  // Weapons: a missile that leaves, a bullet, and an explosion.
  launch(loud) {
    this.noiseHit(700, 0.5, 0.5 * loud, 'bandpass', 2600);
    this.slide(300, 90, 0.25, 0.25 * loud, 'sawtooth');
  },
  gun() {
    this.noiseHit(1900, 0.06, 0.3, 'bandpass', 700);
  },
  boom(loud) {
    this.noiseHit(1400, 0.9, 1.1 * loud, 'lowpass', 90);
    this.slide(130, 34, 0.5, 0.8 * loud);
  },
  splash(loud) {
    this.noiseHit(2600, 0.7, 0.5 * loud, 'lowpass', 300);
    this.noiseHit(5000, 0.35, 0.16 * loud, 'highpass');
  },
  // Sonar: a clear tone, and its weaker echo.
  ping() {
    this.slide(1180, 1150, 1.1, 0.07);
    setTimeout(() => this.slide(1180, 1150, 0.9, 0.02), 620);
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
