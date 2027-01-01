// THE DRIVING WORLDS: roads, hills, lakes, trees, rocks, the city and the sky.
// Everything is made by code, not by 3D model files.
//
// How positions work: everything is in metres. x and z are the flat map, y is height. The middle of the map is x = 0, z = 0.
// The road is a closed loop of points about 2 metres apart. These short names are used in many files:
//   M  = how many points the loop has        px, pz = position of each point
//   ds = metres between two points           yaw    = the direction the road points there
//   k  = how sharply the road bends there    ph     = height of the road there
//   H  = ground heights on a grid            D      = distance from each grid square to the road
// Flying worlds use the same names, so the rest of the game can treat both kinds alike.
'use strict';

// SIZE OF THE DRIVING MAP: 760 x 760 metres, so x and z go from -380 to 380.
// You are put back on the road at 368 metres from the middle (see moveCar in physics.js).
const MAP_SIZE = 760;
// The ground is a grid of 288 x 288 squares. Each corner of a square has its own height.
const MAP_CELLS = 288;
const CELL_SIZE = MAP_SIZE / MAP_CELLS;
// The road is 12 metres wide: 6 metres on each side of the middle.
const HALF_ROAD = 6;
// Tyre marks are remembered in a 96 x 96 metre area around you.
const PRINT_AREA = 96;
// Phones get a little less grass.
const isSmallScreen = matchMedia('(pointer:coarse)').matches;

// THE SEVEN DRIVING WORLDS. Change one of these to change its landscape:
//   amp  = how high the hills are      seed = any number; a new one gives new hills, trees and rocks
//   lake = where the lake is (x, z) and how big (r)
//   pts  = the road: a list of [x, z] points that it passes through
const STAGES = [
  {
    theme: 'snow',
    name: 'Snow Forest',
    note: 'Trees and a frozen lake',
    amp: 15,
    seed: 7,
    lake: { x: 232, z: -130, r: 66 },
    // prettier-ignore
    pts: [
      [-60, -250], [40, -252], [130, -240], [215, -190], [238, -90], [160, -20], [172, 80],
      [250, 160], [190, 250], [75, 235], [20, 150], [-50, 92], [-130, 140], [-170, 240],
      [-262, 200], [-252, 80], [-180, 0], [-232, -100], [-160, -200]
    ]
  },
  {
    theme: 'snow',
    name: 'Ice Lake',
    note: 'Super slippery',
    amp: 9,
    seed: 21,
    lake: { x: 10, z: 0, r: 165 },
    // prettier-ignore
    pts: [
      [-60, -262], [30, -262], [130, -235], [225, -150], [180, -55], [80, -75], [20, 5],
      [85, 80], [205, 60], [262, 155], [165, 250], [35, 222], [-50, 130], [-70, 20],
      [-145, -40], [-235, 20], [-275, -95], [-200, -215]
    ]
  },
  {
    theme: 'snow',
    name: 'Snow Ridge',
    note: 'Hills and hairpins',
    amp: 30,
    seed: 42,
    lake: { x: 95, z: 232, r: 52 },
    // prettier-ignore
    pts: [
      [-130, -262], [-20, -262], [120, -252], [240, -210], [250, -110], [140, -100], [40, -150],
      [-60, -110], [-40, -20], [90, -10], [215, 0], [262, 95], [185, 165], [65, 105],
      [-45, 120], [-30, 215], [-130, 262], [-242, 210], [-195, 100], [-130, 20], [-235, -40],
      [-272, -160], [-215, -240]
    ]
  },
  {
    theme: 'mud',
    name: 'Mud Trail',
    note: 'Puddles and a river',
    amp: 15,
    seed: 63,
    lake: { x: 236, z: 52, r: 50 },
    // prettier-ignore
    pts: [
      [-120, -255], [-10, -255], [110, -238], [172, -150], [90, -88], [95, 0], [200, 10],
      [265, 100], [210, 220], [90, 240], [20, 152], [-65, 110], [-110, 205], [-210, 250],
      [-270, 150], [-190, 60], [-110, -10], [-160, -98], [-265, -130], [-235, -225]
    ]
  },
  {
    theme: 'mud',
    name: 'Mud Quarry',
    note: 'Steep and twisty',
    amp: 27,
    seed: 88,
    lake: { x: 160, z: 72, r: 42 },
    // prettier-ignore
    pts: [
      [-100, -262], [60, -262], [200, -245], [265, -150], [180, -85], [60, -130], [-60, -150],
      [-125, -85], [-30, -40], [100, -25], [220, 5], [268, 120], [205, 230], [105, 175],
      [60, 85], [-45, 60], [-80, 155], [-15, 248], [-125, 262], [-240, 215], [-200, 100],
      [-195, -5], [-268, -90], [-215, -225]
    ]
  },
  {
    theme: 'city',
    name: 'Downtown',
    note: 'City streets, traffic',
    amp: 0,
    seed: 5,
    lake: { x: 300, z: -50, r: 78 },
    rad: 24,
    // prettier-ignore
    corners: [
      [-250, -250], [60, -250], [60, -160], [250, -160], [250, 60], [130, 60], [130, 200],
      [-30, 200], [-30, 60], [-130, 60], [-130, 210], [-250, 210], [-250, -20], [-120, -20],
      [-120, -130], [-250, -130]
    ]
  },
  {
    theme: 'city',
    name: 'Harbour Road',
    note: 'Fast bends, traffic',
    amp: 0,
    seed: 17,
    lake: { x: 60, z: 30, r: 135 },
    // prettier-ignore
    pts: [
      [-60, -245], [80, -248], [210, -200], [252, -80], [238, 60], [255, 180], [150, 250],
      [40, 215], [35, 110], [15, 5], [-65, -65], [-150, 10], [-140, 140], [-235, 215],
      [-278, 60], [-252, -110], [-180, -220]
    ]
  }
];

// THE TWO F1 TRACKS. They are driving worlds too, built by the same class (Stage), with a flat, grippy road.
//   ground = which colours the land has: gp is grass, desert is sand      top = fastest speed the rivals aim for
const CIRCUITS = [
  {
    theme: 'gp',
    ground: 'gp',
    name: 'Grand Prix',
    note: 'Long straights',
    amp: 0,
    seed: 33,
    lake: { x: -20, z: -120, r: 46 },
    top: 92,
    // prettier-ignore
    pts: [
      [-180, -305], [-60, -308], [80, -308], [200, -300], [285, -255], [295, -175], [235, -120],
      [150, -130], [85, -75], [120, 5], [225, 25], [312, 90], [310, 200], [240, 290], [120, 300],
      [62, 225], [20, 140], [-50, 112], [-105, 170], [-95, 255], [-165, 315], [-270, 290],
      [-315, 190], [-275, 90], [-190, 40], [-200, -50], [-300, -95], [-330, -195], [-285, -280]
    ]
  },
  {
    theme: 'gp',
    ground: 'desert',
    name: 'Desert Circuit',
    note: 'Many bends',
    amp: 0,
    seed: 71,
    lake: { x: -60, z: -20, r: 24 },
    top: 92,
    // prettier-ignore
    pts: [
      [-150, 305], [0, 307], [150, 305], [262, 285], [318, 215], [262, 150], [150, 150], [80, 112],
      [92, 48], [160, 28], [250, 25], [318, -40], [318, -150], [262, -230], [175, -215], [135, -130],
      [60, -95], [-5, -140], [30, -215], [55, -280], [0, -325], [-95, -318], [-150, -250],
      [-118, -165], [-140, -85], [-225, -85], [-310, -150], [-335, -50], [-270, 30], [-150, 35],
      [-95, 90], [-140, 160], [-270, 165], [-335, 235], [-270, 302]
    ]
  }
];

// DEEP MUD. A driving world like the ones above, but in a list of its own, because it came later and saved stars
// are stored by world number. New words: deep = thick mud with ruts that slows normal cars down,
// rough = how high the bumps in the road are, in metres, top = the top speed of the rivals.
const MUDLANDS = [
  {
    theme: 'mud',
    ground: 'deep',
    deep: true,
    rough: 1,
    top: 33,
    name: 'Deep Mud',
    note: 'Ruts, holes and a river',
    amp: 20,
    seed: 131,
    lake: { x: 224, z: 72, r: 44 },
    // prettier-ignore
    pts: [
      [-60, -255], [60, -262], [170, -225], [250, -140], [195, -60], [90, -95], [5, -40],
      [60, 50], [180, 40], [262, 120], [230, 235], [110, 225], [30, 150], [-70, 190],
      [-165, 255], [-262, 190], [-225, 80], [-120, 50], [-150, -50], [-262, -110], [-205, -225]
    ]
  }
];

// Turns a list of street corners into points with rounded bends.
for (const d of STAGES) {
  if (d.corners) {
    const c = d.corners;
    const n = c.length;
    const r = d.rad;
    d.pts = [];
    for (let i = 0; i < n; i++) {
      const a = c[(i + n - 1) % n];
      const b = c[i];
      const e = c[(i + 1) % n];
      const u = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const w = Math.hypot(e[0] - b[0], e[1] - b[1]);
      const p = [b[0] + ((a[0] - b[0]) / u) * r, b[1] + ((a[1] - b[1]) / u) * r];
      const q = [b[0] + ((e[0] - b[0]) / w) * r, b[1] + ((e[1] - b[1]) / w) * r];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        d.pts.push([
          (1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0],
          (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]
        ]);
      }
      const L = w - 2 * r;
      const m = Math.floor(L / 28);
      for (let k = 1; k < m; k++) {
        d.pts.push([q[0] + (((e[0] - b[0]) / w) * L * k) / m, q[1] + (((e[1] - b[1]) / w) * L * k) / m]);
      }
    }
    d.startAt = 0.055;
  }
}

// Day, evening and night. sun = direction to the sun, sunI = its strength, zen = sky colour straight up,
// hor = sky colour at the horizon, fog = how thick the haze is, exp = brightness, head = headlights.
const LIGHTS = [
  {
    name: 'Day',
    sun: [0.55, 0.52, 0.45],
    sunCol: 0xfff0dc,
    sunI: 3.1,
    zen: [0.1, 0.27, 0.62],
    hor: [0.62, 0.76, 0.92],
    glow: [1.0, 0.85, 0.65],
    fog: 0.0019,
    exp: 0.82,
    head: 0,
    night: 0
  },
  {
    name: 'Evening',
    sun: [0.62, 0.19, 0.5],
    sunCol: 0xffc08a,
    sunI: 4.0,
    zen: [0.13, 0.25, 0.44],
    hor: [0.84, 0.64, 0.5],
    glow: [1.7, 0.84, 0.36],
    fog: 0.0021,
    exp: 1.12,
    head: 0.55,
    night: 0
  },
  {
    name: 'Night',
    sun: [-0.4, 0.55, 0.35],
    sunCol: 0x9fbcff,
    sunI: 0.55,
    zen: [0.006, 0.012, 0.035],
    hor: [0.03, 0.055, 0.1],
    glow: [0.05, 0.07, 0.1],
    fog: 0.003,
    exp: 1.9,
    head: 1,
    night: 1
  }
];

// Small maths helpers used everywhere. clamp keeps v between a and b.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Blend from a to b: t = 0 gives a, t = 1 gives b, t = 0.5 gives halfway.
const lerp = (a, b, t) => a + (b - a) * t;

// Goes softly from 0 to 1 while x goes from a to b. Used for every soft edge in the landscape.
const smoothStep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Random numbers that come out the same every time for the same seed. That is why a world always looks the same.
const seededRandom = s => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// One fixed random number for each spot on a grid.
function randomAt(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Random hills: blends the random numbers at four grid corners into a smooth surface.
function smoothNoise(x, y, s, per) {
  let xi = Math.floor(x);
  let yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  let x1 = xi + 1;
  let y1 = yi + 1;
  if (per) {
    xi = ((xi % per) + per) % per;
    yi = ((yi % per) + per) % per;
    x1 = ((x1 % per) + per) % per;
    y1 = ((y1 % per) + per) % per;
  }
  return lerp(
    lerp(randomAt(xi, yi, s), randomAt(x1, yi, s), u),
    lerp(randomAt(xi, y1, s), randomAt(x1, y1, s), u),
    v
  );
}

// Adds big, medium and small hills together (o layers). This is what makes the land look natural.
function layeredNoise(x, y, s, o) {
  let a = 0.5;
  let f = 1;
  let r = 0;
  for (let i = 0; i < o; i++) {
    r += a * smoothNoise(x * f, y * f, s + i);
    f *= 2.03;
    a *= 0.5;
  }
  return r;
}

// The twelve graphics effects you can turn on and off in Settings (1 = on, 0 = off).
const effects = {};

[
  'noise',
  'normal',
  'rough',
  'ao',
  'hdri',
  'shadow',
  'mirror',
  'sss',
  'parts',
  'volume',
  'blur',
  'grade'
].forEach(k => (effects[k] = { value: 1 }));

// Numbers and pictures that the drawing code on the graphics chip (the "shaders") reads every frame.
// uTime = seconds, uSun = direction to the sun, uZen = sky colour straight up, uHor = sky colour at the horizon,
// uGlow = glow around the sun, uNight = 1 at night, tNoise = the random texture, tWorld = the road and ice map.
const shaderValues = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color() },
  uZen: { value: new THREE.Vector3() },
  uHor: { value: new THREE.Vector3() },
  uGlow: { value: new THREE.Vector3() },
  uNight: { value: 0 },
  tWorld: { value: null },
  tNoise: { value: null },
  tTracks: { value: null },
  uTc: { value: new THREE.Vector2() },
  uRockC: { value: new THREE.Color() },
  uTopC: { value: new THREE.Color() },
  tMirror: { value: null },
  uMirrorM: { value: new THREE.Matrix4() },
  uMirrorOn: { value: 0 },
  // Puddles use the same reflection picture. x = on or off, y = how high the water is.
  uPuddle: { value: new THREE.Vector2() },
  // The ripple picture from ripples.js, the middle of the square it covers, and the size of that square.
  tRip: { value: null },
  uRipC: { value: new THREE.Vector2(1e6, 1e6) },
  uRipS: { value: 96 }
};

// Shader code that reads the ripples. All water uses it. ripple(p) gives the slope of the water (x, y) and the foam (z).
const RIPPLE_SHADER = `
uniform sampler2D tRip;uniform vec2 uRipC;uniform float uRipS;
vec3 ripple(vec2 p){ float fade=1.-smoothstep(.36,.46,length(p-uRipC)/uRipS); if(fade<=0.)return vec3(0.);
  vec2 q=p/uRipS; float e=1./512.;
  return vec3(texture2D(tRip,q+vec2(e,0.)).r-texture2D(tRip,q-vec2(e,0.)).r,texture2D(tRip,q+vec2(0.,e)).r-texture2D(tRip,q-vec2(0.,e)).r,texture2D(tRip,q).b)*fade; }
`;

// A picture of smooth noise. Snow, mud, rock, water, clouds and dirt all use it, so nothing looks flat.
function makeNoiseTexture() {
  const n = 512;
  const h = new Float32Array(n * n);
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let a = 0.5;
      let p = 8;
      let r = 0;
      for (let o = 0; o < 5; o++) {
        r += a * smoothNoise((x / n) * p, (y / n) * p, 90 + o, p);
        p *= 2;
        a *= 0.55;
      }
      h[y * n + x] = r;
    }
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const gx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)];
      const gy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
      d[i * 4] = clamp((h[i] * 255) / 1.05, 0, 255);
      d[i * 4 + 1] = clamp(128 - gx * 900, 0, 255);
      d[i * 4 + 2] = clamp(128 - gy * 900, 0, 255);
      d[i * 4 + 3] = randomAt(x, y, 5) * 255;
    }
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const GROUND_SHADER_START = `
varying vec3 vW; uniform float uTime;
uniform sampler2D tWorld,tNoise,tTracks,tMirror; uniform vec2 uTc; uniform vec3 uSun,uSunCol; uniform mat4 uMirrorM;
uniform float fNoise,fNormal,fRough,fAo,fSss,uMirrorOn; uniform vec2 uPuddle;
float trk(vec2 p){return texture2D(tTracks,p/${PRINT_AREA.toFixed(1)}).r;}
`;

// How high the mud is l metres from the middle of the road: two deep ruts with soft banks, and two older ones.
const RUT_SHADER = `varying vec3 vRut;
float bump1(float x,float w){x/=w;return exp(-x*x);}
float rutH(float l){float a=abs(l);
  return -bump1(a-.86,.25)+.42*bump1(a-1.34,.2)+.5*bump1(a,.3)-.55*bump1(a-3.1,.3)+.3*bump1(a-3.6,.22)+.3*bump1(a-2.6,.22);}
`;

// One function patches the standard material for both snow ground and lake ice.
// Colours the ground: snow, mud, grass, tarmac, ice and water. It adds our own drawing code to the
// three.js material. The text inside the backticks is that code; it runs on the graphics chip for every pixel.
function makeGroundMaterial(mat, lake, theme = 'snow') {
  const water = lake && theme !== 'snow';
  const deep = theme === 'deep';
  const mud = theme === 'mud' || deep;
  const gp = theme === 'gp' || theme === 'desert';
  const city = theme === 'city' || gp;
  // Deep mud has wheel ruts all along the road. vRut.x = metres from the middle of the road.
  const ruts = deep && !lake;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shaderValues, {
      fNoise: effects.noise,
      fNormal: effects.normal,
      fRough: effects.rough,
      fAo: effects.ao,
      fSss: effects.sss
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vW;' + (ruts ? 'attribute vec3 rut;varying vec3 vRut;' : '')
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;' + (ruts ? 'vRut=rut;' : '')
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\n' + GROUND_SHADER_START + (water ? RIPPLE_SHADER : '') + (ruts ? RUT_SHADER : '')
      )
      .replace(
        '#include <map_fragment>',
        `
      vec4 wm=texture2D(tWorld,vW.xz/${MAP_SIZE.toFixed(1)}+.5);
      vec4 nA=texture2D(tNoise,vW.xz/6.3),nB=texture2D(tNoise,vW.xz/47.),nC=texture2D(tNoise,vW.zx/1.27);
      float tf=1.-smoothstep(.36,.46,length(vW.xz-uTc)/${PRINT_AREA.toFixed(1)}); vec2 e=vec2(.11,0.);
      float t0=mix(.5,trk(vW.xz),tf); vec2 tg=vec2(trk(vW.xz+e)-trk(vW.xz-e),trk(vW.xz+e.yx)-trk(vW.xz-e.yx))*tf;
      float press=max(0.,.5-t0)*2., road=wm.r, ice=wm.g;
      // Tyre marks have sides, so the low sun leaves a shadow inside them.
      float markShade=clamp((trk(vW.xz+normalize(uSun.xz)*.24)-t0)*3.2,0.,1.)*tf;
      vec3 snowA=mix(vec3(.86,.89,.94),mix(vec3(.72,.79,.89),vec3(.97,.97,.98),smoothstep(.25,.72,nB.r*.65+nA.r*.45)),fNoise);
      ` +
          (water
            ? `
      vec3 iceC=${city ? 'vec3(.012,.045,.06)' : 'vec3(.075,.055,.035)'}*(.8+.4*nB.r); float snowM=0.; diffuseColor.rgb=mix(iceC,iceC*1.7,road*.6);
      vec2 rip=(texture2D(tNoise,vW.xz/9.+uTime*vec2(.021,.013)).gb+texture2D(tNoise,vW.zx/5.3-uTime*vec2(.017,.02)).gb-1.004);
      // Ripples from cars and rain, and the white foam behind the wheels.
      vec3 rp=ripple(vW.xz); rip-=rp.xy*5.; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.58,.58),rp.z*.55);
      `
            : mud && !lake
              ? `
      float rut=texture2D(tNoise,vW.xz/17.).r, gr=smoothstep(.36,.62,nB.r*.6+nA.r*.45);
      vec3 grass=mix(vec3(.17,.12,.065),mix(vec3(.10,.135,.035),vec3(.235,.215,.075),nC.r),gr);
      vec3 mudC=mix(vec3(.135,.072,.034),vec3(.30,.18,.092),rut*.6+nA.r*.5);` +
                (deep
                  ? `
      mudC=mix(vec3(.050,.031,.019),vec3(.175,.112,.066),rut*.45+nA.r*.55)*(.8+.4*nC.r);
      // The ruts wander a little from side to side, and water stands in the deepest parts.
      float rl=vRut.x+(nB.g-.5)*1.3+(nA.b-.5)*.35, rk=road*(.55+.6*smoothstep(.3,.6,nB.b));
      float rh=rutH(rl)*rk, rd=(rutH(rl+.06)-rutH(rl-.06))*rk*(1.-ice);
      float pool=smoothstep(.52,.72,-rh+(nB.r-.5)*.9)*road*(1.-press*.5); ice=max(ice,pool);
      float rs=clamp(-rd*dot(vec2(vRut.y,-vRut.z),normalize(uSun.xz))*.5,0.,.6);`
                  : '') +
                `
      float rock=wm.a*smoothstep(.36,.55,nA.r);
      diffuseColor.rgb=mix(mix(vec3(.2,.17,.08),grass,fNoise),mix(vec3(.18,.115,.066),mudC,fNoise),road);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.047,.026),ice*.9);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.185,.165),rock);
      diffuseColor.rgb*=mix(1.,.5,press)*(1.-.55*markShade); float snowM=0.;
      ` +
                (deep ? `diffuseColor.rgb*=(1.-rs)*(1.+.25*rh);` : '')
              : gp && !lake
                ? `
      // F1 track: mown grass in light and dark stripes, or desert sand. wm.a = where the gravel is.
      float stripe=smoothstep(-.06,.06,sin(vW.x*.26+vW.z*.19)); float snowM=0.,rock=0.;
      vec3 grassG=mix(vec3(.050,.115,.022),vec3(.085,.165,.036),stripe*.75)*(.72+.6*nC.r*fNoise)*(.8+.4*nB.r);
      vec3 sandG=mix(vec3(.42,.27,.15),vec3(.60,.42,.25),nB.r*.6+nA.r*.5)*(.85+.3*nC.r*fNoise);
      vec3 gravel=${theme === 'desert' ? 'vec3(.46,.40,.33)' : 'vec3(.50,.43,.33)'}*(.55+.8*nC.r*fNoise+.15*nA.r);
      diffuseColor.rgb=mix(${theme === 'desert' ? 'sandG' : 'grassG'},gravel,smoothstep(.35,.65,wm.a));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06),road);
      `
                : city && !lake
                  ? `
      float gr=smoothstep(.45,.6,nB.r); vec3 slab=mix(vec3(.25,.25,.25),vec3(.34,.33,.31),nA.r);
      vec2 j=abs(fract(vW.xz/2.4)-.5); slab*=1.-.25*fNoise*smoothstep(.482,.5,max(j.x,j.y));
      vec3 park=mix(vec3(.07,.12,.03),vec3(.15,.18,.06),nC.r);
      diffuseColor.rgb=mix(slab,park,wm.a*fNoise); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075),road); float snowM=0.,rock=0.;
      `
                  : lake
                    ? `
      float dust=smoothstep(.47,.62,nB.r*.6+nA.r*.5)*mix(1.,.12,road)*fNoise;
      float crack=(1.-smoothstep(0.,.012,abs(nB.r-.5)))+(1.-smoothstep(0.,.018,abs(texture2D(tNoise,vW.zx/29.).r-.46)))*.7;
      vec3 iceC=mix(vec3(.035,.085,.115),vec3(.10,.21,.26),nA.r)+crack*fNoise*.16;
      float snowM=clamp(dust+press*.35,0.,1.); diffuseColor.rgb=mix(iceC,snowA,snowM);
      `
                    : `
      float rut=texture2D(tNoise,vW.xz/vec2(17.,17.)).r;
      vec3 pack=mix(vec3(.70,.76,.85),vec3(.86,.89,.94),rut*fNoise+.3*(1.-fNoise));
      vec3 iceC=vec3(.30,.43,.54)+nA.r*.12*fNoise;
      float rock=wm.a*smoothstep(.42,.6,nA.r)*fNoise;
      diffuseColor.rgb=mix(snowA,pack,road*.85);
      diffuseColor.rgb=mix(diffuseColor.rgb,iceC,ice*.85);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.16,.17),rock);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.73,.84),press)*mix(vec3(1.),vec3(.62,.72,.88),markShade);
      float snowM=(1.-ice)*(1.-rock);
      `) +
          `
      diffuseColor.rgb*=mix(1.,wm.b,fAo);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor=` +
          (water
            ? `mix(.5,.06,fRough);`
            : city
              ? `.9;`
              : mud
                ? `mix(.9,mix(mix(.97,${deep && !lake ? 'mix(.34,.8,smoothstep(.25,.6,nA.r+(nC.r-.5)*.5))' : '.84'},road),.05,ice),fRough);`
                : lake
                  ? `mix(.5,mix(mix(.07,.2,nA.r),.95,snowM),fRough);`
                  : `mix(.8,mix(mix(.96,.7,road),.13+.15*nA.r,ice),fRough);`)
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      { vec3 wn=inverseTransformDirection(normal,viewMatrix);
        vec2 g=${water ? 'rip*.22*fNoise;' : ''}${water ? 'vec2 gx=' : ''}((nA.gb-.502)*${city ? '.1' : mud ? 'mix(1.,.9,road)*(1.-ice)' : lake ? '.10*(snowM*3.+.12)' : 'mix(.75,.38,road)*(1.-ice*.85)'}+(nC.gb-.502)*${city ? '.15' : mud ? '.7*(1.-ice)' : lake ? '.25*snowM' : '.5*(1.-ice*.95)'})*fNoise;
        ${mud && !lake ? `vec4 nD=texture2D(tNoise,vW.xz/.47); g+=(nD.gb-.502)*.8*(1.-ice)*smoothstep(26.,6.,distance(vW,cameraPosition))*fNoise;` : ''}
        ${ruts ? 'g-=rd*1.5*vec2(vRut.y,-vRut.z);' : ''}
        g-=tg*${water || city ? '0.' : lake ? '.5' : deep ? '3.6' : '2.6'};
        normal=normalize((viewMatrix*vec4(normalize(wn+vec3(g.x,0.,g.y)*fNormal),0.)).xyz); }`
      )
      .replace(
        '#include <opaque_fragment>',
        `
      { vec3 Nw=inverseTransformDirection(normal,viewMatrix),V=normalize(cameraPosition-vW); float nl=dot(Nw,uSun);
        float wrap=clamp((nl+.7)/1.7,0.,1.)-clamp(nl,0.,1.), back=pow(clamp(dot(-V,uSun),0.,1.),3.);
        outgoingLight+=fSss*snowM*uSunCol*diffuseColor.rgb*(vec3(.30,.50,.95)*wrap*.16+vec3(1.,.55,.38)*back*.10);
        float gl=texture2D(tNoise,vW.xz*.83+V.xz*.11).a*texture2D(tNoise,vW.zx*.61-V.xz*.07).a;
        outgoingLight+=fSss*snowM*uSunCol*smoothstep(.93,1.,gl)*.9*(1.-smoothstep(6.,34.,length(cameraPosition-vW)));
        ` +
          (mud && !lake
            ? `
        // Puddles mirror the trees and the sky.
        float wet=smoothstep(.45,.9,ice)*uPuddle.x*(1.-smoothstep(.7,1.5,abs(vW.y-uPuddle.y)));
        if(wet>.01){ vec4 mp=uMirrorM*vec4(vW,1.); vec2 muv=mp.xy/mp.w+(nA.gb-.502)*.02*fNormal;
          float fr=mix(.2,1.,pow(1.-clamp(V.y,0.,1.),3.5));
          if(muv.x>0.&&muv.x<1.&&muv.y>0.&&muv.y<1.) outgoingLight=mix(outgoingLight,texture2D(tMirror,muv).rgb*.9,wet*fr*.95); }`
            : '') +
          (lake
            ? `
        vec4 mp=uMirrorM*vec4(vW,1.); vec2 muv=mp.xy/mp.w+${water ? 'rip*.05' : '(nA.gb-.502)*.035'}*fNormal;
        float fr=mix(${water ? '.1' : '.34'},1.,pow(1.-clamp(V.y,0.,1.),4.));
        outgoingLight=mix(outgoingLight,texture2D(tMirror,muv).rgb*.92,uMirrorOn*fr*(1.-snowM)*.92);`
            : '') +
          `
      }
      #include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => theme + (lake ? 'lake' : '');
  return mat;
}

// ---------- sky ----------
// This small program runs on the graphics chip for every pixel of sky. d is the direction that pixel looks in.
const SKY_SHADER = `
varying vec3 vD;
uniform vec3 uSun,uSunCol,uZen,uHor,uGlow;
uniform float uNight,uTime,uDisc;
uniform sampler2D tNoise;

// How much cloud is at point p: big soft shapes, plus medium ones, plus small wisps.
float cl(vec2 p){
  return texture2D(tNoise,p).r*.6 + texture2D(tNoise,p*2.7+.3).r*.3 + texture2D(tNoise,p*6.1).r*.14;
}

void main(){
  vec3 d=normalize(vD);
  float h=max(d.y,0.);            // 0 at the horizon, 1 straight up
  float sd=max(dot(d,uSun),0.);   // 1 when looking right at the sun

  // 1. Sky colour: horizon colour fading into the colour straight up, with a glow around the sun.
  vec3 c=mix(uHor,uZen,1.-exp(-h*4.2));
  c+=uGlow*(pow(sd,5.)*.28*(1.-h*.7)+pow(sd,48.)*.5);

  // 2. CLOUDS.
  if(d.y>.01){
    // Where this pixel hits a flat cloud layer. uTime*.0006 makes the clouds drift. Bigger number = faster clouds.
    vec2 p=d.xz/(d.y+.16)*.11+uTime*.0006;
    // Below .50 is clear sky and above .78 is solid cloud. Lower the .50 for a cloudier sky.
    float k=smoothstep(.50,.78,cl(p))*smoothstep(.02,.2,d.y);
    // Compare with the cloud a little nearer the sun, so one side is bright and the other is in shade.
    float lit=clamp(cl(p)-cl(p+uSun.xz*.02),-.1,.1)*5.+.55;
    c=mix(c,mix(uZen*1.3+uHor*.35,uHor*1.05+uGlow*(.22+.5*pow(sd,3.)),lit),k*.72*(1.-uNight*.75));
  }

  // 3. Night only: stars, then the green and purple northern lights.
  if(uNight>.5&&d.y>0.){
    vec2 q=d.xz/(d.y+.35);
    float st=texture2D(tNoise,q*1.15).a*texture2D(tNoise,q*.83+.37).a;
    c+=smoothstep(.955,1.,st)*vec3(.9,1.,1.2)*h*1.6;
    float a=d.x*2.2+sin(d.z*3.+uTime*.05)*.5;
    float b=sin(a*2.3+texture2D(tNoise,vec2(a*.06,uTime*.002)).r*7.);
    float cur=pow(max(0.,1.-abs(b)),5.)*smoothstep(.10,.28,d.y)*(1.-smoothstep(.35,.85,d.y));
    cur*=.6+.6*texture2D(tNoise,vec2(a*.9,d.y*.03+uTime*.004)).r;
    c+=cur*mix(vec3(.08,.95,.48),vec3(.45,.2,.8),smoothstep(.25,.65,d.y))*.42;
  }

  // 4. The sun (or moon) itself, and a darker tone below the horizon.
  c+=uDisc*uSunCol*smoothstep(.99955,.99985,sd)*mix(14.,3.,uNight);
  if(d.y<0.)c=mix(c,(uHor*.55+uZen*.3)*.9,smoothstep(0.,-.12,d.y));
  gl_FragColor=vec4(c,1.);
}`;

// A huge ball around the camera, painted on the inside by SKY_SHADER.
function makeSky(disc) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(2400, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { ...shaderValues, uDisc: { value: disc } },
      vertexShader:
        'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: SKY_SHADER
    })
  );
}

// ---------- pine painted to a canvas ----------
// Paints palms, birches and leafy trees onto a flat picture.
function paintLeafTree(g, cx, r, kind) {
  if (kind === 'palm') {
    g.strokeStyle = '#6b5541';
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(cx - 10, 1024);
    g.quadraticCurveTo(cx + 22, 640, cx, 300);
    g.stroke();
    g.strokeStyle = 'rgba(30,20,12,.5)';
    g.lineWidth = 2;
    for (let y = 320; y < 1020; y += 13) {
      g.beginPath();
      const q = (1024 - y) / 724;
      const m = cx - 10 * (1 - q) * (1 - q) + 64 * 0.5 * q * (1 - q) * 1.2;
      g.moveTo(m - 6, y);
      g.lineTo(m + 6, y + 4);
      g.stroke();
    }
    for (let f = 0; f < 17; f++) {
      const a = -Math.PI * (0.04 + (f / 16) * 0.92) + (r() - 0.5) * 0.2;
      const L = 200 + r() * 45;
      const dr = 70 + 90 * Math.abs(Math.cos(a)) + r() * 50;
      for (let k = 0; k < 1; k += 0.022) {
        const x = cx + Math.cos(a) * L * k;
        const y = 300 + Math.sin(a) * L * 0.85 * k + dr * k * k * 1.25;
        const n = (1 - k * 0.75) * 46;
        const q = 0.6 + r() * 0.6;
        g.strokeStyle = `rgb(${(62 * q) | 0},${(98 * q) | 0},${(38 * q) | 0})`;
        g.lineWidth = 4;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a) * 12 + s * n * 0.35, y + n * (0.55 + r() * 0.3));
          g.stroke();
        }
      }
    }
    return;
  }
  const birch = kind === 'birch';
  g.strokeStyle = birch ? '#d8d3c8' : '#4a3a2c';
  g.lineWidth = birch ? 15 : 24;
  g.beginPath();
  g.moveTo(cx, 1024);
  g.lineTo(cx + 6, 300);
  g.stroke();
  if (birch) {
    g.fillStyle = '#26211d';
    for (let i = 0; i < 24; i++) {
      g.fillRect(cx - 8 + r() * 8, 400 + r() * 600, 5 + r() * 7, 3 + r() * 4);
    }
  }
  for (let b = 0; b < 15; b++) {
    g.lineWidth = 4;
    g.strokeStyle = birch ? '#8d857a' : '#43352a';
    const y = 420 + r() * 300;
    g.beginPath();
    g.moveTo(cx, y);
    g.lineTo(cx + (r() - 0.5) * 300, y - 120 - r() * 120);
    g.stroke();
  }
  for (let i = 0; i < (birch ? 2600 : 4200); i++) {
    const a = r() * 6.283;
    const R = Math.sqrt(r());
    const x = cx + Math.cos(a) * R * (birch ? 175 : 222);
    const y = 370 + Math.sin(a) * R * (birch ? 330 : 290);
    const l = 0.45 + 0.55 * clamp(1 - (y - 60) / 640, 0, 1) + (r() - 0.5) * 0.35;
    g.fillStyle = birch
      ? `rgb(${(176 * l) | 0},${(128 * l) | 0},${(34 * l) | 0})`
      : `rgb(${(58 * l) | 0},${(92 * l) | 0},${(32 * l) | 0})`;
    g.beginPath();
    g.ellipse(x, y, 7 + r() * 8, 5 + r() * 6, r() * 3, 0, 7);
    g.fill();
  }
}

// Paints two kinds of tree for each theme. Snowy worlds get snow on the branches.
function paintTrees(theme = 'snow') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  g.lineCap = 'round';
  for (let v = 0; v < 2; v++) {
    const r = seededRandom(11 + v * 7);
    const cx = 256 + v * 512;
    const bare = theme !== 'snow';
    if (theme === 'city') {
      paintLeafTree(g, cx, r, v ? 'leaf' : 'palm');
      continue;
    }
    if (theme === 'mud' && v) {
      paintLeafTree(g, cx, r, 'birch');
      continue;
    }
    g.fillStyle = '#2a211c';
    g.beginPath();
    g.moveTo(cx - 12, 1024);
    g.lineTo(cx - 2, 60);
    g.lineTo(cx + 2, 60);
    g.lineTo(cx + 12, 1024);
    g.fill();
    for (let y = 985; y > 14; y -= 15 - (1000 - y) * 0.006) {
      const t = (1000 - y) / 990;
      const w = (1 - Math.pow(t, 1.15)) * (v ? 185 : 222) * (0.72 + r() * 0.42) + 5;
      for (let side = -1; side <= 1; side += 2) {
        for (let b = 0; b < 3; b++) {
          const L = w * (0.55 + r() * 0.5);
          const y0 = y + r() * 12;
          const dr = L * (0.2 + r() * 0.16);
          for (let k = 0; k <= 1; k += 7 / (L + 14)) {
            const px = cx + side * L * k;
            const py = y0 + dr * k * k + 2;
            const n = 9 + (1 - k) * 15;
            const sh = 0.55 + 0.45 * k + r() * 0.2;
            g.strokeStyle = `rgb(${(20 * sh) | 0},${(46 * sh) | 0},${(36 * sh) | 0})`;
            g.lineWidth = 2.6;
            g.beginPath();
            g.moveTo(px, py);
            g.lineTo(px + side * (4 + r() * 9), py + n * (0.6 + r() * 0.6));
            g.stroke();
            if (bare) {
              if (r() < 0.45) {
                g.strokeStyle = `rgb(${(52 * sh) | 0},${(78 * sh) | 0},${(34 * sh) | 0})`;
                g.lineWidth = 2;
                g.beginPath();
                g.moveTo(px - side * 5, py - 1);
                g.lineTo(px + side * 7, py + 4);
                g.stroke();
              }
            } else if (r() < 0.62 - b * 0.1) {
              const q = 190 + r() * 60;
              g.strokeStyle = `rgb(${(q * 0.93) | 0},${(q * 0.97) | 0},${Math.min(255, q * 1.06) | 0})`;
              g.lineWidth = 2 + r() * 4.5;
              g.beginPath();
              g.moveTo(px - side * 5, py - 1);
              g.lineTo(px + side * 7, py + 3);
              g.stroke();
            }
          }
        }
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A tree is three flat pictures crossed through each other, so it looks full from every side.
function makeTreeShape(v) {
  const P = [];
  const N = [];
  const T = [];
  const I = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    const c = Math.cos(a) * 0.25;
    const s = Math.sin(a) * 0.25;
    const b = P.length / 3;
    [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1]
    ].forEach(([x, y]) => {
      P.push(x * c, y, x * s);
      const n = new THREE.Vector3(x * c * 2.2, 0.75, x * s * 2.2).normalize();
      N.push(n.x, n.y, n.z);
      T.push(v * 0.5 + (x + 1) * 0.25, y);
    });
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  g.setIndex(I);
  return g;
}

// Joins simple shapes into one mesh with a colour per shape: [geometry, position, colour, rotation?, scale?]
function mergeParts(parts) {
  const P = [];
  const N = [];
  const C = [];
  const c = new THREE.Color();
  for (const [g0, p, col, rot, sc] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...p),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))),
        new THREE.Vector3(...(sc || [1, 1, 1]))
      )
    );
    c.set(col);
    P.push(...g.attributes.position.array);
    N.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) {
      C.push(c.r, c.g, c.b);
    }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return o;
}

// Lets code paint a picture and use it as a surface.
function paintCanvas(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- stage ----------
// One driving world. The constructor below builds it step by step:
// road -> ground heights -> colour map -> trees and rocks -> the 3D shapes you see.
class Stage {
  constructor(index, assets) {
    this.index = index;
    this.def = WORLDS[index];
    this.theme = this.def.theme;
    // Worlds with a flat tarmac road: the city and the F1 tracks.
    this.paved = this.theme === 'city' || this.theme === 'gp';
    this.fly = false;
    this.edge = 368; // you are put back on the road this far from the middle
    this.wide = 1; // how wide the course is compared with a normal road
    this.mapReach = 330; // how much of the world the small map shows
    this.group = new THREE.Group();
    this.lakeY = -2;
    this.assets = assets;
    this.buildTrack();
    this.buildHeights();
    this.buildMap();
    this.buildScenery();
    this.buildMeshes();
  }

  // Above 0 inside the lake, 0 at the shore, below 0 on land. The sin() parts make the shore wavy.
  lakeAt(x, z) {
    const lake = this.def.lake;
    const dx = x - lake.x;
    const dz = z - lake.z;
    const angle = Math.atan2(dz, dx);
    return (
      1 - Math.hypot(dx, dz) / (lake.r * (1 + 0.13 * Math.sin(3 * angle + 1) + 0.08 * Math.sin(5 * angle)))
    );
  }

  // How high the road is where it crosses the lake: just under the water or ice.
  roadLevel() {
    return this.paved
      ? 0
      : this.def.deep
        ? this.lakeY - 0.5
        : this.lakeY - (this.theme === 'mud' ? 0.28 : 0.35);
  }

  // THE SHAPE OF THE LAND before the road is cut into it. Returns the height at x, z.
  base(x, z) {
    if (this.paved) {
      const lake = this.lakeAt(x, z);
      // F1 tracks go closer to the edge of the map, so there the hills start later.
      const hillStart = this.theme === 'gp' ? 364 : 310;
      const edgeHill = smoothStep(hillStart, 379, Math.max(Math.abs(x), Math.abs(z))) * 30;
      return lake > -0.04 ? lerp(edgeHill, this.lakeY - 2.5, smoothStep(-0.04, 0.04, lake)) : edgeHill;
    }
    const seed = this.def.seed;
    const hillHeight = this.def.amp;
    // Big hills about 130 metres across, plus small bumps about 24 metres across.
    let height =
      (layeredNoise(x / 130, z / 130, seed, 4) - 0.42) * hillHeight * 2.1 +
      (layeredNoise(x / 24, z / 24, seed + 9, 3) - 0.45) * 2.6;
    // Near the edge of the map the land rises 42 metres. This is the natural wall around the world.
    // The low bank of snow or mud along the road.
    height += smoothStep(285, 380, Math.max(Math.abs(x), Math.abs(z))) * 42;
    const lake = this.lakeAt(x, z);
    // Flatten the land towards the lake, then dig out the bottom of it.
    height = lerp(height, this.lakeY + 1.1, smoothStep(-0.75, 0, lake));
    if (lake > 0) {
      height = lerp(height, this.lakeY - 2.6, smoothStep(0, 0.1, lake));
    }
    return height;
  }

  // Turns the short list of road points into a smooth loop, and works out its direction, bends and height.
  buildTrack() {
    const curve = new THREE.CatmullRomCurve3(
      this.def.pts.map(p => new THREE.Vector3(p[0], 0, p[1])),
      true,
      'centripetal'
    );
    curve.arcLengthDivisions = 1200;
    const length = curve.getLength();
    const pointCount = (this.M = Math.round(length / 2));
    this.len = length;
    this.ds = length / pointCount;
    const startOffset = this.def.startAt || 0.5 / this.def.pts.length;
    const px = (this.px = new Float32Array(pointCount));
    const pz = (this.pz = new Float32Array(pointCount));
    const yaw = (this.yaw = new Float32Array(pointCount));
    const bend = (this.k = new Float32Array(pointCount));
    const roadHeight = (this.ph = new Float32Array(pointCount));
    for (let i = 0; i < pointCount; i++) {
      const p = curve.getPointAt((i / pointCount + startOffset) % 1);
      px[i] = p.x;
      pz[i] = p.z;
    }
    for (let i = 0; i < pointCount; i++) {
      const a = (i + 1) % pointCount;
      const b = (i + pointCount - 1) % pointCount;
      yaw[i] = Math.atan2(px[a] - px[b], pz[a] - pz[b]);
    }
    const raw = [];
    for (let i = 0; i < pointCount; i++) {
      let d = yaw[(i + 2) % pointCount] - yaw[(i + pointCount - 2) % pointCount];
      d = Math.atan2(Math.sin(d), Math.cos(d));
      raw.push(d / (4 * this.ds));
    }
    for (let i = 0; i < pointCount; i++) {
      let s = 0;
      for (let j = -4; j <= 4; j++) {
        s += raw[(i + j + pointCount) % pointCount];
      }
      bend[i] = s / 9;
    }
    // Take the height of the land under the road, then smooth it three times so the road has no sharp bumps.
    let heights = Array.from({ length: pointCount }, (_, i) =>
      this.lakeAt(px[i], pz[i]) > 0.03 ? this.roadLevel() : this.paved ? 0 : this.base(px[i], pz[i])
    );
    for (let it = 0; it < 3; it++) {
      const n = new Array(pointCount);
      let s = 0;
      let w = 7;
      for (let j = -w; j <= w; j++) {
        s += heights[(j + pointCount) % pointCount];
      }
      for (let i = 0; i < pointCount; i++) {
        n[i] = s / (2 * w + 1);
        s += heights[(i + w + 1) % pointCount] - heights[(i - w + pointCount) % pointCount];
      }
      heights = n;
    }
    for (let i = 0; i < pointCount; i++) {
      roadHeight[i] = this.lakeAt(px[i], pz[i]) > 0.12 ? this.roadLevel() : heights[i];
    }
    // speed the corners allow, for rivals, with a braking pass
    const topSpeed = (this.vmax = new Float32Array(pointCount));
    for (let i = 0; i < pointCount; i++) {
      const themeGrip =
        this.lakeAt(px[i], pz[i]) > 0
          ? { snow: 0.62, mud: 0.7, city: 1.35, gp: 1.35 }[this.theme]
          : { snow: 1, mud: 0.95, city: 1.35, gp: 1.35 }[this.theme];
      topSpeed[i] = Math.min(
        this.def.top || 54,
        Math.sqrt((21 * themeGrip) / Math.max(0.004, Math.abs(bend[i])))
      );
    }
    for (let p = 0; p < 2; p++) {
      for (let i = pointCount - 1; i >= 0; i--) {
        const n = topSpeed[(i + 1) % pointCount];
        topSpeed[i] = Math.min(topSpeed[i], Math.sqrt(n * n + 2 * 11 * this.ds));
      }
    }
    // pace notes
    this.notes = [];
    let i = 0;
    while (i < pointCount) {
      if (Math.abs(bend[i]) > 0.011) {
        const s = i;
        const sg = Math.sign(bend[i]);
        let mx = 0;
        let ang = 0;
        while (i < pointCount && bend[i] * sg > 0.007) {
          mx = Math.max(mx, Math.abs(bend[i]));
          ang += Math.abs(bend[i]) * this.ds;
          i++;
        }
        if (ang > 0.3) {
          this.notes.push({
            at: s,
            end: i,
            left: sg > 0,
            grade: clamp(Math.round(1 / mx / 13), 1, 6),
            hair: ang > 2.1 && mx > 0.03
          });
        }
      }
      i++;
    }
  }

  // Gives every corner of the ground grid its height, and presses the road into the hills.
  buildHeights() {
    const side = MAP_CELLS + 1;
    const heights = (this.H = new Float32Array(side * side));
    const roadDistance = (this.D = new Float32Array(side * side).fill(999));
    const nearestPoint = new Int32Array(side * side).fill(-1);
    this.rut = this.def.deep ? new Float32Array(side * side * 3) : null;
    const reach = 13;
    for (let point = 0; point < this.M; point++) {
      const cellX = Math.round((this.px[point] + MAP_SIZE / 2) / CELL_SIZE);
      const cellZ = Math.round((this.pz[point] + MAP_SIZE / 2) / CELL_SIZE);
      for (let j = Math.max(0, cellZ - reach); j <= Math.min(MAP_CELLS, cellZ + reach); j++) {
        for (let i = Math.max(0, cellX - reach); i <= Math.min(MAP_CELLS, cellX + reach); i++) {
          const d = Math.hypot(
            i * CELL_SIZE - MAP_SIZE / 2 - this.px[point],
            j * CELL_SIZE - MAP_SIZE / 2 - this.pz[point]
          );
          const q = j * side + i;
          if (d < roadDistance[q]) {
            roadDistance[q] = d;
            nearestPoint[q] = point;
          }
        }
      }
    }
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const q = j * side + i;
        const x = i * CELL_SIZE - MAP_SIZE / 2;
        const z = j * CELL_SIZE - MAP_SIZE / 2;
        let height = this.base(x, z);
        const d = roadDistance[q];
        // Metres to the side of the road, and which way "sideways" is there. The ruts in the mud need this.
        const near = nearestPoint[q];
        if (this.rut) {
          const c = near < 0 ? 1 : Math.cos(this.yaw[near]);
          const s = near < 0 ? 0 : Math.sin(this.yaw[near]);
          this.rut[q * 3] = near < 0 ? 99 : (x - this.px[near]) * c - (z - this.pz[near]) * s;
          this.rut[q * 3 + 1] = c;
          this.rut[q * 3 + 2] = s;
        }
        if (nearestPoint[q] >= 0) {
          const isCity = this.paved;
          const blend = isCity
            ? smoothStep(HALF_ROAD + 4, HALF_ROAD + 7, d)
            : smoothStep(HALF_ROAD + 1.5, 31, d);
          // On the road, use the road height. From 7.5 to 31 metres away, blend into the hills.
          height = lerp(this.ph[nearestPoint[q]], height, blend);
          const lake = this.lakeAt(x, z);
          height +=
            (smoothStep(HALF_ROAD - 0.5, HALF_ROAD + 3, d) -
              0.55 * smoothStep(HALF_ROAD + 3, HALF_ROAD + 10, d)) *
            (isCity ? 0 : this.theme === 'mud' ? 0.45 : 0.95) *
            (1 - smoothStep(-0.12, 0, lake));
          // Bumps and mud holes on a rough road. Real height, so the car rocks over them.
          if (this.def.rough && d < 11) {
            const onRoad = (1 - smoothStep(7, 11, d)) * (1 - smoothStep(-0.1, 0.02, lake));
            const bump = (smoothNoise(x / 6.5, z / 6.5, this.def.seed + 3) - 0.5) * 0.85;
            height += (bump - 0.3 * this.puddleAt(x, z)) * this.def.rough * onRoad;
          }
        }
        heights[q] = height;
      }
    }
  }

  // Reads a grid at any x, z by blending the corners around that spot.
  sample(A, x, z) {
    const gx = clamp((x + MAP_SIZE / 2) / CELL_SIZE, 0, MAP_CELLS - 0.001);
    const gz = clamp((z + MAP_SIZE / 2) / CELL_SIZE, 0, MAP_CELLS - 0.001);
    const i = gx | 0;
    const j = gz | 0;
    const fx = gx - i;
    const fz = gz - j;
    const n = MAP_CELLS + 1;
    const q = j * n + i;
    const a = A[q];
    const c = A[q + 1];
    const b = A[q + n];
    const d = A[q + n + 1];
    return fx + fz < 1 ? a + (c - a) * fx + (b - a) * fz : d + (b - d) * (1 - fx) + (c - d) * (1 - fz);
  }

  // HOW HIGH THE GROUND IS at x, z. Cars, rivals and the camera all ask this, many times per frame.
  // This is what makes a car go up and down hills. extras.js adds the jump ramps on top.
  ground(x, z) {
    const height = this.sample(this.H, x, z);
    if (this.theme === 'gp') {
      return height < -0.6 ? Math.max(height, this.lakeY) : height + 0.03;
    }
    if (this.theme === 'city') {
      return height < -0.6
        ? Math.max(height, this.lakeY)
        : height + (this.sample(this.D, x, z) > HALF_ROAD + 0.35 ? 0.14 : 0.03);
    }
    return this.theme === 'mud' ? Math.max(height, this.lakeY - 1.4) : Math.max(height, this.lakeY);
  }

  // HOW SLIPPERY IT IS at x, z. mu = grip (lower slides more), drag = how much it slows you down,
  // kind = what flies up, print = how deep the tyre marks are. Change mu here to make ice or mud more slippery.
  // grip (1 = packed snow), drag and what the tyres throw up
  surface(x, z) {
    const roadDistance = this.sample(this.D, x, z);
    const height = this.sample(this.H, x, z);
    const wet = height < this.lakeY;
    if (this.theme === 'gp') {
      // Tarmac, then the red and white kerb, then gravel in the bends and grass (or sand) everywhere else.
      if (roadDistance < HALF_ROAD + 1.5) {
        return { mu: roadDistance < HALF_ROAD + 0.4 ? 1.38 : 1.25, drag: 0, kind: 'tar', print: 0 };
      }
      return this.gravelAt(x, z) > 0.5
        ? { mu: 0.75, drag: 0.75, kind: 'gravel', print: 0 }
        : { mu: 0.85, drag: 0.3, kind: this.def.ground === 'desert' ? 'gravel' : 'grass', print: 0 };
    }
    if (this.theme === 'city') {
      return roadDistance < HALF_ROAD + 0.4
        ? { mu: 1.38, drag: 0, kind: 'tar', print: 0 }
        : { mu: 1.25, drag: 0.05, kind: 'tar', print: 0 };
    }
    if (this.theme === 'mud') {
      if (wet) {
        return { mu: 0.7, drag: roadDistance < HALF_ROAD + 3 ? 0.16 : 0.9, kind: 'water', print: 0 };
      }
      const puddle = this.iceAt(x, z);
      if (this.def.deep && roadDistance < HALF_ROAD + 0.6) {
        // deep = the mud pulls at the wheels. Off-roaders feel it much less (see moveCar).
        return {
          mu: 0.84 - 0.22 * puddle,
          drag: 0.2 + 0.16 * puddle,
          deep: true,
          kind: puddle > 0.5 ? 'water' : 'mud',
          print: 1 - 0.7 * puddle
        };
      }
      return roadDistance < HALF_ROAD + 0.6
        ? {
            mu: 0.95 - 0.3 * puddle,
            drag: 0.03 + 0.1 * puddle,
            kind: puddle > 0.5 ? 'water' : 'mud',
            print: 1 - puddle
          }
        : { mu: 0.72, drag: 0.34, kind: 'mud', print: 0.7 };
    }
    if (wet) {
      return { mu: 0.5, drag: 0, kind: 'ice', print: 0.25 };
    }
    const ice = this.iceAt(x, z);
    return roadDistance < HALF_ROAD + 0.6
      ? { mu: 1 - 0.42 * ice, drag: 0, kind: ice > 0.5 ? 'ice' : 'snow', print: 1 - ice * 0.8 }
      : { mu: 0.78, drag: 0.36, kind: 'snow', print: 1 };
  }

  // Is this spot on the lake?
  onLake(x, z) {
    return this.sample(this.H, x, z) < this.lakeY;
  }

  // A 1024 x 1024 picture of the map for the ground colours: road, ice or puddles, shade, and rock on steep slopes.
  buildMap() {
    const n = (this.mapN = 1024);
    const d = (this.map = new Uint8Array(n * n * 4));
    const s = this.def.seed;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n) * MAP_SIZE - MAP_SIZE / 2;
        const z = ((j + 0.5) / n) * MAP_SIZE - MAP_SIZE / 2;
        const q = (j * n + i) * 4;
        const dist = this.sample(this.D, x, z);
        const edge = dist < 20 ? (smoothNoise(x / 3, z / 3, 3) - 0.5) * 1.6 : 0;
        const road = dist < 20 ? 1 - smoothStep(HALF_ROAD - 1.4, HALF_ROAD + 0.5, dist + edge) : 0;
        d[q] = road * 255;
        d[q + 1] = road > 0 ? road * this.puddleAt(x, z) * 255 : 0;
        d[q + 2] = 255;
        const e = 2.6;
        const sl =
          dist > HALF_ROAD + 6
            ? Math.hypot(
                this.sample(this.H, x + e, z) - this.sample(this.H, x - e, z),
                this.sample(this.H, x, z + e) - this.sample(this.H, x, z - e)
              ) /
              (2 * e)
            : 0;
        d[q + 3] =
          this.theme === 'gp'
            ? this.inGravel(x, z, dist) * 255
            : this.theme === 'city'
              ? smoothStep(0.5, 0.56, smoothNoise(x / 60, z / 60, s)) *
                smoothStep(HALF_ROAD + 5, HALF_ROAD + 6, dist) *
                255
              : smoothStep(0.42, 0.75, sl) * 255;
        if (this.paved) {
          d[q + 1] = 0;
        }
      }
    }
  }

  // Where the patches of ice or the puddles are, from 0 to 1. Deep mud has more of them.
  puddleAt(x, z) {
    const s = this.def.seed;
    const from = this.def.deep ? 0.53 : 0.6;
    return smoothStep(
      from,
      from + 0.08,
      smoothNoise(x / 19, z / 19, s + 40) * 0.8 + smoothNoise(x / 5, z / 5, s + 41) * 0.2
    );
  }

  // How icy (or wet, in mud worlds) the road is at x, z, from 0 to 1.
  iceAt(x, z) {
    const n = this.mapN;
    const i = clamp(((x / MAP_SIZE + 0.5) * n) | 0, 0, n - 1);
    const j = clamp(((z / MAP_SIZE + 0.5) * n) | 0, 0, n - 1);
    return this.map[(j * n + i) * 4 + 1] / 255;
  }

  // Is there gravel at x, z? Only on the F1 tracks.
  gravelAt(x, z) {
    const n = this.mapN;
    const i = clamp(((x / MAP_SIZE + 0.5) * n) | 0, 0, n - 1);
    const j = clamp(((z / MAP_SIZE + 0.5) * n) | 0, 0, n - 1);
    return this.map[(j * n + i) * 4 + 3] / 255;
  }

  // Darkens the ground under a tree, rock or house, so that it looks like it stands there.
  stampAO(x, z, r, s) {
    const n = this.mapN;
    const px = n / MAP_SIZE;
    const ci = (x / MAP_SIZE + 0.5) * n;
    const cj = (z / MAP_SIZE + 0.5) * n;
    const R = Math.ceil(r * px);
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        const a = Math.round(ci) + i;
        const b = Math.round(cj) + j;
        if (a < 0 || b < 0 || a >= n || b >= n) {
          continue;
        }
        const f = 1 - Math.hypot(a + 0.5 - ci, b + 0.5 - cj) / (r * px);
        if (f > 0) {
          const q = (b * n + a) * 4 + 2;
          this.map[q] *= 1 - s * f * f * (3 - 2 * f);
        }
      }
    }
  }

  // Places up to 2300 trees and 230 rocks. Each one is also put in this.hash, which lists what you can crash into.
  // The hash sorts things into 8 x 8 metre boxes, so a crash check only looks at things close by.
  buildScenery() {
    const r = seededRandom(this.def.seed * 77);
    const trees = (this.trees = []);
    const rocks = (this.rocks = []);
    this.hash = new Map();
    this.boxes = [];
    this.lamps = [];
    if (this.theme === 'city') {
      return this.cityScenery(r);
    }
    if (this.theme === 'gp') {
      return this.raceScenery(r);
    }
    const put = (x, z, rad) => {
      const k = (Math.floor(x / 8) + 200) * 1000 + Math.floor(z / 8) + 200;
      (this.hash.get(k) || this.hash.set(k, []).get(k)).push([x, z, rad]);
    };
    const ok = (x, z, m) =>
      Math.abs(x) < 372 &&
      Math.abs(z) < 372 &&
      this.sample(this.D, x, z) > HALF_ROAD + m &&
      this.lakeAt(x, z) < -0.05;
    for (let t = 0; t < 9000 && trees.length < 2300; t++) {
      let x;
      let z;
      // A bit more than half of the trees stand along the road. The rest are spread over the whole map.
      if (r() < 0.55) {
        const i = (r() * this.M) | 0;
        const a = this.yaw[i];
        const o = (HALF_ROAD + 4.5 + Math.pow(r(), 1.5) * 42) * (r() < 0.5 ? 1 : -1);
        x = this.px[i] + Math.cos(a) * o;
        z = this.pz[i] - Math.sin(a) * o;
      } else {
        x = (r() - 0.5) * 750;
        z = (r() - 0.5) * 750;
      }
      if (!ok(x, z, 4.2) || smoothNoise(x / 42, z / 42, this.def.seed + 60) < 0.34) {
        continue;
      }
      const h = 8 + r() * 10 + (r() < 0.15 ? 5 : 0);
      trees.push([x, z, h, r() * 6.28, r() < 0.5 ? 0 : 1, 0.82 + r() * 0.3]);
      put(x, z, 0.55);
      this.stampAO(x, z, h * 0.27, 0.55);
    }
    for (let t = 0; t < 1500 && rocks.length < 230; t++) {
      const i = (r() * this.M) | 0;
      const a = this.yaw[i];
      const o = (HALF_ROAD + 3 + r() * 30) * (r() < 0.5 ? 1 : -1);
      const x = this.px[i] + Math.cos(a) * o;
      const z = this.pz[i] - Math.sin(a) * o;
      if (!ok(x, z, 2.6)) {
        continue;
      }
      const s = 0.5 + r() * r() * 2;
      rocks.push([x, z, s, r() * 6.28]);
      // You can only crash into the bigger rocks.
      if (s > 0.8) {
        put(x, z, s * 0.95);
      }
      this.stampAO(x, z, s * 1.9, 0.5);
    }
  }

  // CRASH CHECK: does a circle at x, z touch a tree, rock, lamp or house?
  // Returns null for no, or [x direction, z direction, how deep] that pushes the car back out.
  hits(x, z, radius) {
    const a = Math.floor(x / 8);
    const b = Math.floor(z / 8);
    for (let i = a - 1; i <= a + 1; i++) {
      for (let j = b - 1; j <= b + 1; j++) {
        const obstacles = this.hash.get((i + 200) * 1000 + j + 200);
        if (obstacles) {
          for (const obstacle of obstacles) {
            // A house is a turned box. Push out through the nearest wall.
            if (obstacle.w) {
              const dx = x - obstacle.x;
              const dz = z - obstacle.z;
              const c = Math.cos(obstacle.a);
              const s = Math.sin(obstacle.a);
              const u = dx * c - dz * s;
              const v = dx * s + dz * c;
              const pu = obstacle.w / 2 + radius - Math.abs(u);
              const pv = obstacle.d / 2 + radius - Math.abs(v);
              if (pu > 0 && pv > 0) {
                if (pu < pv) {
                  const g = Math.sign(u) || 1;
                  return [g * c, -g * s, pu];
                }
                const g = Math.sign(v) || 1;
                return [g * s, g * c, pv];
              }
              continue;
            }
            // Trees, rocks and lamps are circles.
            const distance = Math.hypot(x - obstacle[0], z - obstacle[1]);
            if (distance < radius + obstacle[2]) {
              return [
                (x - obstacle[0]) / (distance || 1),
                (z - obstacle[1]) / (distance || 1),
                radius + obstacle[2] - distance
              ];
            }
          }
        }
      }
    }
    return null;
  }

  // Makes the 3D shapes you see: ground, lake, trees, rocks, poles, arrow boards, start gate, cabins and mountains.
  buildMeshes() {
    const A = this.assets;
    const G = this.group;
    const n = MAP_CELLS + 1;
    const T = A.theme(this.def.ground || this.theme);
    const city = this.theme === 'city';
    const gp = this.theme === 'gp';
    const wt = (this.worldTex = new THREE.DataTexture(this.map, this.mapN, this.mapN));
    wt.magFilter = THREE.LinearFilter;
    wt.minFilter = THREE.LinearMipmapLinearFilter;
    wt.generateMipmaps = true;
    wt.needsUpdate = true;
    shaderValues.tWorld.value = wt;
    const C = 36;
    const idx = [];
    for (let j = 0; j < C; j++) {
      for (let i = 0; i < C; i++) {
        const a = j * (C + 1) + i;
        const c = a + 1;
        const b = a + C + 1;
        const d = b + 1;
        idx.push(a, b, c, c, b, d);
      }
    }
    const ib = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    for (let cj = 0; cj < MAP_CELLS / C; cj++) {
      for (let ci = 0; ci < MAP_CELLS / C; ci++) {
        const P = new Float32Array((C + 1) * (C + 1) * 3);
        const R = this.rut && new Float32Array(P.length);
        const N = new Float32Array(P.length);
        let o = 0;
        for (let j = 0; j <= C; j++) {
          for (let i = 0; i <= C; i++, o += 3) {
            const I = ci * C + i;
            const J = cj * C + j;
            const q = J * n + I;
            const h = this.H;
            P[o] = I * CELL_SIZE - MAP_SIZE / 2;
            P[o + 1] = h[q];
            P[o + 2] = J * CELL_SIZE - MAP_SIZE / 2;
            const gx = (h[I < MAP_CELLS ? q + 1 : q] - h[I ? q - 1 : q]) / (2 * CELL_SIZE);
            const gz = (h[J < MAP_CELLS ? q + n : q] - h[J ? q - n : q]) / (2 * CELL_SIZE);
            const l = 1 / Math.hypot(gx, 1, gz);
            N[o] = -gx * l;
            N[o + 1] = l;
            N[o + 2] = -gz * l;
            if (R) {
              R.set(this.rut.subarray(q * 3, q * 3 + 3), o);
            }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        if (R) {
          g.setAttribute('rut', new THREE.BufferAttribute(R, 3));
        }
        g.setIndex(ib);
        const m = new THREE.Mesh(g, T.ground);
        m.receiveShadow = true;
        G.add(m);
      }
    }
    const L = this.def.lake;
    this.lake = new THREE.Mesh(new THREE.CircleGeometry(L.r * 1.3, 64).rotateX(-Math.PI / 2), T.water);
    this.lake.position.set(L.x, this.lakeY, L.z);
    this.lake.receiveShadow = true;
    G.add(this.lake);
    // instanced scenery in blocks, so the camera can cull it
    const M4 = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const inst = (list, geo, mat, block, place, shadow = true) => {
      const b = new Map();
      for (const t of list) {
        const k = Math.floor((t[0] + 400) / block) * 100 + Math.floor((t[1] + 400) / block);
        (b.get(k) || b.set(k, []).get(k)).push(t);
      }
      for (const l of b.values()) {
        const m = new THREE.InstancedMesh(geo, mat, l.length);
        l.forEach((t, i) => place(m, t, i));
        m.castShadow = shadow;
        m.receiveShadow = false;
        m.computeBoundingSphere();
        G.add(m);
      }
    };
    for (let v = 0; v < 2; v++) {
      inst(
        this.trees.filter(t => t[4] === v),
        A.pines[v],
        T.treeMat,
        95,
        (m, t, i) => {
          M4.compose(
            new THREE.Vector3(t[0], this.sample(this.H, t[0], t[1]) - 0.35, t[1]),
            Q.setFromAxisAngle(Y, t[3]),
            new THREE.Vector3(t[2], t[2], t[2])
          );
          m.setMatrixAt(i, M4);
          m.setColorAt(i, col.setScalar(t[5]));
        }
      );
    }
    inst(this.rocks, A.rock, T.rockMat, 190, (m, t, i) => {
      M4.compose(
        new THREE.Vector3(t[0], this.sample(this.H, t[0], t[1]) + t[2] * 0.12, t[1]),
        Q.setFromAxisAngle(Y, t[3]),
        new THREE.Vector3(t[2] * 1.25, t[2] * 0.85, t[2])
      );
      m.setMatrixAt(i, M4);
    });
    if (!this.paved) {
      this.plantGrass(inst);
    }
    const poles = [];
    if (city) {
      this.cityMeshes(inst);
    } else if (gp) {
      this.raceMeshes(inst);
    } else {
      for (let i = 0; i < this.M; i += 11) {
        for (const s of [-1, 1]) {
          const a = this.yaw[i];
          poles.push([
            this.px[i] + Math.cos(a) * s * (HALF_ROAD + 1.3),
            this.pz[i] - Math.sin(a) * s * (HALF_ROAD + 1.3)
          ]);
        }
      }
    }
    inst(poles, A.pole, A.poleMat, 190, (m, t, i) => {
      M4.makeTranslation(t[0], this.ground(t[0], t[1]), t[1]);
      m.setMatrixAt(i, M4);
    });
    // arrow boards outside the tight corners
    for (const c of this.notes) {
      if (c.grade <= (city ? 1 : gp ? 2 : 3)) {
        const i = Math.round((c.at + c.end) / 2) % this.M;
        const a = this.yaw[i];
        const s = c.left ? -1 : 1;
        for (let b = -1; b <= 1; b++) {
          const q = (i + b * 4 + this.M) % this.M;
          const o = s * (HALF_ROAD + (gp ? 13 : 2.4));
          const x = this.px[q] - Math.cos(this.yaw[q]) * o;
          const z = this.pz[q] + Math.sin(this.yaw[q]) * o;
          const m = new THREE.Mesh(A.board, A.boardMat[c.left ? 0 : 1]);
          m.position.set(x, this.ground(x, z) + 1.05, z);
          m.rotation.y = this.yaw[(q + this.M - 6) % this.M] + Math.PI;
          m.castShadow = true;
          G.add(m);
        }
      }
    }
    // start gate
    const gate = new THREE.Group();
    const y0 = this.ground(this.px[0], this.pz[0]);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.2, 0.7), A.gateMat);
      p.position.set(s * (HALF_ROAD + 1.6), 3.1, 0);
      p.castShadow = true;
      gate.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(HALF_ROAD * 2 + 3.9, 1.5, 0.5), [
      A.gateMat,
      A.gateMat,
      A.gateMat,
      A.gateMat,
      A.bannerMat,
      A.bannerMat
    ]);
    bar.position.y = 6.1;
    bar.castShadow = true;
    gate.add(bar);
    gate.position.set(this.px[0], y0, this.pz[0]);
    gate.rotation.y = this.yaw[0];
    gate.visible = !gp; // F1 tracks have their own start, with lights
    G.add(gate);
    // cabins with lit windows
    const r = seededRandom(this.def.seed * 5 + 1);
    let made = this.paved ? 9 : 0;
    for (let t = 0; t < 300 && made < 5; t++) {
      const i = (r() * this.M) | 0;
      const a = this.yaw[i];
      const s = r() < 0.5 ? 1 : -1;
      const o = s * (HALF_ROAD + 15);
      const x = this.px[i] + Math.cos(a) * o;
      const z = this.pz[i] - Math.sin(a) * o;
      if (this.sample(this.D, x, z) < HALF_ROAD + 12 || this.lakeAt(x, z) > -0.1 || this.hits(x, z, 5)) {
        continue;
      }
      const c = A.cabin.clone();
      c.position.set(x, this.sample(this.H, x, z) - 0.3, z);
      c.rotation.y = a + (s > 0 ? -Math.PI / 2 : Math.PI / 2);
      G.add(c);
      for (let u = -1; u <= 1; u++) {
        for (let w = -1; w <= 1; w++) {
          const k = (Math.floor((x + u * 2) / 8) + 200) * 1000 + Math.floor((z + w * 2) / 8) + 200;
          (this.hash.get(k) || this.hash.set(k, []).get(k)).push([x + u * 2, z + w * 2, 1.6]);
        }
      }
      made++;
    }
    // mountains
    const MA = 180;
    const MR = 16;
    const P = [];
    const I = [];
    for (let j = 0; j <= MR; j++) {
      for (let i = 0; i <= MA; i++) {
        const a = (i / MA) * Math.PI * 2;
        const t = j / MR;
        const rr = 400 + t * 1500;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const rd = 1 - Math.abs(2 * layeredNoise(x / 420 + 20, z / 420 + 20, this.def.seed, 5) - 0.95);
        P.push(
          x,
          12 +
            smoothStep(0, 0.55, t) * (Math.pow(rd, 2.2) * 440 + 40) +
            layeredNoise(x / 70, z / 70, 4, 3) * 50 * t,
          z
        );
        if (i < MA && j < MR) {
          const q = j * (MA + 1) + i;
          I.push(q, q + 1, q + MA + 1, q + 1, q + MA + 2, q + MA + 1);
        }
      }
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    mg.setIndex(I);
    mg.computeVertexNormals();
    G.add(new THREE.Mesh(mg, A.mountMat));
  }

  // GRASS beside the road: green and yellow tufts in mud worlds, a few dry straws in the snow.
  // It is made in blocks of 50 x 50 metres, and showGrass draws only the blocks close to you.
  plantGrass(inst) {
    const A = this.assets;
    const snow = this.theme === 'snow';
    const r = seededRandom(this.def.seed * 31 + 7);
    const tufts = [];
    const wanted = snow ? 1500 : isSmallScreen ? 7000 : 12000;
    for (let t = 0; t < wanted * 3 && tufts.length < wanted; t++) {
      const i = (r() * this.M) | 0;
      const a = this.yaw[i];
      const o = (HALF_ROAD + 0.9 + Math.pow(r(), 1.7) * 20) * (r() < 0.5 ? 1 : -1);
      const x = this.px[i] + Math.cos(a) * o + (r() - 0.5) * 2;
      const z = this.pz[i] - Math.sin(a) * o + (r() - 0.5) * 2;
      // Grass grows in patches, and never on the road or in the lake.
      if (
        this.sample(this.D, x, z) < HALF_ROAD + 0.8 ||
        this.lakeAt(x, z) > -0.05 ||
        smoothNoise(x / 9, z / 9, this.def.seed + 70) < 0.3 + r() * 0.25
      ) {
        continue;
      }
      tufts.push([x, z, 0.55 + r() * 0.75, r() * 6.28, r()]);
    }
    const M4 = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const before = this.group.children.length;
    inst(
      tufts,
      A.tuft,
      A.grassMat,
      50,
      (m, t, i) => {
        const s = t[2];
        M4.compose(
          new THREE.Vector3(t[0], this.sample(this.H, t[0], t[1]) - 0.04, t[1]),
          Q.setFromAxisAngle(Y, t[3]),
          new THREE.Vector3(s, s * (snow ? 0.8 : 1), s)
        );
        m.setMatrixAt(i, M4);
        m.setColorAt(
          i,
          snow ? col.setRGB(0.5, 0.4, 0.24) : col.setHSL(0.13 + t[4] * 0.1, 0.5, 0.2 + t[4] * 0.1)
        );
      },
      false
    );
    this.grass = this.group.children.slice(before);
    this.grass.forEach(m => (m.receiveShadow = true));
  }

  // Shows only the grass near x, z. Far away you would not see it anyway.
  showGrass(x, z, reach) {
    for (const m of this.grass || []) {
      const c = m.boundingSphere.center;
      m.visible = Math.hypot(c.x - x, c.z - z) < reach + m.boundingSphere.radius;
    }
  }

  // ---------- city ----------
  // City only: places the houses along the street, then trees and lamps on the pavement.
  cityScenery(r) {
    const add = o => {
      const R = Math.hypot(o.w, o.d) / 2 + 2;
      const a0 = Math.floor((o.x - R) / 8);
      const a1 = Math.floor((o.x + R) / 8);
      const b0 = Math.floor((o.z - R) / 8);
      const b1 = Math.floor((o.z + R) / 8);
      for (let i = a0; i <= a1; i++) {
        for (let j = b0; j <= b1; j++) {
          const k = (i + 200) * 1000 + j + 200;
          (this.hash.get(k) || this.hash.set(k, []).get(k)).push(o);
        }
      }
      this.boxes.push(o);
    };
    const clear = (x, z, w, d, a, m) => {
      const c = Math.cos(a);
      const s = Math.sin(a);
      for (let u = -1; u <= 1; u += 0.5) {
        for (let v = -1; v <= 1; v += 0.5) {
          const px = x + (c * u * w) / 2 + (s * v * d) / 2;
          const pz = z - (s * u * w) / 2 + (c * v * d) / 2;
          if (
            Math.abs(px) > 372 ||
            Math.abs(pz) > 372 ||
            this.sample(this.D, px, pz) < HALF_ROAD + m ||
            this.lakeAt(px, pz) > -0.06
          ) {
            return false;
          }
        }
      }
      const R = Math.hypot(w, d) / 2;
      for (const b of this.boxes) {
        if (Math.hypot(b.x - x, b.z - z) < (R + Math.hypot(b.w, b.d) / 2) * 0.8) {
          return false;
        }
      }
      return true;
    };
    const tall = (x, z) => {
      const t = smoothNoise(x / 110 + 5, z / 110 + 5, this.def.seed);
      return 9 + Math.pow(t, 2) * 75 * (this.def.corners ? 1 : 0.45) + r() * 9;
    };
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < this.M; i += 2) {
        for (const s of [-1, 1]) {
          const a = this.yaw[i];
          const w = 12 + r() * 14;
          const d = 11 + r() * 9;
          const o = s * (HALF_ROAD + 5.6 + d / 2);
          const x = this.px[i] + Math.cos(a) * o;
          const z = this.pz[i] - Math.sin(a) * o;
          if (r() < 0.9 && clear(x, z, d, w, a, 5.2)) {
            add({ x, z, w: d, d: w, a, h: tall(x, z), c: r() });
          }
        }
      }
    }
    for (let t = 0; t < 1400 && this.boxes.length < 420; t++) {
      const x = (r() - 0.5) * 730;
      const z = (r() - 0.5) * 730;
      const w = 14 + r() * 14;
      const d = 14 + r() * 14;
      if (this.sample(this.map3 || this.D, x, z) > HALF_ROAD + 22 && clear(x, z, w, d, 0, 18)) {
        add({ x, z, w, d, a: 0, h: tall(x, z) * 1.25, c: r() });
      }
    }
    for (let i = 0; i < this.M; i++) {
      for (const s of [-1, 1]) {
        const a = this.yaw[i];
        const at = o => [this.px[i] + Math.cos(a) * s * o, this.pz[i] - Math.sin(a) * s * o];
        const p = at(HALF_ROAD + 2.1);
        const wet = this.lakeAt(p[0], p[1]) > -0.1;
        const free = m => this.sample(this.D, m[0], m[1]) > HALF_ROAD + 0.9;
        if (i % 12 === (s > 0 ? 0 : 6) && !wet && free(p)) {
          const v = this.def.corners ? (r() < 0.5 ? 0 : 1) : 0;
          this.trees.push([p[0], p[1], v ? 7 + r() * 2 : 9 + r() * 4, r() * 6, v, 0.9 + r() * 0.2]);
          this.point(p[0], p[1], 0.3);
          this.stampAO(p[0], p[1], 2, 0.4);
        }
        if (i % 17 === (s > 0 ? 3 : 11)) {
          const q = at(HALF_ROAD + 1.2);
          if (free(q)) {
            this.lamps.push([q[0], q[1], a + (s > 0 ? Math.PI : 0)]);
            this.point(q[0], q[1], 0.2);
          }
        }
      }
    }
    for (const b of this.boxes) {
      this.stampAO(b.x, b.z, Math.max(b.w, b.d) * 0.85, 0.5);
    }
  }

  // Adds one round thing that you can crash into.
  point(x, z, rad) {
    const k = (Math.floor(x / 8) + 200) * 1000 + Math.floor(z / 8) + 200;
    (this.hash.get(k) || this.hash.set(k, []).get(k)).push([x, z, rad]);
  }

  // Lays a long strip along the whole road: tarmac, pavement or kerb. pts = [metres from the middle, height, place in the picture].
  ribbon(pts, mat, rep) {
    const M = this.M;
    const P = [];
    const N = [];
    const T = [];
    const I = [];
    const w = pts.length;
    for (let i = 0; i <= M; i++) {
      const m = i % M;
      const c = Math.cos(this.yaw[m]);
      const s = Math.sin(this.yaw[m]);
      pts.forEach((p, j) => {
        P.push(this.px[m] + c * p[0], p[1], this.pz[m] - s * p[0]);
        N.push(0, 1, 0);
        T.push(p[2], (i * this.ds) / rep);
        if (i < M && j < w - 1) {
          const q = i * w + j;
          I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1);
        }
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    g.setIndex(I);
    const o = new THREE.Mesh(g, mat);
    o.receiveShadow = true;
    this.group.add(o);
  }

  // City only: the 3D shapes of the street, pavements, houses, lamps and harbour rails.
  cityMeshes(inst) {
    const A = this.assets;
    const G = this.group;
    const M = this.M;
    const M4 = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const ribbon = (pts, mat, rep) => this.ribbon(pts, mat, rep);
    const H = HALF_ROAD;
    ribbon(
      [
        [-H - 0.05, 0.03, 0],
        [H + 0.05, 0.03, 1]
      ],
      A.tar,
      12
    );
    for (const s of [-1, 1]) {
      const e = [
        [H, 0.02, 0],
        [H + 0.02, 0.15, 0.03],
        [H + 0.3, 0.15, 0.09],
        [H + 3.9, 0.15, 1]
      ].map(p => [p[0] * s, p[1], p[2]]);
      ribbon(s > 0 ? e : e.reverse(), A.pave, 3.8);
    }
    inst(
      this.boxes.map(b => [b.x, b.z, b]),
      A.cube,
      A.facade,
      190,
      (m, t, i) => {
        const b = t[2];
        M4.compose(
          new THREE.Vector3(b.x, 0, b.z),
          Q.setFromAxisAngle(Y, b.a),
          new THREE.Vector3(b.w, b.h, b.d)
        );
        m.setMatrixAt(i, M4);
        m.setColorAt(
          i,
          col.setHSL(
            [0.07, 0.1, 0.04, 0.58, 0.02][(b.c * 5) | 0],
            0.12 + 0.25 * ((b.c * 37) % 1),
            0.3 + 0.38 * ((b.c * 91) % 1)
          )
        );
      }
    );
    inst(this.lamps, A.lamp, A.lampMat, 190, (m, t, i) => {
      M4.compose(new THREE.Vector3(t[0], 0.1, t[1]), Q.setFromAxisAngle(Y, t[2]), new THREE.Vector3(1, 1, 1));
      m.setMatrixAt(i, M4);
    });
    inst(
      this.lamps,
      A.pool,
      A.poolMat,
      190,
      (m, t, i) => {
        M4.makeTranslation(t[0] + Math.cos(t[2]) * 2.6, 0.2, t[1] - Math.sin(t[2]) * 2.6);
        m.setMatrixAt(i, M4);
      },
      false
    );
    const rail = [];
    for (let i = 0; i < M; i++) {
      for (const s of [-1, 1]) {
        const a = this.yaw[i];
        const o = s * (H + 3.7);
        const x = this.px[i] + Math.cos(a) * o;
        const z = this.pz[i] - Math.sin(a) * o;
        if (this.lakeAt(x, z) > -0.07 && this.sample(this.D, x, z) > H + 2.8) {
          rail.push([x, z, a]);
          this.point(x, z, 0.5);
        }
      }
    }
    inst(rail, A.rail, A.railMat, 190, (m, t, i) => {
      M4.compose(
        new THREE.Vector3(t[0], 0.1, t[1]),
        Q.setFromAxisAngle(Y, t[2]),
        new THREE.Vector3(1, 1, (this.ds / 2) * 1.06)
      );
      m.setMatrixAt(i, M4);
    });
  }

  // Frees the memory when you leave this world.
  dispose() {
    const keep = new Set(this.assets.shared);
    this.group.traverse(o => {
      if (o.isInstancedMesh) {
        o.dispose();
      }
      if (o.geometry && !keep.has(o.geometry)) {
        o.geometry.dispose();
      }
    });
    this.worldTex.dispose();
    this.group.removeFromParent();
  }
}

// Shapes and materials that are made once and used by every world.
function makeAssets() {
  shaderValues.tNoise.value = makeNoiseTexture();
  const A = {};
  A.pines = [makeTreeShape(0), makeTreeShape(1)];
  const themes = {};
  A.treeMat = theme => {
    const m = new THREE.MeshStandardMaterial({
      map: paintTrees(theme),
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 1
    });
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        'normal=normalize(vNormal);'
      );
    };
    return m;
  };
  A.theme = t =>
    themes[t] ||
    (themes[t] = {
      ground: makeGroundMaterial(new THREE.MeshStandardMaterial(), false, t),
      water: makeGroundMaterial(new THREE.MeshStandardMaterial(), true, t),
      treeMat: A.treeMat(t === 'gp' || t === 'desert' || t === 'deep' ? 'mud' : t),
      rockMat: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        color: t === 'snow' ? 0xffffff : 0x8d8878
      })
    });
  A.themes = themes;
  const rg = new THREE.IcosahedronGeometry(1, 2);
  const p = rg.attributes.position;
  const cols = [];
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const k = 0.72 + 0.5 * smoothNoise(v.x * 1.6 + 9, v.y * 1.6 + v.z * 1.9 + 9, 2);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  rg.computeVertexNormals();
  const nn = rg.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const s = smoothStep(0.35, 0.6, nn.getY(i));
    cols.push(lerp(0.14, 0.88, s), lerp(0.14, 0.91, s), lerp(0.16, 0.96, s));
  }
  rg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  A.rock = rg;
  // One tuft of grass: nine thin blades that lean outwards.
  const blades = [];
  const shades = [];
  const gr = seededRandom(5);
  for (let i = 0; i < 9; i++) {
    const a = gr() * 6.28;
    const d = gr() * 0.16;
    const h = 0.45 + gr() * 0.5;
    const lean = 0.12 + gr() * 0.25;
    const bx = Math.cos(a) * d;
    const bz = Math.sin(a) * d;
    const wx = Math.cos(a + 1.57) * 0.028;
    const wz = Math.sin(a + 1.57) * 0.028;
    const mx = bx + Math.cos(a) * lean * 0.35;
    const mz = bz + Math.sin(a) * lean * 0.35;
    const tip = [bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean];
    const A1 = [bx - wx, 0, bz - wz];
    const B1 = [bx + wx, 0, bz + wz];
    const A2 = [mx - wx * 0.8, h * 0.6, mz - wz * 0.8];
    const B2 = [mx + wx * 0.8, h * 0.6, mz + wz * 0.8];
    blades.push(...A1, ...B1, ...A2, ...A2, ...B1, ...B2, ...A2, ...B2, ...tip);
    for (const k of [0.35, 0.35, 0.9, 0.9, 0.35, 0.9, 0.9, 0.9, 1.5]) {
      shades.push(k, k, k);
    }
  }
  A.tuft = new THREE.BufferGeometry();
  A.tuft.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
  A.tuft.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  // All blades are lit from above like the ground, so they blend in with it.
  A.tuft.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      Array.from({ length: blades.length }, (_, i) => (i % 3 === 1 ? 1 : 0)),
      3
    )
  );
  A.grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    side: THREE.DoubleSide
  });
  A.grassMat.onBeforeCompile = s => {
    s.uniforms.uTime = shaderValues.uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 root=instanceMatrix[3].xyz;
        // Wind: the tips move, the roots do not. Far tufts shrink, so they do not pop up suddenly.
        transformed.xz+=vec2(sin(uTime*2.1+root.x*.35+root.z*.2),cos(uTime*1.7+root.z*.4))*position.y*position.y*.14;
        transformed*=smoothstep(88.,55.,distance(root,cameraPosition));`
      );
    // The back of a blade gets the same light as the front.
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'
    );
  };
  A.pole = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6).translate(0, 0.75, 0);
  A.poleMat = new THREE.MeshStandardMaterial({
    map: paintCanvas(8, 64, g => {
      g.fillStyle = '#ff4d14';
      g.fillRect(0, 0, 8, 64);
      g.fillStyle = '#fff';
      g.fillRect(0, 6, 8, 12);
      g.fillStyle = '#16181b';
      g.fillRect(0, 18, 8, 6);
    }),
    roughness: 0.6,
    emissive: 0xff4d14,
    emissiveIntensity: 0.12
  });
  A.board = new THREE.BoxGeometry(1.9, 0.95, 0.08);
  A.boardMat = [1, -1].map(
    d =>
      new THREE.MeshStandardMaterial({
        roughness: 0.6,
        map: paintCanvas(256, 128, g => {
          g.fillStyle = '#ff4d14';
          g.fillRect(0, 0, 256, 128);
          g.strokeStyle = '#fff';
          g.lineWidth = 22;
          for (let i = 0; i < 3; i++) {
            const x = 128 + (i - 1) * 74;
            g.beginPath();
            g.moveTo(x + d * 20, 18);
            g.lineTo(x - d * 20, 64);
            g.lineTo(x + d * 20, 110);
            g.stroke();
          }
        })
      })
  );
  A.gateMat = new THREE.MeshStandardMaterial({ color: 0xff4d14, roughness: 0.55 });
  A.bannerMat = new THREE.MeshStandardMaterial({
    roughness: 0.6,
    emissive: 0xffffff,
    emissiveIntensity: 0.15,
    map: paintCanvas(1024, 96, g => {
      g.fillStyle = '#ff4d14';
      g.fillRect(0, 0, 1024, 96);
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 4; j++) {
          g.fillStyle = (i + j) % 2 ? '#111' : '#fff';
          g.fillRect(i * 24, j * 24, 24, 24);
          g.fillRect(1024 - 192 + i * 24, j * 24, 24, 24);
        }
      }
      g.fillStyle = '#fff';
      g.font = '800 74px "Barlow Condensed",Arial Narrow,sans-serif';
      g.textAlign = 'center';
      g.fillText(GAME_NAME.toUpperCase(), 512, 74);
    })
  });
  A.bannerMat.emissiveMap = A.bannerMat.map;
  makeRaceAssets(A);
  const cab = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6d1f18, roughness: 0.9 });
  const sn = new THREE.MeshStandardMaterial({ color: 0xe6ecf5, roughness: 0.95 });
  const win = new THREE.MeshStandardMaterial({ color: 0x221100, emissive: 0xffa84a, emissiveIntensity: 2.2 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.9 });
  const add = (g, m, x, y, z, rz = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.z = rz;
    o.castShadow = true;
    cab.add(o);
    return g;
  };
  const cg = [];
  cg.push(
    add(new THREE.BoxGeometry(5.4, 3, 6.4), wood, 0, 1.5, 0),
    add(
      new THREE.CylinderGeometry(0.01, 3.05, 1.7, 4, 1).rotateY(Math.PI / 4).scale(1.25, 1, 1.48),
      wood,
      0,
      3.8,
      0
    )
  );
  for (const s of [-1, 1]) {
    cg.push(add(new THREE.BoxGeometry(3.9, 0.38, 7.3), sn, s * 1.55, 3.95, 0, -s * 0.56));
  }
  cg.push(add(new THREE.BoxGeometry(0.6, 1.6, 0.6), trim, 1.2, 5, -1.4));
  for (const z of [-1.6, 1.6]) {
    cg.push(
      add(new THREE.BoxGeometry(0.1, 1.25, 1.35), trim, 2.72, 1.7, z),
      add(new THREE.BoxGeometry(0.14, 0.95, 1.05), win, 2.72, 1.7, z),
      add(new THREE.BoxGeometry(0.1, 1.25, 1.35), trim, -2.72, 1.7, z),
      add(new THREE.BoxGeometry(0.14, 0.95, 1.05), win, -2.72, 1.7, z)
    );
  }
  A.cabin = cab;
  A.mountMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: shaderValues,
    vertexShader:
      'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vP,vN;uniform vec3 uSun,uSunCol,uZen,uHor,uGlow;uniform vec3 uRockC,uTopC;uniform sampler2D tNoise;
    void main(){vec3 n=normalize(vN);if(n.y<0.)n=-n;vec4 a=texture2D(tNoise,vP.xz/310.),b=texture2D(tNoise,vec2(vP.x+vP.z,vP.y*1.6)/170.);n=normalize(n+vec3(a.g-.5,0.,a.b-.5)*.9+vec3(b.g-.5,0.,b.b-.5)*.7);
    float sn=smoothstep(.38,.62,n.y+(b.r-.5)*.5);vec3 al=mix(uRockC,uTopC,sn);
    vec3 c=al*(uSunCol*max(dot(n,uSun),0.)*.95+(uZen*.9+uHor*.45));float hz=clamp(length(vP.xz)/2300.+.16-vP.y*.00045,0.,.86);
    gl_FragColor=vec4(mix(c,uHor+uGlow*.06,hz),1.);}`
  });
  // city kit
  A.tar = new THREE.MeshStandardMaterial({
    roughness: 0.82,
    map: paintCanvas(1024, 1024, (g, w, h) => {
      g.fillStyle = '#5a5b5d';
      g.fillRect(0, 0, w, h);
      const r = seededRandom(3);
      for (let i = 0; i < 52000; i++) {
        const q = (66 + r() * 54) | 0;
        g.fillStyle = `rgba(${q},${q},${q + 2},.55)`;
        g.fillRect(r() * w, r() * h, 2, 2);
      }
      for (const x of [0.17, 0.33, 0.67, 0.83]) {
        const q = g.createLinearGradient((x - 0.05) * w, 0, (x + 0.05) * w, 0);
        q.addColorStop(0, 'rgba(15,15,16,0)');
        q.addColorStop(0.5, 'rgba(15,15,16,.38)');
        q.addColorStop(1, 'rgba(15,15,16,0)');
        g.fillStyle = q;
        g.fillRect((x - 0.05) * w, 0, 0.1 * w, h);
      }
      g.fillStyle = '#e6e4dc';
      g.fillRect(0.035 * w, 0, 0.011 * w, h);
      g.fillRect(0.954 * w, 0, 0.011 * w, h);
      g.fillStyle = '#e8b32a';
      g.fillRect(0.487 * w, 0, 0.009 * w, h);
      g.fillRect(0.504 * w, 0, 0.009 * w, h);
      g.fillStyle = '#e6e4dc';
      g.fillRect(0.262 * w, 0, 0.008 * w, h * 0.34);
      g.fillRect(0.732 * w, 0, 0.008 * w, h * 0.34);
    })
  });
  A.pave = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    side: THREE.DoubleSide,
    map: paintCanvas(256, 256, g => {
      const r = seededRandom(8);
      g.fillStyle = '#9a968e';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          const q = (140 + r() * 22) | 0;
          g.fillStyle = `rgb(${q},${q - 3},${q - 9})`;
          g.fillRect(24 + i * 58 + 1, j * 64 + 1, 56, 62);
        }
      }
      g.fillStyle = '#bcb9b2';
      g.fillRect(0, 0, 22, 256);
    })
  });
  for (const m of [A.tar.map, A.pave.map]) {
    m.wrapS = m.wrapT = THREE.RepeatWrapping;
    m.anisotropy = 8;
  }
  A.cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  A.facade = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  A.uLit = { value: 0 };
  A.facade.onBeforeCompile = s => {
    s.uniforms.uLit = A.uLit;
    s.uniforms.tNoise = shaderValues.tNoise;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vB,vBn;varying float vS;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vB=position*sc;vBn=normal;vS=fract(instanceMatrix[3].x*.173+instanceMatrix[3].z*.317);'
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vB,vBn;varying float vS;uniform float uLit;uniform sampler2D tNoise;float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}'
      )
      .replace(
        '#include <map_fragment>',
        `float wall=step(abs(vBn.y),.5),u=abs(vBn.x)>.5?vB.z:vB.x; vec2 gs=vec2(2.5+floor(vS*3.)*.5,3.3),c=vec2(u+60.,vB.y-.2)/gs,f=fract(c),id=floor(c); float shop=step(vB.y,3.5);
        float px=fwidth(c.x)*1.2+.005,py=fwidth(c.y)*1.2+.005; vec2 b0=mix(vec2(.2,.24),vec2(.05,.12),max(shop,step(.72,vS))),b1=mix(vec2(.8,.84),vec2(.95,.82),max(shop,step(.72,vS)));
        float wn=wall*smoothstep(b0.x-px,b0.x+px,f.x)*(1.-smoothstep(b1.x-px,b1.x+px,f.x))*smoothstep(b0.y-py,b0.y+py,f.y)*(1.-smoothstep(b1.y-py,b1.y+py,f.y));
        float rn=h21(id+floor(vS*97.)); float lit=step(1.-(.42+shop*.45),rn)*uLit; float dirt=texture2D(tNoise,vec2(u,vB.y)/19.).r;
        diffuseColor.rgb*=mix(.72,1.12,dirt)*mix(1.,.55,smoothstep(3.,0.,vB.y)*wall*.6); diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(.45),vec3(1.),wall),vec3(.025,.035,.045),wn);
        vec3 glow=wn*lit*mix(mix(vec3(1.,.62,.28),vec3(.72,.86,1.),step(.8,fract(rn*17.))),.5+.5*cos(6.28*(vec3(.0,.33,.67)+fract(rn*5.))),shop*.55)*mix(1.25,.5+.9*step(.18,fract(f.x*3.))*(.25+.75*smoothstep(.1,.75,texture2D(tNoise,vec2(u,vB.y)/2.3).r)),shop);`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.88,.1,wn);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;');
  };
  A.lamp = mergeParts([
    [new THREE.CylinderGeometry(0.06, 0.1, 7, 6), [0, 3.5, 0], 0x2a2d30],
    [new THREE.BoxGeometry(2.6, 0.1, 0.1), [1.25, 6.95, 0], 0x2a2d30],
    [new THREE.BoxGeometry(0.9, 0.12, 0.34), [2.5, 6.9, 0], 0xfff0d0]
  ]);
  A.lampMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  A.lampMat.onBeforeCompile = s => {
    s.uniforms.uLit = A.uLit;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLit;')
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance+=step(.6,vColor.r)*uLit*vec3(7.,4.6,2.4);'
      );
  };
  A.pool = new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2);
  A.poolMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uLit: A.uLit },
    vertexShader:
      'varying vec2 vU;void main(){vU=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 vU;uniform float uLit;void main(){float d=max(0.,1.-length(vU)*2.);gl_FragColor=vec4(vec3(1.,.62,.3)*d*d*uLit*.16,1.);}'
  });
  A.rail = mergeParts([
    [new THREE.BoxGeometry(0.14, 0.34, 2), [0, 0.72, 0], 0xb9bec4],
    [new THREE.BoxGeometry(0.12, 0.8, 0.12), [0, 0.4, 0], 0x6c7278]
  ]);
  A.railMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6 });
  A.shared = [
    ...A.pines,
    A.tuft,
    A.cube,
    A.lamp,
    A.pool,
    A.rail,
    A.rock,
    A.pole,
    A.board,
    A.seats,
    A.tyres,
    ...cg
  ];
  return A;
}
