// THE WATER WORLDS: a sea you can race on top of with a boat, and dive into with a submarine.
// Made like the other worlds: course -> heights of the sea floor and islands -> the 3D shapes you see.
// It uses the same short names as world.js and flight.js (M, px, py, pz, yaw, H, D, rings).
'use strict';

// SIZE: 1280 x 1280 metres, with open sea outside. The water surface is at height 0.
const SEA_SIZE = 1280;
const SEA_CELLS = 256;
const SEA_CELL = SEA_SIZE / SEA_CELLS;
// The course is 22 metres wide: 11 metres on each side of the middle.
const HALF_SEA_LANE = 11;

// THE TWO WATER WORLDS. waves = how rough the sea is. clear = how clear the water is (lower is clearer).
//   shallow, deep = colours of the water       fogFar = how thick the water looks when you are under it
const SEAS = [
  {
    theme: 'water',
    kind: 'bay',
    name: 'Coral Bay',
    note: 'Islands, corals and fish',
    seed: 14,
    waves: 0.8,
    clear: 0.16,
    shallow: [0.06, 0.55, 0.55],
    deep: [0.005, 0.11, 0.2],
    under: [0.02, 0.27, 0.38],
    fogFar: 0.014,
    sand: 0xd9c08c,
    rock: 0x6f665a,
    top: 0x4c6a2c
  },
  {
    theme: 'water',
    kind: 'ice',
    name: 'Iceberg Sound',
    note: 'Big waves, ice and ruins',
    seed: 47,
    waves: 1.45,
    clear: 0.24,
    shallow: [0.1, 0.42, 0.5],
    deep: [0.008, 0.075, 0.125],
    under: [0.03, 0.2, 0.28],
    fogFar: 0.017,
    sand: 0x7d8a8c,
    rock: 0x4b525c,
    top: 0xe6edf7
  }
];

// THE RIVER (see river.js). pts = the points [x, z] that the river runs through. haze = how misty the air is.
// light = the light that suits it best (1 = evening).
const RIVERS = [
  {
    theme: 'water',
    kind: 'river',
    light: 1,
    name: 'River Rally',
    note: 'Village, bridges, calm water',
    seed: 29,
    waves: 0.2,
    clear: 0.3,
    haze: 1.25,
    shallow: [0.05, 0.25, 0.19],
    deep: [0.006, 0.085, 0.075],
    under: [0.03, 0.17, 0.14],
    fogFar: 0.03,
    sand: 0x8b7a5a,
    rock: 0x6a655c,
    top: 0x6f7a2e,
    // prettier-ignore
    pts: [
      [0, -400], [140, -410], [280, -365], [395, -260], [415, -115], [325, 0], [200, 30], [120, 115],
      [190, 220], [330, 262], [385, 365], [265, 440], [100, 425], [-20, 335], [-130, 270], [-260, 330],
      [-390, 290], [-420, 150], [-320, 60], [-180, 45], [-90, -45], [-150, -150], [-290, -175],
      [-400, -265], [-330, -390], [-160, -420]
    ]
  }
];

// ---------- waves ----------
// The sea is four long waves added together. Each one: [direction x, direction z, metres between tops, height, speed].
const WAVES = [
  [0.8, 0.6, 46, 0.3, 1],
  [-0.45, 0.89, 27, 0.17, 1],
  [0.97, -0.26, 15, 0.09, 1],
  [-0.7, -0.71, 8.5, 0.045, 1]
].map(([x, z, length, height]) => {
  const k = (Math.PI * 2) / length;
  // Long waves travel faster than short ones, like on a real sea.
  return { x: x * k, z: z * k, height, speed: Math.sqrt(9.8 * k) };
});
const waveStrength = { value: 1 };

// HOW HIGH THE WATER IS at x, z right now. Boats float on this.
function waveHeight(x, z) {
  const time = shaderValues.uTime.value;
  let height = 0;
  for (const wave of WAVES) {
    height += wave.height * Math.sin(wave.x * x + wave.z * z + wave.speed * time);
  }
  return height * waveStrength.value;
}

// The same waves for the graphics chip, so what you see is what the boat floats on. xyz = slope x, height, slope z.
const WAVE_SHADER =
  'uniform float uTime,uWave;\nvec3 seaWave(vec2 p){vec3 r=vec3(0.);float a;\n' +
  WAVES.map(
    w =>
      `a=${w.x.toFixed(5)}*p.x+${w.z.toFixed(5)}*p.y+${w.speed.toFixed(5)}*uTime;r+=vec3(${(w.x * w.height).toFixed(5)}*cos(a),${w.height.toFixed(5)}*sin(a),${(w.z * w.height).toFixed(5)}*cos(a));`
  ).join('\n') +
  '\nreturn r*uWave;}\n';

// The bright moving lines that the sun draws on the sea floor.
const CAUSTIC_SHADER =
  'float caustic(vec2 p){vec2 w=texture2D(tNoise,p/31.+uTime*.006).gb-.5;float a=texture2D(tNoise,p/23.+w*.25+uTime*vec2(.011,.007)).r,b=texture2D(tNoise,p/19.-w*.25-uTime*vec2(.008,.012)).r;return exp(-abs(a-b)*26.);}\n';

// ---------- the world ----------
class WaterWorld {
  constructor(index, assets) {
    this.index = index;
    this.def = WORLDS[index];
    this.theme = 'water';
    this.water = true;
    this.fly = false;
    this.edge = 600;
    this.wide = 2;
    this.mapReach = 440;
    this.assets = assets;
    this.group = new THREE.Group();
    this.lakeY = 0;
    this.notes = [];
    this.boxes = [];
    this.trash = [];
    waveStrength.value = this.def.waves;
    this.path();
    this.heights();
    this.scenery();
    this.meshes();
  }

  // The course: a wavy loop. px, pz = the line that boats follow. py = how deep the submarine course is there.
  path() {
    const seed = this.def.seed;
    const river = this.def.kind === 'river';
    const points = (this.def.pts || []).map(p => new THREE.Vector3(p[0], 0, p[1]));
    for (let i = 0; i < 20 && !river; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const radius = 330 * (1 + 0.2 * Math.sin(3 * angle + seed) + 0.13 * Math.sin(5 * angle + seed * 2));
      points.push(new THREE.Vector3(Math.sin(angle) * radius, 0, Math.cos(angle) * radius));
    }
    const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
    curve.arcLengthDivisions = 1200;
    const length = (this.len = curve.getLength());
    const pointCount = (this.M = Math.round(length / 2.5));
    this.ds = length / pointCount;
    for (const name of ['px', 'py', 'pz', 'yaw', 'pit', 'k', 'vmax']) {
      this[name] = new Float32Array(pointCount);
    }
    for (let i = 0; i < pointCount; i++) {
      const p = curve.getPointAt(i / pointCount);
      const t = (i / pointCount) * Math.PI * 2;
      this.px[i] = p.x;
      this.pz[i] = p.z;
      // The submarine course goes up and down between 1 and 17 metres deep. It starts near the surface.
      // The river is not that deep, so there it stays between 1.5 and 4 metres.
      this.py[i] = river
        ? -2.7 + 1.2 * Math.cos(t * 6)
        : Math.min(-1, -9 + 7 * Math.cos(t * 3) + 2.5 * Math.sin(t * 7));
    }
    for (let i = 0; i < pointCount; i++) {
      const after = (i + 1) % pointCount;
      const before = (i + pointCount - 1) % pointCount;
      const dx = this.px[after] - this.px[before];
      const dz = this.pz[after] - this.pz[before];
      this.yaw[i] = Math.atan2(dx, dz);
      this.pit[i] = Math.atan2(this.py[after] - this.py[before], Math.hypot(dx, dz));
    }
    for (let i = 0; i < pointCount; i++) {
      const turn = wrap(this.yaw[(i + 4) % pointCount] - this.yaw[(i + pointCount - 4) % pointCount]);
      this.k[i] = turn / (8 * this.ds);
      // How fast a boat can take the bend.
      this.vmax[i] = Math.min(60, Math.sqrt(19 / Math.max(0.004, Math.abs(this.k[i]))));
    }
    for (let round = 0; round < 2; round++) {
      for (let i = pointCount - 1; i >= 0; i--) {
        const next = this.vmax[(i + 1) % pointCount];
        this.vmax[i] = Math.min(this.vmax[i], Math.sqrt(next * next + 2 * 6 * this.ds));
      }
    }
    // Rings for the submarine.
    this.rings = [];
    const ringCount = 16;
    for (let i = 1; i <= ringCount; i++) {
      this.rings.push(Math.round((i * pointCount) / ringCount) % pointCount);
    }
  }

  // Heights of the sea floor and the islands, on a grid. Below 0 is under water.
  heights() {
    const side = SEA_CELLS + 1;
    const heights = (this.H = new Float32Array(side * side));
    const fromCourse = (this.D = new Float32Array(side * side).fill(200));
    const courseDepth = new Float32Array(side * side);
    const reach = 26;
    for (let point = 0; point < this.M; point++) {
      const cellX = Math.round((this.px[point] + SEA_SIZE / 2) / SEA_CELL);
      const cellZ = Math.round((this.pz[point] + SEA_SIZE / 2) / SEA_CELL);
      for (let j = Math.max(0, cellZ - reach); j <= Math.min(SEA_CELLS, cellZ + reach); j++) {
        for (let i = Math.max(0, cellX - reach); i <= Math.min(SEA_CELLS, cellX + reach); i++) {
          const d = Math.hypot(
            i * SEA_CELL - SEA_SIZE / 2 - this.px[point],
            j * SEA_CELL - SEA_SIZE / 2 - this.pz[point]
          );
          const q = j * side + i;
          if (d < fromCourse[q]) {
            fromCourse[q] = d;
            courseDepth[q] = this.py[point];
          }
        }
      }
    }
    const seed = this.def.seed;
    const ice = this.def.kind === 'ice';
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const q = j * side + i;
        const x = i * SEA_CELL - SEA_SIZE / 2;
        const z = j * SEA_CELL - SEA_SIZE / 2;
        const d = fromCourse[q];
        // The sea floor: soft hills, 20 to 34 metres down, with small bumps.
        let height =
          -33 +
          layeredNoise(x / 150 + 7, z / 150 + 7, seed, 4) * 20 +
          (layeredNoise(x / 22, z / 22, seed + 4, 3) - 0.45) * 5;
        // Islands rise out of the sea, away from the course.
        const island = smoothStep(0.5, 0.68, layeredNoise(x / 130 + 3, z / 130 + 3, seed + 11, 4) + 0.06);
        const away = smoothStep(34, 90, d);
        const hill = (ice ? 46 : 24) * (0.5 + layeredNoise(x / 40, z / 40, seed + 2, 4));
        height = lerp(height, hill, island * away);
        // A flat beach where the land meets the water.
        if (!ice && height > -5 && height < 4) {
          height = height * 0.45 + 0.2;
        }
        // Keep the course open: at least 7 metres of water under the submarine.
        height = Math.min(height, courseDepth[q] - 8 + Math.max(0, d - 15) * 1.1);
        height = Math.min(height, -3.5 + Math.max(0, d - 20) * 0.5);
        // Towards the edge of the map the floor sinks into the dark.
        const rim = Math.max(Math.abs(x), Math.abs(z));
        heights[q] = lerp(height, -46, smoothStep(SEA_SIZE / 2 - 110, SEA_SIZE / 2 - 10, rim));
      }
    }
  }

  // Reads a grid at any x, z by blending the corners around that spot.
  sample(grid, x, z) {
    const side = SEA_CELLS + 1;
    const gx = clamp((x + SEA_SIZE / 2) / SEA_CELL, 0, SEA_CELLS - 0.001);
    const gz = clamp((z + SEA_SIZE / 2) / SEA_CELL, 0, SEA_CELLS - 0.001);
    const i = gx | 0;
    const j = gz | 0;
    const fx = gx - i;
    const fz = gz - j;
    const q = j * side + i;
    const a = grid[q];
    const c = grid[q + 1];
    const b = grid[q + side];
    const d = grid[q + side + 1];
    return fx + fz < 1 ? a + (c - a) * fx + (b - a) * fz : d + (b - d) * (1 - fx) + (c - d) * (1 - fz);
  }

  // Height of the sea floor or the island at x, z.
  at(x, z) {
    return this.sample(this.H, x, z);
  }

  // What a boat stands on: the top of the waves, or the beach.
  ground(x, z) {
    return Math.max(waveHeight(x, z), this.at(x, z));
  }

  // Water is the same everywhere: slippery, and it slows you down a little.
  surface() {
    return { mu: 0.95, drag: 0.015, kind: 'sea', print: 0 };
  }

  // The coin and ramp code asks for a lake. Here everything is one.
  lakeAt() {
    return -1;
  }

  // CRASH CHECK. Boats are at y = 0, submarines deeper. Land counts as a wall for boats.
  hits(x, z, radius, y = 0) {
    for (const thing of this.solid) {
      const d = Math.hypot(x - thing.x, z - thing.z);
      const reach = thing.r + radius;
      if (d < reach && y < thing.top + radius && y > thing.bottom - radius) {
        return [(x - thing.x) / (d || 1), (z - thing.z) / (d || 1), reach - d];
      }
    }
    if (y > -1 && this.at(x, z) > -0.9) {
      // Push back towards deeper water: the way the beach slopes down.
      const e = 3;
      const gx = this.at(x - e, z) - this.at(x + e, z);
      const gz = this.at(x, z - e) - this.at(x, z + e);
      const l = Math.hypot(gx, gz) || 1;
      return [gx / l, gz / l, clamp((this.at(x, z) + 0.9) * 1.5, 0.05, 1.5)];
    }
    return null;
  }

  // Decides where palms, icebergs, rocks, corals, seaweed and ruins stand.
  scenery() {
    const r = seededRandom(this.def.seed * 31);
    const ice = this.def.kind === 'ice';
    this.solid = [];
    this.palms = [];
    this.rocks = [];
    this.bergs = [];
    this.corals = [[], [], [], []];
    this.weeds = [];
    this.pillars = [];
    const near = (x, z) => this.sample(this.D, x, z);
    const beside = (point, o) => [
      this.px[point] + Math.cos(this.yaw[point]) * o,
      this.pz[point] - Math.sin(this.yaw[point]) * o
    ];
    if (ice) {
      // Icebergs, close enough to the course to be exciting.
      for (let t = 0; t < 900 && this.bergs.length < 34; t++) {
        const point = (r() * this.M) | 0;
        const size = 5 + r() * r() * 17;
        const [x, z] = beside(point, (HALF_SEA_LANE + 8 + size + r() * 70) * (r() < 0.5 ? 1 : -1));
        if (
          near(x, z) < HALF_SEA_LANE + 5 + size ||
          this.at(x, z) > -6 ||
          this.bergs.some(b => Math.hypot(b.x - x, b.z - z) < b.r + size + 4)
        ) {
          continue;
        }
        const berg = { x, z, r: size, top: size * (0.7 + r() * 0.5), bottom: -size * 0.8, turn: r() * 6 };
        this.bergs.push(berg);
        this.solid.push({ x, z, r: size * 0.86, top: berg.top, bottom: berg.bottom });
      }
    } else {
      for (let t = 0; t < 16000 && this.palms.length < 420; t++) {
        const x = (r() - 0.5) * (SEA_SIZE - 260);
        const z = (r() - 0.5) * (SEA_SIZE - 260);
        const y = this.at(x, z);
        if (y > 1 && y < 26 && Math.abs(this.at(x + 3, z) - y) < 3) {
          this.palms.push([x, y, z, 0.75 + r() * 0.6, r() * 6.28]);
        }
      }
    }
    // Rocks that stick out of the water beside the course.
    for (let t = 0; t < 500 && this.rocks.length < (ice ? 16 : 30); t++) {
      const point = (r() * this.M) | 0;
      const size = 1.6 + r() * 3.6;
      const [x, z] = beside(point, (HALF_SEA_LANE + 5 + size + r() * 30) * (r() < 0.5 ? 1 : -1));
      if (near(x, z) < HALF_SEA_LANE + 3 + size) {
        continue;
      }
      this.rocks.push([x, -0.6, z, size, r() * 6.28]);
      this.solid.push({ x, z, r: size * 1.05, top: size, bottom: -size * 1.2 });
    }
    // Life on the sea floor, mostly near the submarine course.
    for (let t = 0; t < 9000; t++) {
      const point = (r() * this.M) | 0;
      const [x, z] = beside(point, (r() - 0.5) * 90);
      const y = this.at(x, z);
      if (y > -4) {
        continue;
      }
      const patch = smoothNoise(x / 26, z / 26, this.def.seed + 8);
      if (patch > (ice ? 0.6 : 0.5) && t % 2 === 0) {
        this.corals[(r() * 4) | 0].push([x, y, z, 0.7 + r() * 1.7, r() * 6.28, r()]);
      } else if (patch < 0.42) {
        this.weeds.push([x, y, z, 2 + r() * (ice ? 3 : 6), r() * 6.28]);
      }
    }
    // Boulders on the floor.
    for (let i = 0; i < 150; i++) {
      const [x, z] = beside((r() * this.M) | 0, (r() - 0.5) * 110);
      const size = 0.8 + r() * r() * 5;
      this.rocks.push([x, this.at(x, z) + size * 0.2, z, size, r() * 6.28]);
    }
    // Old stone pillars with arches on top. The submarine course goes between them.
    for (let i = 0; i < 9; i++) {
      const point = Math.round(((i + 0.5) / 9) * this.M);
      const floor = this.at(this.px[point], this.pz[point]);
      if (this.py[point] > -6) {
        continue;
      }
      const top = Math.min(-2, this.py[point] + 9);
      for (const s of [-1, 1]) {
        const [x, z] = beside(point, s * 10.5);
        this.pillars.push([x, this.at(x, z) - 1, z, top, this.yaw[point], point, s, floor]);
        this.solid.push({ x, z, r: 1.5, top, bottom: -60 });
      }
    }
  }

  // Makes the 3D shapes.
  meshes() {
    const G = this.group;
    const def = this.def;
    const A = this.assets;
    const ice = def.kind === 'ice';
    const kit = seaKit();
    const side = SEA_CELLS + 1;
    const H = this.H;
    const keep = thing => {
      this.trash.push(thing);
      return thing;
    };

    // A picture of the depth, so the water can be clear where it is shallow.
    const depth = new Uint16Array(side * side);
    for (let i = 0; i < depth.length; i++) {
      depth[i] = THREE.DataUtils.toHalfFloat(H[i]);
    }
    const depthMap = keep(new THREE.DataTexture(depth, side, side, THREE.RedFormat, THREE.HalfFloatType));
    depthMap.magFilter = depthMap.minFilter = THREE.LinearFilter;
    depthMap.needsUpdate = true;

    // ----- sea floor and islands -----
    const colours = {
      cSand: { value: new THREE.Color(def.sand) },
      cRock: { value: new THREE.Color(def.rock) },
      cTop: { value: new THREE.Color(def.top) },
      uIce: { value: ice ? 1 : 0 }
    };
    const floorMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.95 }));
    floorMat.onBeforeCompile = s => {
      Object.assign(s.uniforms, colours, {
        tNoise: shaderValues.tNoise,
        uTime: shaderValues.uTime,
        uSunCol: shaderValues.uSunCol,
        fNormal: effects.normal
      });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW,vGN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vGN=normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vW,vGN;uniform sampler2D tNoise;uniform float uTime,uIce,fNormal;uniform vec3 cSand,cRock,cTop,uSunCol;\n' +
            CAUSTIC_SHADER
        )
        .replace(
          '#include <map_fragment>',
          `vec4 a=texture2D(tNoise,vW.xz/19.),b=texture2D(tNoise,vW.xz/83.),c=texture2D(tNoise,vW.xz/4.3);
          float up=normalize(vGN).y+(a.r-.5)*.3;
          // Small sand waves on the floor.
          float sandWave=sin(vW.x*1.6+vW.z*.9+a.r*9.+b.g*14.);
          vec3 sand=cSand*(.72+.35*a.r+.1*c.r+sandWave*.06*step(vW.y,-1.));
          vec3 rock=cRock*(.5+.9*c.r)*(.7+.6*a.r);
          vec3 green=cTop*(.5+.8*a.r+.3*c.r);
          vec3 col=mix(rock,sand,smoothstep(.55,.8,up));
          col=mix(col,mix(rock,green,smoothstep(.5,.72,up)),smoothstep(mix(1.6,.4,uIce),mix(3.4,1.6,uIce),vW.y+(a.r-.5)*2.5));
          // Wet and darker at the water line, and dark patches of algae deeper down.
          col*=mix(.6,1.,smoothstep(0.,.9,abs(vW.y-.1)));
          col=mix(col,vec3(.05,.09,.05)+cRock*.25,smoothstep(.5,.66,b.r)*.6*step(vW.y,-3.));
          diffuseColor.rgb=col;`
        )
        .replace(
          '#include <normal_fragment_maps>',
          '{vec3 wn=inverseTransformDirection(normal,viewMatrix);normal=normalize((viewMatrix*vec4(normalize(wn+vec3(a.g-.5+(c.g-.5)*.6,0.,a.b-.5+(c.b-.5)*.6)*1.3*fNormal),0.)).xyz);}'
        )
        .replace(
          '#include <opaque_fragment>',
          'if(vW.y<0.)outgoingLight+=diffuseColor.rgb*uSunCol*caustic(vW.xz)*.9*exp(vW.y*.045)*smoothstep(0.,-1.5,vW.y);\n#include <opaque_fragment>'
        );
    };
    floorMat.customProgramCacheKey = () => 'seafloor';
    const C = 32;
    const index = [];
    for (let j = 0; j < C; j++) {
      for (let i = 0; i < C; i++) {
        const a = j * (C + 1) + i;
        index.push(a, a + C + 1, a + 1, a + 1, a + C + 1, a + C + 2);
      }
    }
    const indexBuffer = new THREE.BufferAttribute(new Uint16Array(index), 1);
    for (let cj = 0; cj < SEA_CELLS / C; cj++) {
      for (let ci = 0; ci < SEA_CELLS / C; ci++) {
        const P = new Float32Array((C + 1) * (C + 1) * 3);
        const N = new Float32Array(P.length);
        let o = 0;
        for (let j = 0; j <= C; j++) {
          for (let i = 0; i <= C; i++, o += 3) {
            const I = ci * C + i;
            const J = cj * C + j;
            const q = J * side + I;
            const gx = (H[I < SEA_CELLS ? q + 1 : q] - H[I ? q - 1 : q]) / (2 * SEA_CELL);
            const gz = (H[J < SEA_CELLS ? q + side : q] - H[J ? q - side : q]) / (2 * SEA_CELL);
            const l = 1 / Math.hypot(gx, 1, gz);
            P.set([I * SEA_CELL - SEA_SIZE / 2, H[q], J * SEA_CELL - SEA_SIZE / 2], o);
            N.set([-gx * l, l, -gz * l], o);
          }
        }
        const geometry = keep(new THREE.BufferGeometry());
        geometry.setAttribute('position', new THREE.BufferAttribute(P, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        geometry.setIndex(indexBuffer);
        const piece = new THREE.Mesh(geometry, floorMat);
        piece.receiveShadow = true;
        G.add(piece);
      }
    }

    this.makeSurface(depthMap, keep);

    // ----- things in blocks, so that only the blocks you look at are drawn -----
    const M4 = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0);
    const colour = new THREE.Color();
    const scatter = (list, geometry, material, block, place, shadow) => {
      const blocks = new Map();
      for (const t of list) {
        const key = Math.floor((t[0] + 700) / block) * 100 + Math.floor((t[2] + 700) / block);
        (blocks.get(key) || blocks.set(key, []).get(key)).push(t);
      }
      for (const items of blocks.values()) {
        const m = new THREE.InstancedMesh(geometry, material, items.length);
        items.forEach((t, i) => place(m, t, i));
        m.castShadow = !!shadow;
        m.computeBoundingSphere();
        G.add(m);
        this.trash.push(m);
      }
    };
    const stand = (m, t, i, sx, sy, sz, turn) =>
      m.setMatrixAt(
        i,
        M4.compose(
          new THREE.Vector3(t[0], t[1], t[2]),
          Q.setFromAxisAngle(Y, turn),
          new THREE.Vector3(sx, sy, sz)
        )
      );
    scatter(
      this.palms,
      kit.palm,
      kit.plainMat,
      220,
      (m, t, i) => stand(m, t, i, t[3], t[3], t[3], t[4]),
      true
    );
    scatter(
      this.rocks,
      A.rock,
      kit.rockMat,
      220,
      (m, t, i) => stand(m, t, i, t[3] * 1.2, t[3], t[3] * 1.1, t[4]),
      true
    );
    scatter(
      this.bergs.map(b => [b.x, 0, b.z, b]),
      kit.berg,
      kit.iceMat,
      300,
      (m, t, i) => stand(m, t, i, t[3].r, t[3].r, t[3].r, t[3].turn),
      true
    );
    this.corals.forEach((list, kind) =>
      scatter(list, kit.corals[kind], kit.coralMat, 120, (m, t, i) => {
        stand(m, t, i, t[3], t[3], t[3], t[4]);
        m.setColorAt(
          i,
          colour.setHSL([0.02, 0.9, 0.1, 0.76, 0.48][(t[5] * 5) | 0], ice ? 0.3 : 0.8, ice ? 0.45 : 0.5)
        );
      })
    );
    scatter(this.weeds, kit.weed, kit.weedMat, 120, (m, t, i) => stand(m, t, i, 1, t[3], 1, t[4]));
    this.pillars.forEach(([x, y, z, top, yaw, point, s]) => {
      const pillar = new THREE.Mesh(kit.pillar, kit.stoneMat);
      pillar.position.set(x, y, z);
      pillar.scale.set(1, top - y, 1);
      G.add(pillar);
      if (s > 0) {
        const beam = new THREE.Mesh(kit.beam, kit.stoneMat);
        beam.position.set(this.px[point], top + 0.4, this.pz[point]);
        beam.rotation.y = yaw;
        G.add(beam);
      }
    });

    if (def.kind === 'river') {
      this.extraMeshes(scatter, stand);
    } else {
      this.seaLife(kit, M4, colour);
    }

    // Buoys: red on the left, green on the right. They bob on the waves.
    const buoys = [];
    for (let i = 0; i < this.M; i += def.kind === 'river' ? 60 : 18) {
      for (const s of [-1, 1]) {
        buoys.push([
          this.px[i] + Math.cos(this.yaw[i]) * s * (HALF_SEA_LANE + 1.5),
          0,
          this.pz[i] - Math.sin(this.yaw[i]) * s * (HALF_SEA_LANE + 1.5),
          s
        ]);
      }
    }
    scatter(buoys, kit.buoy, kit.buoyMat, 300, (m, t, i) => {
      stand(m, t, i, 1, 1, 1, 0);
      m.setColorAt(i, colour.set(t[3] > 0 ? 0xe02020 : 0x18a34a));
    });
    for (const b of buoys) {
      this.solid.push({ x: b[0], z: b[2], r: 0.5, top: 1.6, bottom: -0.8 });
    }

    // Start banner between two floating towers.
    const gate = new THREE.Group();
    for (const s of [-1, 1]) {
      const tower = new THREE.Mesh(kit.tower, A.gateMat);
      tower.position.set(s * (HALF_SEA_LANE + 1), 2.6, 0);
      gate.add(tower);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(HALF_SEA_LANE * 2 + 2, 1.9, 0.4), [
      A.gateMat,
      A.gateMat,
      A.gateMat,
      A.gateMat,
      A.bannerMat,
      A.bannerMat
    ]);
    keep(banner.geometry);
    banner.position.y = 7;
    gate.add(banner);
    gate.position.set(this.px[0], 0, this.pz[0]);
    gate.rotation.y = this.yaw[0];
    G.add(gate);

    // Rings for submarines. showRings() turns them on.
    this.ringMat = keep(
      new THREE.MeshStandardMaterial({
        color: 0xff5a1f,
        emissive: 0xff4a10,
        emissiveIntensity: 1,
        roughness: 0.4
      })
    );
    this.nextMat = keep(
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c8, emissiveIntensity: 2.6 })
    );
    const ringGeo = keep(new THREE.TorusGeometry(SUB_RING, 0.34, 8, 36));
    this.ringMesh = this.rings.map(i => {
      const ring = new THREE.Mesh(ringGeo, this.ringMat);
      ring.position.set(this.px[i], this.py[i], this.pz[i]);
      ring.rotation.set(-this.pit[i], this.yaw[i], 0, 'YXZ');
      G.add(ring);
      return ring;
    });
  }

  // Only in the sea: fish, and an old plane wreck.
  seaLife(kit, M4, colour) {
    // Schools of fish. They swim in circles; the shader moves them.
    const def = this.def;
    const G = this.group;
    const r = seededRandom(def.seed + 90);
    const fish = new THREE.InstancedMesh(kit.fish, kit.fishMat, 260);
    for (let i = 0; i < 260; i++) {
      const school = Math.floor(i / 13);
      const q = seededRandom(school * 17 + def.seed);
      const point = (q() * this.M) | 0;
      const o = (q() - 0.5) * 34;
      const x = this.px[point] + Math.cos(this.yaw[point]) * o;
      const z = this.pz[point] - Math.sin(this.yaw[point]) * o;
      const y = clamp(this.at(x, z) + 4 + q() * 9, -24, -3);
      const size = 0.7 + q() * 1.1;
      fish.setMatrixAt(
        i,
        M4.makeScale(size, size, size).setPosition(
          x + (r() - 0.5) * 2,
          y + (r() - 0.5) * 2.6,
          z + (r() - 0.5) * 2
        )
      );
      fish.setColorAt(i, colour.setHSL([0.08, 0.14, 0.55, 0.0, 0.62][(q() * 5) | 0], 0.85, 0.55));
    }
    fish.frustumCulled = false;
    G.add(fish);
    this.trash.push(fish);

    // An old plane wreck on the sea floor.
    const wreckAt = Math.round(this.M * 0.3);
    const wreck = (this.wreck = Vehicles.build('plane', 2, 0x6d7a5a, 9));
    const wx = this.px[wreckAt] + Math.cos(this.yaw[wreckAt]) * 13;
    const wz = this.pz[wreckAt] - Math.sin(this.yaw[wreckAt]) * 13;
    wreck.g.position.set(wx, this.at(wx, wz) + 1.6, wz);
    wreck.g.rotation.set(0.3, this.yaw[wreckAt] + 0.9, 0.42);
    wreck.g.scale.setScalar(1.7);
    G.add(wreck.g);
  }

  // THE WATER SURFACE. Close to you the grid is fine, so you can see every wave; far away it is coarse.
  makeSurface(depthMap, keep) {
    const def = this.def;
    const n = 140;
    const P = [];
    const index = [];
    const spread = u => Math.sign(u) * (Math.abs(u) * 120 + Math.pow(Math.abs(u), 5) * 2600);
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        P.push(spread((i / n) * 2 - 1), 0, spread((j / n) * 2 - 1));
        if (i < n && j < n) {
          const a = j * (n + 1) + i;
          index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
        }
      }
    }
    const geometry = keep(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geometry.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        new Float32Array(P.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3
      )
    );
    geometry.setIndex(index);
    const material = keep(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.08,
        transparent: true,
        side: THREE.DoubleSide
      })
    );
    // Draw both sides in one go, so that the shader can tell if we look from above or from below.
    material.forceSinglePass = true;
    material.onBeforeCompile = s => {
      Object.assign(s.uniforms, shaderValues, {
        uWave: waveStrength,
        tDepth: { value: depthMap },
        cShallow: { value: new THREE.Vector3(...def.shallow) },
        cDeep: { value: new THREE.Vector3(...def.deep) },
        cUnder: { value: new THREE.Vector3(...def.under) },
        uClear: { value: def.clear },
        fNormal: effects.normal,
        fNoise: effects.noise
      });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;\n' + WAVE_SHADER)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec3 wp=(modelMatrix*vec4(position,1.)).xyz;
          // Waves get flatter far away, so the horizon stays calm.
          transformed.y+=seaWave(wp.xz).y*(1.-smoothstep(160.,520.,length(position.xz)));
          vW=vec3(wp.x,transformed.y,wp.z);`
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vW;uniform sampler2D tNoise,tMirror,tDepth;uniform mat4 uMirrorM;uniform vec3 cShallow,cDeep,cUnder,uSun,uSunCol,uZen,uHor;
          uniform float uMirrorOn,uClear,fNormal,fNoise,uNight;
          ${WAVE_SHADER}${RIPPLE_SHADER}`
        )
        .replace(
          '#include <map_fragment>',
          `float far=length(cameraPosition-vW); vec3 V=normalize(cameraPosition-vW); bool below=!gl_FrontFacing;
          // Slopes from the big waves, two layers of small moving ripples, and the simulated ripples.
          vec3 big=seaWave(vW.xz)*(1.-smoothstep(160.,520.,far));
          vec2 tiny=(texture2D(tNoise,vW.xz/17.+uTime*vec2(.022,.014)).gb+texture2D(tNoise,vW.zx/7.3-uTime*vec2(.031,.02)).gb-1.004)*.30
                   +(texture2D(tNoise,vW.xz/2.1+uTime*vec2(.05,-.04)).gb-.502)*.13*(1.-smoothstep(8.,45.,far));
          tiny*=mix(1.,.35,smoothstep(60.,700.,far))*fNormal;
          vec3 rp=ripple(vW.xz);
          vec2 slope=big.xz+tiny+rp.xy*5.;
          // How deep the water is here: clear and turquoise where it is shallow, dark blue where it is deep.
          float depth=max(0.,vW.y-texture2D(tDepth,vW.xz/${SEA_SIZE.toFixed(1)}+.5).r);
          if(max(abs(vW.x),abs(vW.z))>${(SEA_SIZE / 2 - 4).toFixed(1)})depth=46.;
          float seen=1.-exp(-depth*uClear/max(V.y,.16));
          float light=1.-.93*uNight;
          vec3 body=mix(cShallow,cDeep,1.-exp(-depth*.13))*(1.+.35*big.y);
          // Light shining through the top of a wave.
          body+=cShallow*max(0.,big.y-.15)*.35*light;
          // Foam: on the beach, in wakes, and on the highest waves.
          float n1=texture2D(tNoise,vW.xz/3.1+uTime*.02).r,n2=texture2D(tNoise,vW.xz/11.-uTime*.012).r;
          float shore=smoothstep(1.5,.0,depth+(n1-.5)*1.1+sin(uTime*1.3+n2*9.)*.22);
          float caps=smoothstep(.34,.62,big.y/${Math.max(1, def.waves).toFixed(2)}+(n2-.5)*.55)*.5*step(1.2,uWave);
          // Wake: fresh foam is solid, old foam breaks up into lace.
          float lace=texture2D(tNoise,vW.xz/1.7+slope*.25).r*.55+n1*.45;
          float wake=smoothstep(.0,.16,rp.z*1.05-lace)*.92;
          float foam=clamp(max(max(shore*smoothstep(.3,.62,n1+shore*.3),wake),caps*smoothstep(.42,.6,n1)),0.,1.)*fNoise;
          diffuseColor=vec4(mix(body*.55,vec3(.86,.9,.92),foam),clamp(max(seen,foam),.12,1.));`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(.07+.16*smoothstep(50.,700.,far),.8,foam);'
        )
        .replace(
          '#include <normal_fragment_maps>',
          'vec3 wN=normalize(vec3(-slope.x,1.,-slope.y)); normal=normalize((viewMatrix*vec4(below?-wN:wN,0.)).xyz);'
        )
        .replace(
          '#include <opaque_fragment>',
          `if(below){
            // SEEN FROM UNDER THE WATER: a bright round window to the sky right above you, and a dark mirror around it.
            vec3 L=-V; float up=clamp(dot(L,normalize(vec3(-slope.x*1.4,1.,-slope.y*1.4))),0.,1.);
            float window=smoothstep(.60,.74,up);
            vec3 sky=mix(uHor,uZen,smoothstep(.7,1.,up))*1.15+uSunCol*pow(clamp(dot(normalize(L+vec3(slope.x,0.,slope.y)*.5),uSun),0.,1.),60.)*7.*(1.-uNight);
            outgoingLight=mix(cUnder*light*(.75+.6*up),sky*vec3(.72,.95,1.)+foam*.3,window);
            diffuseColor.a=1.;
          } else {
            float fr=.03+.97*pow(1.-clamp(dot(V,wN),0.,1.),4.2);
            vec4 mp=uMirrorM*vec4(vW.x,0.,vW.z,1.); vec2 uv=mp.xy/mp.w+slope*vec2(.09,.14);
            vec3 mirror=mix(mix(uHor,uZen,.35),texture2D(tMirror,uv).rgb,uMirrorOn);
            outgoingLight=mix(outgoingLight,mirror,fr*(1.-foam)*.9);
            diffuseColor.a=max(diffuseColor.a,fr);
          }
          #include <opaque_fragment>`
        );
    };
    material.customProgramCacheKey = () => 'watersurface' + this.index;
    this.lake = new THREE.Mesh(geometry, material);
    this.lake.frustumCulled = false;
    this.lake.receiveShadow = false;
    this.lake.renderOrder = 2;
    this.group.add(this.lake);
  }

  // Keeps the fine part of the water around the camera. It moves in whole steps, so the waves do not shimmer.
  follow(x, z) {
    const grid = 6;
    this.lake.position.set(Math.round(x / grid) * grid, 0, Math.round(z / grid) * grid);
  }

  // Rings are only for submarines.
  showRings(on) {
    this.ringsOn = on;
    this.ringMesh.forEach(ring => (ring.visible = on));
  }

  // Frees the memory when you leave this world.
  dispose() {
    if (this.wreck) {
      Vehicles.kill(this.wreck);
    }
    this.trash.forEach(thing => thing.dispose());
    this.group.removeFromParent();
  }
}

// Radius of the submarine rings in metres.
const SUB_RING = 6.5;

// Shapes and materials for the water worlds. Made once, the first time you go there.
let seaKitCache = null;
function seaKit() {
  if (seaKitCache) {
    return seaKitCache;
  }
  const kit = (seaKitCache = {});
  const vertexColours = options =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      side: THREE.DoubleSide,
      ...options
    });
  kit.plainMat = vertexColours();
  kit.rockMat = new THREE.MeshStandardMaterial({ color: 0x77705f, roughness: 0.95 });
  kit.stoneMat = new THREE.MeshStandardMaterial({ color: 0x8b9688, roughness: 0.95 });

  // A palm tree: a bent trunk and nine hanging leaves.
  const palm = [];
  for (let i = 0; i < 6; i++) {
    palm.push([
      new THREE.CylinderGeometry(0.2 - i * 0.018, 0.23 - i * 0.018, 1.5, 7),
      [i * i * 0.05, 0.6 + i * 1.35, 0],
      0x7a5c3a,
      [0, 0, -i * 0.06]
    ]);
  }
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.PlaneGeometry(1.15, 4.4, 2, 5).rotateX(-Math.PI / 2).translate(0, 0, 2.2);
    const p = leaf.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const z = p.getZ(k);
      p.setXYZ(
        k,
        p.getX(k) * (1 - Math.abs(z / 4.4 - 0.35) * 1.1),
        0.9 * Math.sin(z * 0.75) - z * z * 0.13 - Math.abs(p.getX(k)) * 0.5,
        z
      );
    }
    leaf.computeVertexNormals();
    palm.push([leaf, [1.25, 7.9, 0], i % 2 ? 0x3c7a2a : 0x56963a, [0, (i / 9) * 6.28, 0]]);
  }
  kit.palm = mergeParts(palm);

  // An iceberg: a rough lump with flat sides. Most of it is under water.
  const berg = new THREE.IcosahedronGeometry(1, 3);
  const bp = berg.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const k = 0.66 + 0.75 * layeredNoise(x * 1.3 + 9, z * 1.3 + y * 1.7 + 9, 5, 3);
    bp.setXYZ(i, x * k, y > 0 ? y * k * 1.15 : y * k * 1.05, z * k);
  }
  kit.berg = berg.toNonIndexed();
  kit.berg.computeVertexNormals();
  kit.iceMat = new THREE.MeshStandardMaterial({ color: 0xe8f4fb, roughness: 0.35, flatShading: true });
  kit.iceMat.onBeforeCompile = s => {
    s.uniforms.tNoise = shaderValues.tNoise;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vI;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvI=(instanceMatrix*vec4(position,1.)).xyz;'
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vI;uniform sampler2D tNoise;')
      .replace(
        '#include <map_fragment>',
        'float band=texture2D(tNoise,vec2((vI.x+vI.z)/40.,vI.y/5.)).r; diffuseColor.rgb=mix(vec3(.30,.62,.80),vec3(.93,.97,1.),smoothstep(.3,.62,band+clamp(vI.y*.06,-.2,.25))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.48,.66),smoothstep(1.2,-1.5,vI.y)*.75);'
      )
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.02,.06,.09);'
      );
  };

  // Four kinds of coral: brain, fan, tubes and branches.
  const brain = new THREE.IcosahedronGeometry(0.8, 3);
  const cp = brain.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(cp, i);
    const k = 1 + 0.16 * Math.sin(v.x * 17 + Math.sin(v.z * 9) * 2) * Math.cos(v.y * 15);
    cp.setXYZ(i, v.x * k, Math.max(-0.1, v.y * k * 0.8), v.z * k);
  }
  brain.computeVertexNormals();
  const fan = [];
  for (let i = -4; i <= 4; i++) {
    const h = 1.9 - Math.abs(i) * 0.17;
    fan.push([
      new THREE.CylinderGeometry(0.03, 0.06, h, 5).translate(0, h / 2, 0),
      [0, 0, 0],
      0xffffff,
      [0, 0, i * 0.2]
    ]);
    for (const t of [0.5, 0.7, 0.88]) {
      fan.push([
        new THREE.CylinderGeometry(0.025, 0.03, 0.55, 4),
        [-Math.sin(i * 0.2) * h * t, Math.cos(i * 0.2) * h * t, 0],
        0xffffff,
        [0, 0, i * 0.2 + 0.9]
      ]);
    }
  }
  const tubes = [];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4;
    const h = 0.7 + ((i * 37) % 10) * 0.1;
    tubes.push([
      new THREE.CylinderGeometry(0.17, 0.11, h, 9, 1, true).translate(0, h / 2, 0),
      [Math.cos(a) * 0.12 * (i % 4), 0, Math.sin(a) * 0.12 * (i % 4)],
      0xffffff,
      [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]
    ]);
  }
  const branches = [];
  const grow = (x, y, z, angle, lean, length, level) => {
    const ex = x + Math.cos(angle) * Math.sin(lean) * length;
    const ey = y + Math.cos(lean) * length;
    const ez = z + Math.sin(angle) * Math.sin(lean) * length;
    const way = new THREE.Vector3(ex - x, ey - y, ez - z).normalize();
    const stick = new THREE.CylinderGeometry(0.035 * level, 0.05 * level, length, 5);
    stick.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way));
    branches.push([stick, [(x + ex) / 2, (y + ey) / 2, (z + ez) / 2], 0xffffff]);
    if (level > 1) {
      for (let i = 0; i < 3; i++) {
        grow(ex, ey, ez, angle + (i - 1) * 1.9 + level, lean * 0.6 + 0.45, length * 0.72, level - 1);
      }
    }
  };
  grow(0, 0, 0, 0, 0.1, 0.6, 3);
  kit.corals = [
    mergeParts([[brain, [0, 0.2, 0], 0xffffff]]),
    mergeParts(fan),
    mergeParts(tubes),
    mergeParts(branches)
  ];
  kit.coralMat = vertexColours({ roughness: 0.7 });

  // Seaweed: thin ribbons that sway.
  const weedParts = [];
  for (let i = 0; i < 6; i++) {
    const ribbon = new THREE.PlaneGeometry(0.26, 1, 1, 7).translate(0, 0.5, 0);
    const p = ribbon.attributes.position;
    for (let k = 0; k < p.count; k++) {
      p.setX(k, p.getX(k) * (1 - p.getY(k) * 0.75));
    }
    weedParts.push([
      ribbon,
      [Math.cos(i * 2.1) * 0.35, 0, Math.sin(i * 2.1) * 0.35],
      i % 2 ? 0x2f6a2c : 0x6a7f2a,
      [0, i * 1.3, 0],
      [1, 0.65 + 0.07 * i, 1]
    ]);
  }
  kit.weed = mergeParts(weedParts);
  kit.weedMat = vertexColours({ roughness: 0.9 });
  kit.weedMat.onBeforeCompile = s => {
    s.uniforms.uTime = shaderValues.uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfloat phase=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;transformed.x+=position.y*position.y*(.9*sin(uTime*.9+phase+position.y*2.)+.35*sin(uTime*2.1+phase));transformed.z+=position.y*position.y*.6*cos(uTime*.7+phase);'
      );
  };

  // A fish, and the code that lets a school swim in circles.
  kit.fish = mergeParts([
    [new THREE.SphereGeometry(1, 10, 7), [0, 0, 0], 0xffffff, [0, 0, 0], [0.09, 0.2, 0.42]],
    [
      new THREE.ConeGeometry(0.2, 0.32, 4).rotateX(Math.PI / 2),
      [0, 0, -0.5],
      0xffffff,
      [0, 0, 0],
      [0.15, 1, 1]
    ],
    [new THREE.ConeGeometry(0.12, 0.22, 4), [0, 0.2, -0.05], 0xffffff, [0, 0, 0], [0.15, 1, 1]],
    [new THREE.SphereGeometry(0.035, 6, 4), [0.07, 0.05, 0.27], 0x101010],
    [new THREE.SphereGeometry(0.035, 6, 4), [-0.07, 0.05, 0.27], 0x101010]
  ]);
  kit.fishMat = vertexColours({ roughness: 0.35, metalness: 0.2 });
  kit.fishMat.onBeforeCompile = s => {
    s.uniforms.uTime = shaderValues.uTime;
    const swim =
      'float id=float(gl_InstanceID);float team=floor(id/13.);float a=uTime*(.28+.06*sin(team))*(mod(team,2.)*2.-1.)+id*.19;float turn=mod(team,2.)*2.-1.;float ca=cos(a),sa=sin(a);';
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\n${swim}objectNormal.xz=mat2(ca,sa,-sa,ca)*objectNormal.xz*vec2(turn);`
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.x+=sin(uTime*11.+id+position.z*5.)*.09*(.5-position.z);transformed.xz=mat2(ca,sa,-sa,ca)*(transformed.xz*vec2(turn));transformed.xz+=vec2(ca,sa)*(4.+mod(id,5.)*.5);transformed.y+=sin(uTime*.8+id)*.4;'
      );
  };

  // A buoy: a float with a striped cone. It rides on the waves.
  kit.buoy = mergeParts([
    [new THREE.CylinderGeometry(0.75, 0.6, 0.6, 14), [0, 0.15, 0], 0xffffff],
    [new THREE.CylinderGeometry(0.16, 0.55, 1.5, 12), [0, 1.15, 0], 0xffffff],
    [new THREE.CylinderGeometry(0.33, 0.43, 0.36, 12), [0, 1.1, 0], 0xf6f6f6],
    [new THREE.SphereGeometry(0.2, 10, 8), [0, 2, 0], 0xffffff]
  ]);
  kit.buoyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: 0x222222 });
  kit.buoyMat.onBeforeCompile = s => {
    s.uniforms.uTime = shaderValues.uTime;
    s.uniforms.uWave = waveStrength;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + WAVE_SHADER)
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec3 sw=seaWave(instanceMatrix[3].xz);transformed.y+=sw.y;transformed.xz-=sw.xz*position.y*1.2;'
      );
  };
  kit.pillar = new THREE.CylinderGeometry(1.05, 1.35, 1, 14).translate(0, 0.5, 0);
  kit.beam = new THREE.BoxGeometry(25, 1.9, 2.8);
  kit.tower = new THREE.CylinderGeometry(0.8, 1.1, 10.6, 14);
  return kit;
}

// ALL WORLDS IN ONE LIST: 0 to 6 driving, 7 to 9 flying, 10 and 11 F1 tracks, 12 and 13 water, 14 deep mud, 15 the river.
// Stars and best times are saved by these numbers, so always add new worlds at the end.
const WORLDS = [...STAGES, ...FLIGHTS, ...CIRCUITS, ...SEAS, ...MUDLANDS, ...RIVERS];

// Builds any world.
const buildWorld = (index, assets) => {
  const theme = WORLDS[index].theme;
  return theme === 'fly'
    ? new FlightWorld(index, assets)
    : theme === 'water'
      ? WORLDS[index].kind === 'river'
        ? new RiverWorld(index, assets)
        : new WaterWorld(index, assets)
      : new Stage(index, assets);
};

// True while the camera is under the water.
let underWater = false;
const waterFog = new THREE.Color();

// Runs every frame: moves the ripples and the sea, and turns the view blue and foggy when you dive.
function updateWater(dt) {
  const wet = world.water || world.fly || world.def.lake;
  if (wet && player) {
    // Low over the sea the ripples cover a bigger square.
    ripples.step(dt, player.x, player.z, world.fly ? 200 : 110);
  }
  const wasUnder = underWater;
  underWater = !!world.water && camera.position.y < waveHeight(camera.position.x, camera.position.z);
  if (world.water) {
    world.follow(camera.position.x, camera.position.z);
  }
  if (underWater) {
    // Deeper is darker. At night it is very dark, so the lights of the submarine matter.
    const depth = clamp(-camera.position.y / 34, 0, 1);
    const light = (1 - 0.86 * shaderValues.uNight.value) * lerp(1, 0.45, depth);
    const [r, g, b] = world.def.under;
    waterFog.setRGB(r * light, g * light, b * light);
    scene.fog.color.copy(waterFog);
    scene.fog.density = world.def.fogFar;
    renderer.setClearColor(waterFog, 1);
    // Small specks that drift in the water around you.
    if (effects.parts.value && Math.random() < dt * 40) {
      addPuff(
        camera.position.x + (Math.random() - 0.5) * 30,
        Math.min(-0.3, camera.position.y + (Math.random() - 0.5) * 16),
        camera.position.z + (Math.random() - 0.5) * 30,
        0.3,
        0.15,
        0.2,
        0.07 + Math.random() * 0.08,
        4,
        0.5,
        0,
        [0.7 * light, 0.95 * light, light]
      );
    }
  } else if (wasUnder) {
    scene.fog.color.copy(airFog);
    scene.fog.density = airFog.density;
    renderer.setClearColor(airFog, 1);
  }
  sky.visible = !underWater;
  headlight.intensity = world.fly
    ? 0
    : Vehicles.beamMat.uniforms.uHead.value * 900 + (underWater ? 500 * clamp(-player.y / 20, 0.2, 1) : 0);
}
