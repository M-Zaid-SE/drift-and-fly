// What makes a run fun: coins, jump ramps and boost pads on the course, Rush gates, and the music.
'use strict';
const EX = (() => {
  const gold = new THREE.MeshStandardMaterial({ color: 0xffb81f, emissive: 0xb86a00, emissiveIntensity: 0.75, metalness: 0.55, roughness: 0.28 });
  gold.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; const spin = v => `{float a=uTime*3.2+float(gl_InstanceID)*.45;float c=cos(a),s=sin(a);${v}.xz=mat2(c,s,-s,c)*${v}.xz;}`; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + spin('objectNormal')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + spin('transformed')); };
  const coinGeo = mergeParts([[new THREE.CylinderGeometry(0.56, 0.56, 0.12, 20).rotateX(Math.PI / 2), [0, 0, 0], 0xffffff], [new THREE.CylinderGeometry(0.36, 0.36, 0.17, 16).rotateX(Math.PI / 2), [0, 0, 0], 0xffffff]]);
  const chev = (bg, fg) => paintCanvas(128, 256, g => { g.fillStyle = bg; g.fillRect(0, 0, 128, 256); g.fillStyle = fg; for (let y = -40; y < 260; y += 64) { g.beginPath(); g.moveTo(8, y + 46); g.lineTo(64, y + 6); g.lineTo(120, y + 46); g.lineTo(120, y + 74); g.lineTo(64, y + 34); g.lineTo(8, y + 74); g.fill(); } });
  const rampMat = new THREE.MeshStandardMaterial({ map: chev('#ff5a1f', '#ffffff'), roughness: 0.55, side: THREE.DoubleSide }), sideMat = new THREE.MeshStandardMaterial({ color: 0x1b232c, roughness: 0.7, side: THREE.DoubleSide });
  const padTex = chev('#06141c', '#5ff0ff'), padMat = new THREE.MeshBasicMaterial({ map: padTex, color: new THREE.Color(1.7, 1.7, 1.7), polygonOffset: true, polygonOffsetFactor: -4, transparent: true, opacity: 0.94 });
  const gateMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.3, 1.5), transparent: true, opacity: 0.85 }), beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.5, 1.0), transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const LEN = 11, WID = 5, TALL = 1.75, lift = v => TALL * Math.pow(v, 1.35);
  const rampGeo = (() => { const P = [], T = [], I = [], n = 8; for (let i = 0; i <= n; i++) { const v = i / n; P.push(-WID / 2, lift(v), v * LEN, WID / 2, lift(v), v * LEN); T.push(0, v * 1.5, 1, v * 1.5); if (i < n) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g; })();
  const sideGeo = (() => { const P = [], n = 8; const t = (a, b, c) => P.push(...a, ...b, ...c); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, x = s * WID / 2; t([x, -0.8, a * LEN], [x, lift(a), a * LEN], [x, lift(b), b * LEN]); t([x, -0.8, a * LEN], [x, lift(b), b * LEN], [x, -0.8, b * LEN]); } t([-WID / 2, -0.8, LEN], [WID / 2, -0.8, LEN], [WID / 2, TALL, LEN]); t([-WID / 2, -0.8, LEN], [WID / 2, TALL, LEN], [-WID / 2, TALL, LEN]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();

  class Extras {
    constructor(w) {
      this.w = w; this.g = new THREE.Group(); w.group.add(this.g); this.coins = []; this.ramps = []; this.pads = []; this.back = []; const M = w.M, r = rng(w.def.seed * 13 + 5);
      if (w.fly) this.sky(r); else this.road(r, M);
      const big = w.fly ? 5.2 : 1, m = this.mesh = new THREE.InstancedMesh(coinGeo, gold, Math.max(1, this.coins.length)); this.big = big; this.M4 = new THREE.Matrix4(); this.coins.forEach((c, i) => { c.i = i; this.place(c, 1); }); m.frustumCulled = false; this.g.add(m);
      if (!w.fly) { const g = this.gate = new THREE.Group(); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), gateMat); p.position.set(s * 7.4, 3.5, 0); g.add(p); } const b = new THREE.Mesh(new THREE.BoxGeometry(15.3, 0.5, 0.5), gateMat); b.position.y = 7; const f = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 7), beamMat); f.position.y = 3.5; g.add(b, f); g.visible = false; this.g.add(g); }
    }
    at(m, lat) { const w = this.w, a = w.yaw[m]; return [w.px[m] + Math.cos(a) * lat, w.pz[m] - Math.sin(a) * lat]; }
    place(c, on) { const k = on ? this.big : 0; this.mesh.setMatrixAt(c.i, this.M4.makeScale(k, k, k).setPosition(c.x, c.y, c.z)); this.mesh.instanceMatrix.needsUpdate = true; c.on = !!on; }
    road(r, M) {
      const w = this.w, city = w.theme === 'city', calmFor = (i, n) => { for (let k = 0; k < n; k++) { const q = (i + k) % M; if (Math.abs(w.k[q]) > 0.009 || w.lakeAt(w.px[q], w.pz[q]) > -0.05) return false; } return true; };
      let i = 32, lastRamp = -99, lastPad = -99; while (i < M - 30) {
        if (i - lastRamp > 95 && calmFor(i, 36) && this.ramps.length < 6) { const lat = city ? 0 : (r() < 0.5 ? -1 : 1) * 2.4; this.ramp(i, lat); lastRamp = i; for (let k = 0; k < 6; k++) this.coin((i + 7 + k * 2) % M, lat, 2.5 + Math.sin((k + 0.7) / 6.2 * Math.PI) * 1.5); i += 30; continue; }
        if (i - lastPad > 70 && calmFor(i, 26) && r() < 0.75) { const lat = (r() < 0.5 ? -1 : 1) * 2.6; this.pad(i, lat); lastPad = i; i += 16; continue; }
        const kind = r(), n = 5 + (r() * 4 | 0), lane = (Math.floor(r() * 3) - 1) * 3; for (let k = 0; k < n; k++) { const lat = kind < 0.55 ? lane : Math.sin(k / n * Math.PI * 2) * 3.4; this.coin((i + k * 2) % M, lat, 0.95); } i += n * 2 + 12 + (r() * 14 | 0);
      }
      // ramps are part of the ground, so every car and the camera feel them
      const g0 = w.ground.bind(w), R = this.ramps; w.ground = (x, z) => { let h = g0(x, z); for (const q of R) { const dx = x - q.x, dz = z - q.z; if (dx > 13 || dx < -13 || dz > 13 || dz < -13) continue; const v = dx * q.s + dz * q.c, u = Math.abs(dx * q.c - dz * q.s); if (v > 0 && v < LEN && u < WID / 2 + 0.5) h = Math.max(h, q.y + lift(v / LEN) * (1 - sstep(WID / 2 - 0.1, WID / 2 + 0.5, u))); } return h; };
    }
    coin(m, lat, up) { const p = this.at(m, lat), w = this.w; this.coins.push({ m, x: p[0], z: p[1], y: w.ground(p[0], p[1]) + up }); }
    ramp(m, lat) { const p = this.at(m, lat), w = this.w, a = w.yaw[m], y = w.ground(p[0], p[1]), g = new THREE.Group(), top = new THREE.Mesh(rampGeo, rampMat), sd = new THREE.Mesh(sideGeo, sideMat); top.castShadow = top.receiveShadow = sd.castShadow = true; g.add(top, sd); g.position.set(p[0], y, p[1]); g.rotation.y = a; this.g.add(g); this.ramps.push({ m, x: p[0], z: p[1], y, a, s: Math.sin(a), c: Math.cos(a) }); }
    pad(m, lat) { const p = this.at(m, lat), w = this.w, a = w.yaw[m], g = new THREE.PlaneGeometry(3.4, 8, 1, 6).rotateX(-Math.PI / 2), P = g.attributes.position, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < P.count; i++) { const x = -P.getX(i), z = -P.getZ(i), X = p[0] + c * x + s * z, Z = p[1] - s * x + c * z; P.setXYZ(i, X, w.ground(X, Z) + 0.09, Z); } this.g.add(new THREE.Mesh(g, padMat)); this.pads.push({ m, x: p[0], z: p[1], s, c }); }
    sky(r) { const w = this.w, M = w.M, R = w.rings; for (let k = 0; k < R.length; k++) { const a = R[k], b = R[(k + 1) % R.length], gap = ((b - a) + M) % M, n = 7, side = (r() - 0.5) * 2, up = (r() - 0.5) * 2; for (let j = 0; j < n; j++) { const t = (j + 1.5) / (n + 2), m = Math.round(a + gap * t) % M, arc = Math.sin(t * Math.PI), p = this.at(m, side * 19 * arc); this.coins.push({ m, x: p[0], z: p[1], y: Math.max(w.ground(p[0], p[1]) + 14, w.py[m] + up * 11 * arc) }); } } }
    // called every frame for the player
    step(e, live, got, pad) {
      const M = this.w.M, rad = this.w.fly ? 13 : 2.1, tall = this.w.fly ? 13 : 2.6; padTex.offset.y = -(U.uTime.value * 1.6 % 1);
      if (this.back.length && e.prog > this.back[0].p) this.place(this.back.shift().c, 1);
      if (!live) return; for (const c of this.coins) { if (!c.on) continue; let d = Math.abs(c.m - e.idx); if (d > M / 2) d = M - d; if (d > 5) continue; if (Math.hypot(c.x - e.x, c.z - e.z) < rad && Math.abs(c.y - e.y - 0.7) < tall) { this.place(c, 0); this.back.push({ c, p: e.prog + 60 }); got(c); } }
      if (!e.air) for (const p of this.pads) { const dx = e.x - p.x, dz = e.z - p.z; if (Math.abs(dx) < 6 && Math.abs(dz) < 6 && Math.abs(dx * p.s + dz * p.c) < 4.2 && Math.abs(dx * p.c - dz * p.s) < 2.3) pad(); }
    }
    setGate(m) { const w = this.w, g = this.gate; if (!g) return; g.visible = m != null; if (m == null) return; g.position.set(w.px[m], w.ground(w.px[m], w.pz[m]) - 0.3, w.pz[m]); g.rotation.y = w.yaw[m]; }
    reset() { this.back = []; this.coins.forEach(c => c.on || this.place(c, 1)); this.setGate(null); }
  }
  return { Extras, shared: [coinGeo, rampGeo, sideGeo] };
})();

// ---------- music: a small synth band, written in code ----------
// heat 0 (menu) to 1 (big combo) adds instruments.
const Music = {
  bpm: 126, chords: [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]], lead: [76, 0, 74, 72, 0, 69, 0, 72, 74, 0, 76, 0, 79, 0, 76, 74, 72, 0, 69, 0, 67, 0, 69, 72, 0, 74, 0, 71, 0, 67, 71, 74],
  step: 0, next: 0, heat: 0,
  noise(c) { if (this.nc !== c) { this.nc = c; const b = this.nb = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return this.nb; },
  tone(c, out, type, note, t, len, vol, cut) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = type; o.frequency.value = 440 * Math.pow(2, (note - 69) / 12); f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(180, cut * 0.3), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02); },
  hit(c, out, t, len, vol, hp) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.noise(c); f.type = 'highpass'; f.frequency.value = hp; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + len); },
  kick(c, out, t) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.22); },
  play(c, out, t, n, h) { const q = n % 16, bar = Math.floor(n / 16) % 4, ch = this.chords[bar], s16 = 60 / this.bpm / 4;
    if (q === 0) ch.forEach(k => this.tone(c, out, 'sawtooth', k, t, s16 * 15, 0.035, 900 + h * 900));
    if (q % 2 === 0) this.tone(c, out, 'triangle', ch[(n >> 1) % 3] + 12 + ((n >> 1) % 4 === 3 ? 12 : 0), t, s16 * 2.4, 0.07, 2600);
    if (h > 0.15) { if (q % 4 === 0) this.kick(c, out, t); if (q % 4 === 2) this.hit(c, out, t, 0.05, 0.07, 7000); if (q % 2 === 0 || q === 15) this.tone(c, out, 'sawtooth', ch[0] - 24 + (q === 6 || q === 14 ? 12 : 0), t, s16 * 1.8, 0.16, 520 + h * 500); }
    if (h > 0.35) { if (q === 4 || q === 12) this.hit(c, out, t, 0.16, 0.16, 1400); if (q % 2 === 1) this.hit(c, out, t, 0.03, 0.035, 9000); }
    if (h > 0.6) { const l = this.lead[n % 32]; if (l) this.tone(c, out, 'square', l, t, s16 * 2.6, 0.05, 3200); } },
  tick(c, out) { const s16 = 60 / this.bpm / 4; if (this.next < c.currentTime - 0.2) this.next = c.currentTime + 0.05; while (this.next < c.currentTime + 0.18) { this.play(c, out, this.next, this.step++, this.heat); this.next += s16; } }
};
