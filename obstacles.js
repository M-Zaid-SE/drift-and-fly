// OBSTACLES FOR THE LEVELS: barriers, oil, swinging hammers, spinning bars, lasers, sea mines, balloons and more.
// levels.js decides which obstacles a level gets and where they stand. This file makes them, moves them, and checks
// if you hit one.
//
// Every obstacle has its own small map: a = metres to the side, u = metres up, l = metres along the course.
// The middle of the obstacle is 0, 0, 0. That makes it easy to ask "how far is the player from it?"
'use strict';

const Obstacles = (() => {
  const RED = 0xe8321f;
  const WHITE = 0xf4f2ea;
  const YELLOW = 0xffc21a;
  const DARK = 0x1d2127;
  const GREEN = 0x35d98a;
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const ball = (r, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
  const pipe = (r, h, n = 14) => new THREE.CylinderGeometry(r, r, h, n);

  // Obstacles glow a little in their own colour, so you can see them at night and in fog.
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  solid.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance+=vColor.rgb*.16;'
    );
  };
  const oil = new THREE.MeshStandardMaterial({
    color: 0x0c0d12,
    roughness: 0.04,
    metalness: 0.7,
    transparent: true,
    opacity: 0.93,
    polygonOffset: true,
    polygonOffsetFactor: -5
  });
  const weed = new THREE.MeshStandardMaterial({
    color: 0x2f5d1c,
    roughness: 0.9,
    transparent: true,
    opacity: 0.9
  });
  const light = (r, g, b, opacity) =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(r, g, b),
      transparent: true,
      opacity,
      depthWrite: false
    });
  const beam = light(4, 0.35, 0.3, 0.92);
  const warning = light(2.2, 0.9, 0.3, 0.3);
  const goal = light(0.35, 2.3, 1.5, 0.85);

  // ---------- shapes, made once ----------
  const shapes = {};
  const shape = (name, make) => (shapes[name] = shapes[name] || mergeParts(make()));

  // A bar with stripes along x, from -1 to 1. It is stretched to the length that we need.
  const stripes = (name, n, h, d, c1, c2) =>
    shape(name, () =>
      Array.from({ length: n }, (_, i) => [
        box(2 / n, h, d),
        [-1 + (2 * (i + 0.5)) / n, 0, 0],
        i % 2 ? c1 : c2
      ])
    );

  // What stands on the road in each area. All are about 2.3 metres wide and 1.1 metres high.
  const blockShape = area =>
    shape('block-' + area, () => {
      if (area === 'f1') {
        // A wall of tyres.
        const P = [];
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 3; j++) {
            P.push([
              new THREE.TorusGeometry(0.2, 0.115, 8, 16).rotateX(Math.PI / 2),
              [-0.87 + i * 0.58, 0.14 + j * 0.27, 0],
              (i + j) % 3 === 0 ? WHITE : (i + j) % 3 === 1 ? RED : DARK,
              [0, 0, 0],
              [1.25, 1.25, 1.25]
            ]);
          }
        }
        return P;
      }
      if (area === 'bike') {
        // Bales of straw.
        const straw = 0xe0ad3a;
        const P = [
          [box(1.1, 0.6, 0.7), [-0.58, 0.3, 0], straw],
          [box(1.1, 0.6, 0.7), [0.58, 0.3, 0], 0xd39c2c],
          [box(1.1, 0.55, 0.66), [0.05, 0.87, 0], 0xeabb4b]
        ];
        for (const x of [-0.85, -0.3, 0.3, 0.85]) {
          P.push([box(0.06, 0.62, 0.72), [x, 0.3, 0], RED]);
        }
        return P;
      }
      if (area === 'water') {
        // Three barrels tied to a plank.
        const P = [[box(2.3, 0.1, 0.5), [0, 0.84, 0], 0x7a5a3c]];
        for (const x of [-0.76, 0, 0.76]) {
          P.push(
            [pipe(0.36, 1.1), [x, 0.3, 0], x ? RED : YELLOW],
            [pipe(0.375, 0.14), [x, 0.55, 0], WHITE],
            [pipe(0.375, 0.14), [x, 0.1, 0], WHITE]
          );
        }
        return P;
      }
      // A concrete barrier with red and white stripes.
      const P = [[box(2.3, 0.3, 0.72), [0, 0.15, 0], 0xb9b6ad]];
      for (let i = 0; i < 6; i++) {
        P.push([box(2.3 / 6, 0.8, 0.36), [-0.96 + i * 0.383, 0.68, 0], i % 2 ? RED : WHITE]);
      }
      P.push([ball(0.12, 10), [-0.95, 1.18, 0], YELLOW], [ball(0.12, 10), [0.95, 1.18, 0], YELLOW]);
      return P;
    });

  // The thing that slides from side to side.
  const sliderShape = area =>
    shape('slider-' + area, () => {
      const P = [];
      for (let i = 0; i < 6; i++) {
        P.push([box(0.5, 0.85, 0.8), [-1.25 + i * 0.5, 0.78, 0], i % 2 ? DARK : YELLOW]);
      }
      if (area === 'water') {
        P.push([box(3.3, 0.35, 1.5), [0, 0.2, 0], 0x7a5a3c]);
      } else {
        for (const x of [-1.1, 1.1]) {
          P.push([pipe(0.34, 1.1).rotateX(Math.PI / 2), [x, 0.34, 0], DARK]);
        }
      }
      P.push([box(0.2, 0.3, 0.2), [0, 1.35, 0], RED]);
      return P;
    });

  // The thing that rolls towards you. Radius 1.
  const rollerShape = area =>
    shape('roller-' + area, () => {
      if (area === 'f1') {
        return [
          [new THREE.TorusGeometry(0.68, 0.32, 12, 26).rotateY(Math.PI / 2), [0, 0, 0], DARK],
          [pipe(0.42, 0.5, 20).rotateZ(Math.PI / 2), [0, 0, 0], RED],
          [pipe(0.16, 0.56, 12).rotateZ(Math.PI / 2), [0, 0, 0], YELLOW]
        ];
      }
      if (area === 'bike') {
        // A log that rolls sideways.
        const P = [[pipe(0.82, 2, 16).rotateZ(Math.PI / 2), [0, 0, 0], 0x7a4f2c]];
        for (const x of [-1, 1]) {
          P.push([pipe(0.74, 0.06, 16).rotateZ(Math.PI / 2), [x, 0, 0], 0xe0b67a]);
        }
        for (const x of [-0.55, 0.55]) {
          P.push([pipe(0.85, 0.14, 16).rotateZ(Math.PI / 2), [x, 0, 0], RED]);
        }
        return P;
      }
      if (area === 'water') {
        return mineParts(0.78);
      }
      // A boulder: a ball with bumps.
      const rock = new THREE.IcosahedronGeometry(1, 2).toNonIndexed();
      const p = rock.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k =
          0.86 + 0.16 * randomAt(Math.round(p.getX(i) * 20), Math.round(p.getY(i) * 20 + p.getZ(i) * 77), 5);
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
      }
      rock.computeVertexNormals();
      return [
        [rock, [0, 0, 0], 0x8a7f72],
        [new THREE.TorusGeometry(0.93, 0.07, 6, 24), [0, 0, 0], RED, [0, Math.PI / 2, 0]]
      ];
    });

  // A sea mine: a dark ball with spikes.
  function mineParts(r) {
    const P = [
      [ball(r), [0, 0, 0], 0x39424c],
      [new THREE.TorusGeometry(r * 1.01, r * 0.07, 6, 26).rotateX(Math.PI / 2), [0, 0, 0], RED]
    ];
    const up = new THREE.Vector3(0, 1, 0);
    for (const d of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
      [1, 1, 1],
      [-1, 1, 1],
      [1, 1, -1],
      [-1, 1, -1],
      [1, -1, 1],
      [-1, -1, 1],
      [1, -1, -1],
      [-1, -1, -1]
    ]) {
      const v = new THREE.Vector3(...d).normalize();
      const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v));
      P.push([
        new THREE.ConeGeometry(r * 0.13, r * 0.4, 7),
        v.multiplyScalar(r * 1.12).toArray(),
        YELLOW,
        [turn.x, turn.y, turn.z]
      ]);
    }
    return P;
  }

  // The round thing in the air or under the water. Radius 1.
  const roundShape = (area, kind) =>
    area === 'water'
      ? shape('mine', () => mineParts(0.8))
      : shape('balloon-' + kind, () => {
          if (kind === 'ball') {
            return [
              [ball(0.94, 20), [0, 0, 0], RED],
              [new THREE.TorusGeometry(0.93, 0.08, 6, 30), [0, 0, 0], WHITE],
              [new THREE.TorusGeometry(0.93, 0.08, 6, 30), [0, 0, 0], WHITE, [0, Math.PI / 2, 0]]
            ];
          }
          if (kind === 'ship') {
            // A small airship.
            return [
              [ball(0.95, 20), [0, 0.05, 0], YELLOW, [0, 0, 0], [1, 0.72, 0.8]],
              [box(0.5, 0.22, 0.34), [0, -0.72, 0], DARK],
              [
                new THREE.TorusGeometry(0.72, 0.06, 6, 30),
                [0, 0.05, 0],
                DARK,
                [0, Math.PI / 2, 0],
                [1, 1, 1]
              ],
              [box(0.12, 0.6, 0.5), [0.9, 0.05, 0], RED]
            ];
          }
          // A hot-air balloon with a basket.
          const P = [
            [ball(0.9, 20), [0, 0.12, 0], RED],
            [box(0.3, 0.24, 0.3), [0, -1.05, 0], 0x7a5a3c]
          ];
          for (let i = 0; i < 4; i++) {
            P.push([
              new THREE.TorusGeometry(0.89, 0.07, 6, 30),
              [0, 0.12, 0],
              i % 2 ? WHITE : YELLOW,
              [0, (i * Math.PI) / 4, 0]
            ]);
          }
          for (const x of [-0.13, 0.13]) {
            P.push(
              [box(0.02, 0.3, 0.02), [x, -0.84, 0.13], DARK],
              [box(0.02, 0.3, 0.02), [x, -0.84, -0.13], DARK]
            );
          }
          return P;
        });

  // ---------- distances ----------
  // How far a point is from a box in the middle of the map. 0 = inside it.
  const toBox = (a, u, l, ha, hu, hl) =>
    Math.hypot(Math.max(0, Math.abs(a) - ha), Math.max(0, Math.abs(u) - hu), Math.max(0, Math.abs(l) - hl));
  const toBall = (a, u, l, r) => Math.max(0, Math.hypot(a, u, l) - r);

  const mesh = (geometry, material = solid) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = material === solid;
    return m;
  };

  // A wave between -1 and 1. Every obstacle has its own speed and starting point.
  const swing = (o, t) => Math.sin(o.phase + t * o.speed);
  // Lasers change sides. Returns 1 or -1 for the side that is on, and how long until it changes.
  const laserSide = (o, t) => {
    const k = (t * o.speed + o.phase) / 2;
    return [Math.floor(k) % 2 ? 1 : -1, (1 - (k - Math.floor(k))) * (2 / o.speed)];
  };

  // ---------- EVERY KIND OF OBSTACLE ----------
  // make = build it, move = where it is at time t (seconds), far = how far point a, u, l is from it at time t.
  // K = how big everything is (boats need bigger things), H = half the width of the course.
  const GROUND = {
    block: {
      make: o => o.g.add(mesh(blockShape(o.area))),
      move: (o, t) => (o.g.children[0].position.x = o.a / o.K),
      far: (o, t, a, u, l) => toBox(a - o.a, u - 0.55 * o.K, l, 1.1 * o.K, 0.55 * o.K, 0.35 * o.K)
    },
    slick: {
      soft: true,
      make: o => {
        const P = [];
        const r = seededRandom(Math.round(o.phase * 1000));
        for (let i = 0; i < 5; i++) {
          P.push([
            new THREE.CircleGeometry(i ? 0.5 + r() * 0.5 : 1.35, 22).rotateX(-Math.PI / 2),
            [i ? (r() - 0.5) * 2.6 : 0, 0.04 + i * 0.004, i ? (r() - 0.5) * 2.6 : 0],
            0xffffff
          ]);
        }
        const m = mesh(mergeParts(P), o.area === 'water' ? weed : oil);
        o.own = m.geometry;
        o.g.add(m);
      },
      move: o => (o.g.children[0].position.x = o.a / o.K),
      far: (o, t, a, u, l) => (u > 1 * o.K ? 9 : Math.max(0, Math.hypot(a - o.a, l) - 1.5 * o.K))
    },
    slider: {
      make: o => o.g.add(mesh(sliderShape(o.area))),
      move: (o, t) => (o.g.children[0].position.x = (swing(o, t) * (o.H - 1.5 * o.K)) / o.K),
      far: (o, t, a, u, l) =>
        toBox(a - swing(o, t) * (o.H - 1.5 * o.K), u - 0.6 * o.K, l, 1.5 * o.K, 0.6 * o.K, 0.45 * o.K)
    },
    roller: {
      rolls: true,
      make: o => o.g.add(mesh(rollerShape(o.area))),
      move: (o, t) => {
        const m = o.g.children[0];
        m.scale.setScalar(1.2);
        m.position.set(o.a / o.K, 1.1, 0);
        m.rotation.x = o.area === 'water' ? t : -o.rolled / (1.2 * o.K);
      },
      far: (o, t, a, u, l) => toBall(a - o.a, u - 1.1 * o.K, l, 1.15 * o.K)
    },
    spinner: {
      make: o => {
        const arm = mesh(stripes('arm', 12, 0.34, 0.34, RED, WHITE));
        arm.scale.x = (o.H * 0.82) / o.K;
        arm.position.y = 0.8;
        const post = mesh(
          shape('post', () => [
            [pipe(0.42, 1.3), [0, 0.65, 0], DARK],
            [pipe(0.45, 0.2), [0, 0.35, 0], YELLOW],
            [ball(0.3, 12), [0, 1.35, 0], RED]
          ])
        );
        o.g.add(arm, post);
      },
      move: (o, t) => (o.g.children[0].rotation.y = o.phase + t * o.speed),
      far: (o, t, a, u, l) => {
        const angle = o.phase + t * o.speed;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        return Math.min(
          toBox(a * c - l * s, u - 0.8 * o.K, a * s + l * c, o.H * 0.82, 0.2 * o.K, 0.18 * o.K),
          toBox(a, u - 0.65 * o.K, l, 0.35 * o.K, 0.7 * o.K, 0.35 * o.K)
        );
      }
    },
    hammer: {
      // It hangs from a beam over the road. L = length of the arm.
      make: o => {
        const side = (o.H + 1.8) / o.K;
        o.L = Math.max(6.4, (o.H * 1.02) / o.K);
        o.most = Math.asin(Math.min(0.95, (o.H * 0.86) / (o.L * o.K)));
        const top = o.L + 1.35;
        const frame = mesh(
          mergeParts([
            [box(0.45, top + 1, 0.45), [-side, (top - 1) / 2, 0], DARK],
            [box(0.45, top + 1, 0.45), [side, (top - 1) / 2, 0], DARK],
            [box(side * 2 + 0.6, 0.45, 0.5), [0, top, 0], YELLOW]
          ])
        );
        const P = [[box(0.2, o.L, 0.2), [0, -o.L / 2, 0], DARK]];
        for (let i = 0; i < 4; i++) {
          P.push([box(0.58, 1.5, 1.4), [-0.87 + i * 0.58, -o.L, 0], i % 2 ? RED : WHITE]);
        }
        const arm = mesh(mergeParts(P));
        arm.position.y = top;
        o.owned = [frame.geometry, arm.geometry];
        o.g.add(arm, frame);
      },
      move: (o, t) => (o.g.children[0].rotation.z = swing(o, t) * o.most),
      far: (o, t, a, u, l) => {
        const angle = swing(o, t) * o.most;
        const top = (o.L + 1.35) * o.K;
        return toBox(
          a - Math.sin(angle) * o.L * o.K,
          u - (top - Math.cos(angle) * o.L * o.K),
          l,
          1.1 * o.K,
          0.75 * o.K,
          0.65 * o.K
        );
      }
    },
    gate: {
      // A wall across the whole road with one opening. gapAt = the middle of the opening, gap = half its width.
      make: o => {
        const wall = stripes('wall', 10, 1.3, 0.35, RED, WHITE);
        const edge = shape('edge', () => [
          [box(0.3, 2.3, 0.5), [0, 1.15, 0], GREEN],
          [box(0.5, 0.3, 0.6), [0, 2.35, 0], GREEN]
        ]);
        o.g.add(mesh(wall), mesh(wall), mesh(edge), mesh(edge));
      },
      gapAt: (o, t) => o.a + (o.slides || 0) * swing(o, t),
      move: (o, t) => {
        const at = GROUND.gate.gapAt(o, t);
        const end = o.H + 1.4;
        [-1, 1].forEach((s, i) => {
          const inner = at + s * o.gap;
          const half = Math.max(0.05, Math.abs(s * end - inner) / 2);
          const wall = o.g.children[i];
          wall.scale.x = half / o.K;
          wall.position.set((inner + s * half) / o.K, 0.72, 0);
          o.g.children[2 + i].position.x = (inner + s * 0.12) / o.K;
        });
      },
      far: (o, t, a, u, l) => {
        const at = GROUND.gate.gapAt(o, t);
        const end = o.H + 1.4;
        let best = 9;
        for (const s of [-1, 1]) {
          const inner = at + s * o.gap;
          const half = Math.max(0.05, Math.abs(s * end - inner) / 2);
          best = Math.min(best, toBox(a - inner - s * half, u - 0.72 * o.K, l, half, 0.66 * o.K, 0.18 * o.K));
        }
        return best;
      }
    },
    laser: {
      // Half of the road is closed by red beams. Then the other half. The next side blinks before it changes.
      make: o => {
        const side = (o.H + 1.2) / o.K;
        const posts = mesh(
          mergeParts(
            [-side, 0, side].flatMap(x => [
              [box(0.36, 2.3, 0.36), [x, 1.15, 0], DARK],
              [box(0.42, 0.25, 0.42), [x, 2.3, 0], YELLOW]
            ])
          )
        );
        o.own = posts.geometry;
        const beams = shape('beams', () =>
          [0.45, 1.05, 1.65].map(y => [pipe(0.07, 1, 6).rotateZ(Math.PI / 2), [0, y, 0], WHITE])
        );
        o.g.add(mesh(beams, beam), mesh(beams, warning), posts);
        for (const i of [0, 1]) {
          o.g.children[i].scale.x = side;
        }
      },
      move: (o, t) => {
        const [side, left] = laserSide(o, t);
        const middle = (o.H + 1.2) / o.K / 2;
        o.g.children[0].position.x = side * middle;
        o.g.children[1].position.x = -side * middle;
        o.g.children[1].visible = left < 1 && Math.floor(t * 12) % 2 === 0;
      },
      far: (o, t, a, u, l) => {
        const [side] = laserSide(o, t);
        const half = (o.H + 1.2) / 2;
        return Math.min(
          toBox(a - side * half, u - 1.05 * o.K, l, half, 0.7 * o.K, 0.08),
          toBox(a, u - 1.1 * o.K, l, 0.18 * o.K, 1.1 * o.K, 0.18 * o.K)
        );
      }
    },
    jaws: {
      // Two blocks that close from both sides and open again. gap = half the opening when they are closed.
      make: o => {
        const jaw = stripes('jaw', 8, 1.9, 1.3, DARK, YELLOW);
        o.g.add(mesh(jaw), mesh(jaw));
      },
      open: (o, t) => o.gap + (0.5 + 0.5 * swing(o, t)) * (o.H * 0.95 - o.gap),
      move: (o, t) => {
        const inner = GROUND.jaws.open(o, t);
        const half = (o.H + 1.8) / 2;
        [-1, 1].forEach((s, i) => {
          o.g.children[i].scale.x = half / o.K;
          o.g.children[i].position.set((s * (inner + half)) / o.K, 0.95, 0);
        });
      },
      far: (o, t, a, u, l) => {
        const half = (o.H + 1.8) / 2;
        const inner = GROUND.jaws.open(o, t);
        return toBox(Math.abs(a) - inner - half, u - 0.95 * o.K, l, half, 0.95 * o.K, 0.65 * o.K);
      }
    }
  };
  GROUND.mover = GROUND.gate;

  // In the air and under the water. Here 1 means the radius of a ring, and K turns that into metres.
  const SKY = {
    ball: {
      make: o => o.g.add(mesh(roundShape(o.area, 'hot'))),
      move: (o, t) => {
        const m = o.g.children[0];
        m.scale.setScalar(o.r);
        m.position.set(o.a, o.u + Math.sin(t + o.phase) * 0.02, 0);
      },
      far: (o, t, a, u, l) => toBall(a - o.a * o.K, u - o.u * o.K, l, o.r * 0.92 * o.K)
    },
    lift: {
      make: o => o.g.add(mesh(roundShape(o.area, 'ship'))),
      move: (o, t) => {
        const m = o.g.children[0];
        m.scale.setScalar(o.r);
        m.position.set(o.a, swing(o, t) * 0.75, 0);
      },
      far: (o, t, a, u, l) => toBall(a - o.a * o.K, u - swing(o, t) * 0.75 * o.K, l, o.r * 0.9 * o.K)
    },
    slide: {
      make: o => o.g.add(mesh(roundShape(o.area, 'ball'))),
      move: (o, t) => {
        const m = o.g.children[0];
        m.scale.setScalar(o.r);
        m.position.set(swing(o, t) * 0.95, o.u, 0);
      },
      far: (o, t, a, u, l) => toBall(a - swing(o, t) * 0.95 * o.K, u - o.u * o.K, l, o.r * 0.92 * o.K)
    },
    wall: {
      // A big wall with a square window. gap = half the size of the window.
      make: o => {
        const plank = stripes('plank', 10, 1, 0.1, RED, WHITE);
        const rim = shape('rim', () => [
          [box(2.16, 0.09, 0.16), [0, 1.04, 0], GREEN],
          [box(2.16, 0.09, 0.16), [0, -1.04, 0], GREEN],
          [box(0.09, 2.1, 0.16), [1.04, 0, 0], GREEN],
          [box(0.09, 2.1, 0.16), [-1.04, 0, 0], GREEN]
        ]);
        o.g.add(mesh(plank), mesh(plank), mesh(plank), mesh(plank), mesh(rim));
      },
      hole: (o, t) => [o.a + (o.slides || 0) * swing(o, t), o.u],
      move: (o, t) => {
        const [x, y] = SKY.wall.hole(o, t);
        const c = o.g.children;
        const g = o.gap;
        const E = 1.7;
        // Left, right, above and below the window.
        const set = (m, x0, x1, y0, y1) => {
          m.scale.set(Math.max(0.01, (x1 - x0) / 2), Math.max(0.01, y1 - y0), 1);
          m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
        };
        set(c[0], -E, x - g, -E, E);
        set(c[1], x + g, E, -E, E);
        set(c[2], x - g, x + g, y + g, E);
        set(c[3], x - g, x + g, -E, y - g);
        c[4].scale.set(g, g, 1);
        c[4].position.set(x, y, 0);
      },
      far: (o, t, a, u, l) => {
        const [x, y] = SKY.wall.hole(o, t);
        const A = a / o.K;
        const U = u / o.K;
        // Metres to the edge of the window when you are inside it.
        const inside = o.gap - Math.max(Math.abs(A - x), Math.abs(U - y));
        const outside = Math.max(Math.abs(A), Math.abs(U)) - 1.7;
        const flat = Math.max(0, inside, outside) * o.K;
        return Math.hypot(flat, Math.max(0, Math.abs(l) - 0.05 * o.K));
      }
    },
    mill: {
      // A windmill with three arms. Fly between them.
      make: o => {
        const P = [[pipe(0.16, 0.3).rotateX(Math.PI / 2), [0, 0, 0], DARK]];
        for (let k = 0; k < 3; k++) {
          const angle = (k * TAU) / 3;
          for (let i = 0; i < 6; i++) {
            const d = 0.22 + i * 0.2;
            P.push([
              box(0.2, 0.17, 0.08),
              [Math.cos(angle) * d, Math.sin(angle) * d, 0],
              i % 2 ? RED : WHITE,
              [0, 0, angle]
            ]);
          }
        }
        o.g.add(mesh((shapes.mill = shapes.mill || mergeParts(P))));
      },
      move: (o, t) => (o.g.children[0].rotation.z = o.phase + t * o.speed),
      far: (o, t, a, u, l) => {
        let best = toBall(a, u, l, 0.17 * o.K);
        for (let k = 0; k < 3; k++) {
          const angle = o.phase + t * o.speed + (k * TAU) / 3;
          const c = Math.cos(angle);
          const s = Math.sin(angle);
          best = Math.min(
            best,
            toBox(a * c + u * s - 0.72 * o.K, -a * s + u * c, l, 0.6 * o.K, 0.08 * o.K, 0.04 * o.K)
          );
        }
        return best;
      }
    },
    orbit: {
      // Four balls that fly in a circle. Go through the middle or around them.
      make: o => {
        for (let k = 0; k < 4; k++) {
          const m = mesh(roundShape(o.area, 'ball'));
          m.scale.setScalar(0.24);
          o.g.add(m);
        }
      },
      spot: (o, t, k) => {
        const angle = o.phase + t * o.speed + (k * TAU) / 4;
        return [Math.cos(angle) * 0.72, Math.sin(angle) * 0.72];
      },
      move: (o, t) =>
        o.g.children.forEach((m, k) => {
          const [x, y] = SKY.orbit.spot(o, t, k);
          m.position.set(x, y, 0);
        }),
      far: (o, t, a, u, l) => {
        let best = 99;
        for (let k = 0; k < 4; k++) {
          const [x, y] = SKY.orbit.spot(o, t, k);
          best = Math.min(best, toBall(a - x * o.K, u - y * o.K, l, 0.22 * o.K));
        }
        return best;
      }
    },
    laser: {
      make: o => {
        const posts = shape('sky-posts', () =>
          [-1.6, 0, 1.6].map(x => [box(0.09, 2.5, 0.09), [x, 0, 0], x ? YELLOW : DARK])
        );
        const beams = shape('sky-beams', () =>
          [-1, -0.6, -0.2, 0.2, 0.6, 1].map(y => [pipe(0.025, 1, 6).rotateZ(Math.PI / 2), [0, y, 0], WHITE])
        );
        o.g.add(mesh(beams, beam), mesh(beams, warning), mesh(posts));
        o.g.children[0].scale.x = o.g.children[1].scale.x = 1.6;
      },
      move: (o, t) => {
        const [side, left] = laserSide(o, t);
        o.g.children[0].position.x = side * 0.8;
        o.g.children[1].position.x = -side * 0.8;
        o.g.children[1].visible = left < 0.7 && Math.floor(t * 12) % 2 === 0;
      },
      far: (o, t, a, u, l) => {
        const [side] = laserSide(o, t);
        return Math.min(
          toBox(a - side * 0.8 * o.K, u, l, 0.8 * o.K, 1.03 * o.K, 0.02 * o.K),
          toBox(a, u, l, 0.05 * o.K, 1.25 * o.K, 0.05 * o.K)
        );
      }
    },
    rocket: {
      // It flies along the course towards you.
      rolls: true,
      make: o => {
        const body = shape('rocket', () => [
          [pipe(0.5, 2, 16).rotateX(Math.PI / 2), [0, 0, 0.2], WHITE],
          [new THREE.ConeGeometry(0.5, 0.9, 16).rotateX(-Math.PI / 2), [0, 0, -1.25], RED],
          [box(1.7, 0.1, 0.6), [0, 0, 1], RED],
          [box(0.1, 1.7, 0.6), [0, 0, 1], RED]
        ]);
        o.g.add(mesh(body));
      },
      move: (o, t) => {
        const m = o.g.children[0];
        m.scale.setScalar(0.27);
        m.position.set(o.a, o.u, 0);
        m.rotation.z = t * 3;
      },
      far: (o, t, a, u, l) => toBall(a - o.a * o.K, u - o.u * o.K, l, 0.24 * o.K)
    },
    jaws: {
      // Two blocks that close from above and below.
      make: o => {
        const jaw = stripes('sky-jaw', 8, 1, 0.3, DARK, YELLOW);
        o.g.add(mesh(jaw), mesh(jaw));
        o.g.children.forEach(m => (m.scale.x = 1.5));
      },
      open: (o, t) => o.gap + (0.5 + 0.5 * swing(o, t)) * (1.05 - o.gap),
      move: (o, t) => {
        const inner = SKY.jaws.open(o, t);
        o.g.children[0].position.y = inner + 0.5;
        o.g.children[1].position.y = -inner - 0.5;
      },
      far: (o, t, a, u, l) => {
        const inner = SKY.jaws.open(o, t);
        return toBox(a, Math.abs(u) - (inner + 0.5) * o.K, l, 1.5 * o.K, 0.5 * o.K, 0.15 * o.K);
      }
    }
  };
  SKY.mover = SKY.wall;

  // ---------- the obstacles of this level ----------
  let list = [];
  let group = null;
  let finish = null;

  const kindOf = o => (o.sky ? SKY : GROUND)[o.type];

  // Puts an obstacle on the course. at = course points from the start; it may be more than one lap.
  function stand(o, at) {
    const M = world.M;
    const whole = Math.floor(at);
    const m = ((whole % M) + M) % M;
    const next = (m + 1) % M;
    const between = at - whole;
    const yaw = world.yaw[m] + wrap(world.yaw[next] - world.yaw[m]) * between;
    o.x = lerp(world.px[m], world.px[next], between);
    o.z = lerp(world.pz[m], world.pz[next], between);
    o.y = o.sky ? lerp(world.py[m], world.py[next], between) : world.ground(o.x, o.z);
    o.sin = Math.sin(yaw);
    o.cos = Math.cos(yaw);
    o.yaw = yaw;
    o.now = at;
    o.g.position.set(o.x, o.y, o.z);
    o.g.rotation.y = yaw;
  }

  // Takes away everything from the last level.
  function clear() {
    for (const o of list) {
      for (const geometry of [o.own, ...(o.owned || [])]) {
        if (geometry) {
          geometry.dispose();
        }
      }
    }
    list = [];
    if (group) {
      group.removeFromParent();
    }
    group = finish = null;
  }

  // Builds a level. plan is a list made by planObstacles in levels.js.
  function build(plan, endPoint, sky, scale, half) {
    clear();
    group = new THREE.Group();
    scene.add(group);
    list = plan.map(p => {
      const o = { ...p, sky, K: scale, H: half, g: new THREE.Group(), rolled: 0 };
      kindOf(o).make(o);
      o.g.scale.setScalar(scale);
      o.g.visible = false;
      group.add(o.g);
      stand(o, o.at);
      return o;
    });
    // The finish: a green gate, or a green ring.
    finish = { sky, g: new THREE.Group(), at: endPoint };
    if (sky) {
      finish.g.add(
        mesh(
          shape('goal-ring', () => [[new THREE.TorusGeometry(1.12, 0.07, 10, 48), [0, 0, 0], WHITE]]),
          goal
        )
      );
      finish.g.scale.setScalar(scale);
    } else {
      const P = [];
      const wide = half + 1.6;
      for (let i = 0; i < 16; i++) {
        for (let j = 0; j < 2; j++) {
          const w = (wide * 2) / 16;
          P.push([box(w, 0.8, 0.3), [-wide + w * (i + 0.5), 6.2 + j * 0.8, 0], (i + j) % 2 ? WHITE : DARK]);
        }
      }
      for (const s of [-1, 1]) {
        P.push([box(0.5, 8.5, 0.5), [s * (wide + 0.3), 3.2, 0], GREEN]);
      }
      const m = mesh(mergeParts(P));
      list.finishShape = m.geometry;
      finish.g.add(m);
    }
    group.add(finish.g);
    stand(finish, endPoint);
  }

  // Moves everything to time t (seconds). Only what is near you is moved and drawn.
  function step(t, dt) {
    if (!group || !player) {
      return;
    }
    const reach = world.fly ? 1500 : world.water ? 300 : 230;
    for (const o of list) {
      if (o.broken) {
        continue;
      }
      let ahead = (o.now - player.prog) * world.ds;
      if (kindOf(o).rolls && t > 0) {
        // Balls and rockets wait until you come near, and then they come towards you.
        if (!o.rolling && ahead < o.wake && ahead > 0) {
          o.rolling = true;
        }
        if (o.rolling) {
          o.rolled += o.speed * dt;
          stand(o, o.at - o.rolled / world.ds);
          ahead = (o.now - player.prog) * world.ds;
        }
      }
      o.g.visible = ahead < reach && ahead > -40 * (world.fly ? 4 : 1);
      if (o.g.visible) {
        kindOf(o).move(o, t);
        if (world.water && !o.sky) {
          // Everything floats on the waves.
          o.g.position.y = waveHeight(o.x, o.z);
        }
      }
    }
    const left = (finish.at - player.prog) * world.ds;
    finish.g.visible = left < reach && left > -60;
  }

  // How far point x, y, z is from obstacle o at time t, in metres.
  function distance(o, t, x, y, z) {
    const dx = x - o.x;
    const dz = z - o.z;
    const a = dx * o.cos - dz * o.sin;
    const l = dx * o.sin + dz * o.cos;
    return kindOf(o).far(o, t, a, y - o.g.position.y, l);
  }

  // Did you hit something? Returns the obstacle, or null.
  function check(driver, t) {
    const near = world.fly ? 90 : 16;
    for (const o of list) {
      if (o.broken || Math.abs(o.now - driver.prog) * world.ds > near) {
        continue;
      }
      if (o.sky) {
        if (distance(o, t, driver.x, driver.y, driver.z) < o.K * (world.fly ? 0.13 : 0.19)) {
          return o;
        }
        continue;
      }
      // Cars, motorcycles and boats are two circles, one in front and one behind.
      const [size, along] = CRASH_CIRCLES[driver.kind];
      for (const s of [along, -along]) {
        const x = driver.x + Math.sin(driver.yaw) * s;
        const z = driver.z + Math.cos(driver.yaw) * s;
        if (distance(o, t, x, driver.y + 0.5, z) < size * 0.86) {
          return o;
        }
      }
    }
    return null;
  }

  // You hit it, so it breaks: pieces fly away and the road is free.
  function smash(o) {
    o.broken = true;
    o.g.visible = false;
    const big = o.sky ? o.K * 0.16 : 0.5 * o.K;
    for (let i = 0; i < 26; i++) {
      addPuff(
        player.x + (Math.random() - 0.5) * big * 3,
        player.y + 0.6 + Math.random() * big,
        player.z + (Math.random() - 0.5) * big * 3,
        player.vx * 0.5 + (Math.random() - 0.5) * 16 * big,
        Math.random() * 9 * big,
        player.vz * 0.5 + (Math.random() - 0.5) * 16 * big,
        big * (0.3 + Math.random() * 0.7),
        0.8 + Math.random() * 0.5,
        0.95,
        14,
        i % 2 ? [0.9, 0.12, 0.07] : [0.95, 0.93, 0.88]
      );
    }
  }

  return {
    build,
    clear,
    step,
    check,
    smash,
    distance,
    get list() {
      return list;
    },
    soft: o => !!kindOf(o).soft
  };
})();
