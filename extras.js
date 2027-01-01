// THINGS ON THE COURSE: coins, jump ramps, speed pads and Rush gates. The music is at the bottom.
'use strict';

// Coins, ramps, speed pads and gates.
const CourseExtras = (() => {
  const gold = new THREE.MeshStandardMaterial({
    color: 0xffb81f,
    emissive: 0xb86a00,
    emissiveIntensity: 0.75,
    metalness: 0.55,
    roughness: 0.28
  });
  gold.onBeforeCompile = s => {
    s.uniforms.uTime = shaderValues.uTime;
    const spin = v =>
      `{float a=uTime*3.2+float(gl_InstanceID)*.45;float c=cos(a),s=sin(a);${v}.xz=mat2(c,s,-s,c)*${v}.xz;}`;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + spin('objectNormal'))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + spin('transformed'));
  };
  const coinGeo = mergeParts([
    [new THREE.CylinderGeometry(0.56, 0.56, 0.12, 20).rotateX(Math.PI / 2), [0, 0, 0], 0xffffff],
    [new THREE.CylinderGeometry(0.36, 0.36, 0.17, 16).rotateX(Math.PI / 2), [0, 0, 0], 0xffffff]
  ]);
  const chev = (bg, fg) =>
    paintCanvas(128, 256, g => {
      g.fillStyle = bg;
      g.fillRect(0, 0, 128, 256);
      g.fillStyle = fg;
      for (let y = -40; y < 260; y += 64) {
        g.beginPath();
        g.moveTo(8, y + 46);
        g.lineTo(64, y + 6);
        g.lineTo(120, y + 46);
        g.lineTo(120, y + 74);
        g.lineTo(64, y + 34);
        g.lineTo(8, y + 74);
        g.fill();
      }
    });
  const rampMat = new THREE.MeshStandardMaterial({
    map: chev('#ff5a1f', '#ffffff'),
    roughness: 0.55,
    side: THREE.DoubleSide
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1b232c, roughness: 0.7, side: THREE.DoubleSide });
  const padTex = chev('#06141c', '#5ff0ff');
  const padMat = new THREE.MeshBasicMaterial({
    map: padTex,
    color: new THREE.Color(1.7, 1.7, 1.7),
    polygonOffset: true,
    polygonOffsetFactor: -4,
    transparent: true,
    opacity: 0.94
  });
  const gateMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.35, 2.3, 1.5),
    transparent: true,
    opacity: 0.85
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.2, 1.5, 1.0),
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  // A jump ramp is 11 metres long, 5 metres wide and 1.75 metres high. lift gives its curved shape.
  const LEN = 11;
  const WID = 5;
  const TALL = 1.75;
  const lift = v => TALL * Math.pow(v, 1.35);
  const rampGeo = (() => {
    const P = [];
    const T = [];
    const I = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      P.push(-WID / 2, lift(v), v * LEN, WID / 2, lift(v), v * LEN);
      T.push(0, v * 1.5, 1, v * 1.5);
      if (i < n) {
        const b = i * 2;
        I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  })();
  const sideGeo = (() => {
    const P = [];
    const n = 8;
    const t = (a, b, c) => P.push(...a, ...b, ...c);
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const a = i / n;
        const b = (i + 1) / n;
        const x = (s * WID) / 2;
        t([x, -0.8, a * LEN], [x, lift(a), a * LEN], [x, lift(b), b * LEN]);
        t([x, -0.8, a * LEN], [x, lift(b), b * LEN], [x, -0.8, b * LEN]);
      }
    }
    t([-WID / 2, -0.8, LEN], [WID / 2, -0.8, LEN], [WID / 2, TALL, LEN]);
    t([-WID / 2, -0.8, LEN], [WID / 2, TALL, LEN], [-WID / 2, TALL, LEN]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    return g;
  })();
  // Everything on the course in one world.
  class Extras {
    constructor(w) {
      this.w = w;
      this.g = new THREE.Group();
      w.group.add(this.g);
      this.coins = [];
      this.ramps = [];
      this.pads = [];
      this.back = [];
      const M = w.M;
      const r = seededRandom(w.def.seed * 13 + 5);
      if (w.fly) {
        this.sky(r);
      } else {
        this.road(r, M);
      }
      if (w.water) {
        this.deep(r);
      }
      const big = w.fly ? 5.2 : 1;
      const m = (this.mesh = new THREE.InstancedMesh(coinGeo, gold, Math.max(1, this.coins.length)));
      this.big = big;
      this.M4 = new THREE.Matrix4();
      this.coins.forEach((c, i) => {
        c.i = i;
        this.place(c, 1);
      });
      m.frustumCulled = false;
      this.g.add(m);
      if (!w.fly) {
        const g = (this.gate = new THREE.Group());
        g.scale.x = w.wide;
        for (const s of [-1, 1]) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), gateMat);
          p.position.set(s * 7.4, 3.5, 0);
          g.add(p);
        }
        const b = new THREE.Mesh(new THREE.BoxGeometry(15.3, 0.5, 0.5), gateMat);
        b.position.y = 7;
        const f = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 7), beamMat);
        f.position.y = 3.5;
        g.add(b, f);
        g.visible = false;
        this.g.add(g);
      }
    }

    // The spot at course point m, lat metres to the side of the middle.
    at(m, lat) {
      const w = this.w;
      const a = w.yaw[m];
      return [w.px[m] + Math.cos(a) * lat, w.pz[m] - Math.sin(a) * lat];
    }

    // Shows or hides one coin.
    place(c, on) {
      const k = on ? c.big || this.big : 0;
      this.mesh.setMatrixAt(c.i, this.M4.makeScale(k, k, k).setPosition(c.x, c.y, c.z));
      this.mesh.instanceMatrix.needsUpdate = true;
      c.on = !!on;
    }

    // Goes along the road and places ramps (at most 6), speed pads and rows of coins.
    // Ramps and pads only go where the road is straight and dry (calmFor). F1 tracks (paved) have no ramps.
    road(r, pointCount) {
      const world = this.w;
      const city = world.theme === 'city';
      const calmFor = (point, n) => {
        for (let k = 0; k < n; k++) {
          const next = (point + k) % pointCount;
          if (Math.abs(world.k[next]) > 0.009 || world.lakeAt(world.px[next], world.pz[next]) > -0.05) {
            return false;
          }
        }
        return true;
      };
      let point = 32;
      let lastRamp = -99;
      let lastPad = -99;
      while (point < pointCount - 30) {
        if (!world.paved && point - lastRamp > 95 && calmFor(point, 36) && this.ramps.length < 6) {
          const sideOffset = city ? 0 : (r() < 0.5 ? -1 : 1) * 2.4 * world.wide;
          this.ramp(point, sideOffset);
          lastRamp = point;
          for (let k = 0; k < 6; k++) {
            this.coin(
              (point + 7 + k * 2) % pointCount,
              sideOffset,
              2.5 + Math.sin(((k + 0.7) / 6.2) * Math.PI) * 1.5,
              true
            );
          }
          point += 30;
          continue;
        }
        if (point - lastPad > 70 && calmFor(point, 26) && r() < 0.75) {
          const sideOffset = (r() < 0.5 ? -1 : 1) * 2.6 * world.wide;
          this.pad(point, sideOffset);
          lastPad = point;
          point += 16;
          continue;
        }
        const kind = r();
        const n = 5 + ((r() * 4) | 0);
        const lane = (Math.floor(r() * 3) - 1) * 3 * world.wide;
        for (let k = 0; k < n; k++) {
          const sideOffset = kind < 0.55 ? lane : Math.sin((k / n) * Math.PI * 2) * 3.4 * world.wide;
          this.coin((point + k * 2) % pointCount, sideOffset, 0.95);
        }
        point += n * 2 + 12 + ((r() * 14) | 0);
      }
      // ramps are part of the ground, so every car and the camera feel them
      const plainGround = world.ground.bind(world);
      const ramps = this.ramps;
      world.ground = (x, z) => {
        let height = plainGround(x, z);
        for (const ramp of ramps) {
          if (ramp.off) {
            continue;
          }
          const dx = x - ramp.x;
          const dz = z - ramp.z;
          if (dx > 13 || dx < -13 || dz > 13 || dz < -13) {
            continue;
          }
          const along = dx * ramp.s + dz * ramp.c;
          const across = Math.abs(dx * ramp.c - dz * ramp.s);
          if (along > 0 && along < LEN && across < WID / 2 + 0.5) {
            height = Math.max(
              height,
              ramp.y + lift(along / LEN) * (1 - smoothStep(WID / 2 - 0.1, WID / 2 + 0.5, across))
            );
          }
        }
        return height;
      };
    }

    // How high the ground is where we put something. The sea moves up and down, so there we use its middle height.
    level(x, z) {
      return this.w.water ? 0 : this.w.ground(x, z);
    }

    // Places one coin, up metres above the ground.
    coin(m, lat, up, ramp) {
      const p = this.at(m, lat);
      this.coins.push({ m, x: p[0], z: p[1], y: this.level(p[0], p[1]) + up, ramp });
    }

    // Places one jump ramp.
    ramp(m, lat) {
      const p = this.at(m, lat);
      const w = this.w;
      const a = w.yaw[m];
      const y = this.level(p[0], p[1]);
      const g = new THREE.Group();
      const top = new THREE.Mesh(rampGeo, rampMat);
      const sd = new THREE.Mesh(sideGeo, sideMat);
      top.castShadow = top.receiveShadow = sd.castShadow = true;
      g.add(top, sd);
      g.position.set(p[0], y, p[1]);
      g.rotation.y = a;
      this.g.add(g);
      this.ramps.push({ mesh: g, m, x: p[0], z: p[1], y, a, s: Math.sin(a), c: Math.cos(a) });
    }

    // Places one speed pad.
    pad(m, lat) {
      const p = this.at(m, lat);
      const w = this.w;
      const a = w.yaw[m];
      const g = new THREE.PlaneGeometry(3.4, 8, 1, 6).rotateX(-Math.PI / 2);
      const P = g.attributes.position;
      const c = Math.cos(a);
      const s = Math.sin(a);
      for (let i = 0; i < P.count; i++) {
        const x = -P.getX(i);
        const z = -P.getZ(i);
        const X = p[0] + c * x + s * z;
        const Z = p[1] - s * x + c * z;
        P.setXYZ(i, X, this.level(X, Z) + 0.09, Z);
      }
      const mesh = new THREE.Mesh(g, padMat);
      this.g.add(mesh);
      this.pads.push({ m, x: p[0], z: p[1], s, c, mesh });
    }

    // Flying worlds: seven coins in a curve between each pair of rings.
    sky(r) {
      const w = this.w;
      const M = w.M;
      const R = w.rings;
      for (let k = 0; k < R.length; k++) {
        const a = R[k];
        const b = R[(k + 1) % R.length];
        const gap = (b - a + M) % M;
        const n = 7;
        const side = (r() - 0.5) * 2;
        const up = (r() - 0.5) * 2;
        for (let j = 0; j < n; j++) {
          const t = (j + 1.5) / (n + 2);
          const m = Math.round(a + gap * t) % M;
          const arc = Math.sin(t * Math.PI);
          const p = this.at(m, side * 19 * arc);
          this.coins.push({
            m,
            x: p[0],
            z: p[1],
            y: Math.max(w.ground(p[0], p[1]) + 14, w.py[m] + up * 11 * arc)
          });
        }
      }
    }

    // Water worlds: coins under the water, along the submarine course between the rings.
    deep(r) {
      const w = this.w;
      for (let k = 0; k < w.rings.length; k++) {
        const from = w.rings[k];
        const gap = Math.round(w.M / w.rings.length);
        const side = (r() - 0.5) * 9;
        for (let j = 0; j < 6; j++) {
          const t = (j + 1.5) / 8;
          const m = Math.round(from + gap * t) % w.M;
          const p = this.at(m, side * Math.sin(t * Math.PI));
          // Only where it is really under water, so boats do not see them.
          if (w.py[m] < -3) {
            this.coins.push({ m, x: p[0], z: p[1], y: w.py[m], big: 1.5 });
          }
        }
      }
    }

    // called every frame for the player
    step(driver, live, got, pad) {
      const pointCount = this.w.M;
      // How close you must be to take a coin, in metres.
      const deep = driver.kind === 'sub';
      const reach = this.w.fly ? 13 : deep ? 3.4 : driver.kind === 'boat' ? 2.9 : 2.1;
      const reachUp = this.w.fly ? 13 : deep ? 3.4 : 2.6;
      // Speed pads float on the waves.
      if (this.w.water) {
        for (const speedPad of this.pads) {
          speedPad.mesh.position.y = waveHeight(speedPad.x, speedPad.z) + 0.3;
        }
      }
      padTex.offset.y = -((shaderValues.uTime.value * 1.6) % 1);
      if (this.back.length && driver.prog > this.back[0].p) {
        this.place(this.back.shift().c, 1);
      }
      if (!live) {
        return;
      }
      for (const coin of this.coins) {
        if (!coin.on) {
          continue;
        }
        let pointsAway = Math.abs(coin.m - driver.idx);
        if (pointsAway > pointCount / 2) {
          pointsAway = pointCount - pointsAway;
        }
        if (pointsAway > 5) {
          continue;
        }
        if (
          Math.hypot(coin.x - driver.x, coin.z - driver.z) < reach &&
          Math.abs(coin.y - driver.y - 0.7) < reachUp
        ) {
          // Took a coin: hide it, and bring it back when you are 60 points further along.
          this.place(coin, 0);
          this.back.push({ c: coin, p: driver.prog + 60 });
          got(coin);
        }
      }
      if (!driver.air && !driver.free) {
        for (const speedPad of this.pads) {
          const dx = driver.x - speedPad.x;
          const dz = driver.z - speedPad.z;
          if (
            Math.abs(dx) < 6 &&
            Math.abs(dz) < 6 &&
            Math.abs(dx * speedPad.s + dz * speedPad.c) < 4.2 &&
            Math.abs(dx * speedPad.c - dz * speedPad.s) < 2.3
          ) {
            pad();
          }
        }
      }
    }

    // Moves the green Rush gate to the next place, or hides it.
    setGate(point) {
      const w = this.w;
      const gate = this.gate;
      if (!gate) {
        return;
      }
      gate.visible = point != null;
      if (point == null) {
        return;
      }
      gate.position.set(w.px[point], this.level(w.px[point], w.pz[point]) - 0.3, w.pz[point]);
      gate.rotation.y = w.yaw[point];
    }

    // Many levels have no ramps, because the obstacles stand there.
    showRamps(on) {
      for (const ramp of this.ramps) {
        ramp.off = !on;
        ramp.mesh.visible = on;
      }
      for (const coin of this.coins) {
        // The coins that hang above a ramp go with it.
        if (coin.ramp) {
          this.place(coin, on);
        }
      }
    }

    // Jumping levels get their own ramps, on the straightest parts. to = the last course point of the level.
    levelRamps(n, to) {
      this.showRamps(false);
      this.own = this.ramps.length;
      const M = this.w.M;
      const bend = p => {
        let sum = 0;
        for (let i = -6; i < 24; i += 3) {
          sum += Math.abs(this.w.k[(p + i + M) % M]);
        }
        return sum;
      };
      for (let i = 0; i < n; i++) {
        const from = 50 + (i / n) * (to - 90);
        let best = Math.round(from);
        for (let p = best; p < from + ((to - 90) / n) * 0.6; p++) {
          if (bend(p) < bend(best) - 0.002) {
            best = p;
          }
        }
        this.ramp(best % M, [-1.5, 1.5, 0][i % 3] * this.w.wide);
      }
    }

    // Takes those ramps away again.
    removeLevelRamps() {
      if (this.own != null) {
        this.ramps.splice(this.own).forEach(ramp => ramp.mesh.removeFromParent());
        this.own = null;
      }
    }

    // Brings back all coins for a new race.
    reset() {
      this.back = [];
      this.coins.forEach(c => c.on || this.place(c, 1));
      this.setGate(null);
    }
  }
  return { Extras, shared: [coinGeo, rampGeo, sideGeo] };
})();

// ---------- music: a small synth band, written in code ----------
// heat 0 (menu) to 1 (big combo) adds instruments.
// heat is how exciting the game is right now. bpm is the speed of the music; the numbers in chords and lead are notes.
const Music = {
  bpm: 126,
  chords: [
    [57, 60, 64],
    [53, 57, 60],
    [48, 55, 64],
    [55, 59, 62]
  ],
  lead: [
    76, 0, 74, 72, 0, 69, 0, 72, 74, 0, 76, 0, 79, 0, 76, 74, 72, 0, 69, 0, 67, 0, 69, 72, 0, 74, 0, 71, 0,
    67, 71, 74
  ],
  step: 0,
  next: 0,
  heat: 0,
  noise(c) {
    if (this.nc !== c) {
      this.nc = c;
      const b = (this.nb = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate));
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }
    }
    return this.nb;
  },
  tone(c, out, type, note, t, len, vol, cut) {
    const o = c.createOscillator();
    const g = c.createGain();
    const f = c.createBiquadFilter();
    o.type = type;
    o.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cut, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(180, cut * 0.3), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + len + 0.02);
  },
  hit(c, out, t, len, vol, hp) {
    const s = c.createBufferSource();
    const g = c.createGain();
    const f = c.createBiquadFilter();
    s.buffer = this.noise(c);
    f.type = 'highpass';
    f.frequency.value = hp;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start(t);
    s.stop(t + len);
  },
  kick(c, out, t) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.22);
  },
  play(c, out, t, n, h) {
    const q = n % 16;
    const bar = Math.floor(n / 16) % 4;
    const ch = this.chords[bar];
    const s16 = 60 / this.bpm / 4;
    if (q === 0) {
      ch.forEach(k => this.tone(c, out, 'sawtooth', k, t, s16 * 15, 0.035, 900 + h * 900));
    }
    if (q % 2 === 0) {
      this.tone(
        c,
        out,
        'triangle',
        ch[(n >> 1) % 3] + 12 + ((n >> 1) % 4 === 3 ? 12 : 0),
        t,
        s16 * 2.4,
        0.07,
        2600
      );
    }
    if (h > 0.15) {
      if (q % 4 === 0) {
        this.kick(c, out, t);
      }
      if (q % 4 === 2) {
        this.hit(c, out, t, 0.05, 0.07, 7000);
      }
      if (q % 2 === 0 || q === 15) {
        this.tone(
          c,
          out,
          'sawtooth',
          ch[0] - 24 + (q === 6 || q === 14 ? 12 : 0),
          t,
          s16 * 1.8,
          0.16,
          520 + h * 500
        );
      }
    }
    if (h > 0.35) {
      if (q === 4 || q === 12) {
        this.hit(c, out, t, 0.16, 0.16, 1400);
      }
      if (q % 2 === 1) {
        this.hit(c, out, t, 0.03, 0.035, 9000);
      }
    }
    if (h > 0.6) {
      const l = this.lead[n % 32];
      if (l) {
        this.tone(c, out, 'square', l, t, s16 * 2.6, 0.05, 3200);
      }
    }
  },
  tick(c, out) {
    const s16 = 60 / this.bpm / 4;
    if (this.next < c.currentTime - 0.2) {
      this.next = c.currentTime + 0.05;
    }
    while (this.next < c.currentTime + 0.18) {
      this.play(c, out, this.next, this.step++, this.heat);
      this.next += s16;
    }
  }
};
