// THE F1 TRACKS: kerbs, gravel, tyre walls, grandstands, pits and the start lights.
// The tracks themselves (their bends) are in CIRCUITS in world.js. These functions are added to the Stage class there.
'use strict';

Object.assign(Stage.prototype, {
  // How much gravel there is at x, z (0 to 1): on the outside of sharp bends, 2.5 to 14 metres from the road.
  inGravel(x, z, fromRoad) {
    if (fromRoad > HALF_ROAD + 15 || fromRoad < HALF_ROAD) {
      return 0;
    }
    if (!this.gravelGrid) {
      this.gravelGrid = this.makeGravelGrid();
    }
    const amount = this.sample(this.gravelGrid, x, z);
    return (
      smoothStep(0.3, 0.6, amount) *
      smoothStep(HALF_ROAD + 1.8, HALF_ROAD + 3, fromRoad) *
      (1 - smoothStep(HALF_ROAD + 12, HALF_ROAD + 14, fromRoad))
    );
  },

  // Marks the outside of every sharp bend on the ground grid.
  makeGravelGrid() {
    const side = MAP_CELLS + 1;
    const grid = new Float32Array(side * side);
    for (let i = 0; i < this.M; i++) {
      if (Math.abs(this.k[i]) < 0.014) {
        continue;
      }
      const outside = this.k[i] > 0 ? -1 : 1;
      for (let o = HALF_ROAD; o < HALF_ROAD + 15; o += 1.5) {
        const x = this.px[i] + Math.cos(this.yaw[i]) * outside * o;
        const z = this.pz[i] - Math.sin(this.yaw[i]) * outside * o;
        const a = Math.round((x + MAP_SIZE / 2) / CELL_SIZE);
        const b = Math.round((z + MAP_SIZE / 2) / CELL_SIZE);
        for (let u = -1; u <= 1; u++) {
          for (let v = -1; v <= 1; v++) {
            grid[clamp(b + v, 0, MAP_CELLS) * side + clamp(a + u, 0, MAP_CELLS)] = 1;
          }
        }
      }
    }
    return grid;
  },

  // The spot beside course point i, o metres to the side.
  beside(i, o) {
    const m = ((i % this.M) + this.M) % this.M;
    return [this.px[m] + Math.cos(this.yaw[m]) * o, this.pz[m] - Math.sin(this.yaw[m]) * o, this.yaw[m]];
  },

  // Decides where everything stands, and adds it to the list of things you can crash into.
  raceScenery(r) {
    this.walls = [];
    this.stands = [];
    this.adverts = [];
    const WALL = HALF_ROAD + 15;
    // A tyre wall all around the track, 15 metres from the road.
    for (let i = 0; i < this.M; i++) {
      for (const s of [-1, 1]) {
        const [x, z, a] = this.beside(i, s * WALL);
        const fromRoad = this.sample(this.D, x, z);
        if (fromRoad < WALL - 1.2 || Math.max(Math.abs(x), Math.abs(z)) > 366) {
          continue;
        }
        this.walls.push([x, z, a, Math.floor(i / 6) % 2]);
        this.point(x, z, 0.9);
        if (i % 26 === (s > 0 ? 4 : 17)) {
          this.adverts.push([
            x + Math.cos(a) * s * 0.9,
            z - Math.sin(a) * s * 0.9,
            a + (s > 0 ? -1 : 1) * (Math.PI / 2),
            ((i / 26) % 4) | 0
          ]);
        }
      }
    }
    // Grandstands along the start straight, and outside the sharp bends.
    const addStand = (i, s) => {
      const [x, z, a] = this.beside(i, s * (WALL + 10));
      for (const u of [-13, 0, 13]) {
        const px = x + Math.sin(a) * u;
        const pz = z + Math.cos(a) * u;
        if (
          Math.max(Math.abs(px), Math.abs(pz)) > 372 ||
          this.sample(this.D, px, pz) < WALL + 5 ||
          this.lakeAt(px, pz) > -0.25
        ) {
          return;
        }
      }
      if (this.stands.some(q => Math.hypot(q[0] - x, q[1] - z) < 31)) {
        return;
      }
      this.stands.push([x, z, a + (s > 0 ? -Math.PI / 2 : Math.PI / 2)]);
      this.stampAO(x, z, 17, 0.4);
    };
    for (const i of [-58, -42, -26, -10, 6, 22, 38]) {
      addStand(i, 1);
      addStand(i, -1);
    }
    for (const note of this.notes) {
      const middle = Math.round((note.at + note.end) / 2);
      const outside = note.left ? 1 : -1;
      for (const step of [-9, 9]) {
        addStand(middle + step, outside);
        addStand(middle + step, -outside);
      }
    }
    // Trees behind the walls.
    for (let t = 0; t < 7000 && this.trees.length < (this.def.ground === 'desert' ? 160 : 1100); t++) {
      const x = (r() - 0.5) * 750;
      const z = (r() - 0.5) * 750;
      if (
        this.sample(this.D, x, z) < WALL + 6 ||
        this.lakeAt(x, z) > -0.15 ||
        smoothNoise(x / 42, z / 42, this.def.seed + 60) < 0.42 ||
        this.stands.some(q => Math.hypot(q[0] - x, q[1] - z) < 20)
      ) {
        continue;
      }
      const height = 8 + r() * 8;
      this.trees.push([x, z, height, r() * 6.28, 1, 0.85 + r() * 0.3]);
      this.point(x, z, 0.55);
      this.stampAO(x, z, height * 0.27, 0.5);
    }
    // Tall lamps, for racing at night.
    for (let i = 0; i < this.M; i += 22) {
      const s = (i / 22) % 2 ? 1 : -1;
      const [x, z, a] = this.beside(i, s * (HALF_ROAD + 4));
      if (
        this.sample(this.D, x, z) > HALF_ROAD + 3.5 &&
        !this.stands.some(q => Math.hypot(q[0] - x, q[1] - z) < 14)
      ) {
        this.lamps.push([x, z, a + (s > 0 ? Math.PI : 0)]);
        this.point(x, z, 0.25);
      }
    }
  },

  // The 3D shapes.
  raceMeshes(inst) {
    const A = this.assets;
    const G = this.group;
    const M4 = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0);
    const ONE = new THREE.Vector3(1, 1, 1);
    const H = HALF_ROAD;
    this.ribbon(
      [
        [-H - 0.05, 0.03, 0],
        [H + 0.05, 0.03, 1]
      ],
      A.raceTar,
      24
    );
    // Red and white kerbs along the bends. Each block is one course point (2 metres) long.
    const P = [];
    const N = [];
    const C = [];
    for (let i = 0; i < this.M; i++) {
      const near = Math.max(...[-4, 0, 4].map(k => Math.abs(this.k[(i + k + this.M) % this.M])));
      if (near < 0.008) {
        continue;
      }
      const colour = i % 2 ? [0.78, 0.03, 0.03] : [0.85, 0.85, 0.83];
      for (const s of [-1, 1]) {
        const a = this.beside(i, s * (H - 0.1));
        const b = this.beside(i, s * (H + 1.3));
        const c = this.beside(i + 1, s * (H - 0.1));
        const d = this.beside(i + 1, s * (H + 1.3));
        const low = 0.045;
        const high = 0.1;
        const put = (q, y) => {
          P.push(q[0], y, q[1]);
          N.push(0, 1, 0);
          C.push(...colour);
        };
        put(a, low);
        put(c, low);
        put(b, high);
        put(b, high);
        put(c, low);
        put(d, high);
      }
    }
    const kerb = new THREE.BufferGeometry();
    kerb.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    kerb.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    kerb.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const kerbMesh = new THREE.Mesh(kerb, A.kerbMat);
    kerbMesh.receiveShadow = true;
    G.add(kerbMesh);

    const colour = new THREE.Color();
    inst(this.walls, A.tyres, A.tyreMat, 190, (m, t, i) => {
      M4.compose(new THREE.Vector3(t[0], 0, t[1]), Q.setFromAxisAngle(Y, t[2]), ONE);
      m.setMatrixAt(i, M4);
      m.setColorAt(i, colour.set(t[3] ? 0xc4161c : 0xf0efe9));
    });
    inst(this.stands, A.seats, A.seatMat, 380, (m, t, i) => {
      M4.compose(new THREE.Vector3(t[0], 0, t[1]), Q.setFromAxisAngle(Y, t[2]), ONE);
      m.setMatrixAt(i, M4);
    });
    inst(this.lamps, A.lamp, A.lampMat, 190, (m, t, i) => {
      M4.compose(
        new THREE.Vector3(t[0], 0, t[1]),
        Q.setFromAxisAngle(Y, t[2]),
        new THREE.Vector3(1.3, 1.5, 1.3)
      );
      m.setMatrixAt(i, M4);
    });
    inst(
      this.lamps,
      A.pool,
      A.poolMat,
      190,
      (m, t, i) => {
        M4.makeTranslation(t[0] + Math.cos(t[2]) * 6, 0.12, t[1] - Math.sin(t[2]) * 6).scale(
          new THREE.Vector3(1.7, 1, 1.7)
        );
        m.setMatrixAt(i, M4);
      },
      false
    );
    for (const [x, z, yaw, which] of this.adverts) {
      const board = new THREE.Mesh(A.advertGeo, A.advertMats[which]);
      board.position.set(x, 1.5, z);
      board.rotation.y = yaw;
      G.add(board);
    }
    this.startLights(A, G);
  },

  // The bridge over the start line with five red lights, and the pit building beside it.
  startLights(A, G) {
    const bridge = new THREE.Group();
    const parts = [
      [new THREE.BoxGeometry(17, 1.5, 1.2), [0, 7.2, 0], 0x1a1f26],
      [new THREE.BoxGeometry(17.2, 0.12, 1.3), [0, 6.4, 0], 0xff5a1f]
    ];
    for (const s of [-1, 1]) {
      parts.push([new THREE.BoxGeometry(0.6, 8, 1), [s * (HALF_ROAD + 2.3), 4, 0], 0x1a1f26]);
      this.point(...this.beside(0, s * (HALF_ROAD + 2.3)).slice(0, 2), 0.7);
    }
    const frame = new THREE.Mesh(mergeParts(parts), A.plainMat);
    frame.castShadow = true;
    bridge.add(frame);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.15), A.bannerMat);
    sign.position.set(0, 7.2, 0.62);
    const back = sign.clone();
    back.rotation.y = Math.PI;
    back.position.z = -0.62;
    bridge.add(sign, back);
    this.lights = [];
    for (let i = 0; i < 5; i++) {
      const material = new THREE.MeshStandardMaterial({
        color: 0x2a0505,
        emissive: 0xff1a0a,
        emissiveIntensity: 0
      });
      const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), material);
      bulb.position.set((i - 2) * 1.25, 5.75, -0.4);
      bulb.rotation.y = Math.PI;
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.3), A.darkMat);
      box.position.set((i - 2) * 1.25, 5.75, -0.22);
      bridge.add(bulb, box);
      this.lights.push(material);
    }
    bridge.position.set(this.px[0], 0, this.pz[0]);
    bridge.rotation.y = this.yaw[0];
    G.add(bridge);
  },

  // Lights up the first n red lights. 0 = lights out, go!
  setLights(n) {
    (this.lights || []).forEach((material, i) => (material.emissiveIntensity = i < n ? 5 : 0));
  }
});

// Shapes and materials for the F1 tracks. Called once, from makeAssets in world.js.
function makeRaceAssets(A) {
  // Dark tarmac with white edges and two darker lines of rubber where everybody drives.
  A.raceTar = new THREE.MeshStandardMaterial({
    roughness: 0.78,
    map: paintCanvas(1024, 1024, (g, w, h) => {
      g.fillStyle = '#4a4b4e';
      g.fillRect(0, 0, w, h);
      const r = seededRandom(9);
      for (let i = 0; i < 46000; i++) {
        const q = (54 + r() * 46) | 0;
        g.fillStyle = `rgba(${q},${q},${q + 2},.5)`;
        g.fillRect(r() * w, r() * h, 2, 2);
      }
      for (const [x, size] of [
        [0.34, 0.1],
        [0.5, 0.16],
        [0.66, 0.1]
      ]) {
        const q = g.createLinearGradient((x - size) * w, 0, (x + size) * w, 0);
        q.addColorStop(0, 'rgba(12,12,14,0)');
        q.addColorStop(0.5, 'rgba(12,12,14,.34)');
        q.addColorStop(1, 'rgba(12,12,14,0)');
        g.fillStyle = q;
        g.fillRect((x - size) * w, 0, 2 * size * w, h);
      }
      g.fillStyle = '#eceae2';
      g.fillRect(0.012 * w, 0, 0.016 * w, h);
      g.fillRect(0.972 * w, 0, 0.016 * w, h);
    })
  });
  A.raceTar.map.wrapS = A.raceTar.map.wrapT = THREE.RepeatWrapping;
  A.raceTar.map.anisotropy = 8;
  A.kerbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
  A.plainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  A.darkMat = new THREE.MeshStandardMaterial({ color: 0x0c0e11, roughness: 0.6 });
  // Three piles of tyres, painted red or white, with a rail on top of a post behind them.
  const tyre = new THREE.TorusGeometry(0.32, 0.15, 6, 12).rotateX(Math.PI / 2);
  const pile = [];
  for (const z of [-0.68, 0, 0.68]) {
    for (const y of [0.16, 0.46, 0.76]) {
      pile.push([tyre, [0, y, z], 0xffffff]);
    }
  }
  A.tyres = mergeParts(pile);
  A.tyreMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  // A grandstand: steps, a roof, and a painted crowd.
  A.seats = makeGrandstand();
  A.seatMat = new THREE.MeshStandardMaterial({ map: paintCrowd(), roughness: 0.9, side: THREE.DoubleSide });
  A.advertGeo = new THREE.PlaneGeometry(13, 1.7);
  A.advertMats = [
    [GAME_NAME.toUpperCase(), '#ff5a1f', '#ffffff'],
    ['TURBO', '#101820', '#ffc42e'],
    ['BOOST', '#1257c9', '#ffffff'],
    ['FULL GAS', '#f3f3ef', '#d11f45']
  ].map(
    ([text, back, front]) =>
      new THREE.MeshStandardMaterial({
        roughness: 0.6,
        side: THREE.DoubleSide,
        map: paintCanvas(1024, 128, g => {
          g.fillStyle = back;
          g.fillRect(0, 0, 1024, 128);
          g.fillStyle = front;
          g.font = 'italic 800 108px "Barlow Condensed","Arial Narrow",sans-serif';
          g.textAlign = 'center';
          for (const x of [256, 768]) {
            g.fillText(text, x, 102);
          }
        })
      })
  );
}

// The picture on the grandstand. Left part: the crowd, hundreds of small people. Right part: plain wall and roof colours.
function paintCrowd() {
  return paintCanvas(1024, 512, g => {
    g.fillStyle = '#39424d';
    g.fillRect(0, 0, 1024, 512);
    const r = seededRandom(77);
    const shirts = [
      '#e8420f',
      '#1257c9',
      '#f4c20d',
      '#f1f2f0',
      '#1d8a4c',
      '#d11f45',
      '#ff6fa8',
      '#12a5b8',
      '#ffffff'
    ];
    const skins = ['#f0c8a0', '#d9a47c', '#a86f45', '#6f452a'];
    for (let row = 0; row < 8; row++) {
      for (let x = 4; x < 890; x += 15) {
        if (r() < 0.1) {
          continue;
        }
        const y = row * 64 + 18 + r() * 8;
        g.fillStyle = shirts[(r() * shirts.length) | 0];
        g.fillRect(x, y + 13, 12, 34);
        if (r() < 0.25) {
          g.fillRect(x - 2, y - 6, 4, 24);
          g.fillRect(x + 10, y - 6, 4, 24);
        }
        g.fillStyle = skins[(r() * skins.length) | 0];
        g.beginPath();
        g.arc(x + 6, y + 7, 6, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = '#e9ebec';
    g.fillRect(900, 0, 124, 256);
    g.fillStyle = '#2a323c';
    g.fillRect(900, 256, 124, 256);
  });
}

// 28 metres long with 8 rows of seats. It looks towards +z.
function makeGrandstand() {
  const P = [];
  const T = [];
  const I = [];
  const quad = (a, b, c, d, u0, v0, u1, v1) => {
    const n = P.length / 3;
    P.push(...a, ...b, ...c, ...d);
    T.push(u0, v0, u1, v0, u1, v1, u0, v1);
    I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const L = 14;
  const wall = [0.9, 0.05, 0.98, 0.45];
  const light = [0.9, 0.55, 0.98, 0.95];
  for (let row = 0; row < 8; row++) {
    const z = 5 - row * 1.15;
    const y = 1.4 + row * 0.72;
    // People of this row, standing up, and the step they stand on.
    quad(
      [-L, y, z],
      [L, y, z],
      [L, y + 1.25, z - 0.25],
      [-L, y + 1.25, z - 0.25],
      0,
      row / 8,
      0.87,
      (row + 1) / 8
    );
    quad([-L, y, z - 1.15], [L, y, z - 1.15], [L, y, z + 0.1], [-L, y, z + 0.1], ...wall);
  }
  quad([-L, 0, 5.1], [L, 0, 5.1], [L, 1.5, 5.1], [-L, 1.5, 5.1], ...light);
  quad([L, 0, -4.4], [-L, 0, -4.4], [-L, 9.6, -4.4], [L, 9.6, -4.4], ...wall);
  for (const s of [-L, L]) {
    quad([s, 0, 5.1], [s, 0, -4.4], [s, 7.4, -4.4], [s, 1.5, 5.1], ...wall);
  }
  quad([-L, 9.6, -4.4], [L, 9.6, -4.4], [L, 10.6, 5.5], [-L, 10.6, 5.5], ...light);
  quad([-L, 10.6, 5.5], [L, 10.6, 5.5], [L, 10.1, 5.5], [-L, 10.1, 5.5], ...light);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  geometry.setIndex(I);
  geometry.computeVertexNormals();
  return geometry;
}
