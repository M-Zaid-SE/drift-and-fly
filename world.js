// World: noise, stages, terrain, snow and ice materials, lake mirror, forest, sky.
// Everything is generated in code. Positions are metres; +Y is up.
'use strict';

const SIZE = 760, CELLS = 288, CELL = SIZE / CELLS, HALF_ROAD = 6, TRACK_WIN = 96;

const STAGES = [
  { theme: 'snow', name: 'Granskog', note: 'Forest, one lake crossing', amp: 15, seed: 7, lake: { x: 232, z: -130, r: 66 },
    pts: [[-60,-250],[40,-252],[130,-240],[215,-190],[238,-90],[160,-20],[172,80],[250,160],[190,250],[75,235],[20,150],[-50,92],[-130,140],[-170,240],[-262,200],[-252,80],[-180,0],[-232,-100],[-160,-200]] },
  { theme: 'snow', name: 'Isbanan', note: 'Mostly glare ice', amp: 9, seed: 21, lake: { x: 10, z: 0, r: 165 },
    pts: [[-60,-262],[30,-262],[130,-235],[225,-150],[180,-55],[80,-75],[20,5],[85,80],[205,60],[262,155],[165,250],[35,222],[-50,130],[-70,20],[-145,-40],[-235,20],[-275,-95],[-200,-215]] },
  { theme: 'snow', name: 'Fjällryggen', note: 'Ridge road with hairpins', amp: 30, seed: 42, lake: { x: 95, z: 232, r: 52 },
    pts: [[-130,-262],[-20,-262],[120,-252],[240,-210],[250,-110],[140,-100],[40,-150],[-60,-110],[-40,-20],[90,-10],[215,0],[262,95],[185,165],[65,105],[-45,120],[-30,215],[-130,262],[-242,210],[-195,100],[-130,20],[-235,-40],[-272,-160],[-215,-240]] },
  { theme: 'mud', name: 'Lervägen', note: 'Ruts, puddles and a ford', amp: 15, seed: 63, lake: { x: 236, z: 52, r: 50 },
    pts: [[-120,-255],[-10,-255],[110,-238],[172,-150],[90,-88],[95,0],[200,10],[265,100],[210,220],[90,240],[20,152],[-65,110],[-110,205],[-210,250],[-270,150],[-190,60],[-110,-10],[-160,-98],[-265,-130],[-235,-225]] },
  { theme: 'mud', name: 'Grustaget', note: 'Steep quarry hairpins', amp: 27, seed: 88, lake: { x: 160, z: 72, r: 42 },
    pts: [[-100,-262],[60,-262],[200,-245],[265,-150],[180,-85],[60,-130],[-60,-150],[-125,-85],[-30,-40],[100,-25],[220,5],[268,120],[205,230],[105,175],[60,85],[-45,60],[-80,155],[-15,248],[-125,262],[-240,215],[-200,100],[-195,-5],[-268,-90],[-215,-225]] },
  { theme: 'city', name: 'Centrum', note: 'Street circuit with traffic', amp: 0, seed: 5, lake: { x: 300, z: -50, r: 78 }, rad: 24,
    corners: [[-250,-250],[60,-250],[60,-160],[250,-160],[250,60],[130,60],[130,200],[-30,200],[-30,60],[-130,60],[-130,210],[-250,210],[-250,-20],[-120,-20],[-120,-130],[-250,-130]] },
  { theme: 'city', name: 'Strandvägen', note: 'Fast bends and a harbour bridge', amp: 0, seed: 17, lake: { x: 60, z: 30, r: 135 },
    pts: [[-60,-245],[80,-248],[210,-200],[252,-80],[238,60],[255,180],[150,250],[40,215],[35,110],[15,5],[-65,-65],[-150,10],[-140,140],[-235,215],[-278,60],[-252,-110],[-180,-220]] }
];
// Turns a list of street corners into points with rounded bends.
for (const d of STAGES) if (d.corners) {
  const c = d.corners, n = c.length, r = d.rad; d.pts = [];
  for (let i = 0; i < n; i++) { const a = c[(i + n - 1) % n], b = c[i], e = c[(i + 1) % n], u = Math.hypot(a[0] - b[0], a[1] - b[1]), w = Math.hypot(e[0] - b[0], e[1] - b[1]), p = [b[0] + (a[0] - b[0]) / u * r, b[1] + (a[1] - b[1]) / u * r], q = [b[0] + (e[0] - b[0]) / w * r, b[1] + (e[1] - b[1]) / w * r];
    for (let k = 0; k <= 5; k++) { const t = k / 5; d.pts.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); }
    const L = w - 2 * r, m = Math.floor(L / 28); for (let k = 1; k < m; k++) d.pts.push([q[0] + (e[0] - b[0]) / w * L * k / m, q[1] + (e[1] - b[1]) / w * L * k / m]); }
  d.startAt = 0.055;
}

const LIGHTS = [
  { name: 'Day', sun: [0.55, 0.52, 0.45], sunCol: 0xfff0dc, sunI: 3.1, zen: [0.10, 0.27, 0.62], hor: [0.62, 0.76, 0.92], glow: [1.0, 0.85, 0.65], fog: 0.0019, exp: 0.82, head: 0, night: 0 },
  { name: 'Evening', sun: [0.62, 0.19, 0.5], sunCol: 0xffc08a, sunI: 4.0, zen: [0.13, 0.25, 0.44], hor: [0.84, 0.64, 0.50], glow: [1.7, 0.84, 0.36], fog: 0.0021, exp: 1.12, head: 0.55, night: 0 },
  { name: 'Night', sun: [-0.4, 0.55, 0.35], sunCol: 0x9fbcff, sunI: 0.55, zen: [0.006, 0.012, 0.035], hor: [0.03, 0.055, 0.10], glow: [0.05, 0.07, 0.1], fog: 0.0030, exp: 1.9, head: 1, night: 1 }
];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function hash2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function vnoise(x, y, s, per) {
  let xi = Math.floor(x), yi = Math.floor(y); const fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  let x1 = xi + 1, y1 = yi + 1;
  if (per) { xi = (xi % per + per) % per; yi = (yi % per + per) % per; x1 = (x1 % per + per) % per; y1 = (y1 % per + per) % per; }
  return lerp(lerp(hash2(xi, yi, s), hash2(x1, yi, s), u), lerp(hash2(xi, y1, s), hash2(x1, y1, s), u), v);
}
function fbm(x, y, s, o) { let a = 0.5, f = 1, r = 0; for (let i = 0; i < o; i++) { r += a * vnoise(x * f, y * f, s + i); f *= 2.03; a *= 0.5; } return r; }

// Shared uniforms. The F.* entries are the twelve technique switches (1 on, 0 off).
const F = {}; ['noise','normal','rough','ao','hdri','shadow','mirror','sss','parts','volume','blur','grade'].forEach(k => F[k] = { value: 1 });
const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
  uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() }, uNight: { value: 0 },
  tWorld: { value: null }, tNoise: { value: null }, tTracks: { value: null }, uTc: { value: new THREE.Vector2() },
  uRockC: { value: new THREE.Color() }, uTopC: { value: new THREE.Color() }, tMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }
};

function makeNoiseTexture() {
  const n = 512, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 0.5, p = 8, r = 0; for (let o = 0; o < 5; o++) { r += a * vnoise(x / n * p, y / n * p, 90 + o, p); p *= 2; a *= 0.55; } h[y * n + x] = r;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, gx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], gy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    d[i * 4] = clamp(h[i] * 255 / 1.05, 0, 255); d[i * 4 + 1] = clamp(128 - gx * 900, 0, 255); d[i * 4 + 2] = clamp(128 - gy * 900, 0, 255); d[i * 4 + 3] = hash2(x, y, 5) * 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const SNOW_HEAD = `
varying vec3 vW; uniform float uTime;
uniform sampler2D tWorld,tNoise,tTracks,tMirror; uniform vec2 uTc; uniform vec3 uSun,uSunCol; uniform mat4 uMirrorM;
uniform float fNoise,fNormal,fRough,fAo,fSss,uMirrorOn;
float trk(vec2 p){return texture2D(tTracks,p/${TRACK_WIN.toFixed(1)}).r;}
`;
// One function patches the standard material for both snow ground and lake ice.
function patchSnow(mat, lake, theme = 'snow') {
  const water = lake && theme !== 'snow', mud = theme === 'mud', city = theme === 'city';
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { fNoise: F.noise, fNormal: F.normal, fRough: F.rough, fAo: F.ao, fSss: F.sss });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SNOW_HEAD)
      .replace('#include <map_fragment>', `
      vec4 wm=texture2D(tWorld,vW.xz/${SIZE.toFixed(1)}+.5);
      vec4 nA=texture2D(tNoise,vW.xz/6.3),nB=texture2D(tNoise,vW.xz/47.),nC=texture2D(tNoise,vW.zx/1.27);
      float tf=1.-smoothstep(.36,.46,length(vW.xz-uTc)/${TRACK_WIN.toFixed(1)}); vec2 e=vec2(.11,0.);
      float t0=mix(.5,trk(vW.xz),tf); vec2 tg=vec2(trk(vW.xz+e)-trk(vW.xz-e),trk(vW.xz+e.yx)-trk(vW.xz-e.yx))*tf;
      float press=max(0.,.5-t0)*2., road=wm.r, ice=wm.g;
      vec3 snowA=mix(vec3(.86,.89,.94),mix(vec3(.72,.79,.89),vec3(.97,.97,.98),smoothstep(.25,.72,nB.r*.65+nA.r*.45)),fNoise);
      ` + (water ? `
      vec3 iceC=${city ? 'vec3(.012,.045,.06)' : 'vec3(.075,.055,.035)'}*(.8+.4*nB.r); float snowM=0.; diffuseColor.rgb=mix(iceC,iceC*1.7,road*.6);
      vec2 rip=(texture2D(tNoise,vW.xz/9.+uTime*vec2(.021,.013)).gb+texture2D(tNoise,vW.zx/5.3-uTime*vec2(.017,.02)).gb-1.004);
      ` : mud && !lake ? `
      float rut=texture2D(tNoise,vW.xz/17.).r, gr=smoothstep(.36,.62,nB.r*.6+nA.r*.45);
      vec3 grass=mix(vec3(.17,.12,.065),mix(vec3(.10,.135,.035),vec3(.235,.215,.075),nC.r),gr);
      vec3 mudC=mix(vec3(.135,.072,.034),vec3(.30,.18,.092),rut*.6+nA.r*.5);
      float rock=wm.a*smoothstep(.36,.55,nA.r);
      diffuseColor.rgb=mix(mix(vec3(.2,.17,.08),grass,fNoise),mix(vec3(.18,.115,.066),mudC,fNoise),road);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.047,.026),ice*.9);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.185,.165),rock);
      diffuseColor.rgb*=mix(1.,.5,press); float snowM=0.;
      ` : city && !lake ? `
      float gr=smoothstep(.45,.6,nB.r); vec3 slab=mix(vec3(.25,.25,.25),vec3(.34,.33,.31),nA.r);
      vec2 j=abs(fract(vW.xz/2.4)-.5); slab*=1.-.25*fNoise*smoothstep(.482,.5,max(j.x,j.y));
      vec3 park=mix(vec3(.07,.12,.03),vec3(.15,.18,.06),nC.r);
      diffuseColor.rgb=mix(slab,park,wm.a*fNoise); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075),road); float snowM=0.,rock=0.;
      ` : lake ? `
      float dust=smoothstep(.47,.62,nB.r*.6+nA.r*.5)*mix(1.,.12,road)*fNoise;
      float crack=(1.-smoothstep(0.,.012,abs(nB.r-.5)))+(1.-smoothstep(0.,.018,abs(texture2D(tNoise,vW.zx/29.).r-.46)))*.7;
      vec3 iceC=mix(vec3(.035,.085,.115),vec3(.10,.21,.26),nA.r)+crack*fNoise*.16;
      float snowM=clamp(dust+press*.35,0.,1.); diffuseColor.rgb=mix(iceC,snowA,snowM);
      ` : `
      float rut=texture2D(tNoise,vW.xz/vec2(17.,17.)).r;
      vec3 pack=mix(vec3(.70,.76,.85),vec3(.86,.89,.94),rut*fNoise+.3*(1.-fNoise));
      vec3 iceC=vec3(.30,.43,.54)+nA.r*.12*fNoise;
      float rock=wm.a*smoothstep(.42,.6,nA.r)*fNoise;
      diffuseColor.rgb=mix(snowA,pack,road*.85);
      diffuseColor.rgb=mix(diffuseColor.rgb,iceC,ice*.85);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.16,.17),rock);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.73,.84),press);
      float snowM=(1.-ice)*(1.-rock);
      `) + `
      diffuseColor.rgb*=mix(1.,wm.b,fAo);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=` + (water ? `mix(.5,.06,fRough);` : city ? `.9;` : mud ? `mix(.9,mix(mix(.97,.84,road),.05,ice),fRough);` : lake ? `mix(.5,mix(mix(.07,.2,nA.r),.95,snowM),fRough);` : `mix(.8,mix(mix(.96,.7,road),.13+.15*nA.r,ice),fRough);`))
      .replace('#include <normal_fragment_maps>', `
      { vec3 wn=inverseTransformDirection(normal,viewMatrix);
        vec2 g=${water ? 'rip*.22*fNoise;' : ''}${water ? 'vec2 gx=' : ''}((nA.gb-.502)*${city ? '.1' : mud ? 'mix(1.,.9,road)*(1.-ice)' : lake ? '.10*(snowM*3.+.12)' : 'mix(.75,.38,road)*(1.-ice*.85)'}+(nC.gb-.502)*${city ? '.15' : mud ? '.7*(1.-ice)' : lake ? '.25*snowM' : '.5*(1.-ice*.95)'})*fNoise;
        g-=tg*${water || city ? '0.' : lake ? '.5' : '2.6'};
        normal=normalize((viewMatrix*vec4(normalize(wn+vec3(g.x,0.,g.y)*fNormal),0.)).xyz); }`)
      .replace('#include <opaque_fragment>', `
      { vec3 Nw=inverseTransformDirection(normal,viewMatrix),V=normalize(cameraPosition-vW); float nl=dot(Nw,uSun);
        float wrap=clamp((nl+.7)/1.7,0.,1.)-clamp(nl,0.,1.), back=pow(clamp(dot(-V,uSun),0.,1.),3.);
        outgoingLight+=fSss*snowM*uSunCol*diffuseColor.rgb*(vec3(.30,.50,.95)*wrap*.16+vec3(1.,.55,.38)*back*.10);
        float gl=texture2D(tNoise,vW.xz*.83+V.xz*.11).a*texture2D(tNoise,vW.zx*.61-V.xz*.07).a;
        outgoingLight+=fSss*snowM*uSunCol*smoothstep(.93,1.,gl)*.9*(1.-smoothstep(6.,34.,length(cameraPosition-vW)));
        ` + (lake ? `
        vec4 mp=uMirrorM*vec4(vW,1.); vec2 muv=mp.xy/mp.w+${water ? 'rip*.05' : '(nA.gb-.502)*.035'}*fNormal;
        float fr=mix(${water ? '.1' : '.34'},1.,pow(1.-clamp(V.y,0.,1.),4.));
        outgoingLight=mix(outgoingLight,texture2D(tMirror,muv).rgb*.92,uMirrorOn*fr*(1.-snowM)*.92);` : '') + `
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => theme + (lake ? 'lake' : '');
  return mat;
}

// ---------- sky ----------
const SKY_FRAG = `
varying vec3 vD; uniform vec3 uSun,uSunCol,uZen,uHor,uGlow; uniform float uNight,uTime,uDisc; uniform sampler2D tNoise;
float cl(vec2 p){return texture2D(tNoise,p).r*.6+texture2D(tNoise,p*2.7+.3).r*.3+texture2D(tNoise,p*6.1).r*.14;}
void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); float sd=max(dot(d,uSun),0.);
 vec3 c=mix(uHor,uZen,1.-exp(-h*4.2)); c+=uGlow*(pow(sd,5.)*.28*(1.-h*.7)+pow(sd,48.)*.5);
 if(d.y>.01){ vec2 p=d.xz/(d.y+.16)*.11+uTime*.0006; float k=smoothstep(.50,.78,cl(p))*smoothstep(.02,.2,d.y);
  float lit=clamp(cl(p)-cl(p+uSun.xz*.02),-.1,.1)*5.+.55; c=mix(c,mix(uZen*1.3+uHor*.35,uHor*1.05+uGlow*(.22+.5*pow(sd,3.)),lit),k*.72*(1.-uNight*.75)); }
 if(uNight>.5&&d.y>0.){ vec2 q=d.xz/(d.y+.35); float st=texture2D(tNoise,q*1.15).a*texture2D(tNoise,q*.83+.37).a; c+=smoothstep(.955,1.,st)*vec3(.9,1.,1.2)*h*1.6;
  float a=d.x*2.2+sin(d.z*3.+uTime*.05)*.5; float b=sin(a*2.3+texture2D(tNoise,vec2(a*.06,uTime*.002)).r*7.);
  float cur=pow(max(0.,1.-abs(b)),5.)*smoothstep(.10,.28,d.y)*(1.-smoothstep(.35,.85,d.y)); cur*=.6+.6*texture2D(tNoise,vec2(a*.9,d.y*.03+uTime*.004)).r;
  c+=cur*mix(vec3(.08,.95,.48),vec3(.45,.2,.8),smoothstep(.25,.65,d.y))*.42; }
 c+=uDisc*uSunCol*smoothstep(.99955,.99985,sd)*mix(14.,3.,uNight);
 if(d.y<0.)c=mix(c,(uHor*.55+uZen*.3)*.9,smoothstep(0.,-.12,d.y));
 gl_FragColor=vec4(c,1.); }`;
function makeSky(disc) {
  return new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uDisc: { value: disc } }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY_FRAG }));
}

// ---------- pine painted to a canvas ----------
function leafTree(g, cx, r, kind) {
  if (kind === 'palm') {
    g.strokeStyle = '#6b5541'; g.lineWidth = 15; g.beginPath(); g.moveTo(cx - 10, 1024); g.quadraticCurveTo(cx + 22, 640, cx, 300); g.stroke(); g.strokeStyle = 'rgba(30,20,12,.5)'; g.lineWidth = 2; for (let y = 320; y < 1020; y += 13) { g.beginPath(); const q = (1024 - y) / 724, m = cx - 10 * (1 - q) * (1 - q) + 64 * 0.5 * q * (1 - q) * 1.2; g.moveTo(m - 6, y); g.lineTo(m + 6, y + 4); g.stroke(); }
    for (let f = 0; f < 17; f++) { const a = -Math.PI * (0.04 + f / 16 * 0.92) + (r() - 0.5) * 0.2, L = 200 + r() * 45, dr = 70 + 90 * Math.abs(Math.cos(a)) + r() * 50; for (let k = 0; k < 1; k += 0.022) { const x = cx + Math.cos(a) * L * k, y = 300 + Math.sin(a) * L * 0.85 * k + dr * k * k * 1.25, n = (1 - k * 0.75) * 46, q = 0.6 + r() * 0.6; g.strokeStyle = `rgb(${62 * q | 0},${98 * q | 0},${38 * q | 0})`; g.lineWidth = 4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 12 + s * n * 0.35, y + n * (0.55 + r() * 0.3)); g.stroke(); } } } return;
  }
  const birch = kind === 'birch'; g.strokeStyle = birch ? '#d8d3c8' : '#4a3a2c'; g.lineWidth = birch ? 15 : 24; g.beginPath(); g.moveTo(cx, 1024); g.lineTo(cx + 6, 300); g.stroke(); if (birch) { g.fillStyle = '#26211d'; for (let i = 0; i < 24; i++) g.fillRect(cx - 8 + r() * 8, 400 + r() * 600, 5 + r() * 7, 3 + r() * 4); }
  for (let b = 0; b < 15; b++) { g.lineWidth = 4; g.strokeStyle = birch ? '#8d857a' : '#43352a'; const y = 420 + r() * 300; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + (r() - 0.5) * 300, y - 120 - r() * 120); g.stroke(); }
  for (let i = 0; i < (birch ? 2600 : 4200); i++) { const a = r() * 6.283, R = Math.sqrt(r()), x = cx + Math.cos(a) * R * (birch ? 175 : 222), y = 370 + Math.sin(a) * R * (birch ? 330 : 290), l = 0.45 + 0.55 * clamp(1 - (y - 60) / 640, 0, 1) + (r() - 0.5) * 0.35; g.fillStyle = birch ? `rgb(${176 * l | 0},${128 * l | 0},${34 * l | 0})` : `rgb(${58 * l | 0},${92 * l | 0},${32 * l | 0})`; g.beginPath(); g.ellipse(x, y, 7 + r() * 8, 5 + r() * 6, r() * 3, 0, 7); g.fill(); }
}
function pineTexture(theme = 'snow') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.lineCap = 'round';
  for (let v = 0; v < 2; v++) {
    const r = rng(11 + v * 7), cx = 256 + v * 512, bare = theme !== 'snow';
    if (theme === 'city') { leafTree(g, cx, r, v ? 'leaf' : 'palm'); continue; } if (theme === 'mud' && v) { leafTree(g, cx, r, 'birch'); continue; } g.fillStyle = '#2a211c'; g.beginPath(); g.moveTo(cx - 12, 1024); g.lineTo(cx - 2, 60); g.lineTo(cx + 2, 60); g.lineTo(cx + 12, 1024); g.fill();
    for (let y = 985; y > 14; y -= 15 - (1000 - y) * 0.006) {
      const t = (1000 - y) / 990, w = (1 - Math.pow(t, 1.15)) * (v ? 185 : 222) * (0.72 + r() * 0.42) + 5;
      for (let side = -1; side <= 1; side += 2) for (let b = 0; b < 3; b++) {
        const L = w * (0.55 + r() * 0.5), y0 = y + r() * 12, dr = L * (0.20 + r() * 0.16);
        for (let k = 0; k <= 1; k += 7 / (L + 14)) {
          const px = cx + side * L * k, py = y0 + dr * k * k + 2, n = 9 + (1 - k) * 15, sh = 0.55 + 0.45 * k + r() * 0.2;
          g.strokeStyle = `rgb(${20 * sh | 0},${46 * sh | 0},${36 * sh | 0})`; g.lineWidth = 2.6;
          g.beginPath(); g.moveTo(px, py); g.lineTo(px + side * (4 + r() * 9), py + n * (0.6 + r() * 0.6)); g.stroke();
          if (bare) { if (r() < 0.45) { g.strokeStyle = `rgb(${52 * sh | 0},${78 * sh | 0},${34 * sh | 0})`; g.lineWidth = 2; g.beginPath(); g.moveTo(px - side * 5, py - 1); g.lineTo(px + side * 7, py + 4); g.stroke(); } } else if (r() < 0.62 - b * 0.1) { const q = 190 + r() * 60; g.strokeStyle = `rgb(${q * .93 | 0},${q * .97 | 0},${Math.min(255, q * 1.06) | 0})`; g.lineWidth = 2 + r() * 4.5; g.beginPath(); g.moveTo(px - side * 5, py - 1); g.lineTo(px + side * 7, py + 3); g.stroke(); }
        }
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function pineGeometry(v) {
  const P = [], N = [], T = [], I = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, c = Math.cos(a) * 0.25, s = Math.sin(a) * 0.25, b = P.length / 3;
    [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([x, y]) => { P.push(x * c, y, x * s); const n = new THREE.Vector3(x * c * 2.2, 0.75, x * s * 2.2).normalize(); N.push(n.x, n.y, n.z); T.push(v * 0.5 + (x + 1) * 0.25, y); });
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}

// Joins simple shapes into one mesh with a colour per shape: [geometry, position, colour, rotation?, scale?]
function mergeParts(parts) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const [g0, p, col, rot, sc] of parts) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...(sc || [1, 1, 1])))); c.set(col); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return o;
}
function paintCanvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// ---------- stage ----------
class Stage {
  constructor(index, assets) {
    this.index = index; this.def = STAGES[index]; this.theme = this.def.theme; this.fly = false; this.group = new THREE.Group(); this.lakeY = -2; this.assets = assets;
    this.buildTrack(); this.buildHeights(); this.buildMap(); this.buildScenery(); this.buildMeshes();
  }
  lakeAt(x, z) { const l = this.def.lake, dx = x - l.x, dz = z - l.z, a = Math.atan2(dz, dx); return 1 - Math.hypot(dx, dz) / (l.r * (1 + 0.13 * Math.sin(3 * a + 1) + 0.08 * Math.sin(5 * a))); }
  roadLevel() { return this.theme === 'city' ? 0 : this.theme === 'mud' ? this.lakeY - 0.28 : this.lakeY - 0.35; }
  base(x, z) {
    if (this.theme === 'city') { const k = this.lakeAt(x, z), e = sstep(310, 378, Math.max(Math.abs(x), Math.abs(z))) * 30; return k > -0.04 ? lerp(e, this.lakeY - 2.5, sstep(-0.04, 0.04, k)) : e; }
    const s = this.def.seed, A = this.def.amp; let h = (fbm(x / 130, z / 130, s, 4) - 0.42) * A * 2.1 + (fbm(x / 24, z / 24, s + 9, 3) - 0.45) * 2.6;
    h += sstep(285, 380, Math.max(Math.abs(x), Math.abs(z))) * 42;
    const k = this.lakeAt(x, z); h = lerp(h, this.lakeY + 1.1, sstep(-0.75, 0, k)); if (k > 0) h = lerp(h, this.lakeY - 2.6, sstep(0, 0.1, k)); return h;
  }
  buildTrack() {
    const curve = new THREE.CatmullRomCurve3(this.def.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
    curve.arcLengthDivisions = 1200; const len = curve.getLength(), M = this.M = Math.round(len / 2); this.len = len; this.ds = len / M;
    const off = this.def.startAt || 0.5 / this.def.pts.length, px = this.px = new Float32Array(M), pz = this.pz = new Float32Array(M), yaw = this.yaw = new Float32Array(M), k = this.k = new Float32Array(M), ph = this.ph = new Float32Array(M);
    for (let i = 0; i < M; i++) { const p = curve.getPointAt((i / M + off) % 1); px[i] = p.x; pz[i] = p.z; }
    for (let i = 0; i < M; i++) { const a = (i + 1) % M, b = (i + M - 1) % M; yaw[i] = Math.atan2(px[a] - px[b], pz[a] - pz[b]); }
    const raw = []; for (let i = 0; i < M; i++) { let d = yaw[(i + 2) % M] - yaw[(i + M - 2) % M]; d = Math.atan2(Math.sin(d), Math.cos(d)); raw.push(d / (4 * this.ds)); }
    for (let i = 0; i < M; i++) { let s = 0; for (let j = -4; j <= 4; j++) s += raw[(i + j + M) % M]; k[i] = s / 9; }
    let h = Array.from({ length: M }, (_, i) => this.lakeAt(px[i], pz[i]) > 0.03 ? this.roadLevel() : this.theme === 'city' ? 0 : this.base(px[i], pz[i]));
    for (let it = 0; it < 3; it++) { const n = new Array(M); let s = 0, w = 7; for (let j = -w; j <= w; j++) s += h[(j + M) % M]; for (let i = 0; i < M; i++) { n[i] = s / (2 * w + 1); s += h[(i + w + 1) % M] - h[(i - w + M) % M]; } h = n; }
    for (let i = 0; i < M; i++) ph[i] = this.lakeAt(px[i], pz[i]) > 0.12 ? this.roadLevel() : h[i];
    // speed the corners allow, for rivals, with a braking pass
    const v = this.vmax = new Float32Array(M); for (let i = 0; i < M; i++) { const ic = this.lakeAt(px[i], pz[i]) > 0 ? { snow: 0.62, mud: 0.7, city: 1.35 }[this.theme] : { snow: 1, mud: 0.95, city: 1.35 }[this.theme]; v[i] = Math.min(54, Math.sqrt(21 * ic / Math.max(0.004, Math.abs(k[i])))); }
    for (let p = 0; p < 2; p++) for (let i = M - 1; i >= 0; i--) { const n = v[(i + 1) % M]; v[i] = Math.min(v[i], Math.sqrt(n * n + 2 * 11 * this.ds)); }
    // pace notes
    this.notes = []; let i = 0; while (i < M) { if (Math.abs(k[i]) > 0.011) { const s = i, sg = Math.sign(k[i]); let mx = 0, ang = 0; while (i < M && k[i] * sg > 0.007) { mx = Math.max(mx, Math.abs(k[i])); ang += Math.abs(k[i]) * this.ds; i++; } if (ang > 0.3) this.notes.push({ at: s, end: i, left: sg > 0, grade: clamp(Math.round(1 / mx / 13), 1, 6), hair: ang > 2.1 && mx > 0.03 }); } i++; }
  }
  buildHeights() {
    const n = CELLS + 1, H = this.H = new Float32Array(n * n), D = this.D = new Float32Array(n * n).fill(999), NI = new Int32Array(n * n).fill(-1), R = 13;
    for (let m = 0; m < this.M; m++) { const ci = Math.round((this.px[m] + SIZE / 2) / CELL), cj = Math.round((this.pz[m] + SIZE / 2) / CELL);
      for (let j = Math.max(0, cj - R); j <= Math.min(CELLS, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(CELLS, ci + R); i++) { const d = Math.hypot(i * CELL - SIZE / 2 - this.px[m], j * CELL - SIZE / 2 - this.pz[m]), q = j * n + i; if (d < D[q]) { D[q] = d; NI[q] = m; } } }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2; let h = this.base(x, z); const d = D[q];
      if (NI[q] >= 0) { const ct = this.theme === 'city', w = ct ? sstep(HALF_ROAD + 4, HALF_ROAD + 7, d) : sstep(HALF_ROAD + 1.5, 31, d); h = lerp(this.ph[NI[q]], h, w); const k = this.lakeAt(x, z); h += (sstep(HALF_ROAD - 0.5, HALF_ROAD + 3, d) - 0.55 * sstep(HALF_ROAD + 3, HALF_ROAD + 10, d)) * (ct ? 0 : this.theme === 'mud' ? 0.45 : 0.95) * (1 - sstep(-0.12, 0, k)); }
      H[q] = h;
    }
  }
  sample(A, x, z) {
    const gx = clamp((x + SIZE / 2) / CELL, 0, CELLS - 0.001), gz = clamp((z + SIZE / 2) / CELL, 0, CELLS - 0.001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, n = CELLS + 1, q = j * n + i;
    const a = A[q], c = A[q + 1], b = A[q + n], d = A[q + n + 1];
    return fx + fz < 1 ? a + (c - a) * fx + (b - a) * fz : d + (b - d) * (1 - fx) + (c - d) * (1 - fz);
  }
  ground(x, z) { const h = this.sample(this.H, x, z); if (this.theme === 'city') return h < -0.6 ? Math.max(h, this.lakeY) : h + (this.sample(this.D, x, z) > HALF_ROAD + 0.35 ? 0.14 : 0.03); return this.theme === 'mud' ? Math.max(h, this.lakeY - 1.4) : Math.max(h, this.lakeY); }
  // grip (1 = packed snow), drag and what the tyres throw up
  surface(x, z) {
    const d = this.sample(this.D, x, z), h = this.sample(this.H, x, z), wet = h < this.lakeY;
    if (this.theme === 'city') return d < HALF_ROAD + 0.4 ? { mu: 1.38, drag: 0, kind: 'tar', print: 0 } : { mu: 1.25, drag: 0.05, kind: 'tar', print: 0 };
    if (this.theme === 'mud') { if (wet) return { mu: 0.7, drag: d < HALF_ROAD + 3 ? 0.16 : 0.9, kind: 'water', print: 0 }; const p = this.iceAt(x, z); return d < HALF_ROAD + 0.6 ? { mu: 0.95 - 0.3 * p, drag: 0.03 + 0.1 * p, kind: p > 0.5 ? 'water' : 'mud', print: 1 - p } : { mu: 0.72, drag: 0.34, kind: 'mud', print: 0.7 }; }
    if (wet) return { mu: 0.5, drag: 0, kind: 'ice', print: 0.25 }; const i = this.iceAt(x, z); return d < HALF_ROAD + 0.6 ? { mu: 1 - 0.42 * i, drag: 0, kind: i > 0.5 ? 'ice' : 'snow', print: 1 - i * 0.8 } : { mu: 0.78, drag: 0.36, kind: 'snow', print: 1 };
  }
  onLake(x, z) { return this.sample(this.H, x, z) < this.lakeY; }
  buildMap() {
    const n = this.mapN = 1024, d = this.map = new Uint8Array(n * n * 4), s = this.def.seed;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n * SIZE - SIZE / 2, z = (j + 0.5) / n * SIZE - SIZE / 2, q = (j * n + i) * 4, dist = this.sample(this.D, x, z);
      const edge = dist < 20 ? (vnoise(x / 3, z / 3, 3) - 0.5) * 1.6 : 0, road = dist < 20 ? 1 - sstep(HALF_ROAD - 1.4, HALF_ROAD + 0.5, dist + edge) : 0;
      d[q] = road * 255; d[q + 1] = road > 0 ? road * sstep(0.60, 0.68, vnoise(x / 19, z / 19, s + 40) * 0.8 + vnoise(x / 5, z / 5, s + 41) * 0.2) * 255 : 0; d[q + 2] = 255;
      const e = 2.6, sl = dist > HALF_ROAD + 6 ? Math.hypot(this.sample(this.H, x + e, z) - this.sample(this.H, x - e, z), this.sample(this.H, x, z + e) - this.sample(this.H, x, z - e)) / (2 * e) : 0; d[q + 3] = this.theme === 'city' ? sstep(0.5, 0.56, vnoise(x / 60, z / 60, s)) * sstep(HALF_ROAD + 5, HALF_ROAD + 6, dist) * 255 : sstep(0.42, 0.75, sl) * 255; if (this.theme === 'city') d[q + 1] = 0;
    }
  }
  iceAt(x, z) { const n = this.mapN, i = clamp((x / SIZE + 0.5) * n | 0, 0, n - 1), j = clamp((z / SIZE + 0.5) * n | 0, 0, n - 1); return this.map[(j * n + i) * 4 + 1] / 255; }
  stampAO(x, z, r, s) { const n = this.mapN, px = n / SIZE, ci = (x / SIZE + 0.5) * n, cj = (z / SIZE + 0.5) * n, R = Math.ceil(r * px); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = Math.round(ci) + i, b = Math.round(cj) + j; if (a < 0 || b < 0 || a >= n || b >= n) continue; const f = 1 - Math.hypot(a + 0.5 - ci, b + 0.5 - cj) / (r * px); if (f > 0) { const q = (b * n + a) * 4 + 2; this.map[q] *= 1 - s * f * f * (3 - 2 * f); } } }
  buildScenery() {
    const r = rng(this.def.seed * 77), trees = this.trees = [], rocks = this.rocks = []; this.hash = new Map();
    this.boxes = []; this.lamps = []; if (this.theme === 'city') return this.cityScenery(r);
    const put = (x, z, rad) => { const k = (Math.floor(x / 8) + 200) * 1000 + Math.floor(z / 8) + 200; (this.hash.get(k) || this.hash.set(k, []).get(k)).push([x, z, rad]); };
    const ok = (x, z, m) => Math.abs(x) < 372 && Math.abs(z) < 372 && this.sample(this.D, x, z) > HALF_ROAD + m && this.lakeAt(x, z) < -0.05;
    for (let t = 0; t < 9000 && trees.length < 2300; t++) {
      let x, z; if (r() < 0.55) { const i = r() * this.M | 0, a = this.yaw[i], o = (HALF_ROAD + 4.5 + Math.pow(r(), 1.5) * 42) * (r() < 0.5 ? 1 : -1); x = this.px[i] + Math.cos(a) * o; z = this.pz[i] - Math.sin(a) * o; } else { x = (r() - 0.5) * 750; z = (r() - 0.5) * 750; }
      if (!ok(x, z, 4.2) || vnoise(x / 42, z / 42, this.def.seed + 60) < 0.34) continue;
      const h = 8 + r() * 10 + (r() < 0.15 ? 5 : 0); trees.push([x, z, h, r() * 6.28, r() < 0.5 ? 0 : 1, 0.82 + r() * 0.3]); put(x, z, 0.55); this.stampAO(x, z, h * 0.27, 0.55);
    }
    for (let t = 0; t < 1500 && rocks.length < 230; t++) { const i = r() * this.M | 0, a = this.yaw[i], o = (HALF_ROAD + 3 + r() * 30) * (r() < 0.5 ? 1 : -1), x = this.px[i] + Math.cos(a) * o, z = this.pz[i] - Math.sin(a) * o; if (!ok(x, z, 2.6)) continue; const s = 0.5 + r() * r() * 2; rocks.push([x, z, s, r() * 6.28]); if (s > 0.8) put(x, z, s * 0.95); this.stampAO(x, z, s * 1.9, 0.5); }
  }
  hits(x, z, rad) { const a = Math.floor(x / 8), b = Math.floor(z / 8); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = this.hash.get((i + 200) * 1000 + j + 200); if (l) for (const o of l) { if (o.w) { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.a), s = Math.sin(o.a), u = dx * c - dz * s, v = dx * s + dz * c, pu = o.w / 2 + rad - Math.abs(u), pv = o.d / 2 + rad - Math.abs(v); if (pu > 0 && pv > 0) { if (pu < pv) { const g = Math.sign(u) || 1; return [g * c, -g * s, pu]; } const g = Math.sign(v) || 1; return [g * s, g * c, pv]; } continue; } const d = Math.hypot(x - o[0], z - o[1]); if (d < rad + o[2]) return [(x - o[0]) / (d || 1), (z - o[1]) / (d || 1), rad + o[2] - d]; } } return null; }
  buildMeshes() {
    const A = this.assets, G = this.group, n = CELLS + 1, T = A.theme(this.theme), city = this.theme === 'city';
    const wt = this.worldTex = new THREE.DataTexture(this.map, this.mapN, this.mapN); wt.magFilter = THREE.LinearFilter; wt.minFilter = THREE.LinearMipmapLinearFilter; wt.generateMipmaps = true; wt.needsUpdate = true; U.tWorld.value = wt;
    const C = 36, idx = []; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i, c = a + 1, b = a + C + 1, d = b + 1; idx.push(a, b, c, c, b, d); } const ib = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    for (let cj = 0; cj < CELLS / C; cj++) for (let ci = 0; ci < CELLS / C; ci++) {
      const P = new Float32Array((C + 1) * (C + 1) * 3), N = new Float32Array(P.length); let o = 0;
      for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++, o += 3) { const I = ci * C + i, J = cj * C + j, q = J * n + I, h = this.H; P[o] = I * CELL - SIZE / 2; P[o + 1] = h[q]; P[o + 2] = J * CELL - SIZE / 2;
        const gx = (h[I < CELLS ? q + 1 : q] - h[I ? q - 1 : q]) / (2 * CELL), gz = (h[J < CELLS ? q + n : q] - h[J ? q - n : q]) / (2 * CELL), l = 1 / Math.hypot(gx, 1, gz); N[o] = -gx * l; N[o + 1] = l; N[o + 2] = -gz * l; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(ib); const m = new THREE.Mesh(g, T.ground); m.receiveShadow = true; G.add(m);
    }
    const L = this.def.lake; this.lake = new THREE.Mesh(new THREE.CircleGeometry(L.r * 1.3, 64).rotateX(-Math.PI / 2), T.water); this.lake.position.set(L.x, this.lakeY, L.z); this.lake.receiveShadow = true; G.add(this.lake);
    // instanced scenery in blocks, so the camera can cull it
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const inst = (list, geo, mat, block, place, shadow = true) => { const b = new Map(); for (const t of list) { const k = Math.floor((t[0] + 400) / block) * 100 + Math.floor((t[1] + 400) / block); (b.get(k) || b.set(k, []).get(k)).push(t); } for (const l of b.values()) { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((t, i) => place(m, t, i)); m.castShadow = shadow; m.receiveShadow = false; m.computeBoundingSphere(); G.add(m); } };
    for (let v = 0; v < 2; v++) inst(this.trees.filter(t => t[4] === v), A.pines[v], T.treeMat, 95, (m, t, i) => { M4.compose(new THREE.Vector3(t[0], this.sample(this.H, t[0], t[1]) - 0.35, t[1]), Q.setFromAxisAngle(Y, t[3]), new THREE.Vector3(t[2], t[2], t[2])); m.setMatrixAt(i, M4); m.setColorAt(i, col.setScalar(t[5])); });
    inst(this.rocks, A.rock, T.rockMat, 190, (m, t, i) => { M4.compose(new THREE.Vector3(t[0], this.sample(this.H, t[0], t[1]) + t[2] * 0.12, t[1]), Q.setFromAxisAngle(Y, t[3]), new THREE.Vector3(t[2] * 1.25, t[2] * 0.85, t[2])); m.setMatrixAt(i, M4); });
    const poles = []; if (city) this.cityMeshes(inst); else for (let i = 0; i < this.M; i += 11) for (const s of [-1, 1]) { const a = this.yaw[i]; poles.push([this.px[i] + Math.cos(a) * s * (HALF_ROAD + 1.3), this.pz[i] - Math.sin(a) * s * (HALF_ROAD + 1.3)]); }
    inst(poles, A.pole, A.poleMat, 190, (m, t, i) => { M4.makeTranslation(t[0], this.ground(t[0], t[1]), t[1]); m.setMatrixAt(i, M4); });
    // arrow boards outside the tight corners
    for (const c of this.notes) if (c.grade <= (city ? 1 : 3)) { const i = Math.round((c.at + c.end) / 2) % this.M, a = this.yaw[i], s = c.left ? -1 : 1; for (let b = -1; b <= 1; b++) { const q = (i + b * 4 + this.M) % this.M, o = s * (HALF_ROAD + 2.4), x = this.px[q] - Math.cos(this.yaw[q]) * o, z = this.pz[q] + Math.sin(this.yaw[q]) * o, m = new THREE.Mesh(A.board, A.boardMat[c.left ? 0 : 1]); m.position.set(x, this.ground(x, z) + 1.05, z); m.rotation.y = this.yaw[(q + this.M - 6) % this.M] + Math.PI; m.castShadow = true; G.add(m); } }
    // start gate
    const gate = new THREE.Group(), y0 = this.ground(this.px[0], this.pz[0]); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.2, 0.7), A.gateMat); p.position.set(s * (HALF_ROAD + 1.6), 3.1, 0); p.castShadow = true; gate.add(p); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(HALF_ROAD * 2 + 3.9, 1.5, 0.5), [A.gateMat, A.gateMat, A.gateMat, A.gateMat, A.bannerMat, A.bannerMat]); bar.position.y = 6.1; bar.castShadow = true; gate.add(bar); gate.position.set(this.px[0], y0, this.pz[0]); gate.rotation.y = this.yaw[0]; G.add(gate);
    // cabins with lit windows
    const r = rng(this.def.seed * 5 + 1); let made = city ? 9 : 0; for (let t = 0; t < 300 && made < 5; t++) { const i = r() * this.M | 0, a = this.yaw[i], s = r() < 0.5 ? 1 : -1, o = s * (HALF_ROAD + 15), x = this.px[i] + Math.cos(a) * o, z = this.pz[i] - Math.sin(a) * o; if (this.sample(this.D, x, z) < HALF_ROAD + 12 || this.lakeAt(x, z) > -0.1 || this.hits(x, z, 5)) continue; const c = A.cabin.clone(); c.position.set(x, this.sample(this.H, x, z) - 0.3, z); c.rotation.y = a + (s > 0 ? -Math.PI / 2 : Math.PI / 2); G.add(c); for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) { const k = (Math.floor((x + u * 2) / 8) + 200) * 1000 + Math.floor((z + w * 2) / 8) + 200; (this.hash.get(k) || this.hash.set(k, []).get(k)).push([x + u * 2, z + w * 2, 1.6]); } made++; }
    // mountains
    const MA = 180, MR = 16, P = [], I = []; for (let j = 0; j <= MR; j++) for (let i = 0; i <= MA; i++) { const a = i / MA * Math.PI * 2, t = j / MR, rr = 400 + t * 1500, x = Math.cos(a) * rr, z = Math.sin(a) * rr, rd = 1 - Math.abs(2 * fbm(x / 420 + 20, z / 420 + 20, this.def.seed, 5) - 0.95); P.push(x, 12 + sstep(0, 0.55, t) * (Math.pow(rd, 2.2) * 440 + 40) + fbm(x / 70, z / 70, 4, 3) * 50 * t, z); if (i < MA && j < MR) { const q = j * (MA + 1) + i; I.push(q, q + 1, q + MA + 1, q + 1, q + MA + 2, q + MA + 1); } }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); mg.setIndex(I); mg.computeVertexNormals(); G.add(new THREE.Mesh(mg, A.mountMat));
  }
  // ---------- city ----------
  cityScenery(r) {
    const add = (o) => { const R = Math.hypot(o.w, o.d) / 2 + 2, a0 = Math.floor((o.x - R) / 8), a1 = Math.floor((o.x + R) / 8), b0 = Math.floor((o.z - R) / 8), b1 = Math.floor((o.z + R) / 8); for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) { const k = (i + 200) * 1000 + j + 200; (this.hash.get(k) || this.hash.set(k, []).get(k)).push(o); } this.boxes.push(o); };
    const clear = (x, z, w, d, a, m) => { const c = Math.cos(a), s = Math.sin(a); for (let u = -1; u <= 1; u += 0.5) for (let v = -1; v <= 1; v += 0.5) { const px = x + c * u * w / 2 + s * v * d / 2, pz = z - s * u * w / 2 + c * v * d / 2; if (Math.abs(px) > 372 || Math.abs(pz) > 372 || this.sample(this.D, px, pz) < HALF_ROAD + m || this.lakeAt(px, pz) > -0.06) return false; } const R = Math.hypot(w, d) / 2; for (const b of this.boxes) if (Math.hypot(b.x - x, b.z - z) < (R + Math.hypot(b.w, b.d) / 2) * 0.80) return false; return true; };
    const tall = (x, z) => { const t = vnoise(x / 110 + 5, z / 110 + 5, this.def.seed); return 9 + Math.pow(t, 2) * 75 * (this.def.corners ? 1 : 0.45) + r() * 9; };
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < this.M; i += 2) for (const s of [-1, 1]) { const a = this.yaw[i], w = 12 + r() * 14, d = 11 + r() * 9, o = s * (HALF_ROAD + 5.6 + d / 2), x = this.px[i] + Math.cos(a) * o, z = this.pz[i] - Math.sin(a) * o; if (r() < 0.9 && clear(x, z, d, w, a, 5.2)) add({ x, z, w: d, d: w, a, h: tall(x, z), c: r() }); }
    for (let t = 0; t < 1400 && this.boxes.length < 420; t++) { const x = (r() - 0.5) * 730, z = (r() - 0.5) * 730, w = 14 + r() * 14, d = 14 + r() * 14; if (this.sample(this.map3 || this.D, x, z) > HALF_ROAD + 22 && clear(x, z, w, d, 0, 18)) add({ x, z, w, d, a: 0, h: tall(x, z) * 1.25, c: r() }); }
    for (let i = 0; i < this.M; i++) for (const s of [-1, 1]) { const a = this.yaw[i], at = o => [this.px[i] + Math.cos(a) * s * o, this.pz[i] - Math.sin(a) * s * o], p = at(HALF_ROAD + 2.1), wet = this.lakeAt(p[0], p[1]) > -0.1, free = m => this.sample(this.D, m[0], m[1]) > HALF_ROAD + 0.9;
      if (i % 12 === (s > 0 ? 0 : 6) && !wet && free(p)) { const v = this.def.corners ? (r() < 0.5 ? 0 : 1) : 0; this.trees.push([p[0], p[1], v ? 7 + r() * 2 : 9 + r() * 4, r() * 6, v, 0.9 + r() * 0.2]); this.point(p[0], p[1], 0.3); this.stampAO(p[0], p[1], 2, 0.4); }
      if (i % 17 === (s > 0 ? 3 : 11)) { const q = at(HALF_ROAD + 1.2); if (free(q)) { this.lamps.push([q[0], q[1], a + (s > 0 ? Math.PI : 0)]); this.point(q[0], q[1], 0.2); } } }
    for (const b of this.boxes) this.stampAO(b.x, b.z, Math.max(b.w, b.d) * 0.85, 0.5);
  }
  point(x, z, rad) { const k = (Math.floor(x / 8) + 200) * 1000 + Math.floor(z / 8) + 200; (this.hash.get(k) || this.hash.set(k, []).get(k)).push([x, z, rad]); }
  cityMeshes(inst) {
    const A = this.assets, G = this.group, M = this.M, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const ribbon = (pts, mat, rep) => { const P = [], N = [], T = [], I = [], w = pts.length; for (let i = 0; i <= M; i++) { const m = i % M, c = Math.cos(this.yaw[m]), s = Math.sin(this.yaw[m]); pts.forEach((p, j) => { P.push(this.px[m] + c * p[0], p[1], this.pz[m] - s * p[0]); N.push(0, 1, 0); T.push(p[2], i * this.ds / rep); if (i < M && j < w - 1) { const q = i * w + j; I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } }); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); const o = new THREE.Mesh(g, mat); o.receiveShadow = true; G.add(o); };
    const H = HALF_ROAD; ribbon([[-H - 0.05, 0.03, 0], [H + 0.05, 0.03, 1]], A.tar, 12); for (const s of [-1, 1]) { const e = [[H, 0.02, 0], [H + 0.02, 0.15, 0.03], [H + 0.3, 0.15, 0.09], [H + 3.9, 0.15, 1]].map(p => [p[0] * s, p[1], p[2]]); ribbon(s > 0 ? e : e.reverse(), A.pave, 3.8); }
    inst(this.boxes.map(b => [b.x, b.z, b]), A.cube, A.facade, 190, (m, t, i) => { const b = t[2]; M4.compose(new THREE.Vector3(b.x, 0, b.z), Q.setFromAxisAngle(Y, b.a), new THREE.Vector3(b.w, b.h, b.d)); m.setMatrixAt(i, M4); m.setColorAt(i, col.setHSL([0.07, 0.1, 0.04, 0.58, 0.02][b.c * 5 | 0], 0.12 + 0.25 * ((b.c * 37) % 1), 0.30 + 0.38 * ((b.c * 91) % 1))); });
    inst(this.lamps, A.lamp, A.lampMat, 190, (m, t, i) => { M4.compose(new THREE.Vector3(t[0], 0.1, t[1]), Q.setFromAxisAngle(Y, t[2]), new THREE.Vector3(1, 1, 1)); m.setMatrixAt(i, M4); });
    inst(this.lamps, A.pool, A.poolMat, 190, (m, t, i) => { M4.makeTranslation(t[0] + Math.cos(t[2]) * 2.6, 0.2, t[1] - Math.sin(t[2]) * 2.6); m.setMatrixAt(i, M4); }, false);
    const rail = []; for (let i = 0; i < M; i++) for (const s of [-1, 1]) { const a = this.yaw[i], o = s * (H + 3.7), x = this.px[i] + Math.cos(a) * o, z = this.pz[i] - Math.sin(a) * o; if (this.lakeAt(x, z) > -0.07 && this.sample(this.D, x, z) > H + 2.8) { rail.push([x, z, a]); this.point(x, z, 0.5); } }
    inst(rail, A.rail, A.railMat, 190, (m, t, i) => { M4.compose(new THREE.Vector3(t[0], 0.1, t[1]), Q.setFromAxisAngle(Y, t[2]), new THREE.Vector3(1, 1, this.ds / 2 * 1.06)); m.setMatrixAt(i, M4); });
  }
  dispose() { const keep = new Set(this.assets.shared); this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); }); this.worldTex.dispose(); this.group.removeFromParent(); }
}

function makeAssets() {
  U.tNoise.value = makeNoiseTexture(); const A = {};
  A.pines = [pineGeometry(0), pineGeometry(1)]; const themes = {};
  A.treeMat = theme => { const m = new THREE.MeshStandardMaterial({ map: pineTexture(theme), alphaTest: 0.38, side: THREE.DoubleSide, roughness: 1 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal=normalize(vNormal);'); }; return m; };
  A.theme = t => themes[t] || (themes[t] = { ground: patchSnow(new THREE.MeshStandardMaterial(), false, t), water: patchSnow(new THREE.MeshStandardMaterial(), true, t), treeMat: A.treeMat(t), rockMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: t === 'snow' ? 0xffffff : 0x8d8878 }) });
  A.themes = themes;
  const rg = new THREE.IcosahedronGeometry(1, 2), p = rg.attributes.position, cols = []; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 0.72 + 0.5 * vnoise(v.x * 1.6 + 9, v.y * 1.6 + v.z * 1.9 + 9, 2); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } rg.computeVertexNormals();
  const nn = rg.attributes.normal; for (let i = 0; i < p.count; i++) { const s = sstep(0.35, 0.6, nn.getY(i)); cols.push(lerp(0.14, 0.88, s), lerp(0.14, 0.91, s), lerp(0.16, 0.96, s)); } rg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); A.rock = rg;
  A.pole = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6).translate(0, 0.75, 0); A.poleMat = new THREE.MeshStandardMaterial({ map: paintCanvas(8, 64, (g) => { g.fillStyle = '#ff4d14'; g.fillRect(0, 0, 8, 64); g.fillStyle = '#fff'; g.fillRect(0, 6, 8, 12); g.fillStyle = '#16181b'; g.fillRect(0, 18, 8, 6); }), roughness: 0.6, emissive: 0xff4d14, emissiveIntensity: 0.12 });
  A.board = new THREE.BoxGeometry(1.9, 0.95, 0.08); A.boardMat = [1, -1].map(d => new THREE.MeshStandardMaterial({ roughness: 0.6, map: paintCanvas(256, 128, (g) => { g.fillStyle = '#ff4d14'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#fff'; g.lineWidth = 22; for (let i = 0; i < 3; i++) { const x = 128 + (i - 1) * 74; g.beginPath(); g.moveTo(x + d * 20, 18); g.lineTo(x - d * 20, 64); g.lineTo(x + d * 20, 110); g.stroke(); } }) }));
  A.gateMat = new THREE.MeshStandardMaterial({ color: 0xff4d14, roughness: 0.55 });
  A.bannerMat = new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.15, map: paintCanvas(1024, 96, (g) => { g.fillStyle = '#ff4d14'; g.fillRect(0, 0, 1024, 96); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 24, j * 24, 24, 24); g.fillRect(1024 - 192 + i * 24, j * 24, 24, 24); } g.fillStyle = '#fff'; g.font = '800 74px "Barlow Condensed",Arial Narrow,sans-serif'; g.textAlign = 'center'; g.fillText('VINTERRALLY', 512, 74); }) });
  A.bannerMat.emissiveMap = A.bannerMat.map;
  const cab = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x6d1f18, roughness: 0.9 }), sn = new THREE.MeshStandardMaterial({ color: 0xe6ecf5, roughness: 0.95 }), win = new THREE.MeshStandardMaterial({ color: 0x221100, emissive: 0xffa84a, emissiveIntensity: 2.2 }), trim = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.9 });
  const add = (g, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = true; cab.add(o); return g; }; const cg = [];
  cg.push(add(new THREE.BoxGeometry(5.4, 3, 6.4), wood, 0, 1.5, 0), add(new THREE.CylinderGeometry(0.01, 3.05, 1.7, 4, 1).rotateY(Math.PI / 4).scale(1.25, 1, 1.48), wood, 0, 3.8, 0)); for (const s of [-1, 1]) cg.push(add(new THREE.BoxGeometry(3.9, 0.38, 7.3), sn, s * 1.55, 3.95, 0, -s * 0.56)); cg.push(add(new THREE.BoxGeometry(0.6, 1.6, 0.6), trim, 1.2, 5, -1.4));
  for (const z of [-1.6, 1.6]) { cg.push(add(new THREE.BoxGeometry(0.1, 1.25, 1.35), trim, 2.72, 1.7, z), add(new THREE.BoxGeometry(0.14, 0.95, 1.05), win, 2.72, 1.7, z), add(new THREE.BoxGeometry(0.1, 1.25, 1.35), trim, -2.72, 1.7, z), add(new THREE.BoxGeometry(0.14, 0.95, 1.05), win, -2.72, 1.7, z)); } A.cabin = cab;
  A.mountMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vP,vN;uniform vec3 uSun,uSunCol,uZen,uHor,uGlow;uniform vec3 uRockC,uTopC;uniform sampler2D tNoise;
    void main(){vec3 n=normalize(vN);if(n.y<0.)n=-n;vec4 a=texture2D(tNoise,vP.xz/310.),b=texture2D(tNoise,vec2(vP.x+vP.z,vP.y*1.6)/170.);n=normalize(n+vec3(a.g-.5,0.,a.b-.5)*.9+vec3(b.g-.5,0.,b.b-.5)*.7);
    float sn=smoothstep(.38,.62,n.y+(b.r-.5)*.5);vec3 al=mix(uRockC,uTopC,sn);
    vec3 c=al*(uSunCol*max(dot(n,uSun),0.)*.95+(uZen*.9+uHor*.45));float hz=clamp(length(vP.xz)/2300.+.16-vP.y*.00045,0.,.86);
    gl_FragColor=vec4(mix(c,uHor+uGlow*.06,hz),1.);}` });
  // city kit
  A.tar = new THREE.MeshStandardMaterial({ roughness: 0.82, map: paintCanvas(1024, 1024, (g, w, h) => { g.fillStyle = '#5a5b5d'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 52000; i++) { const q = 66 + r() * 54 | 0; g.fillStyle = `rgba(${q},${q},${q + 2},.55)`; g.fillRect(r() * w, r() * h, 2, 2); } for (const x of [0.17, 0.33, 0.67, 0.83]) { const q = g.createLinearGradient((x - 0.05) * w, 0, (x + 0.05) * w, 0); q.addColorStop(0, 'rgba(15,15,16,0)'); q.addColorStop(0.5, 'rgba(15,15,16,.38)'); q.addColorStop(1, 'rgba(15,15,16,0)'); g.fillStyle = q; g.fillRect((x - 0.05) * w, 0, 0.1 * w, h); } g.fillStyle = '#e6e4dc'; g.fillRect(0.035 * w, 0, 0.011 * w, h); g.fillRect(0.954 * w, 0, 0.011 * w, h); g.fillStyle = '#e8b32a'; g.fillRect(0.487 * w, 0, 0.009 * w, h); g.fillRect(0.504 * w, 0, 0.009 * w, h); g.fillStyle = '#e6e4dc'; g.fillRect(0.262 * w, 0, 0.008 * w, h * 0.34); g.fillRect(0.732 * w, 0, 0.008 * w, h * 0.34); }) });
  A.pave = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, map: paintCanvas(256, 256, (g) => { const r = rng(8); g.fillStyle = '#9a968e'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const q = 140 + r() * 22 | 0; g.fillStyle = `rgb(${q},${q - 3},${q - 9})`; g.fillRect(24 + i * 58 + 1, j * 64 + 1, 56, 62); } g.fillStyle = '#bcb9b2'; g.fillRect(0, 0, 22, 256); }) });
  for (const m of [A.tar.map, A.pave.map]) { m.wrapS = m.wrapT = THREE.RepeatWrapping; m.anisotropy = 8; }
  A.cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  A.facade = new THREE.MeshStandardMaterial({ roughness: 0.85 }); A.uLit = { value: 0 };
  A.facade.onBeforeCompile = s => { s.uniforms.uLit = A.uLit; s.uniforms.tNoise = U.tNoise;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB,vBn;varying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vB=position*sc;vBn=normal;vS=fract(instanceMatrix[3].x*.173+instanceMatrix[3].z*.317);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB,vBn;varying float vS;uniform float uLit;uniform sampler2D tNoise;float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}')
      .replace('#include <map_fragment>', `float wall=step(abs(vBn.y),.5),u=abs(vBn.x)>.5?vB.z:vB.x; vec2 gs=vec2(2.5+floor(vS*3.)*.5,3.3),c=vec2(u+60.,vB.y-.2)/gs,f=fract(c),id=floor(c); float shop=step(vB.y,3.5);
        float px=fwidth(c.x)*1.2+.005,py=fwidth(c.y)*1.2+.005; vec2 b0=mix(vec2(.2,.24),vec2(.05,.12),max(shop,step(.72,vS))),b1=mix(vec2(.8,.84),vec2(.95,.82),max(shop,step(.72,vS)));
        float wn=wall*smoothstep(b0.x-px,b0.x+px,f.x)*(1.-smoothstep(b1.x-px,b1.x+px,f.x))*smoothstep(b0.y-py,b0.y+py,f.y)*(1.-smoothstep(b1.y-py,b1.y+py,f.y));
        float rn=h21(id+floor(vS*97.)); float lit=step(1.-(.42+shop*.45),rn)*uLit; float dirt=texture2D(tNoise,vec2(u,vB.y)/19.).r;
        diffuseColor.rgb*=mix(.72,1.12,dirt)*mix(1.,.55,smoothstep(3.,0.,vB.y)*wall*.6); diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(.45),vec3(1.),wall),vec3(.025,.035,.045),wn);
        vec3 glow=wn*lit*mix(mix(vec3(1.,.62,.28),vec3(.72,.86,1.),step(.8,fract(rn*17.))),.5+.5*cos(6.28*(vec3(.0,.33,.67)+fract(rn*5.))),shop*.55)*mix(1.25,.5+.9*step(.18,fract(f.x*3.))*(.25+.75*smoothstep(.1,.75,texture2D(tNoise,vec2(u,vB.y)/2.3).r)),shop);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.88,.1,wn);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;'); };
  A.lamp = mergeParts([[new THREE.CylinderGeometry(0.06, 0.1, 7, 6), [0, 3.5, 0], 0x2a2d30], [new THREE.BoxGeometry(2.6, 0.1, 0.1), [1.25, 6.95, 0], 0x2a2d30], [new THREE.BoxGeometry(0.9, 0.12, 0.34), [2.5, 6.9, 0], 0xfff0d0]]);
  A.lampMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }); A.lampMat.onBeforeCompile = s => { s.uniforms.uLit = A.uLit; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=step(.6,vColor.r)*uLit*vec3(7.,4.6,2.4);'); };
  A.pool = new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2);
  A.poolMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLit: A.uLit }, vertexShader: 'varying vec2 vU;void main(){vU=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float uLit;void main(){float d=max(0.,1.-length(vU)*2.);gl_FragColor=vec4(vec3(1.,.62,.3)*d*d*uLit*.16,1.);}' });
  A.rail = mergeParts([[new THREE.BoxGeometry(0.14, 0.34, 2), [0, 0.72, 0], 0xb9bec4], [new THREE.BoxGeometry(0.12, 0.8, 0.12), [0, 0.4, 0], 0x6c7278]]); A.railMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6 });
  A.shared = [...A.pines, A.cube, A.lamp, A.pool, A.rail, A.rock, A.pole, A.board, ...cg]; return A;
}
