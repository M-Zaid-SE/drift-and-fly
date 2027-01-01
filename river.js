// THE RIVER RALLY: a winding river through a mountain valley, with autumn trees, a village and mirror-calm water.
// It is a water world like the sea (WaterWorld in water.js), so the water, the wakes and the rings come from there.
// This file changes the shape of the land and what stands on the banks.
'use strict';

// Half the width of the river, in metres, before it gets wider and narrower along the way.
const HALF_RIVER = 21;
// Which parts of the river run through a village: from and to, as a part of the whole lap.
const VILLAGES = [
  [0.955, 1],
  [0, 0.105],
  [0.49, 0.6]
];
// The colours of the round trees: blossom pink, and autumn red, orange and yellow.
const LEAF_COLORS = [0xf3a3bd, 0xf7bfd0, 0xd9622b, 0xe08a2c, 0xc94a2a, 0xe8b53a, 0x9fae48];

let riverKitCache = null;

class RiverWorld extends WaterWorld {
  // How wide the river is at x, z, measured from the middle.
  halfWidth(x, z) {
    return HALF_RIVER + (smoothNoise(x / 70 + 5, z / 70 + 5, this.def.seed) - 0.5) * 11;
  }

  inVillage(point) {
    const part = (((point % this.M) + this.M) % this.M) / this.M;
    return VILLAGES.some(([from, to]) => part >= from && part < to);
  }

  // THE SHAPE OF THE VALLEY: river bed, bank, a flat meadow, and then steep hills.
  heights() {
    const side = SEA_CELLS + 1;
    const heights = (this.H = new Float32Array(side * side));
    const fromCourse = (this.D = new Float32Array(side * side).fill(200));
    const nearest = new Int32Array(side * side);
    const reach = 40;
    for (let point = 0; point < this.M; point += 2) {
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
            nearest[q] = point;
          }
        }
      }
    }
    const seed = this.def.seed;
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const q = j * side + i;
        const x = i * SEA_CELL - SEA_SIZE / 2;
        const z = j * SEA_CELL - SEA_SIZE / 2;
        const shore = fromCourse[q] - this.halfWidth(x, z);
        // Villages need more flat land beside the water.
        const flat = this.inVillage(nearest[q]) ? 62 : 16;
        const meadow = 1.5 + layeredNoise(x / 30, z / 30, seed + 3, 3) * 2.2;
        const hills =
          smoothStep(flat, flat + 130, shore) *
          (34 +
            95 * layeredNoise(x / 120 + 2, z / 120 + 2, seed + 6, 4) +
            smoothStep(430, 640, Math.hypot(x, z)) * 70);
        heights[q] =
          shore < 0
            ? lerp(-0.6, -11, smoothStep(0, 15, -shore))
            : lerp(-0.6, meadow, smoothStep(0, 9, shore)) + hills;
      }
    }
  }

  // Places trees, bushes, rocks, jetties and houses on the banks.
  scenery() {
    const r = seededRandom(this.def.seed * 31);
    this.solid = [];
    this.palms = [];
    this.bergs = [];
    this.corals = [[], [], [], []];
    this.weeds = [];
    this.pillars = [];
    this.rocks = [];
    this.trees = [[], []];
    this.tufts = [];
    this.houses = [];
    this.jetties = [];
    this.lanterns = [];
    const beside = (point, o) => [
      this.px[point] + Math.cos(this.yaw[point]) * o,
      this.pz[point] - Math.sin(this.yaw[point]) * o
    ];
    // Metres from the water. Below 0 is in the river.
    const shore = (x, z) => this.sample(this.D, x, z) - this.halfWidth(x, z);
    const inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < SEA_SIZE / 2 - 12;

    // Houses in two rows along the water, turned towards it.
    for (let point = 0; point < this.M; point += 5) {
      if (!this.inVillage(point)) {
        continue;
      }
      for (const s of [-1, 1]) {
        for (const row of [0, 1]) {
          if (r() < (row ? 0.35 : 0.3)) {
            continue;
          }
          const [x, z] = beside(point, s * (HALF_RIVER + 17 + row * 19 + r() * 9));
          const close = shore(x, z);
          if (close < 11 || close > 52 || this.houses.some(h => Math.hypot(h[0] - x, h[2] - z) < 12.5)) {
            continue;
          }
          const church =
            row === 1 && s > 0 && !this.houses.some(h => h[3] === 3 && Math.hypot(h[0] - x, h[2] - z) < 400);
          const turn =
            this.yaw[point] +
            (s > 0 ? -1 : 1) * (Math.PI / 2) +
            (r() - 0.5) * 0.3 +
            (r() < 0.35 ? Math.PI / 2 : 0);
          this.houses.push([
            x,
            this.at(x, z) - 0.4,
            z,
            church ? 3 : (r() * 3) | 0,
            turn,
            0.92 + r() * 0.25,
            r()
          ]);
        }
        // Lamps along the water.
        const [lx, lz] = beside(point, s * (HALF_RIVER + 9));
        if (point % 10 === 0 && shore(lx, lz) > 3) {
          this.lanterns.push([lx, this.at(lx, lz), lz]);
        }
      }
    }
    const houseNear = (x, z) => this.houses.some(h => Math.abs(h[0] - x) < 11 && Math.abs(h[2] - z) < 11);

    // Wooden jetties.
    for (let t = 0; t < 260 && this.jetties.length < 26; t++) {
      const point = (r() * this.M) | 0;
      if (!this.inVillage(point) && r() < 0.6) {
        continue;
      }
      const s = r() < 0.5 ? -1 : 1;
      let o = HALF_LANE_FREE;
      while (o < 45 && shore(...beside(point, s * o)) < 0) {
        o++;
      }
      const [x, z] = beside(point, s * (o - 3));
      if (o > 40 || o < 17 || this.jetties.some(q => Math.hypot(q[0] - x, q[2] - z) < 24)) {
        continue;
      }
      this.jetties.push([x, 0, z, this.yaw[point] + Math.PI / 2]);
      for (const k of [-3, 0, 3]) {
        const [sx, sz] = beside(point, s * (o - 3 + k));
        this.solid.push({ x: sx, z: sz, r: 1.1, top: 1.5, bottom: -3 });
      }
    }

    // Trees. Blossom and autumn trees stand near the water, pines climb the hills.
    for (let t = 0; t < 20000 && this.trees[1].length < (isSmallScreen ? 800 : 1100); t++) {
      const point = (r() * this.M) | 0;
      const [x, z] = beside(point, (HALF_RIVER + 2 + Math.pow(r(), 1.4) * 60) * (r() < 0.5 ? 1 : -1));
      const d = shore(x, z);
      if (d < 3.5 || !inside(x, z) || houseNear(x, z) || (this.inVillage(point) && r() < 0.75)) {
        continue;
      }
      // Trees of one colour stand together.
      const group = smoothNoise(x / 48 + 3, z / 48 + 3, 77) * 0.75 + r() * 0.25;
      this.trees[1].push([
        x,
        this.at(x, z) - 0.3,
        z,
        6.5 + r() * 5,
        r() * 6.28,
        clamp((group * 9 - 1) | 0, 0, 6)
      ]);
    }
    const pines = isSmallScreen ? 1900 : 3000;
    for (let t = 0; t < 24000 && this.trees[0].length < pines; t++) {
      const point = (r() * this.M) | 0;
      const [x, z] = beside(point, (HALF_RIVER + 9 + Math.pow(r(), 1.5) * 165) * (r() < 0.5 ? 1 : -1));
      if (
        shore(x, z) < 9 ||
        !inside(x, z) ||
        houseNear(x, z) ||
        (this.inVillage(point) && shore(x, z) < 62)
      ) {
        continue;
      }
      this.trees[0].push([x, this.at(x, z) - 0.4, z, 10 + r() * 12, r() * 6.28, 0.8 + r() * 0.35]);
    }

    // Rocks at the water line, and bushy grass behind them.
    for (let t = 0; t < 3000 && this.rocks.length < 260; t++) {
      const [x, z] = beside((r() * this.M) | 0, (HALF_RIVER - 6 + r() * 16) * (r() < 0.5 ? 1 : -1));
      const d = shore(x, z);
      if (d < -2.5 || d > 4 || this.sample(this.D, x, z) < 15) {
        continue;
      }
      const size = 0.5 + r() * r() * 2.1;
      this.rocks.push([x, this.at(x, z) + size * 0.15, z, size, r() * 6.28]);
      if (size > 0.9) {
        this.solid.push({ x, z, r: size, top: size * 1.2, bottom: -4 });
      }
    }
    const wanted = isSmallScreen ? 6000 : 11000;
    for (let t = 0; t < wanted * 3 && this.tufts.length < wanted; t++) {
      const [x, z] = beside(
        (r() * this.M) | 0,
        (HALF_RIVER - 4 + Math.pow(r(), 1.3) * 26) * (r() < 0.5 ? 1 : -1)
      );
      const d = shore(x, z);
      if (d < 1.2 || smoothNoise(x / 8, z / 8, 31) < 0.3 + Math.min(0.3, d * 0.012)) {
        continue;
      }
      this.tufts.push([x, this.at(x, z) - 0.05, z, 1 + r() * 1.5, r() * 6.28, r()]);
    }
  }

  // Draws everything that only the river has. WaterWorld.meshes() calls this at the end.
  extraMeshes(scatter, stand) {
    const A = this.assets;
    const G = this.group;
    const kit = riverKit(A);
    const colour = new THREE.Color();
    scatter(
      this.trees[0],
      A.pines[0],
      A.theme('mud').treeMat,
      150,
      (m, t, i) => {
        stand(m, t, i, t[3], t[3], t[3], t[4]);
        m.setColorAt(i, colour.setScalar(t[5]));
      },
      true
    );
    scatter(
      this.trees[1],
      kit.leafTree,
      kit.leafMat,
      150,
      (m, t, i) => {
        stand(m, t, i, t[3], t[3] * 0.95, t[3], t[4]);
        m.setColorAt(i, colour.set(LEAF_COLORS[t[5]]).multiplyScalar(0.9 + (t[3] % 1) * 0.3));
      },
      true
    );
    const before = G.children.length;
    scatter(this.tufts, A.tuft, A.grassMat, 60, (m, t, i) => {
      stand(m, t, i, t[3], t[3] * 0.85, t[3], t[4]);
      m.setColorAt(i, colour.setHSL(0.13 + t[5] * 0.07, 0.62, 0.22 + t[5] * 0.14));
    });
    this.grass = G.children.slice(before);
    for (let kind = 0; kind < 4; kind++) {
      const list = this.houses.filter(h => h[3] === kind);
      const place = (m, t, i) => {
        stand(m, t, i, t[5], t[5], t[5], t[4]);
      };
      scatter(list, kit.houses[kind].walls, kit.houseMat, 260, place, true);
      scatter(list, kit.houses[kind].windows, kit.windowMat, 260, place);
    }
    scatter(this.jetties, kit.jetty, kit.houseMat, 260, (m, t, i) => stand(m, t, i, 1, 1, 1, t[3]), true);
    scatter(this.lanterns, kit.lantern, kit.houseMat, 260, (m, t, i) => stand(m, t, i, 1, 1, 1, 0));
    scatter(this.lanterns, kit.lanternLight, kit.windowMat, 260, (m, t, i) => stand(m, t, i, 1, 1, 1, 0));

    // A stone bridge at the end of each village.
    for (const part of [0.115, 0.48]) {
      const i = Math.round(this.M * part);
      const bridge = new THREE.Mesh(kit.bridge, kit.stoneMat);
      bridge.position.set(this.px[i], 0, this.pz[i]);
      bridge.rotation.y = this.yaw[i];
      bridge.castShadow = true;
      G.add(bridge);
      for (const s of [-1, 1]) {
        for (const along of [-3, 0, 3]) {
          const sideways = s * 17.6;
          this.solid.push({
            x: this.px[i] + Math.cos(this.yaw[i]) * sideways + Math.sin(this.yaw[i]) * along,
            z: this.pz[i] - Math.sin(this.yaw[i]) * sideways + Math.cos(this.yaw[i]) * along,
            r: 1.9,
            top: 12,
            bottom: -12
          });
        }
      }
    }

    // Mountains all around, with snow on top.
    const around = 200;
    const rows = 18;
    const P = [];
    const index = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= around; i++) {
        const angle = (i / around) * Math.PI * 2;
        const t = j / rows;
        const distance = 590 + t * 1700;
        const x = Math.cos(angle) * distance;
        const z = Math.sin(angle) * distance;
        const ridge = 1 - Math.abs(2 * layeredNoise(x / 480 + 20, z / 480 + 20, this.def.seed, 5) - 0.95);
        P.push(
          x,
          -12 +
            smoothStep(0, 0.1, t) * 60 +
            smoothStep(0.05, 0.5, t) * (Math.pow(ridge, 2.6) * 820 + 60) +
            layeredNoise(x / 80, z / 80, 4, 3) * 70 * t,
          z
        );
        if (i < around && j < rows) {
          const q = j * (around + 1) + i;
          index.push(q, q + 1, q + around + 1, q + 1, q + around + 2, q + around + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    this.trash.push(geometry);
    G.add(new THREE.Mesh(geometry, A.mountMat));
  }

  // Shows only the grass near x, z.
  showGrass(x, z, reach) {
    for (const m of this.grass) {
      const c = m.boundingSphere.center;
      m.visible = Math.hypot(c.x - x, c.z - z) < reach + m.boundingSphere.radius;
    }
  }
}

// Jetties never reach into the lane where the boats race.
const HALF_LANE_FREE = 14;

// ---------- shapes for the river, made once ----------
function riverKit(A) {
  if (riverKitCache) {
    return riverKitCache;
  }
  const kit = (riverKitCache = {});
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);

  // A round tree, painted in white and grey so that every tree can get its own colour.
  const picture = paintCanvas(512, 512, g => {
    const r = seededRandom(23);
    g.lineCap = 'round';
    const branch = (x, y, angle, length, width) => {
      const x2 = x + Math.cos(angle) * length;
      const y2 = y + Math.sin(angle) * length;
      g.strokeStyle = '#4c4038';
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x2, y2);
      g.stroke();
      if (width > 3) {
        for (let i = 0; i < 3; i++) {
          branch(x2, y2, angle + (r() - 0.5) * 1.5, length * (0.6 + r() * 0.2), width * 0.58);
        }
      }
    };
    branch(256, 512, -Math.PI / 2, 150, 19);
    // The leaves: many clumps, bright on top and dark below.
    const clumps = [];
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28;
      const d = Math.sqrt(r());
      clumps.push([256 + Math.cos(a) * d * 175, 205 + Math.sin(a) * d * 135, 38 + r() * 42]);
    }
    clumps.sort((a, b) => b[1] - a[1]);
    for (const [cx, cy, size] of clumps) {
      for (let i = 0; i < 260; i++) {
        const a = r() * 6.28;
        const d = Math.sqrt(r()) * size;
        const x = cx + Math.cos(a) * d * 1.25;
        const y = cy + Math.sin(a) * d * 0.85;
        const light = clamp(
          0.62 - ((y - cy) / size) * 0.33 - (cy - 205) * 0.0011 + (r() - 0.5) * 0.28,
          0.2,
          1
        );
        const q = (light * 255) | 0;
        g.fillStyle = `rgb(${q},${q},${q})`;
        g.beginPath();
        g.ellipse(x, y, 2.5 + r() * 4, 2 + r() * 2.6, r() * 3, 0, 7);
        g.fill();
      }
    }
  });
  picture.anisotropy = 4;
  kit.leafMat = new THREE.MeshStandardMaterial({
    map: picture,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 1
  });
  // Leaves glow a little when the sun is behind them.
  kit.leafMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSun: shaderValues.uSun, uSunCol: shaderValues.uSunCol, fSss: effects.sss });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSun,uSunCol;uniform float fSss;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(vNormal);')
      .replace(
        '#include <opaque_fragment>',
        `float through=pow(clamp(dot(normalize(vViewPosition),-normalize((viewMatrix*vec4(uSun,0.)).xyz)),0.,1.),3.);
        outgoingLight+=diffuseColor.rgb*diffuseColor.rgb*uSunCol*(.10+.75*through)*fSss;
        #include <opaque_fragment>`
      );
  };
  // Four crossed pictures, a bit tilted, so the tree looks round from every side.
  const P = [];
  const N = [];
  const T = [];
  const I = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 4;
    const first = P.length / 3;
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1]
    ]) {
      P.push(x * Math.cos(a) * 0.52, y, x * Math.sin(a) * 0.52);
      const n = new THREE.Vector3(x * Math.cos(a) * 0.9, 0.35 + y * 0.6, x * Math.sin(a) * 0.9).normalize();
      N.push(n.x, n.y, n.z);
      T.push((x + 1) / 2, y);
    }
    I.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  kit.leafTree = new THREE.BufferGeometry();
  kit.leafTree.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  kit.leafTree.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  kit.leafTree.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  kit.leafTree.setIndex(I);

  // HOUSES: white walls with dark wooden beams, a steep roof, and warm windows. The front looks along +z.
  const WALL = [0xe9dfca, 0xe3d2b2, 0xd9c7ae, 0xcfc6b8];
  const BEAM = 0x4a2f20;
  const ROOF = [0x7c3a28, 0x6b3326, 0x8a4630, 0x5a3a30];
  const house = (w, floors, d, style) => {
    const walls = [];
    const windows = [];
    const h = floors * 2.8 + 0.6;
    const wall = WALL[style];
    walls.push([box(w, h, d), [0, h / 2, 0], wall], [box(w + 0.2, 1.1, d + 0.2), [0, 0.45, 0], 0x77716a]);
    // The roof: a triangle pulled through the house, and two slabs on top.
    const rise = w * 0.62;
    const end = new THREE.Shape();
    end.moveTo(-w / 2, 0);
    end.lineTo(w / 2, 0);
    end.lineTo(0, rise);
    end.lineTo(-w / 2, 0);
    walls.push([
      new THREE.ExtrudeGeometry(end, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2),
      [0, h, 0],
      wall
    ]);
    const slope = Math.atan2(rise, w / 2);
    const slab = Math.hypot(rise, w / 2) + 0.9;
    for (const s of [-1, 1]) {
      walls.push([
        box(slab, 0.28, d + 1.1),
        [s * (w / 4 + 0.16), h + rise / 2 + 0.02, 0],
        ROOF[style],
        [0, 0, -s * slope]
      ]);
    }
    walls.push([box(0.9, 2, 0.9), [w * 0.22, h + rise * 0.9, -d * 0.2], 0x6e5a50]);
    // Beams and windows on the front and back, and on both long sides.
    for (const s of [-1, 1]) {
      const z = (s * d) / 2;
      for (let f = 0; f <= floors; f++) {
        walls.push([box(w, 0.2, 0.1), [0, 0.95 + f * 2.75, z], BEAM]);
      }
      const posts = Math.round(w / 1.9);
      for (let i = 0; i <= posts; i++) {
        walls.push([box(0.18, h - 0.9, 0.1), [-w / 2 + (i / posts) * w, h / 2 + 0.45, z], BEAM]);
      }
      // Slanted beams under the roof.
      for (const q of [-1, 1]) {
        walls.push([box(0.16, rise * 0.9, 0.1), [q * w * 0.17, h + rise * 0.36, z], BEAM, [0, 0, q * 0.55]]);
      }
      for (let f = 0; f < floors; f++) {
        for (let i = 0; i < posts; i++) {
          if ((i + f * 2 + style) % 3 !== 2) {
            windows.push([
              box(0.85, 1.15, 0.12),
              [-w / 2 + ((i + 0.5) / posts) * w, 2.25 + f * 2.75, z],
              0xffffff
            ]);
          }
        }
      }
      windows.push([box(0.7, 0.9, 0.12), [0, h + rise * 0.34, z], 0xffffff]);
      const x = (s * w) / 2;
      const across = Math.round(d / 2.4);
      for (let i = 0; i <= across; i++) {
        walls.push([box(0.1, h - 0.9, 0.18), [x, h / 2 + 0.45, -d / 2 + (i / across) * d], BEAM]);
      }
      for (let f = 0; f < floors; f++) {
        walls.push([box(0.1, 0.2, d), [x, 0.95 + (f + 1) * 2.75, 0], BEAM]);
        for (let i = 0; i < across; i += 2) {
          windows.push([
            box(0.12, 1.15, 0.85),
            [x, 2.25 + f * 2.75, -d / 2 + ((i + 0.5) / across) * d],
            0xffffff
          ]);
        }
      }
    }
    return { walls, windows };
  };
  const church = house(8, 2, 13, 3);
  church.walls.push(
    [box(4.6, 15, 4.6), [0, 7.5, 7.5], WALL[3]],
    [new THREE.ConeGeometry(3.7, 10, 4).rotateY(Math.PI / 4), [0, 20, 7.5], ROOF[3]],
    [box(4.8, 0.3, 4.8), [0, 15, 7.5], BEAM]
  );
  church.windows.push([box(1.1, 2.2, 0.2), [0, 11.5, 9.8], 0xffffff]);
  kit.houses = [house(7.5, 2, 9, 0), house(8.5, 3, 9.5, 1), house(10, 2, 8.5, 2), church].map(h => ({
    walls: mergeParts(h.walls),
    windows: mergeParts(h.windows)
  }));
  kit.houseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  kit.windowMat = new THREE.MeshStandardMaterial({ color: 0x2b1c10, roughness: 0.2, emissive: 0x000000 });
  kit.windowMat.onBeforeCompile = s => {
    s.uniforms.uLit = A.uLit;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLit;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(3.1,1.75,.7)*(.12+uLit);');
  };

  // A jetty: planks on posts, with a rail on one side. It points along z.
  const jetty = [[box(2.4, 0.16, 9), [0, 1.05, 0], 0x6d5540]];
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      jetty.push([
        new THREE.CylinderGeometry(0.15, 0.17, 4.6, 7),
        [s * 1.05, -0.5, -4.2 + i * 2.8],
        0x47362a
      ]);
    }
  }
  jetty.push([box(0.1, 0.1, 8.6), [1.05, 1.85, 0], 0x5a4535]);
  kit.jetty = mergeParts(jetty);
  kit.lantern = mergeParts([
    [new THREE.CylinderGeometry(0.06, 0.09, 3.4, 7), [0, 1.7, 0], 0x25282c],
    [new THREE.ConeGeometry(0.3, 0.25, 6), [0, 3.85, 0], 0x25282c]
  ]);
  kit.lanternLight = mergeParts([[new THREE.SphereGeometry(0.2, 10, 8), [0, 3.55, 0], 0xffffff]]);

  // A stone bridge with one wide arch. Boats go under the middle.
  const arch = new THREE.Shape();
  arch.moveTo(-46, -12);
  arch.lineTo(-46, 7.5);
  arch.quadraticCurveTo(0, 15.5, 46, 7.5);
  arch.lineTo(46, -12);
  arch.lineTo(16.6, -12);
  arch.lineTo(16.6, 1);
  arch.quadraticCurveTo(15, 9.8, 0, 9.8);
  arch.quadraticCurveTo(-15, 9.8, -16.6, 1);
  arch.lineTo(-16.6, -12);
  arch.lineTo(-46, -12);
  const body = new THREE.ExtrudeGeometry(arch, {
    depth: 7,
    bevelEnabled: false,
    curveSegments: 20
  }).translate(0, 0, -3.5);
  const railShape = new THREE.Shape();
  railShape.moveTo(-46, 7.4);
  railShape.quadraticCurveTo(0, 15.4, 46, 7.4);
  railShape.lineTo(46, 8.7);
  railShape.quadraticCurveTo(0, 16.7, -46, 8.7);
  railShape.lineTo(-46, 7.4);
  const rail = new THREE.ExtrudeGeometry(railShape, { depth: 0.5, bevelEnabled: false, curveSegments: 20 });
  kit.bridge = mergeParts([
    [body, [0, 0, 0], 0x8d8678],
    [rail, [0, 0, 3.2], 0xa09988],
    [rail, [0, 0, -3.7], 0xa09988]
  ]);
  kit.stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  kit.stoneMat.onBeforeCompile = s => {
    s.uniforms.tNoise = shaderValues.tNoise;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vL;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
    // Rows of stones with dark joints between them.
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vL;uniform sampler2D tNoise;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float row=floor(vL.y/.62); vec2 stone=vec2((vL.x+vL.z)/1.25+mod(row,2.)*.5,vL.y/.62); vec2 f=abs(fract(stone)-.5);
        float joint=smoothstep(.43,.49,max(f.x,f.y)); float tone=texture2D(tNoise,floor(stone)*.137).r;
        diffuseColor.rgb*=(.6+.75*tone)*(1.-.45*joint)*mix(.5,1.,smoothstep(-.3,1.4,vL.y));`
      );
  };
  return kit;
}
