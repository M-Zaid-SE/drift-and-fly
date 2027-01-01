// THE FLYING WORLDS: Sea Cliffs, Snow Peaks and Red Canyon, with their rings, rock towers, trees and cloud puffs.
// The ground and course use the same short names as world.js (M, px, pz, yaw, H, D). Here there is also
//   py = height of the course at each point, pit = how steeply it climbs there, rings = which points have a ring.
'use strict';

// SIZE OF THE FLYING MAP: the land is 5200 x 5200 metres, with open sea outside it.
// You are put back on course at 3100 metres from the middle (see movePlane in physics.js).
const FLIGHT_MAP_SIZE = 5200;
const FLIGHT_CELLS = 320;
const FLIGHT_CELL_SIZE = FLIGHT_MAP_SIZE / FLIGHT_CELLS;

// THE THREE FLYING WORLDS. seed gives a new landscape; rock, top, low and sea are colours.
const FLIGHTS = [
  {
    theme: 'fly',
    kind: 'cliffs',
    name: 'Sea Cliffs',
    note: 'Fly over the waves',
    seed: 12,
    rock: 0x6b5a4c,
    top: 0x55592f,
    low: 0x8f7d62,
    sea: 0x04263a
  },
  {
    theme: 'fly',
    kind: 'alps',
    name: 'Snow Peaks',
    note: 'Fly the valley',
    seed: 31,
    rock: 0x4c4e57,
    top: 0xe6edf7,
    low: 0x2c3a2a,
    sea: 0x0a2f3e
  },
  {
    theme: 'fly',
    kind: 'canyon',
    name: 'Red Canyon',
    note: 'Fly the desert',
    seed: 55,
    rock: 0x8e3f20,
    top: 0xb9773f,
    low: 0xa8683a,
    sea: 0x17352f
  }
];

// One flying world: course -> ground heights -> the 3D shapes you see.
class FlightWorld {
  constructor(index, assets) {
    this.index = index;
    this.def = WORLDS[index];
    this.theme = 'fly';
    this.fly = true;
    this.edge = 3100; // you are put back on course this far from the middle
    this.wide = 1;
    this.mapReach = 2150;
    this.assets = assets;
    this.group = new THREE.Group();
    this.lakeY = 0;
    this.notes = [];
    this.boxes = [];
    this.path();
    this.heights();
    this.meshes();
  }

  // The course: a big wavy circle, about 1500 metres from the middle, that goes up and down. 18 rings stand along it.
  path() {
    const seed = this.def.seed;
    const pts = [];
    for (let i = 0; i < 22; i++) {
      const angle = (i / 22) * 6.2832;
      const radius = 1500 * (1 + 0.2 * Math.sin(3 * angle + seed) + 0.11 * Math.sin(5 * angle + seed * 2));
      pts.push(
        new THREE.Vector3(
          Math.sin(angle) * radius,
          // Course height: 62 metres, plus waves of 30 and 16 metres.
          62 + 30 * Math.sin(4 * angle + seed) + 16 * Math.sin(7 * angle),
          Math.cos(angle) * radius
        )
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    curve.arcLengthDivisions = 1500;
    const len = (this.len = curve.getLength());
    const pointCount = (this.M = Math.round(len / 12));
    this.ds = len / pointCount;
    for (const k of ['px', 'py', 'pz', 'yaw', 'pit', 'k']) {
      this[k] = new Float32Array(pointCount);
    }
    for (let i = 0; i < pointCount; i++) {
      const p = curve.getPointAt(i / pointCount);
      this.px[i] = p.x;
      this.py[i] = p.y;
      this.pz[i] = p.z;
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
      let d = this.yaw[(i + 4) % pointCount] - this.yaw[(i + pointCount - 4) % pointCount];
      this.k[i] = Math.atan2(Math.sin(d), Math.cos(d)) / (8 * this.ds);
    }
    this.rings = [];
    // Number of rings.
    const n = 18;
    for (let i = 1; i <= n; i++) {
      this.rings.push(Math.round((i * pointCount) / n) % pointCount);
    }
  }

  // THE SHAPE OF THE LAND in the flying worlds. First find how far each spot is from the course, then build up from there.
  heights() {
    const side = FLIGHT_CELLS + 1;
    const heights = (this.H = new Float32Array(side * side));
    const courseDistance = (this.D = new Float32Array(side * side).fill(600));
    const courseHeight = new Float32Array(side * side);
    const reach = 34;
    const seed = this.def.seed;
    const kind = this.def.kind;
    for (let point = 0; point < this.M; point++) {
      const cellX = Math.round((this.px[point] + FLIGHT_MAP_SIZE / 2) / FLIGHT_CELL_SIZE);
      const cellZ = Math.round((this.pz[point] + FLIGHT_MAP_SIZE / 2) / FLIGHT_CELL_SIZE);
      for (let j = Math.max(0, cellZ - reach); j <= Math.min(FLIGHT_CELLS, cellZ + reach); j++) {
        for (let i = Math.max(0, cellX - reach); i <= Math.min(FLIGHT_CELLS, cellX + reach); i++) {
          const fromCourse = Math.hypot(
            i * FLIGHT_CELL_SIZE - FLIGHT_MAP_SIZE / 2 - this.px[point],
            j * FLIGHT_CELL_SIZE - FLIGHT_MAP_SIZE / 2 - this.pz[point]
          );
          const q = j * side + i;
          if (fromCourse < courseDistance[q]) {
            courseDistance[q] = fromCourse;
            courseHeight[q] = this.py[point];
          }
        }
      }
    }
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const q = j * side + i;
        const x = i * FLIGHT_CELL_SIZE - FLIGHT_MAP_SIZE / 2;
        const z = j * FLIGHT_CELL_SIZE - FLIGHT_MAP_SIZE / 2;
        const fromCourse = courseDistance[q];
        const wobble = (layeredNoise(x / 110, z / 110, seed + 3, 4) - 0.47) * 150;
        const wobblyDistance = fromCourse + wobble * smoothStep(15, 105, fromCourse);
        let height;
        // Sea Cliffs: sea along the course, then steep cliffs further out.
        if (kind === 'cliffs') {
          const land = smoothStep(0.36, 0.47, layeredNoise(x / 700 + 9, z / 700 + 9, seed, 4));
          height = lerp(
            -26,
            (95 + layeredNoise(x / 260, z / 260, seed + 7, 5) * 190) * lerp(0.9, 1, land),
            smoothStep(70, 128, wobblyDistance) * land
          );
          if (height > 3) {
            height += (layeredNoise(x / 45, z / 45, seed + 5, 3) - 0.45) * 34;
          }
        } else if (kind === 'alps') {
          // Snow Peaks: mountains up to about 600 metres, with a valley cut along the course.
          const ridge = 1 - Math.abs(2 * layeredNoise(x / 620 + 5, z / 620 + 5, seed, 6) - 0.95);
          height = Math.pow(ridge, 2.1) * 620 - 20 + layeredNoise(x / 90, z / 90, seed + 2, 3) * 60;
          if (fromCourse < 590) {
            height = Math.min(
              height,
              courseHeight[q] -
                50 +
                Math.max(0, wobblyDistance - 70) * 0.95 +
                Math.max(0, fromCourse - 240) * 1.6
            );
          }
        } else {
          // Red Canyon: the land rises in steps, like stairs.
          const mesa = layeredNoise(x / 420, z / 420, seed + 1, 5);
          const cliffStep = (v, a, b) => smoothStep(a, b, v);
          height =
            -9 +
            17 * cliffStep(wobblyDistance, 34, 52) +
            60 * cliffStep(wobblyDistance, 78, 104) +
            62 * cliffStep(wobblyDistance, 140, 166) +
            90 * cliffStep(mesa * 300 + fromCourse * 0.3, 190, 215) +
            layeredNoise(x / 60, z / 60, seed + 8, 3) * 16 * cliffStep(wobblyDistance, 40, 90);
        }
        // Always leave at least 26 metres of air under the course, so you never have to hit the ground.
        height = Math.min(height, courseHeight[q] - 26 + Math.max(0, fromCourse - 32) * 2.4);
        // Near the edge of the map the land sinks into the sea.
        heights[q] = lerp(
          height,
          -30,
          smoothStep(
            FLIGHT_MAP_SIZE / 2 - 420,
            FLIGHT_MAP_SIZE / 2 - 60,
            Math.max(Math.abs(x), Math.abs(z)) + wobble * 0.6
          )
        );
      }
    }
  }

  // Height of the land at x, z. It can be below 0, under the sea.
  at(x, z) {
    const n = FLIGHT_CELLS + 1;
    const gx = clamp((x + FLIGHT_MAP_SIZE / 2) / FLIGHT_CELL_SIZE, 0, FLIGHT_CELLS - 0.001);
    const gz = clamp((z + FLIGHT_MAP_SIZE / 2) / FLIGHT_CELL_SIZE, 0, FLIGHT_CELLS - 0.001);
    const i = gx | 0;
    const j = gz | 0;
    const fx = gx - i;
    const fz = gz - j;
    const q = j * n + i;
    const H = this.H;
    const a = H[q];
    const c = H[q + 1];
    const b = H[q + n];
    const d = H[q + n + 1];
    return fx + fz < 1 ? a + (c - a) * fx + (b - a) * fz : d + (b - d) * (1 - fx) + (c - d) * (1 - fz);
  }

  // Height of the land, or 0 over the sea. A plane crashes when it gets down to this.
  ground(x, z) {
    return Math.max(0, this.at(x, z));
  }

  // CRASH CHECK for the rock towers. They get thinner towards the top.
  hits(x, z, radius, y) {
    for (const stack of this.stacks) {
      const stackRadius = stack[2] * lerp(1, 0.45, clamp(y / stack[3], 0, 1)) + radius;
      if (y < stack[3] + radius && Math.hypot(x - stack[0], z - stack[1]) < stackRadius) {
        return [1, 0, 1];
      }
    }
    return null;
  }

  // Makes the 3D shapes you see: land, sea, rock towers, trees, rings and cloud puffs.
  meshes() {
    const G = this.group;
    const n = FLIGHT_CELLS + 1;
    const C = 40;
    const idx = [];
    const def = this.def;
    const H = this.H;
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
    const col = h => new THREE.Color(h);
    const uni = {
      cRock: { value: col(def.rock) },
      cTop: { value: col(def.top) },
      cLow: { value: col(def.low) },
      uKind: { value: def.kind === 'canyon' ? 2 : def.kind === 'alps' ? 1 : 0 }
    };
    const mat = (this.mat = new THREE.MeshStandardMaterial({ roughness: 0.95 }));
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni, {
        tNoise: shaderValues.tNoise,
        fNoise: effects.noise,
        fNormal: effects.normal,
        fAo: effects.ao,
        uSun: shaderValues.uSun,
        uSunCol: shaderValues.uSunCol,
        fSss: effects.sss
      });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW,vGN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vGN=normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vW,vGN;uniform sampler2D tNoise;uniform vec3 cRock,cTop,cLow,uSun,uSunCol;uniform float uKind,fNoise,fNormal,fAo,fSss;vec4 tri(float s){vec3 w=pow(abs(vGN),vec3(3.));w/=w.x+w.y+w.z;return texture2D(tNoise,vW.zy/s)*w.x+texture2D(tNoise,vW.xz/s)*w.y+texture2D(tNoise,vW.xy/s)*w.z;}'
        )
        .replace(
          '#include <map_fragment>',
          `vec4 a=tri(23.),b=tri(97.),c=tri(6.1); float up=normalize(vGN).y+(b.r-.5)*.34+(a.r-.5)*.22;
          float crag=texture2D(tNoise,vec2((vW.x+vW.z)/15.,vW.y/130.)).r; vec3 rk=cRock*mix(1.,.38+crag*.85+a.r*.42,fNoise);
          if(uKind>1.5){float st=texture2D(tNoise,vec2(.3+b.r*.05,(vW.y+b.r*16.)/64.)).r; rk*=mix(vec3(1.),mix(vec3(.62,.55,.55),vec3(1.5,1.35,1.15),smoothstep(.3,.7,st)),fNoise);}
          vec3 tp=cTop*(.55+.65*a.r+.3*c.r*(uKind==1.?.25:1.)); float line=uKind==1.?smoothstep(28.,120.,vW.y+(b.r-.5)*110.):1.; tp=mix(cLow*(.6+.7*a.r),tp,line);
          float t=smoothstep(.56,.74,up); diffuseColor.rgb=mix(rk,tp,t); float beach=(1.-smoothstep(2.,9.,vW.y+(a.r-.5)*6.))*(uKind==1.?.3:1.); diffuseColor.rgb=mix(diffuseColor.rgb,cLow*.9,beach*t); diffuseColor.rgb*=mix(1.,.5,(1.-smoothstep(0.,3.5,vW.y))*fNoise);
          diffuseColor.rgb*=mix(1.,smoothstep(.1,.62,crag*.5+a.r*.35+b.r*.3)*.7+.42,fAo*(1.-t));`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `{vec3 wn=inverseTransformDirection(normal,viewMatrix);vec3 g=vec3(a.g-.5,(crag-.5)*.5,a.b-.5)*1.5+vec3(c.g-.5,0.,c.b-.5)*.8+vec3(b.g-.5,0.,b.b-.5)*1.3;normal=normalize((viewMatrix*vec4(normalize(wn+g*fNormal*mix(1.1,.4,t)),0.)).xyz);}`
        );
    };
    mat.customProgramCacheKey = () => 'flyground';
    for (let cj = 0; cj < FLIGHT_CELLS / C; cj++) {
      for (let ci = 0; ci < FLIGHT_CELLS / C; ci++) {
        const P = new Float32Array((C + 1) * (C + 1) * 3);
        const N = new Float32Array(P.length);
        let o = 0;
        let mx = -99;
        for (let j = 0; j <= C; j++) {
          for (let i = 0; i <= C; i++, o += 3) {
            const I = ci * C + i;
            const J = cj * C + j;
            const q = J * n + I;
            const gx = (H[I < FLIGHT_CELLS ? q + 1 : q] - H[I ? q - 1 : q]) / (2 * FLIGHT_CELL_SIZE);
            const gz = (H[J < FLIGHT_CELLS ? q + n : q] - H[J ? q - n : q]) / (2 * FLIGHT_CELL_SIZE);
            const l = 1 / Math.hypot(gx, 1, gz);
            P[o] = I * FLIGHT_CELL_SIZE - FLIGHT_MAP_SIZE / 2;
            P[o + 1] = H[q];
            P[o + 2] = J * FLIGHT_CELL_SIZE - FLIGHT_MAP_SIZE / 2;
            N[o] = -gx * l;
            N[o + 1] = l;
            N[o + 2] = -gz * l;
            mx = Math.max(mx, H[q]);
          }
        }
        if (mx < -2) {
          continue;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        g.setIndex(ib);
        const m = new THREE.Mesh(g, mat);
        m.receiveShadow = true;
        m.castShadow = true;
        G.add(m);
      }
    }
    // sea
    const sea = new THREE.MeshStandardMaterial({ color: def.sea, roughness: 0.1 });
    sea.onBeforeCompile = s => {
      Object.assign(s.uniforms, shaderValues, {
        fNormal: effects.normal,
        fRough: effects.rough,
        fNoise: effects.noise
      });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;'
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vW;uniform sampler2D tNoise,tMirror;uniform float uTime,uMirrorOn,fNormal,fRough,fNoise;uniform mat4 uMirrorM;' +
            RIPPLE_SHADER
        )
        .replace(
          '#include <map_fragment>',
          `float far=length(cameraPosition-vW);vec2 rip=(texture2D(tNoise,vW.xz/61.+uTime*vec2(.012,.008)).gb+texture2D(tNoise,vW.zx/23.-uTime*vec2(.019,.013)).gb+texture2D(tNoise,vW.xz/190.-uTime*.004).gb-1.506)*(1.-.75*smoothstep(150.,1800.,far));vec3 rp=ripple(vW.xz);rip-=rp.xy*2.5;diffuseColor.rgb*=.7+.7*texture2D(tNoise,vW.xz/310.).r*fNoise;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.9),rp.z*.6);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(.6,.09+.22*smoothstep(100.,1500.,far),fRough);'
        )
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize((viewMatrix*vec4(normalize(vec3(rip.x*.5*fNormal,1.,rip.y*.5*fNormal)),0.)).xyz);'
        )
        .replace(
          '#include <opaque_fragment>',
          `{vec3 V=normalize(cameraPosition-vW);vec4 mp=uMirrorM*vec4(vW,1.);float fr=.05+.95*pow(1.-clamp(V.y,0.,1.),3.5);outgoingLight=mix(outgoingLight,texture2D(tMirror,mp.xy/mp.w+rip*.07*fNormal).rgb,uMirrorOn*fr*.85);}\n#include <opaque_fragment>`
        );
    };
    sea.customProgramCacheKey = () => 'sea';
    this.seaMat = sea;
    this.lake = new THREE.Mesh(new THREE.CircleGeometry(9000, 48).rotateX(-Math.PI / 2), sea);
    this.lake.receiveShadow = true;
    G.add(this.lake);
    // stacks standing in the channel
    const r = seededRandom(def.seed + 4);
    const M4 = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0);
    this.stacks = [];
    if (def.kind !== 'alps') {
      for (let t = 0; t < 900 && this.stacks.length < 46; t++) {
        const i = (r() * this.M) | 0;
        const a = this.yaw[i];
        const o = (34 + r() * 60) * (r() < 0.5 ? 1 : -1);
        const x = this.px[i] + Math.cos(a) * o;
        const z = this.pz[i] - Math.sin(a) * o;
        let dm = 1e9;
        for (let m = 0; m < this.M; m += 2) {
          dm = Math.min(dm, Math.hypot(x - this.px[m], z - this.pz[m]));
        }
        const rad = 9 + r() * 15;
        if (
          dm < rad + 17 ||
          this.at(x, z) > 2 ||
          this.stacks.some(s => Math.hypot(s[0] - x, s[1] - z) < 90)
        ) {
          continue;
        }
        this.stacks.push([x, z, rad, 34 + r() * 80]);
      }
      const g = new THREE.CylinderGeometry(0.42, 1, 1, 18, 12, false).translate(0, 0.5, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const a = Math.atan2(z, x);
        const k = 0.72 + 0.6 * smoothNoise(Math.cos(a) * 2 + 9, y * 5 + Math.sin(a) * 2 + 9, 6);
        p.setXYZ(i, x * k, y * (y > 0.98 ? 0.9 + 0.1 * k : 1) - 0.06, z * k);
      }
      g.computeVertexNormals();
      const sm = (this.stackMat = new THREE.MeshStandardMaterial({ roughness: 0.95 }));
      sm.onBeforeCompile = s => {
        mat.onBeforeCompile(s);
        s.vertexShader = s.vertexShader.replace(
          'vW=position;vGN=normal;',
          'vW=(instanceMatrix*vec4(position,1.)).xyz;vGN=normal;'
        );
      };
      sm.customProgramCacheKey = () => 'flystack';
      const m = new THREE.InstancedMesh(g, sm, Math.max(1, this.stacks.length));
      this.stacks.forEach((s, i) => {
        M4.compose(
          new THREE.Vector3(s[0], -3, s[1]),
          Q.setFromAxisAngle(Y, r() * 6),
          new THREE.Vector3(s[2] * 1.15, s[3], s[2] * 1.15)
        );
        m.setMatrixAt(i, M4);
      });
      m.castShadow = true;
      m.computeBoundingSphere();
      G.add(m);
    }
    // trees on gentle ground
    if (def.kind !== 'canyon') {
      const L = [];
      const th = this.assets.theme(def.kind === 'alps' ? 'snow' : 'mud');
      for (let t = 0; t < 26000 && L.length < 4200; t++) {
        const i = (r() * this.M) | 0;
        const a = this.yaw[i];
        const o = (r() - 0.5) * 1000;
        const x = this.px[i] + Math.cos(a) * o;
        const z = this.pz[i] - Math.sin(a) * o;
        const h = this.at(x, z);
        if (
          h < 6 ||
          h > 330 ||
          Math.abs(this.at(x + 9, z) - h) > 6 ||
          Math.abs(this.at(x, z + 9) - h) > 6 ||
          smoothNoise(x / 120, z / 120, 5) < 0.4
        ) {
          continue;
        }
        L.push([x, h, z, 11 + r() * 9]);
      }
      const b = new Map();
      for (const t of L) {
        const k = Math.floor((t[0] + 3000) / 650) * 20 + Math.floor((t[2] + 3000) / 650);
        (b.get(k) || b.set(k, []).get(k)).push(t);
      }
      for (const l of b.values()) {
        const m = new THREE.InstancedMesh(this.assets.pines[0], th.treeMat, l.length);
        l.forEach((t, i) => {
          M4.compose(
            new THREE.Vector3(t[0], t[1] - 0.8, t[2]),
            Q.setFromAxisAngle(Y, r() * 6),
            new THREE.Vector3(t[3], t[3], t[3])
          );
          m.setMatrixAt(i, M4);
        });
        m.computeBoundingSphere();
        G.add(m);
      }
    }
    // rings and cloud puffs
    this.ringMat = new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff4a10,
      emissiveIntensity: 0.7,
      roughness: 0.4
    });
    this.nextMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff2c8,
      emissiveIntensity: 2.4
    });
    // A ring has a radius of 17 metres.
    this.ringGeo = new THREE.TorusGeometry(17, 0.85, 8, 40);
    this.ringMesh = this.rings.map(i => {
      const m = new THREE.Mesh(this.ringGeo, this.ringMat);
      m.position.set(this.px[i], this.py[i], this.pz[i]);
      m.rotation.set(-this.pit[i], this.yaw[i], 0, 'YXZ');
      G.add(m);
      return m;
    });
    // CLOUD PUFFS you can fly through: 46 clouds of 3 soft pictures each. You cannot crash into them, and they stand still.
    // The moving clouds high up in the sky are in SKY_SHADER in world.js. opacity = how thick they look.
    this.cloudMat = new THREE.SpriteMaterial({
      map: this.assets.puff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: true
    });
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.28;
      const R = r() * 2500;
      const y = 330 + r() * 260; // cloud height: 330 to 590 metres
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Sprite(this.cloudMat);
        s.position.set(
          Math.cos(a) * R + (r() - 0.5) * 210,
          y + (r() - 0.5) * 30,
          Math.sin(a) * R + (r() - 0.5) * 210
        );
        const w = 190 + r() * 220; // width of one puff in metres
        s.scale.set(w, w * 0.42, 1);
        s.material.rotation = 0;
        G.add(s);
      }
    }
  }

  // Frees the memory when you leave this world.
  dispose() {
    this.group.traverse(o => {
      if (o.isInstancedMesh) {
        o.dispose();
      }
      if (o.geometry && !this.assets.pines.includes(o.geometry) && !o.isSprite) {
        o.geometry.dispose();
      }
    });
    [this.mat, this.seaMat, this.stackMat, this.ringMat, this.nextMat, this.cloudMat].forEach(
      m => m && m.dispose()
    );
    this.group.removeFromParent();
  }
}
