// Flight landscapes: a much larger map with a ring course through it.
'use strict';
const FS = 5200, FC = 320, FCELL = FS / FC;
const FLIGHTS = [
  { theme: 'fly', kind: 'cliffs', name: 'Klippkusten', note: 'Sea cliffs and rock stacks', seed: 12, rock: 0x6b5a4c, top: 0x55592f, low: 0x8f7d62, sea: 0x04263a },
  { theme: 'fly', kind: 'alps', name: 'Fjällen', note: 'Snow peaks and a frozen valley', seed: 31, rock: 0x4c4e57, top: 0xe6edf7, low: 0x2c3a2a, sea: 0x0a2f3e },
  { theme: 'fly', kind: 'canyon', name: 'Kanjonen', note: 'Red desert canyon', seed: 55, rock: 0x8e3f20, top: 0xb9773f, low: 0xa8683a, sea: 0x17352f }
];
class FlightWorld {
  constructor(index, assets) { this.index = index; this.def = FLIGHTS[index - STAGES.length]; this.theme = 'fly'; this.fly = true; this.assets = assets; this.group = new THREE.Group(); this.lakeY = 0; this.notes = []; this.boxes = []; this.path(); this.heights(); this.meshes(); }
  path() {
    const s = this.def.seed, pts = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832, r = 1500 * (1 + 0.20 * Math.sin(3 * a + s) + 0.11 * Math.sin(5 * a + s * 2)); pts.push(new THREE.Vector3(Math.sin(a) * r, 62 + 30 * Math.sin(4 * a + s) + 16 * Math.sin(7 * a), Math.cos(a) * r)); }
    const c = new THREE.CatmullRomCurve3(pts, true, 'centripetal'); c.arcLengthDivisions = 1500; const len = this.len = c.getLength(), M = this.M = Math.round(len / 12); this.ds = len / M;
    for (const k of ['px', 'py', 'pz', 'yaw', 'pit', 'k']) this[k] = new Float32Array(M); for (let i = 0; i < M; i++) { const p = c.getPointAt(i / M); this.px[i] = p.x; this.py[i] = p.y; this.pz[i] = p.z; }
    for (let i = 0; i < M; i++) { const a = (i + 1) % M, b = (i + M - 1) % M, dx = this.px[a] - this.px[b], dz = this.pz[a] - this.pz[b]; this.yaw[i] = Math.atan2(dx, dz); this.pit[i] = Math.atan2(this.py[a] - this.py[b], Math.hypot(dx, dz)); }
    for (let i = 0; i < M; i++) { let d = this.yaw[(i + 4) % M] - this.yaw[(i + M - 4) % M]; this.k[i] = Math.atan2(Math.sin(d), Math.cos(d)) / (8 * this.ds); }
    this.rings = []; const n = 18; for (let i = 1; i <= n; i++) this.rings.push(Math.round(i * M / n) % M);
  }
  heights() {
    const n = FC + 1, H = this.H = new Float32Array(n * n), D = this.D = new Float32Array(n * n).fill(600), P = new Float32Array(n * n), R = 34, s = this.def.seed, kind = this.def.kind;
    for (let m = 0; m < this.M; m++) { const ci = Math.round((this.px[m] + FS / 2) / FCELL), cj = Math.round((this.pz[m] + FS / 2) / FCELL); for (let j = Math.max(0, cj - R); j <= Math.min(FC, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(FC, ci + R); i++) { const d = Math.hypot(i * FCELL - FS / 2 - this.px[m], j * FCELL - FS / 2 - this.pz[m]), q = j * n + i; if (d < D[q]) { D[q] = d; P[q] = this.py[m]; } } }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, x = i * FCELL - FS / 2, z = j * FCELL - FS / 2, d = D[q], w = (fbm(x / 110, z / 110, s + 3, 4) - 0.47) * 150, e = d + w * sstep(15, 105, d); let h;
      if (kind === 'cliffs') { const land = sstep(0.36, 0.47, fbm(x / 700 + 9, z / 700 + 9, s, 4)); h = lerp(-26, (95 + fbm(x / 260, z / 260, s + 7, 5) * 190) * lerp(0.9, 1, land), sstep(70, 128, e) * land); if (h > 3) h += (fbm(x / 45, z / 45, s + 5, 3) - 0.45) * 34; }
      else if (kind === 'alps') { const rd = 1 - Math.abs(2 * fbm(x / 620 + 5, z / 620 + 5, s, 6) - 0.95); h = Math.pow(rd, 2.1) * 620 - 20 + fbm(x / 90, z / 90, s + 2, 3) * 60; if (d < 590) h = Math.min(h, P[q] - 50 + Math.max(0, e - 70) * 0.95 + Math.max(0, d - 240) * 1.6); }
      else { const t = fbm(x / 420, z / 420, s + 1, 5), st = (v, a, b) => sstep(a, b, v); h = -9 + 17 * st(e, 34, 52) + 60 * st(e, 78, 104) + 62 * st(e, 140, 166) + 90 * st(t * 300 + d * 0.3, 190, 215) + fbm(x / 60, z / 60, s + 8, 3) * 16 * st(e, 40, 90); }
      h = Math.min(h, P[q] - 26 + Math.max(0, d - 32) * 2.4);
      H[q] = lerp(h, -30, sstep(FS / 2 - 420, FS / 2 - 60, Math.max(Math.abs(x), Math.abs(z)) + w * 0.6));
    }
  }
  at(x, z) { const n = FC + 1, gx = clamp((x + FS / 2) / FCELL, 0, FC - 0.001), gz = clamp((z + FS / 2) / FCELL, 0, FC - 0.001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, q = j * n + i, H = this.H, a = H[q], c = H[q + 1], b = H[q + n], d = H[q + n + 1]; return fx + fz < 1 ? a + (c - a) * fx + (b - a) * fz : d + (b - d) * (1 - fx) + (c - d) * (1 - fz); }
  ground(x, z) { return Math.max(0, this.at(x, z)); }
  hits(x, z, rad, y) { for (const s of this.stacks) { const r = s[2] * lerp(1, 0.45, clamp(y / s[3], 0, 1)) + rad; if (y < s[3] + rad && Math.hypot(x - s[0], z - s[1]) < r) return [1, 0, 1]; } return null; }
  meshes() {
    const G = this.group, n = FC + 1, C = 40, idx = [], def = this.def, H = this.H; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i, c = a + 1, b = a + C + 1, d = b + 1; idx.push(a, b, c, c, b, d); } const ib = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    const col = h => new THREE.Color(h), uni = { cRock: { value: col(def.rock) }, cTop: { value: col(def.top) }, cLow: { value: col(def.low) }, uKind: { value: def.kind === 'canyon' ? 2 : def.kind === 'alps' ? 1 : 0 } };
    const mat = this.mat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, uni, { tNoise: U.tNoise, fNoise: F.noise, fNormal: F.normal, fAo: F.ao, uSun: U.uSun, uSunCol: U.uSunCol, fSss: F.sss }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vGN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vGN;uniform sampler2D tNoise;uniform vec3 cRock,cTop,cLow,uSun,uSunCol;uniform float uKind,fNoise,fNormal,fAo,fSss;vec4 tri(float s){vec3 w=pow(abs(vGN),vec3(3.));w/=w.x+w.y+w.z;return texture2D(tNoise,vW.zy/s)*w.x+texture2D(tNoise,vW.xz/s)*w.y+texture2D(tNoise,vW.xy/s)*w.z;}')
        .replace('#include <map_fragment>', `vec4 a=tri(23.),b=tri(97.),c=tri(6.1); float up=normalize(vGN).y+(b.r-.5)*.34+(a.r-.5)*.22;
          float crag=texture2D(tNoise,vec2((vW.x+vW.z)/15.,vW.y/130.)).r; vec3 rk=cRock*mix(1.,.38+crag*.85+a.r*.42,fNoise);
          if(uKind>1.5){float st=texture2D(tNoise,vec2(.3+b.r*.05,(vW.y+b.r*16.)/64.)).r; rk*=mix(vec3(1.),mix(vec3(.62,.55,.55),vec3(1.5,1.35,1.15),smoothstep(.3,.7,st)),fNoise);}
          vec3 tp=cTop*(.55+.65*a.r+.3*c.r*(uKind==1.?.25:1.)); float line=uKind==1.?smoothstep(28.,120.,vW.y+(b.r-.5)*110.):1.; tp=mix(cLow*(.6+.7*a.r),tp,line);
          float t=smoothstep(.56,.74,up); diffuseColor.rgb=mix(rk,tp,t); float beach=(1.-smoothstep(2.,9.,vW.y+(a.r-.5)*6.))*(uKind==1.?.3:1.); diffuseColor.rgb=mix(diffuseColor.rgb,cLow*.9,beach*t); diffuseColor.rgb*=mix(1.,.5,(1.-smoothstep(0.,3.5,vW.y))*fNoise);
          diffuseColor.rgb*=mix(1.,smoothstep(.1,.62,crag*.5+a.r*.35+b.r*.3)*.7+.42,fAo*(1.-t));`)
        .replace('#include <normal_fragment_maps>', `{vec3 wn=inverseTransformDirection(normal,viewMatrix);vec3 g=vec3(a.g-.5,(crag-.5)*.5,a.b-.5)*1.5+vec3(c.g-.5,0.,c.b-.5)*.8+vec3(b.g-.5,0.,b.b-.5)*1.3;normal=normalize((viewMatrix*vec4(normalize(wn+g*fNormal*mix(1.1,.4,t)),0.)).xyz);}`); };
    mat.customProgramCacheKey = () => 'flyground';
    for (let cj = 0; cj < FC / C; cj++) for (let ci = 0; ci < FC / C; ci++) { const P = new Float32Array((C + 1) * (C + 1) * 3), N = new Float32Array(P.length); let o = 0, mx = -99;
      for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++, o += 3) { const I = ci * C + i, J = cj * C + j, q = J * n + I, gx = (H[I < FC ? q + 1 : q] - H[I ? q - 1 : q]) / (2 * FCELL), gz = (H[J < FC ? q + n : q] - H[J ? q - n : q]) / (2 * FCELL), l = 1 / Math.hypot(gx, 1, gz); P[o] = I * FCELL - FS / 2; P[o + 1] = H[q]; P[o + 2] = J * FCELL - FS / 2; N[o] = -gx * l; N[o + 1] = l; N[o + 2] = -gz * l; mx = Math.max(mx, H[q]); }
      if (mx < -2) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(ib); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; G.add(m); }
    // sea
    const sea = new THREE.MeshStandardMaterial({ color: def.sea, roughness: 0.1 }); sea.onBeforeCompile = s => { Object.assign(s.uniforms, U, { fNormal: F.normal, fRough: F.rough, fNoise: F.noise }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D tNoise,tMirror;uniform float uTime,uMirrorOn,fNormal,fRough,fNoise;uniform mat4 uMirrorM;').replace('#include <map_fragment>', `float far=length(cameraPosition-vW);vec2 rip=(texture2D(tNoise,vW.xz/61.+uTime*vec2(.012,.008)).gb+texture2D(tNoise,vW.zx/23.-uTime*vec2(.019,.013)).gb+texture2D(tNoise,vW.xz/190.-uTime*.004).gb-1.506)*(1.-.75*smoothstep(150.,1800.,far));diffuseColor.rgb*=.7+.7*texture2D(tNoise,vW.xz/310.).r*fNoise;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.6,.09+.22*smoothstep(100.,1500.,far),fRough);').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(vec3(rip.x*.5*fNormal,1.,rip.y*.5*fNormal)),0.)).xyz);')
        .replace('#include <opaque_fragment>', `{vec3 V=normalize(cameraPosition-vW);vec4 mp=uMirrorM*vec4(vW,1.);float fr=.05+.95*pow(1.-clamp(V.y,0.,1.),3.5);outgoingLight=mix(outgoingLight,texture2D(tMirror,mp.xy/mp.w+rip*.07*fNormal).rgb,uMirrorOn*fr*.85);}\n#include <opaque_fragment>`); };
    sea.customProgramCacheKey = () => 'sea'; this.seaMat = sea; this.lake = new THREE.Mesh(new THREE.CircleGeometry(9000, 48).rotateX(-Math.PI / 2), sea); this.lake.receiveShadow = true; G.add(this.lake);
    // stacks standing in the channel
    const r = rng(def.seed + 4), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); this.stacks = [];
    if (def.kind !== 'alps') { for (let t = 0; t < 900 && this.stacks.length < 46; t++) { const i = r() * this.M | 0, a = this.yaw[i], o = (34 + r() * 60) * (r() < 0.5 ? 1 : -1), x = this.px[i] + Math.cos(a) * o, z = this.pz[i] - Math.sin(a) * o; let dm = 1e9; for (let m = 0; m < this.M; m += 2) dm = Math.min(dm, Math.hypot(x - this.px[m], z - this.pz[m])); const rad = 9 + r() * 15; if (dm < rad + 17 || this.at(x, z) > 2 || this.stacks.some(s => Math.hypot(s[0] - x, s[1] - z) < 90)) continue; this.stacks.push([x, z, rad, 34 + r() * 80]); }
      const g = new THREE.CylinderGeometry(0.42, 1, 1, 18, 12, false).translate(0, 0.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 0.72 + 0.6 * vnoise(Math.cos(a) * 2 + 9, y * 5 + Math.sin(a) * 2 + 9, 6); p.setXYZ(i, x * k, y * (y > 0.98 ? 0.9 + 0.1 * k : 1) - 0.06, z * k); } g.computeVertexNormals();
      const sm = this.stackMat = new THREE.MeshStandardMaterial({ roughness: 0.95 }); sm.onBeforeCompile = s => { mat.onBeforeCompile(s); s.vertexShader = s.vertexShader.replace('vW=position;vGN=normal;', 'vW=(instanceMatrix*vec4(position,1.)).xyz;vGN=normal;'); }; sm.customProgramCacheKey = () => 'flystack';
      const m = new THREE.InstancedMesh(g, sm, Math.max(1, this.stacks.length)); this.stacks.forEach((s, i) => { M4.compose(new THREE.Vector3(s[0], -3, s[1]), Q.setFromAxisAngle(Y, r() * 6), new THREE.Vector3(s[2] * 1.15, s[3], s[2] * 1.15)); m.setMatrixAt(i, M4); }); m.castShadow = true; m.computeBoundingSphere(); G.add(m); }
    // trees on gentle ground
    if (def.kind !== 'canyon') { const L = [], th = this.assets.theme(def.kind === 'alps' ? 'snow' : 'mud'); for (let t = 0; t < 26000 && L.length < 4200; t++) { const i = r() * this.M | 0, a = this.yaw[i], o = (r() - 0.5) * 1000, x = this.px[i] + Math.cos(a) * o, z = this.pz[i] - Math.sin(a) * o, h = this.at(x, z); if (h < 6 || h > 330 || Math.abs(this.at(x + 9, z) - h) > 6 || Math.abs(this.at(x, z + 9) - h) > 6 || vnoise(x / 120, z / 120, 5) < 0.4) continue; L.push([x, h, z, 11 + r() * 9]); }
      const b = new Map(); for (const t of L) { const k = Math.floor((t[0] + 3000) / 650) * 20 + Math.floor((t[2] + 3000) / 650); (b.get(k) || b.set(k, []).get(k)).push(t); } for (const l of b.values()) { const m = new THREE.InstancedMesh(this.assets.pines[0], th.treeMat, l.length); l.forEach((t, i) => { M4.compose(new THREE.Vector3(t[0], t[1] - 0.8, t[2]), Q.setFromAxisAngle(Y, r() * 6), new THREE.Vector3(t[3], t[3], t[3])); m.setMatrixAt(i, M4); }); m.computeBoundingSphere(); G.add(m); } }
    // rings and cloud puffs
    this.ringMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4a10, emissiveIntensity: 0.7, roughness: 0.4 }); this.nextMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c8, emissiveIntensity: 2.4 }); this.ringGeo = new THREE.TorusGeometry(17, 0.85, 8, 40);
    this.ringMesh = this.rings.map(i => { const m = new THREE.Mesh(this.ringGeo, this.ringMat); m.position.set(this.px[i], this.py[i], this.pz[i]); m.rotation.set(-this.pit[i], this.yaw[i], 0, 'YXZ'); G.add(m); return m; });
    this.cloudMat = new THREE.SpriteMaterial({ map: this.assets.puff, transparent: true, opacity: 0.5, depthWrite: false, fog: true }); for (let i = 0; i < 46; i++) { const a = r() * 6.28, R = r() * 2500, y = 330 + r() * 260; for (let k = 0; k < 3; k++) { const s = new THREE.Sprite(this.cloudMat); s.position.set(Math.cos(a) * R + (r() - 0.5) * 210, y + (r() - 0.5) * 30, Math.sin(a) * R + (r() - 0.5) * 210); const w = 190 + r() * 220; s.scale.set(w, w * 0.42, 1); s.material.rotation = 0; G.add(s); } }
  }
  dispose() { this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !this.assets.pines.includes(o.geometry) && !o.isSprite) o.geometry.dispose(); }); [this.mat, this.seaMat, this.stackMat, this.ringMat, this.nextMat, this.cloudMat].forEach(m => m && m.dispose()); this.group.removeFromParent(); }
}
const WORLDS = [...STAGES, ...FLIGHTS];
