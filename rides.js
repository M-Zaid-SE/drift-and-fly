// MORE RIDES: motorcycles, F1 cars, boats, submarines and helicopters, and the list of every ride in the game.
// All designs are original. Cars and planes are in vehicles.js.
'use strict';

// MOTORCYCLES. The numbers mean the same as for the cars in vehicles.js.
// style is the shape: dirt, sport, cruiser or electric.
const BIKES = [
  { name: 'Fox', note: 'Dirt bike, loves jumps', vmax: 55, acc: 18, grip: 1.04, style: 'dirt' },
  { name: 'Viper', note: 'Sport bike, very quick', vmax: 67, acc: 19.5, grip: 0.96, style: 'sport' },
  { name: 'Buffalo', note: 'Heavy cruiser, steady', vmax: 52, acc: 15.5, grip: 1.14, style: 'cruiser' },
  {
    name: 'Spark',
    note: 'Electric, fastest of the bikes',
    vmax: 72,
    acc: 21.5,
    grip: 1.06,
    style: 'electric'
  }
];

// F1 CARS. Much faster, and they hold the road much better than normal cars. wing is the colour of the wings.
const FORMULA = [
  { name: 'Apex', note: 'Balanced F1 car', vmax: 86, acc: 24, grip: 1.44, wing: 0xf3f3ef },
  { name: 'Needle', note: 'Holds the bends', vmax: 82, acc: 24.5, grip: 1.56, wing: 0x17191d },
  { name: 'Thunder', note: 'Top speed monster', vmax: 94, acc: 26.5, grip: 1.5, wing: 0xffc42e }
];

// BOATS. style is the shape.
const BOATS = [
  { name: 'Marlin', note: 'Speedboat, easy to steer', vmax: 38, acc: 12.5, grip: 1, style: 'speed' },
  { name: 'Otter', note: 'Jet ski, turns on a coin', vmax: 35, acc: 15, grip: 1.3, style: 'jetski' },
  { name: 'Orca', note: 'Racing boat with a wing', vmax: 47, acc: 15, grip: 1.08, style: 'racer' },
  { name: 'Comet', note: 'Old rally car on a hull', vmax: 42, acc: 15, grip: 1.16, style: 'rally' }
];

// SUBMARINES. v = normal speed in metres per second, turn = how tightly it turns, boost = how many times faster.
const SUBS = [
  { name: 'Turtle', note: 'Round and nimble', v: 25, turn: 1.3, boost: 1.55, style: 'turtle' },
  { name: 'Shark', note: 'Long and quick', v: 30, turn: 1.05, boost: 1.55, style: 'shark' },
  { name: 'Ray', note: 'Flat wings, fastest dive', v: 34, turn: 1.25, boost: 1.6, style: 'ray' }
];

// HELICOPTERS. Same numbers as the submarines. climb = how fast it goes straight up.
const HELIS = [
  {
    name: 'Dragonfly',
    note: 'Small and quick to turn',
    v: 62,
    turn: 1.25,
    boost: 1.4,
    climb: 24,
    style: 'small'
  },
  { name: 'Condor', note: 'Big rescue helicopter', v: 54, turn: 1.0, boost: 1.45, climb: 20, style: 'big' },
  { name: 'Hornet', note: 'Slim racer, fastest', v: 78, turn: 1.15, boost: 1.45, climb: 28, style: 'racer' }
];

// EVERY RIDE, sorted by kind. settings, prices and friends all use these kind names.
const RIDES = {
  car: CARS,
  bike: BIKES,
  f1: FORMULA,
  boat: BOATS,
  sub: SUBS,
  plane: PLANES,
  heli: HELIS
};

// How each kind moves: 'road' and 'sea' use moveCar, 'air' and 'deep' go up and down too.
const MOVES = { car: 'road', bike: 'road', f1: 'road', boat: 'sea', sub: 'deep', plane: 'air', heli: 'air' };

// THE TABS ON THE START SCREEN. worlds = positions in the WORLDS list. The first one is where you start.
const GROUPS = [
  { id: 'car', name: 'Cars', kinds: ['car'], worlds: [0, 14, 1, 2, 3, 4, 5, 6, 10, 11] },
  { id: 'bike', name: 'Bikes', kinds: ['bike'], worlds: [3, 14, 4, 0, 1, 2, 5, 6, 10, 11] },
  { id: 'f1', name: 'F1', kinds: ['f1'], worlds: [10, 11, 5, 6] },
  { id: 'water', name: 'Water', kinds: ['boat', 'sub'], worlds: [15, 12, 13] },
  { id: 'air', name: 'Air', kinds: ['plane', 'heli'], worlds: [7, 8, 9] }
];
const groupOfKind = kind => GROUPS.find(g => g.kinds.includes(kind)) || GROUPS[0];
// Which kinds of ride can be used in a world.
const kindsForWorld = index => GROUPS.filter(g => g.worlds.includes(index)).flatMap(g => g.kinds);

// ---------- the 3D models ----------
// x = sideways, y = up, z = forward, all in metres. Every builder returns
//   g = the whole thing, body = the part that leans, wheels = [{ st: steering part, w: spinning part, front }].
(() => {
  const kit = Vehicles.kit;
  const { box, cyl, mesh, ext, shape, lathe, wing, fin, glass, dark, planeMat } = kit;
  const BLACK = 0x17191d;
  const GREY = 0x8a9097;
  const WHITE = 0xf3f2ec;
  const SKIN = 0x23272e;

  // Shiny paint in one colour.
  const gloss = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.3,
    metalness: 0.25,
    side: THREE.DoubleSide
  });
  kit.sharedMaterials.add(gloss);

  // A rod from point a to point b.
  const rod = (a, b, r, color, r2 = r) => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const way = to.clone().sub(from);
    const geometry = new THREE.CylinderGeometry(r2, r, way.length(), 10);
    geometry.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())
    );
    return [geometry, from.add(to).multiplyScalar(0.5).toArray(), color];
  };
  const ball = (x, y, z, sx, sy, sz, color, detail = 16) => [
    new THREE.SphereGeometry(1, detail, Math.round(detail * 0.7)),
    [x, y, z],
    color,
    [0, 0, 0],
    [sx, sy, sz]
  ];
  // Makes a shape narrower towards one end: at z1 it has k times its width.
  const pinch = (geometry, z0, z1, k) => {
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = clamp((p.getZ(i) - z0) / (z1 - z0), 0, 1);
      p.setX(i, p.getX(i) * lerp(1, k, t));
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  // A side view pulled out to a width.
  const slab = (points, width, bevel = 0.04) => ext(shape(points), width, bevel);

  const lamp = (color, glow) =>
    new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: 1, roughness: 0.25 });
  const headMat = () => lamp(0xf5f2e6, 0xfff0d2);
  const tailMat = () => lamp(0x6d0a0a, 0xff1408);

  // The round white sticker with a number.
  const numberSticker = (num, radius) => {
    const material = new THREE.MeshStandardMaterial({
      map: kit.numTex(num),
      transparent: true,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    return new THREE.Mesh(new THREE.CircleGeometry(radius, 24), material);
  };
  // The cone of light in front of a headlamp.
  const lightCone = (x, y, z) => {
    const cone = new THREE.Mesh(kit.coneGeo, kit.beamMat);
    cone.position.set(x, y, z);
    cone.renderOrder = 5;
    return cone;
  };
  // The soft shadow under a ride.
  const shadowBlob = (sx, sz) => {
    const blob = new THREE.Mesh(kit.blobGeo, kit.blobMat);
    blob.position.y = 0.06;
    blob.scale.set(sx, 1, sz);
    return blob;
  };
  // Somebody riding: on a motorcycle or a jet ski. seat and hands are points; lean = how far forward they lie.
  const rider = (seat, hands, feet, lean, suit, helmet) => {
    const [, sy, sz] = seat;
    const neck = [0, sy + 0.52 * Math.cos(lean), sz + 0.52 * Math.sin(lean)];
    const parts = [
      rod([0, sy + 0.02, sz], neck, 0.15, suit, 0.19),
      ball(0, neck[1] - 0.02, neck[2], 0.23, 0.11, 0.13, suit),
      ball(0, neck[1] + 0.19, neck[2] + 0.07, 0.145, 0.16, 0.175, helmet),
      ball(0, neck[1] + 0.2, neck[2] + 0.14, 0.12, 0.07, 0.12, 0x0b1116)
    ];
    for (const s of [-1, 1]) {
      const shoulder = [s * 0.2, neck[1] - 0.03, neck[2]];
      const elbow = [s * 0.34, (neck[1] + hands[1]) / 2 - 0.07, (neck[2] + hands[2]) / 2 - 0.02];
      const knee = [s * 0.24, (sy + feet[1]) / 2 + 0.12, sz + 0.4];
      parts.push(
        rod(shoulder, elbow, 0.065, suit, 0.055),
        rod(elbow, [s * hands[0], hands[1], hands[2]], 0.055, suit, 0.045),
        ball(s * hands[0], hands[1], hands[2], 0.06, 0.05, 0.06, BLACK, 8),
        rod([s * 0.1, sy, sz], knee, 0.095, suit, 0.075),
        rod(knee, [s * feet[0], feet[1], feet[2]], 0.07, suit, 0.055),
        [box(0.1, 0.09, 0.27), [s * feet[0], feet[1] - 0.02, feet[2] + 0.05], BLACK]
      );
    }
    return parts;
  };

  // ---------- motorcycles ----------
  const bikeWheel = mergeParts([
    [
      new THREE.TorusGeometry(0.265, 0.075, 10, 26).rotateY(Math.PI / 2),
      [0, 0, 0],
      0x101113,
      [0, 0, 0],
      [0.95, 1, 1]
    ],
    [new THREE.TorusGeometry(0.2, 0.018, 6, 24).rotateY(Math.PI / 2), [0, 0, 0], 0xd8d6cc],
    ...[0, 1, 2, 3, 4].map(i => [box(0.035, 0.4, 0.035), [0, 0, 0], 0xd8d6cc, [(i * Math.PI) / 5, 0, 0]]),
    [new THREE.TorusGeometry(0.11, 0.012, 5, 18).rotateY(Math.PI / 2), [0.06, 0, 0], GREY],
    [cyl(0.045, 0.16, 10).rotateZ(Math.PI / 2), [0, 0, 0], BLACK]
  ]);
  kit.shared.add(bikeWheel);

  function bike(type, color, num) {
    const model = BIKES[type] || BIKES[0];
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const dirt = model.style === 'dirt';
    const sport = model.style === 'sport' || model.style === 'electric';
    const cruiser = model.style === 'cruiser';
    const electric = model.style === 'electric';
    const paint = kit.paintMat(color, false);
    const frontZ = cruiser ? 0.86 : 0.74;
    const backZ = -0.7;
    const seatY = dirt ? 0.92 : cruiser ? 0.68 : 0.8;
    const hand = [0.32, dirt ? 1.12 : cruiser ? 1.08 : 0.94, dirt ? 0.34 : cruiser ? 0.3 : 0.42];
    const P = [];
    const Q = [];
    // Frame, engine and exhaust.
    P.push(
      [box(0.26, 0.3, 0.42), [0, 0.45, 0.02], electric ? 0x2c3440 : 0x3a3d42],
      [cyl(0.13, 0.3, 14).rotateZ(Math.PI / 2), [0, 0.42, 0.12], electric ? 0x35c6ff : GREY],
      rod([0.09, 0.34, 0], [0.09, 0.34, backZ], 0.035, BLACK),
      rod([-0.09, 0.34, 0], [-0.09, 0.34, backZ], 0.035, BLACK),
      rod([0, 0.62, -0.1], [0, 0.82, 0.42], 0.05, BLACK)
    );
    for (const s of [-1, 1]) {
      P.push(
        rod(
          [s * 0.09, hand[1] - 0.04, frontZ - 0.34],
          [s * 0.09, 0.33, frontZ],
          0.032,
          cruiser ? 0xc9ccd0 : 0xd0a040
        ),
        rod([0, hand[1] - 0.04, hand[2] + 0.02], [s * hand[0], hand[1], hand[2]], 0.022, BLACK),
        rod(
          [s * (hand[0] - 0.02), hand[1], hand[2]],
          [s * (hand[0] + 0.1), hand[1], hand[2] - 0.03],
          0.03,
          BLACK
        )
      );
    }
    if (!electric) {
      P.push(
        rod([-0.16, 0.34, 0.1], [-0.19, 0.36, -0.35], 0.035, GREY),
        rod([-0.19, 0.36, -0.35], [-0.21, dirt ? 0.66 : 0.46, -0.86], 0.05, GREY, 0.065)
      );
    }
    // Tank, seat and side panels in your colour.
    Q.push(ball(0, seatY + 0.07, 0.2, 0.17, 0.16, 0.3, 0xffffff));
    if (dirt) {
      P.push([box(0.2, 0.08, 0.72), [0, seatY - 0.01, -0.28], BLACK, [0.06, 0, 0]]);
      Q.push(
        [
          slab(
            [
              [-0.5, 0.9],
              [-1.0, 1.04],
              [-1.02, 1.0],
              [-0.5, 0.82]
            ],
            0.2,
            0.02
          ),
          [0, 0, 0],
          0xffffff
        ],
        [
          slab(
            [
              [0.5, 0.86],
              [1.06, 0.8],
              [1.08, 0.76],
              [0.5, 0.79]
            ],
            0.18,
            0.015
          ),
          [0, 0, 0],
          0xffffff
        ],
        [
          slab(
            [
              [0.5, 1.2],
              [0.58, 0.92],
              [0.52, 0.92],
              [0.44, 1.18]
            ],
            0.24,
            0.015
          ),
          [0, 0, 0],
          0xffffff
        ]
      );
    } else if (cruiser) {
      P.push(
        ball(0, seatY - 0.02, -0.22, 0.2, 0.07, 0.32, BLACK),
        ball(0, seatY + 0.04, -0.6, 0.14, 0.05, 0.2, BLACK),
        [box(0.14, 0.34, 0.4), [0.24, 0.5, -0.66], 0x4a2c18],
        [box(0.14, 0.34, 0.4), [-0.24, 0.5, -0.66], 0x4a2c18]
      );
      Q.push(
        [
          new THREE.TorusGeometry(0.4, 0.1, 8, 16, Math.PI * 0.75).rotateY(Math.PI / 2),
          [0, 0.33, backZ],
          0xffffff,
          [0.5, 0, 0],
          [1.2, 1, 1]
        ],
        [
          new THREE.TorusGeometry(0.39, 0.08, 8, 16, Math.PI * 0.55).rotateY(Math.PI / 2),
          [0, 0.33, frontZ],
          0xffffff,
          [-0.1, 0, 0],
          [1.2, 1, 1]
        ]
      );
    } else {
      P.push([box(0.2, 0.07, 0.34), [0, seatY - 0.02, -0.24], BLACK, [-0.12, 0, 0]]);
      Q.push(
        // The pointed front.
        [
          pinch(
            slab(
              [
                [0.28, 0.5],
                [0.24, 1.0],
                [0.5, 1.1],
                [0.82, 0.86],
                [0.78, 0.7],
                [0.45, 0.42]
              ],
              0.38,
              0.05
            ),
            0.35,
            0.85,
            0.5
          ),
          [0, 0, 0],
          0xffffff
        ],
        [
          slab(
            [
              [-0.28, 0.4],
              [-0.3, 0.3],
              [0.4, 0.26],
              [0.46, 0.44]
            ],
            0.3,
            0.04
          ),
          [0, 0, 0],
          0xffffff
        ],
        // The raised tail.
        [
          pinch(
            slab(
              [
                [-0.36, 0.72],
                [-0.36, 0.84],
                [-0.98, 1.04],
                [-1.0, 1.0]
              ],
              0.24,
              0.03
            ),
            -0.4,
            -1.0,
            0.5
          ),
          [0, 0, 0],
          0xffffff
        ]
      );
    }
    P.push(
      ...rider(
        [0, seatY + 0.06, -0.28],
        hand,
        [0.19, 0.36, -0.16],
        dirt ? 0.35 : cruiser ? 0.02 : 0.85,
        SKIN,
        WHITE
      )
    );
    const shell = mergeParts(Q);
    body.add(mesh(shell, paint), mesh(mergeParts(P), gloss));
    if (sport) {
      const screen = mesh(
        slab(
          [
            [0.44, 1.07],
            [0.34, 1.24],
            [0.3, 1.22],
            [0.36, 1.03]
          ],
          0.24,
          0.02
        ),
        glass
      );
      body.add(screen);
    }
    const headZ = dirt ? 0.58 : cruiser ? 0.62 : 0.8;
    const headY = dirt ? 1.03 : cruiser ? 0.96 : 0.82;
    const head = headMat();
    const tail = tailMat();
    body.add(
      mesh(
        mergeParts([ball(0, headY, headZ, cruiser ? 0.11 : 0.08, cruiser ? 0.11 : 0.06, 0.05, 0xffffff)]),
        head,
        false
      ),
      mesh(
        mergeParts([[box(0.14, 0.05, 0.04), [0, cruiser ? 0.72 : 1.0, cruiser ? -1.02 : -1.02], 0xffffff]]),
        tail,
        false
      )
    );
    for (const s of [-1, 1]) {
      const sticker = numberSticker(num, 0.1);
      sticker.position.set(s * 0.18, seatY + 0.07, 0.2);
      sticker.rotation.y = (s * Math.PI) / 2;
      body.add(sticker);
    }
    body.add(lightCone(0, headY, headZ));
    const wheels = [frontZ, backZ].map((z, i) => {
      const st = new THREE.Group();
      const w = mesh(bikeWheel, gloss);
      st.position.set(0, 0.34, z);
      w.scale.x = cruiser ? 1.5 : 1.15;
      st.add(w);
      body.add(st);
      return { st, w, front: i === 0 };
    });
    const blob = shadowBlob(0.42, 0.56);
    g.add(blob);
    return {
      g,
      body,
      lift: 0,
      wheels,
      head,
      tail,
      paint,
      blob,
      kind: 'bike',
      track: [
        [0, frontZ],
        [0, backZ]
      ],
      backZ: -0.95
    };
  }

  // ---------- F1 cars ----------
  // Big tyres with a yellow ring, and no wheel arches.
  const slickWheel = mergeParts([
    [cyl(0.36, 0.34, 26).rotateZ(Math.PI / 2), [0, 0, 0], 0x0e0e10],
    [cyl(0.345, 0.37, 26).rotateZ(Math.PI / 2), [0, 0, 0], 0x141416],
    [new THREE.TorusGeometry(0.285, 0.012, 5, 30).rotateY(Math.PI / 2), [0.186, 0, 0], 0xffc42e],
    [new THREE.TorusGeometry(0.285, 0.012, 5, 30).rotateY(Math.PI / 2), [-0.186, 0, 0], 0xffc42e],
    [cyl(0.215, 0.38, 20).rotateZ(Math.PI / 2), [0, 0, 0], 0x2c2f34],
    ...[0, 1, 2, 3, 4].map(i => [box(0.386, 0.045, 0.38), [0, 0, 0], 0x9aa0a6, [(i * Math.PI) / 5, 0, 0]]),
    [cyl(0.05, 0.4, 10).rotateZ(Math.PI / 2), [0, 0, 0], 0xd11f45]
  ]);
  kit.shared.add(slickWheel);

  function formula(type, color, num) {
    const model = FORMULA[type] || FORMULA[0];
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const paint = kit.paintMat(color, false);
    const accent = model.wing;
    const Q = [];
    const P = [];
    // Nose and cockpit tub, engine cover, and side pods: in your colour.
    Q.push(
      [
        pinch(
          slab(
            [
              [2.95, 0.2],
              [2.95, 0.3],
              [1.3, 0.6],
              [0.62, 0.7],
              [-0.3, 0.68],
              [-0.3, 0.16],
              [1.2, 0.14]
            ],
            0.66,
            0.06
          ),
          0.5,
          2.9,
          0.42
        ),
        [0, 0, 0],
        0xffffff
      ],
      [
        pinch(
          slab(
            [
              [-0.2, 0.2],
              [-0.2, 0.74],
              [-0.34, 1.05],
              [-0.62, 1.05],
              [-1.5, 0.72],
              [-2.3, 0.42],
              [-2.3, 0.22]
            ],
            0.56,
            0.06
          ),
          -0.5,
          -2.3,
          0.34
        ),
        [0, 0, 0],
        0xffffff
      ],
      [
        slab(
          [
            [-0.7, 1.0],
            [-1.0, 1.02],
            [-2.1, 0.8],
            [-2.1, 0.5]
          ],
          0.04,
          0.01
        ),
        [0, 0, 0],
        0xffffff
      ]
    );
    for (const s of [-1, 1]) {
      const pod = pinch(
        slab(
          [
            [0.42, 0.24],
            [0.5, 0.55],
            [0.1, 0.6],
            [-0.9, 0.5],
            [-1.75, 0.24],
            [-1.7, 0.14],
            [0.3, 0.14]
          ],
          0.52,
          0.07
        ),
        0,
        -1.7,
        0.35
      );
      Q.push([pod, [s * 0.5, 0, 0], 0xffffff]);
      P.push(
        [box(0.4, 0.2, 0.05), [s * 0.53, 0.42, 0.5], 0x08090a],
        // The flat floor sticks out a little.
        [box(0.72, 0.035, 2.9), [s * 0.45, 0.1, -0.55], BLACK],
        // Mirrors.
        rod([s * 0.3, 0.66, 0.62], [s * 0.55, 0.74, 0.6], 0.012, BLACK),
        [box(0.17, 0.09, 0.05), [s * 0.62, 0.75, 0.6], accent]
      );
      // Arms that hold the wheels.
      for (const [z, inner] of [
        [1.72, 0.2],
        [-1.62, 0.18]
      ]) {
        P.push(
          rod([s * inner, 0.44, z + 0.3], [s * 0.72, 0.42, z], 0.018, BLACK),
          rod([s * inner, 0.44, z - 0.34], [s * 0.72, 0.42, z], 0.018, BLACK),
          rod([s * inner, 0.24, z + 0.3], [s * 0.72, 0.24, z], 0.018, BLACK),
          rod([s * inner, 0.24, z - 0.34], [s * 0.72, 0.24, z], 0.018, BLACK)
        );
      }
      // Wing ends.
      P.push(
        [box(0.03, 0.26, 0.62), [s * 0.97, 0.2, 2.82], accent],
        [box(0.03, 0.62, 0.6), [s * 0.52, 0.78, -2.42], accent],
        rod([s * 0.1, 0.3, -2.3], [s * 0.1, 0.9, -2.45], 0.025, BLACK)
      );
    }
    P.push(
      [box(1.92, 0.025, 0.34), [0, 0.11, 2.95], accent, [0.06, 0, 0]],
      [box(1.9, 0.022, 0.2), [0, 0.17, 2.72], BLACK, [0.28, 0, 0]],
      [box(1.86, 0.02, 0.16), [0, 0.235, 2.56], accent, [0.42, 0, 0]],
      [box(1.02, 0.035, 0.34), [0, 0.96, -2.4], accent, [0.2, 0, 0]],
      [box(1.02, 0.03, 0.2), [0, 1.06, -2.6], BLACK, [0.55, 0, 0]],
      [box(0.9, 0.03, 0.2), [0, 0.42, -2.4], BLACK, [0.2, 0, 0]],
      // Cockpit, seat, steering wheel and driver.
      [box(0.46, 0.04, 0.95), [0, 0.7, 0.32], 0x060708],
      ball(0, 0.84, 0.1, 0.15, 0.17, 0.18, accent === BLACK ? WHITE : accent),
      ball(0, 0.85, 0.17, 0.13, 0.065, 0.13, 0x0b1116),
      [box(0.26, 0.1, 0.03), [0, 0.74, 0.55], BLACK],
      [box(0.2, 0.16, 0.02), [0, 0.95, -0.24], 0x060708],
      [box(0.05, 0.07, 0.2), [0, 1.13, -0.45], accent],
      // The halo: the bow that protects the driver's head.
      [
        new THREE.TorusGeometry(0.34, 0.032, 8, 22, Math.PI).rotateX(Math.PI / 2),
        [0, 0.98, 0.28],
        BLACK,
        [0.06, 0, 0],
        [0.85, 1, 1.4]
      ],
      rod([0, 0.64, 0.84], [0, 0.95, 0.74], 0.03, BLACK),
      rod([0.28, 0.98, 0.28], [0.27, 0.72, -0.2], 0.03, BLACK),
      rod([-0.28, 0.98, 0.28], [-0.27, 0.72, -0.2], 0.03, BLACK),
      [cyl(0.08, 0.3, 12).rotateX(Math.PI / 2), [0, 0.42, -2.42], GREY],
      [
        slab(
          [
            [-2.0, 0.1],
            [-2.55, 0.34],
            [-2.55, 0.1]
          ],
          0.9,
          0.02
        ),
        [0, 0, 0],
        BLACK
      ]
    );
    body.add(mesh(mergeParts(Q), paint), mesh(mergeParts(P), gloss));
    const head = headMat();
    const tail = tailMat();
    body.add(mesh(mergeParts([[box(0.1, 0.16, 0.04), [0, 0.3, -2.6], 0xffffff]]), tail, false));
    const nose = numberSticker(num, 0.15);
    nose.position.set(0, 0.52, 1.72);
    nose.rotation.set(-Math.PI / 2 + 0.17, 0, Math.PI);
    body.add(nose);
    for (const s of [-1, 1]) {
      const sticker = numberSticker(num, 0.2);
      sticker.position.set(s * 0.8, 0.38, -0.25);
      sticker.rotation.y = (s * Math.PI) / 2;
      body.add(sticker);
    }
    body.add(lightCone(0, 0.5, 2.9));
    const wheels = [
      [0.84, 1.72],
      [-0.84, 1.72],
      [0.82, -1.62],
      [-0.82, -1.62]
    ].map(([x, z], i) => {
      const st = new THREE.Group();
      const w = mesh(slickWheel, gloss);
      st.position.set(x, 0.36, z);
      w.scale.x = i < 2 ? 0.88 : 1.12;
      st.add(w);
      g.add(st);
      return { st, w, front: i < 2 };
    });
    const blob = shadowBlob(0.82, 1.15);
    g.add(blob);
    return {
      g,
      body,
      lift: 0,
      wheels,
      head,
      tail,
      paint,
      blob,
      kind: 'f1',
      track: wheels.map(w => [w.st.position.x, w.st.position.z]),
      backZ: -2.5
    };
  }

  // ---------- boats ----------
  // A hull made of slices from back to front. Each slice: [z, half width at the top, height of the top, half width low down, depth of the keel].
  const hull = (slices, color, low) => {
    const P = [];
    const C = [];
    const top = new THREE.Color(color);
    const bottom = new THREE.Color(low);
    const quad = (a, b, c, d, col) => {
      for (const v of [a, b, c, a, c, d]) {
        P.push(...v);
        C.push(col.r, col.g, col.b);
      }
    };
    for (let i = 0; i < slices.length - 1; i++) {
      const [z0, w0, y0, c0, k0] = slices[i];
      const [z1, w1, y1, c1, k1] = slices[i + 1];
      // The edge between the two colours lifts towards the front, so the bow points up.
      const e0 = Math.max(0.02, k0 + 0.18);
      const e1 = Math.max(0.02, k1 + 0.18);
      for (const s of [-1, 1]) {
        quad([s * w0, y0, z0], [s * w1, y1, z1], [s * c1, e1, z1], [s * c0, e0, z0], top);
        quad([s * c0, e0, z0], [s * c1, e1, z1], [0, k1, z1], [0, k0, z0], bottom);
        quad([0, y0 + 0.06, z0], [0, y1 + 0.06, z1], [s * w1, y1, z1], [s * w0, y0, z0], top);
      }
      if (i === 0) {
        quad([w0, y0, z0], [c0, 0.02, z0], [-c0, 0.02, z0], [-w0, y0, z0], top);
        quad([c0, 0.02, z0], [0, k0, z0], [0, k0, z0], [-c0, 0.02, z0], bottom);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geometry.computeVertexNormals();
    return geometry;
  };

  function boat(type, color, num) {
    const model = BOATS[type] || BOATS[0];
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const P = [];
    let stickerAt;
    let half;
    if (model.style === 'jetski') {
      body.add(
        mesh(
          hull(
            [
              [-1.45, 0.52, 0.42, 0.46, -0.22],
              [-0.6, 0.58, 0.44, 0.5, -0.3],
              [0.5, 0.52, 0.52, 0.42, -0.32],
              [1.2, 0.3, 0.62, 0.2, -0.16],
              [1.62, 0.04, 0.66, 0.02, 0.2]
            ],
            color,
            WHITE
          ),
          gloss
        )
      );
      P.push(
        [
          slab(
            [
              [-1.1, 0.44],
              [-1.0, 0.78],
              [-0.1, 0.8],
              [0.1, 0.5]
            ],
            0.34,
            0.06
          ),
          [0, 0, 0],
          BLACK
        ],
        [
          pinch(
            slab(
              [
                [0.05, 0.5],
                [0.15, 0.98],
                [0.5, 1.04],
                [1.2, 0.66],
                [1.25, 0.56]
              ],
              0.5,
              0.06
            ),
            0.3,
            1.25,
            0.4
          ),
          [0, 0, 0],
          WHITE
        ],
        rod([0.34, 1.1, 0.26], [-0.34, 1.1, 0.26], 0.028, BLACK),
        [cyl(0.1, 0.3, 12).rotateX(Math.PI / 2), [0, 0.02, -1.55], GREY],
        ...rider([0, 0.86, -0.6], [0.32, 1.12, 0.24], [0.42, 0.5, -0.3], 0.3, 0xd9531e, WHITE)
      );
      stickerAt = [0.56, 0.24, -0.4, 0.17];
      half = 1.5;
    } else if (model.style === 'racer') {
      // Two narrow hulls with a tunnel between them, and a wing at the back.
      for (const s of [-1, 1]) {
        const side = mesh(
          hull(
            [
              [-3.1, 0.4, 0.62, 0.34, -0.3],
              [-1, 0.44, 0.66, 0.36, -0.34],
              [1.4, 0.36, 0.7, 0.26, -0.26],
              [2.9, 0.18, 0.64, 0.1, 0.0],
              [3.5, 0.02, 0.56, 0.01, 0.3]
            ],
            color,
            WHITE
          ),
          gloss
        );
        side.position.x = s * 0.92;
        body.add(side);
        P.push(
          [box(0.06, 0.95, 0.7), [s * 1.0, 1.1, -2.7], BLACK, [-0.2, 0, 0]],
          [cyl(0.14, 0.9, 12).rotateX(Math.PI / 2), [s * 0.45, 0.7, -2.8], GREY]
        );
      }
      P.push(
        [box(1.6, 0.14, 5), [0, 0.58, -0.5], WHITE],
        [
          pinch(
            slab(
              [
                [-2.6, 0.6],
                [-2.3, 0.98],
                [-0.6, 1.16],
                [1.6, 0.66]
              ],
              0.95,
              0.07
            ),
            0,
            1.6,
            0.4
          ),
          [0, 0, 0],
          BLACK
        ],
        [box(2.5, 0.06, 0.66), [0, 1.56, -2.8], WHITE, [0.14, 0, 0]],
        [box(2.5, 0.05, 0.24), [0, 1.66, -3.1], BLACK, [0.5, 0, 0]]
      );
      const canopy = mesh(new THREE.SphereGeometry(1, 20, 12), glass);
      canopy.scale.set(0.42, 0.42, 1.0);
      canopy.position.set(0, 1.02, 0.1);
      body.add(canopy);
      stickerAt = [1.38, 0.42, -0.8, 0.27];
      half = 3.2;
    } else if (model.style === 'rally') {
      // A 1980s rally car without wheels, on a flat boat hull. Two people sit in the open cabin.
      body.add(
        mesh(
          hull(
            [
              [-2.75, 1.0, 0.5, 0.92, -0.3],
              [0, 1.04, 0.5, 0.94, -0.36],
              [1.7, 1.0, 0.5, 0.72, -0.3],
              [2.6, 0.84, 0.52, 0.36, 0.0],
              [3.0, 0.5, 0.54, 0.1, 0.3]
            ],
            BLACK,
            0x2a2d31
          ),
          gloss
        )
      );
      P.push(
        // The car body seen from the side: flat tail, low nose.
        [
          pinch(
            slab(
              [
                [-2.66, 0.44],
                [-2.74, 0.9],
                [-2.5, 1.0],
                [0.95, 0.98],
                [2.5, 0.8],
                [2.86, 0.62],
                [2.8, 0.44]
              ],
              1.94,
              0.06
            ),
            1.2,
            2.9,
            0.86
          ),
          [0, 0, 0],
          color
        ],
        // White stripe over the bonnet and the tail.
        [box(0.4, 0.02, 1.62), [0, 0.905, 1.72], WHITE, [0.115, 0, 0]],
        [box(0.5, 0.02, 0.34), [0, 1.015, -2.5], WHITE],
        // Open cabin: dark floor, side edges, and slats over the engine behind it.
        [box(1.5, 0.05, 1.7), [0, 1.0, -0.2], BLACK],
        [box(1.3, 0.1, 1.3), [0, 1.04, -1.65], BLACK],
        rod([0.5, 1.0, -1.1], [0.5, 1.0, -0.95], 0.02, GREY),
        // Seats and a steering wheel.
        [box(0.5, 0.6, 0.14), [0.38, 1.25, -0.72], 0x2a2d31, [-0.2, 0, 0]],
        [box(0.5, 0.6, 0.14), [-0.38, 1.25, -0.72], 0x2a2d31, [-0.2, 0, 0]],
        [new THREE.TorusGeometry(0.16, 0.022, 6, 16), [0.38, 1.24, 0.12], GREY, [-0.5, 0, 0]],
        // Bumper, motor pipes and the aerial with a flag.
        [box(2.0, 0.16, 0.16), [0, 0.5, -2.78], 0x2a2d31],
        [box(1.7, 0.24, 0.05), [0, 0.74, -2.75], BLACK],
        [box(1.5, 0.15, 0.1), [0, 0.6, 2.86], BLACK],
        rod([0.9, 0.95, -2.2], [0.96, 2.35, -2.5], 0.012, BLACK),
        [box(0.02, 0.17, 0.24), [0.96, 2.3, -2.62], 0xff6a1a]
      );
      for (let i = 0; i < 6; i++) {
        P.push([box(1.2, 0.04, 0.12), [0, 1.11, -1.12 - i * 0.21], 0x34383d, [0.5, 0, 0]]);
      }
      for (const s of [-1, 1]) {
        P.push(
          // Front window frame, roll bar, wing posts and wing ends, mirrors.
          rod([s * 0.82, 0.98, 0.72], [s * 0.7, 1.52, 0.18], 0.04, color),
          rod([s * 0.82, 0.98, -1.0], [s * 0.7, 1.52, -0.72], 0.04, color),
          rod([s * 0.7, 1.52, 0.18], [s * 0.7, 1.52, -0.72], 0.04, color),
          [box(0.05, 0.72, 0.3), [s * 0.72, 1.32, -2.5], BLACK, [-0.2, 0, 0]],
          [box(0.05, 0.32, 0.6), [s * 1.12, 1.68, -2.62], color],
          [box(0.14, 0.12, 0.1), [s * 1.02, 1.1, 0.5], BLACK],
          [cyl(0.09, 0.34, 10).rotateX(Math.PI / 2), [s * 0.42, 0.2, -2.86], 0x2a2d31],
          // The crew.
          rod([s * 0.38, 1.06, -0.62], [s * 0.38, 1.44, -0.56], 0.17, s > 0 ? 0xd9531e : 0x3a4048, 0.2),
          ball(s * 0.38, 1.66, -0.52, 0.16, 0.18, 0.19, s > 0 ? WHITE : 0xff7a1f),
          ball(s * 0.38, 1.67, -0.43, 0.13, 0.08, 0.12, 0x0b1116),
          rod([s * 0.52, 1.4, -0.5], [s * 0.46, 1.24, 0.06], 0.05, s > 0 ? 0xd9531e : 0x3a4048),
          rod([s * 0.24, 1.4, -0.5], [s * 0.3, 1.24, 0.06], 0.05, s > 0 ? 0xd9531e : 0x3a4048)
        );
      }
      P.push(
        rod([0.7, 1.52, 0.18], [-0.7, 1.52, 0.18], 0.045, color),
        rod([0.7, 1.52, -0.72], [-0.7, 1.52, -0.72], 0.045, color),
        // The big rear wing.
        [box(2.24, 0.05, 0.5), [0, 1.72, -2.6], color, [0.14, 0, 0]],
        [box(0.9, 0.055, 0.5), [0, 1.722, -2.6], WHITE, [0.14, 0, 0]]
      );
      const screen = mesh(
        slab(
          [
            [0.72, 0.98],
            [0.2, 1.5],
            [0.17, 1.48],
            [0.68, 0.97]
          ],
          1.44,
          0.01
        ),
        glass
      );
      const lamps = [0, 1, 2, 3].map(i => [
        cyl(0.11, 0.1, 16).rotateX(Math.PI / 2),
        [-0.42 + i * 0.28, 1.66, 0.2],
        WHITE
      ]);
      lamps.push(
        [box(0.4, 0.1, 0.05), [0.6, 0.72, 2.86], WHITE],
        [box(0.4, 0.1, 0.05), [-0.6, 0.72, 2.86], WHITE]
      );
      const lights = [-1, 1].map(s => [box(0.42, 0.17, 0.04), [s * 0.62, 0.75, -2.79], WHITE]);
      body.add(screen, mesh(mergeParts(lamps), headMat(), false), mesh(mergeParts(lights), tailMat(), false));
      // Number plates: on the tail, and on the roll bar.
      const plate = new THREE.MeshStandardMaterial({
        roughness: 0.5,
        map: paintCanvas(128, 64, g => {
          g.fillStyle = '#f4f2ea';
          g.fillRect(0, 0, 128, 64);
          g.fillStyle = '#15171a';
          g.font = '800 58px "Barlow Condensed","Arial Narrow",sans-serif';
          g.textAlign = 'center';
          g.fillText(String(num).padStart(2, '0'), 64, 53);
        })
      });
      for (const [y, z, w] of [
        [0.75, -2.785, 0.5],
        [1.4, -0.78, 0.46]
      ]) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), plate);
        sign.position.set(0, y, z);
        sign.rotation.y = Math.PI;
        body.add(sign);
      }
      stickerAt = [0.985, 0.74, -0.2, 0.2];
      half = 2.9;
    } else {
      body.add(
        mesh(
          hull(
            [
              [-2.8, 1.02, 0.74, 0.88, -0.36],
              [-1.2, 1.12, 0.78, 0.94, -0.46],
              [0.8, 1.06, 0.88, 0.8, -0.48],
              [2.2, 0.68, 1.0, 0.4, -0.3],
              [3.0, 0.3, 1.08, 0.12, 0.1],
              [3.4, 0.03, 1.12, 0.02, 0.5]
            ],
            color,
            WHITE
          ),
          gloss
        )
      );
      P.push(
        // The open part where you sit, with seats and a wooden floor edge.
        [box(1.62, 0.05, 2.5), [0, 0.86, -1.2], 0x2a2522],
        [box(0.56, 0.5, 0.18), [0.42, 1.08, -1.05], WHITE, [-0.15, 0, 0]],
        [box(0.56, 0.14, 0.5), [0.42, 0.95, -0.75], WHITE],
        [box(0.56, 0.5, 0.18), [-0.42, 1.08, -1.05], WHITE, [-0.15, 0, 0]],
        [box(0.56, 0.14, 0.5), [-0.42, 0.95, -0.75], WHITE],
        [box(1.5, 0.34, 0.5), [0, 1.0, -2.15], WHITE],
        // Driver.
        rod([0.42, 1.0, -0.82], [0.42, 1.42, -0.86], 0.16, 0xd9531e, 0.19),
        ball(0.42, 1.62, -0.82, 0.14, 0.16, 0.16, 0xd9a47c),
        ball(0.42, 1.68, -0.85, 0.15, 0.13, 0.17, 0x2a1a10),
        rod([0.24, 1.36, -0.82], [0.3, 1.2, -0.38], 0.05, 0xd9531e),
        rod([0.6, 1.36, -0.82], [0.54, 1.2, -0.38], 0.05, 0xd9531e),
        [new THREE.TorusGeometry(0.15, 0.02, 6, 16), [0.42, 1.2, -0.34], BLACK, [-0.4, 0, 0]],
        // Motor at the back.
        [box(0.5, 0.62, 0.5), [0, 1.05, -3.0], BLACK],
        [box(0.16, 1.0, 0.24), [0, 0.3, -3.05], GREY],
        // Rails on the front deck.
        rod([0.5, 1.28, 1.5], [0.2, 1.36, 2.9], 0.02, 0xd8dade),
        rod([-0.5, 1.28, 1.5], [-0.2, 1.36, 2.9], 0.02, 0xd8dade),
        rod([0.5, 1.28, 1.5], [0.55, 0.98, 1.5], 0.02, 0xd8dade),
        rod([-0.5, 1.28, 1.5], [-0.55, 0.98, 1.5], 0.02, 0xd8dade),
        rod([0.2, 1.36, 2.9], [-0.2, 1.36, 2.9], 0.02, 0xd8dade)
      );
      for (const s of [-1, 1]) {
        P.push([box(0.02, 0.1, 4.2), [s * 1.1, 0.62, -0.7], WHITE]);
      }
      const screen = mesh(
        slab(
          [
            [0.25, 0.9],
            [-0.2, 1.42],
            [-0.26, 1.4],
            [0.15, 0.88]
          ],
          1.7,
          0.02
        ),
        glass
      );
      body.add(screen);
      stickerAt = [1.11, 0.42, -1.1, 0.25];
      half = 3.0;
    }
    body.add(mesh(mergeParts(P), gloss));
    for (const s of [-1, 1]) {
      const sticker = numberSticker(num, stickerAt[3]);
      sticker.position.set(s * stickerAt[0], stickerAt[1], stickerAt[2]);
      sticker.rotation.y = (s * Math.PI) / 2;
      body.add(sticker);
    }
    return { g, body, lift: 0, wheels: [], kind: 'boat', half, backZ: -half };
  }

  // ---------- submarines ----------
  function submarine(type, color, num) {
    const model = SUBS[type] || SUBS[0];
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const P = [];
    const Q = [];
    let dome;
    let propZ;
    let stickerAt;
    if (model.style === 'turtle') {
      Q.push(
        lathe(
          [
            [0.02, 1.9],
            [0.7, 1.75],
            [1.02, 1.1],
            [1.12, 0.2],
            [1.06, -0.8],
            [0.72, -1.8],
            [0.3, -2.3],
            [0.02, -2.35]
          ],
          color,
          1,
          0.95
        ),
        [cyl(0.42, 0.5, 18, 0.5), [0, 1.14, -0.1], color]
      );
      P.push(
        [new THREE.TorusGeometry(0.86, 0.07, 8, 30), [0, 0, 1.45], WHITE],
        [cyl(0.46, 0.08, 18), [0, 1.4, -0.1], WHITE],
        rod([0.16, 1.4, -0.2], [0.16, 1.95, -0.2], 0.035, GREY),
        [box(0.1, 0.1, 0.2), [0.16, 1.95, -0.14], GREY]
      );
      for (const s of [-1, 1]) {
        P.push(
          [cyl(0.2, 2.2, 14).rotateX(Math.PI / 2), [s * 1.02, -0.72, -0.1], BLACK],
          ball(s * 1.02, -0.72, 1.0, 0.2, 0.2, 0.2, BLACK, 12),
          ball(s * 0.72, 0.62, 1.34, 0.15, 0.15, 0.12, GREY, 12)
        );
      }
      dome = [0, 0, 1.3, 0.84, 0.82, 0.95];
      propZ = -2.45;
      stickerAt = [1.1, 0.1, -0.35, 0.3];
    } else if (model.style === 'shark') {
      Q.push(
        lathe(
          [
            [0.02, 3.3],
            [0.42, 3.0],
            [0.72, 2.2],
            [0.86, 0.9],
            [0.84, -0.8],
            [0.6, -2.3],
            [0.24, -3.3],
            [0.02, -3.4]
          ],
          color,
          1,
          1
        ),
        [
          pinch(
            slab(
              [
                [0.9, 0.7],
                [0.6, 1.5],
                [-0.3, 1.56],
                [-0.75, 0.7]
              ],
              0.42,
              0.08
            ),
            0,
            0.9,
            0.5
          ),
          [0, 0, 0],
          color
        ]
      );
      P.push(
        lathe(
          [
            [0.02, 3.32],
            [0.44, 3.02],
            [0.74, 2.22],
            [0.88, 0.9],
            [0.86, -0.8]
          ],
          WHITE,
          0.98,
          0.7,
          -0.24
        ),
        rod([0, 1.5, -0.1], [0, 2.1, -0.1], 0.03, GREY)
      );
      dome = [0, 0.42, 1.75, 0.46, 0.46, 0.85];
      propZ = -3.5;
      stickerAt = [0.9, 0.08, 0.1, 0.27];
    } else {
      Q.push(
        lathe(
          [
            [0.02, 2.7],
            [0.5, 2.4],
            [0.9, 1.3],
            [0.98, 0],
            [0.8, -1.4],
            [0.3, -2.7],
            [0.02, -2.8]
          ],
          color,
          1,
          0.62
        )
      );
      for (const s of [-1, 1]) {
        Q.push(
          wing(
            [
              [0.6, 1.9],
              [2.9, -0.5],
              [3.1, -1.5],
              [2.3, -1.3],
              [0.5, -1.9]
            ],
            0.14,
            0.06,
            s,
            color
          )
        );
        P.push(
          wing(
            [
              [2.3, 0.12],
              [2.9, -0.5],
              [3.12, -1.52],
              [2.3, -1.32]
            ],
            0.17,
            0.075,
            s,
            WHITE
          )
        );
      }
      dome = [0, 0.26, 1.2, 0.56, 0.46, 1.1];
      propZ = -2.95;
      stickerAt = null;
    }
    // Tail fins and the ring around the propeller.
    for (const s of [-1, 1]) {
      if (model.style !== 'ray') {
        Q.push(
          wing(
            [
              [0.2, propZ + 1.2],
              [1.3, propZ + 0.5],
              [1.3, propZ + 0.05],
              [0.2, propZ + 0.1]
            ],
            0.08,
            0.04,
            s,
            color
          )
        );
      }
    }
    Q.push(
      fin(
        [
          [propZ + 1.2, 0.2],
          [propZ + 0.5, 1.15],
          [propZ + 0.05, 1.15],
          [propZ + 0.1, 0.2]
        ],
        0.08,
        0,
        color
      ),
      fin(
        [
          [propZ + 1.1, -0.2],
          [propZ + 0.5, -0.85],
          [propZ + 0.05, -0.85],
          [propZ + 0.1, -0.2]
        ],
        0.08,
        0,
        color
      )
    );
    P.push([new THREE.TorusGeometry(0.56, 0.05, 8, 24), [0, 0, propZ], BLACK]);
    body.add(mesh(mergeParts([...Q, ...P]), gloss));
    const window = mesh(new THREE.SphereGeometry(1, 24, 16), glass);
    window.position.set(dome[0], dome[1], dome[2]);
    window.scale.set(dome[3], dome[4], dome[5]);
    body.add(window);
    const prop = new THREE.Group();
    prop.position.z = propZ;
    prop.add(
      mesh(
        mergeParts(
          [0, 1, 2, 3].map(i => [box(0.16, 0.98, 0.05), [0, 0, 0], 0xd9a520, [0, 0.5, (i * Math.PI) / 4]])
        ),
        gloss,
        false
      )
    );
    body.add(prop);
    const head = headMat();
    const lampAt =
      model.style === 'turtle'
        ? [0.72, 0.62, 1.45]
        : model.style === 'shark'
          ? [0.36, -0.2, 2.9]
          : [0.5, 0.02, 2.2];
    body.add(
      mesh(
        mergeParts(
          [-1, 1].map(s => ball(s * lampAt[0], lampAt[1], lampAt[2], 0.11, 0.11, 0.07, 0xffffff, 12))
        ),
        head,
        false
      )
    );
    if (stickerAt) {
      for (const s of [-1, 1]) {
        const sticker = numberSticker(num, stickerAt[3]);
        sticker.position.set(s * stickerAt[0], stickerAt[1], stickerAt[2]);
        sticker.rotation.y = (s * Math.PI) / 2;
        body.add(sticker);
      }
    }
    const beams = [-1, 1].map(s => lightCone(s * lampAt[0], lampAt[1], lampAt[2]));
    body.add(...beams);
    return { g, body, lift: 0, wheels: [], prop, head, kind: 'sub', backZ: propZ };
  }

  // ---------- helicopters ----------
  function helicopter(type, color, num) {
    const model = HELIS[type] || HELIS[0];
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const big = model.style === 'big';
    const racer = model.style === 'racer';
    const P = [];
    const tailZ = big ? -6.2 : -5.4;
    const cabin = big ? [1.15, 1.2, 2.7] : racer ? [0.8, 0.95, 2.7] : [1.05, 1.12, 1.75];
    const rotorY = cabin[1] + (big ? 0.75 : 0.62);
    P.push(
      ball(0, 0, 0.3, cabin[0], cabin[1], cabin[2], color, 26),
      // The tail.
      [cyl(0.34, 4.6, 14, 0.13).rotateX(Math.PI / 2), [0, 0.3, tailZ + 2.5], color, [0.05, 0, 0]],
      fin(
        [
          [tailZ + 0.9, 0.3],
          [tailZ - 0.2, 1.75],
          [tailZ - 0.75, 1.75],
          [tailZ - 0.35, 0.2],
          [tailZ - 0.5, -0.5],
          [tailZ + 0.1, -0.5]
        ],
        0.1,
        0,
        WHITE
      ),
      // Motor on top and the mast.
      [
        pinch(
          slab(
            [
              [0.9, 0.75],
              [0.6, 1.32],
              [-1.2, 1.25],
              [-1.9, 0.6]
            ],
            big ? 1.0 : 0.78,
            0.1
          ),
          0,
          -1.9,
          0.5
        ),
        [0, cabin[1] - 1.1, 0],
        BLACK
      ],
      [cyl(0.09, 0.6, 10), [0, rotorY - 0.25, 0], GREY]
    );
    for (const s of [-1, 1]) {
      P.push(
        wing(
          [
            [0.1, tailZ + 1.5],
            [1.1, tailZ + 1.3],
            [1.1, tailZ + 0.85],
            [0.1, tailZ + 0.8]
          ],
          0.07,
          0.35,
          s,
          WHITE
        ),
        [cyl(0.15, 0.7, 10).rotateX(Math.PI / 2), [s * 0.42, rotorY - 0.52, -1.3], GREY],
        // White stripe along the side.
        ball(s * 0.03, -0.18, 0.25, cabin[0] * 1.0, 0.13, cabin[2] * 1.005, WHITE, 26)
      );
      if (racer) {
        P.push(
          wing(
            [
              [0.5, 0.2],
              [2.0, -0.35],
              [2.0, -0.85],
              [0.5, -0.8]
            ],
            0.1,
            -0.1,
            s,
            color
          ),
          [cyl(0.17, 1.1, 12).rotateX(Math.PI / 2), [s * 2.0, -0.18, -0.5], BLACK],
          [cyl(0.2, 0.16, 14).rotateZ(Math.PI / 2), [s * 0.75, -1.18, 0.9], BLACK],
          rod([s * 0.4, -0.7, 0.9], [s * 0.75, -1.18, 0.9], 0.05, GREY)
        );
      } else {
        // The skids it stands on.
        P.push(
          rod([s * 0.95, -1.5, -1.5], [s * 0.95, -1.5, 1.5], 0.06, GREY),
          rod([s * 0.95, -1.5, 1.5], [s * 0.95, -1.3, 1.9], 0.06, GREY),
          rod([s * 0.5, -0.85, 0.8], [s * 0.95, -1.5, 0.8], 0.05, GREY),
          rod([s * 0.5, -0.85, -0.7], [s * 0.95, -1.5, -0.7], 0.05, GREY)
        );
      }
      if (big) {
        P.push(
          [box(0.04, 0.9, 1.1), [s * 1.13, -0.05, -0.35], WHITE],
          [box(0.05, 0.5, 0.16), [s * 1.15, -0.05, -0.35], 0xd11f45],
          [box(0.05, 0.16, 0.5), [s * 1.15, -0.05, -0.35], 0xd11f45]
        );
      }
    }
    body.add(mesh(mergeParts(P), planeMat));
    const front = mesh(new THREE.SphereGeometry(1, 26, 18), glass);
    front.scale.set(cabin[0] * 0.95, cabin[1] * 0.82, cabin[2] * 0.72);
    front.position.set(0, 0.18, 0.3 + cabin[2] * 0.33);
    body.add(front);
    // The big rotor: blades, and a see-through disc so it looks fast.
    const radius = big ? 5.6 : racer ? 4.7 : 4.9;
    const blades = big ? 4 : racer ? 5 : 3;
    const rotor = new THREE.Group();
    rotor.position.y = rotorY;
    const R = [[cyl(0.2, 0.2, 12), [0, 0, 0], BLACK]];
    for (let i = 0; i < blades; i++) {
      const a = (i / blades) * Math.PI * 2;
      R.push([
        box(radius, 0.05, 0.28),
        [(Math.cos(a) * radius) / 2, 0.05, (-Math.sin(a) * radius) / 2],
        BLACK,
        [0, a, 0]
      ]);
      R.push([
        box(0.5, 0.055, 0.285),
        [Math.cos(a) * (radius - 0.4), 0.05, -Math.sin(a) * (radius - 0.4)],
        0xffc42e,
        [0, a, 0]
      ]);
    }
    const discMat = new THREE.MeshBasicMaterial({
      color: 0xdfe6ee,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 40).rotateX(-Math.PI / 2), discMat);
    disc.position.y = 0.05;
    rotor.add(mesh(mergeParts(R), planeMat), disc);
    body.add(rotor);
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.18, big ? 1.1 : 1.0, tailZ - 0.25);
    tailRotor.add(
      mesh(
        mergeParts([0, 1].map(i => [box(0.04, 1.7, 0.16), [0, 0, 0], BLACK, [(i * Math.PI) / 2, 0, 0]])),
        planeMat,
        false
      )
    );
    body.add(tailRotor);
    for (const s of [-1, 1]) {
      const sticker = numberSticker(num, 0.34);
      sticker.position.set(
        s * (cabin[0] * (big ? 0.96 : 0.86) + 0.02),
        big ? 0.35 : 0.3,
        big ? -1.45 : -0.75
      );
      sticker.rotation.y = s * (Math.PI / 2 + (big ? 0.28 : 0.35));
      body.add(sticker);
    }
    return { g, body, rotor, tailRotor, lift: 0, wheels: [], kind: 'heli', backZ: tailZ };
  }

  const builders = {
    car: Vehicles.car,
    plane: Vehicles.plane,
    bike,
    f1: formula,
    boat,
    sub: submarine,
    heli: helicopter
  };
  // Builds any ride: Vehicles.build('boat', 0, 0xff0000, 7) is a red speedboat with number 7.
  Vehicles.build = (kind, type, color, num) => builders[kind](type, color, num);
})();
