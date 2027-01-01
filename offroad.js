// THE OFF-ROADER: a boxy German-style 4x4 for deep mud, and the dirt that grows on it while you drive.
// The design is our own. It has no real car maker's name or badge.
'use strict';

(() => {
  const kit = Vehicles.kit;
  const { box, cyl, mesh, ext, shape, taper, glass, paintMat, numTex, beamMat, coneGeo, blobMat, blobGeo } =
    kit;
  const BLACK = 0x15171a;
  const STEEL = 0x9aa0a6;
  const WHITE = 0xffffff;

  // How high the wheels are and where they stand: [sideways, forward].
  const WHEEL_SIZE = 0.47;
  const TRACK = [
    [0.84, 1.42],
    [-0.84, 1.42],
    [0.84, -1.4],
    [-0.84, -1.4]
  ];

  // A mud tyre: a wide tyre with rows of thick blocks, and a five-spoke rim.
  const tyreGeo = (() => {
    const P = [
      [cyl(WHEEL_SIZE - 0.03, 0.3, 28).rotateZ(Math.PI / 2), [0, 0, 0], 0x101112],
      [cyl(0.29, 0.312, 24).rotateZ(Math.PI / 2), [0, 0, 0], 0x1b1d20],
      [cyl(0.08, 0.34, 12).rotateZ(Math.PI / 2), [0, 0, 0], STEEL]
    ];
    const blocks = 20;
    for (let i = 0; i < blocks; i++) {
      const a = (i / blocks) * Math.PI * 2;
      for (const s of [-1, 0, 1]) {
        const turn = a + (s ? 0.16 : 0);
        const r = WHEEL_SIZE - 0.015;
        P.push([
          box(s ? 0.12 : 0.09, 0.05, 0.085),
          [s * 0.11, Math.cos(turn) * r, Math.sin(turn) * r],
          0x17181a,
          [turn, 0, 0]
        ]);
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      P.push([box(0.322, 0.25, 0.085), [0, Math.cos(a) * 0.15, Math.sin(a) * 0.15], STEEL, [a, 0, 0]]);
    }
    return mergeParts(P);
  })();
  kit.shared.add(tyreGeo);

  // The lower body seen from the side, with round holes for the wheels.
  const lowerBody = () => {
    const s = new THREE.Shape();
    const hole = 0.6;
    s.moveTo(-2.1, 0.62);
    s.lineTo(-2.12, 1.24);
    s.lineTo(0.92, 1.26);
    s.lineTo(2.0, 1.2);
    s.lineTo(2.08, 1.12);
    s.lineTo(2.08, 0.68);
    s.lineTo(1.42 + hole, 0.66);
    s.absarc(1.42, 0.56, hole, 0.17, Math.PI - 0.17, false);
    s.lineTo(-1.4 + hole, 0.56);
    s.absarc(-1.4, 0.56, hole, 0.05, Math.PI - 0.1, false);
    s.lineTo(-2.1, 0.62);
    return ext(s, 1.7, 0.04);
  };

  Vehicles.offroader = (type, color, num, race = true) => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const paint = paintMat(color, false);
    // Black parts and tyres use the same dirt as the paint, so mud covers everything together.
    const trim = paintMat(0xffffff, false, paint.userData);
    trim.vertexColors = true;
    trim.roughness = 0.62;
    trim.metalness = 0.1;
    trim.clearcoat = 0;

    body.add(mesh(lowerBody(), paint));
    // The cabin: an upright glass box with painted pillars and a flat roof.
    const cabin = [
      [-2.04, 1.24],
      [-1.98, 1.9],
      [0.52, 1.9],
      [0.86, 1.25]
    ];
    body.add(mesh(taper(ext(shape(cabin), 1.5, 0.03), 1.24, 0.1), glass));
    const pillar = (from, to, wide) => {
      const dz = to[0] - from[0];
      const dy = to[1] - from[1];
      for (const s of [-1, 1]) {
        const m = mesh(box(0.06, Math.hypot(dz, dy), wide), paint);
        m.position.set(s * 0.735, (from[1] + to[1]) / 2, (from[0] + to[0]) / 2);
        m.rotation.order = 'YXZ';
        m.rotation.set(Math.atan2(dz, dy), 0, s * 0.07);
        body.add(m);
      }
    };
    pillar([0.84, 1.25], [0.5, 1.9], 0.09);
    pillar([-0.22, 1.24], [-0.22, 1.9], 0.11);
    pillar([-1.12, 1.24], [-1.12, 1.9], 0.13);
    pillar([-2.0, 1.24], [-1.96, 1.9], 0.16);
    const roof = [
      [-2.06, 1.88],
      [-2.04, 1.97],
      [0.42, 1.97],
      [0.56, 1.88]
    ];
    body.add(mesh(ext(shape(roof), 1.5, 0.03), paint));
    // The raised middle of the bonnet, and the lamps on top of the front wings.
    const bonnet = mesh(box(1.02, 0.07, 1.04), paint);
    bonnet.position.set(0, 1.25, 1.42);
    bonnet.rotation.x = 0.052;
    body.add(bonnet);

    const D = [
      // Front: bumper, steel bar, and a grille of plain flat bars.
      [box(1.82, 0.24, 0.26), [0, 0.68, 2.16], BLACK],
      [box(1.06, 0.34, 0.05), [0, 0.99, 2.1], BLACK],
      [box(0.9, 0.05, 0.16), [0, 0.5, 2.1], STEEL],
      // Floor and chassis.
      [box(1.5, 0.16, 3.9), [0, 0.56, 0], BLACK],
      // Rear bumper, and the spare wheel on the back door.
      [box(1.8, 0.2, 0.2), [0, 0.66, -2.18], BLACK],
      [cyl(0.4, 0.22, 26).rotateX(Math.PI / 2), [0.1, 1.28, -2.25], BLACK],
      [new THREE.TorusGeometry(0.35, 0.03, 8, 30), [0.1, 1.28, -2.36], 0xd5d9dd],
      [cyl(0.33, 0.03, 26).rotateX(Math.PI / 2), [0.1, 1.28, -2.365], 0x17191c],
      // Roof rack.
      [box(1.3, 0.03, 0.05), [0, 2.1, -1.7], BLACK],
      [box(1.3, 0.03, 0.05), [0, 2.1, -1.1], BLACK],
      [box(1.3, 0.03, 0.05), [0, 2.1, -0.5], BLACK],
      [box(1.34, 0.12, 0.1), [0, 2.07, 0.34], BLACK],
      // Snorkel, so it can breathe in deep water.
      [cyl(0.05, 0.95, 10), [0.82, 1.62, 0.74], BLACK, [-0.42, 0, 0]],
      [box(0.13, 0.16, 0.15), [0.82, 2.08, 0.52], BLACK],
      [cyl(0.008, 0.9, 5), [-0.72, 1.7, 1.0], BLACK, [-0.12, 0, 0]]
    ];
    for (let i = 0; i < 4; i++) {
      D.push([box(0.98, 0.025, 0.04), [0, 0.88 + i * 0.075, 2.14], STEEL]);
    }
    for (const s of [-1, 1]) {
      D.push(
        // Side step, rubbing strip, mirror, door handles and roof rail.
        [box(0.16, 0.06, 1.75), [s * 0.9, 0.5, 0], STEEL],
        [box(0.03, 0.08, 1.62), [s * 0.865, 0.9, 0.01], BLACK],
        [box(0.2, 0.2, 0.1), [s * 0.96, 1.42, 0.68], BLACK],
        [box(0.04, 0.04, 0.16), [s * 0.865, 1.15, 0.0], BLACK],
        [box(0.04, 0.04, 0.16), [s * 0.865, 1.15, -0.92], BLACK],
        [box(0.05, 0.05, 2.1), [s * 0.64, 2.06, -0.75], BLACK],
        // Steel bar in front of the lamps.
        [cyl(0.03, 0.62, 8), [s * 0.36, 0.98, 2.32], STEEL],
        // Tow hooks and mud flaps.
        [new THREE.TorusGeometry(0.06, 0.02, 6, 12), [s * 0.55, 0.62, 2.31], 0xd1401f],
        [box(0.3, 0.3, 0.03), [s * 0.84, 0.46, -2.0], BLACK]
      );
      for (const z of [1.42, -1.4]) {
        D.push([
          new THREE.TorusGeometry(0.61, 0.065, 6, 20, Math.PI).rotateY(Math.PI / 2),
          [s * 0.88, 0.56, z],
          BLACK,
          [0, 0, 0],
          [1.9, 1, 1]
        ]);
      }
    }
    D.push([cyl(0.03, 0.78, 8).rotateZ(Math.PI / 2), [0, 1.27, 2.32], STEEL]);
    body.add(mesh(mergeParts(D), trim));

    // Round lamps, indicators on the wings, and a row of lamps on the roof.
    const head = new THREE.MeshStandardMaterial({
      color: 0xf5f2e6,
      emissive: 0xfff0d2,
      emissiveIntensity: 1,
      roughness: 0.15
    });
    const tail = new THREE.MeshStandardMaterial({
      color: 0x6d0a0a,
      emissive: 0xff1408,
      emissiveIntensity: 0.8,
      roughness: 0.3
    });
    const LP = [];
    const TP = [];
    for (const s of [-1, 1]) {
      LP.push([cyl(0.145, 0.08, 24).rotateX(Math.PI / 2), [s * 0.68, 1.0, 2.1], WHITE]);
      TP.push([box(0.14, 0.3, 0.05), [s * 0.74, 0.96, -2.16], WHITE]);
    }
    for (let i = 0; i < 6; i++) {
      LP.push([box(0.17, 0.085, 0.03), [-0.5 + i * 0.2, 2.07, 0.4], WHITE]);
    }
    body.add(mesh(mergeParts(LP), head, false), mesh(mergeParts(TP), tail, false));
    const amber = new THREE.MeshStandardMaterial({
      color: 0xff8a1c,
      emissive: 0xff6a00,
      emissiveIntensity: 0.4
    });
    body.add(
      mesh(mergeParts([-1, 1].map(s => [box(0.13, 0.07, 0.22), [s * 0.72, 1.26, 1.72], WHITE])), amber, false)
    );
    if (race) {
      const sticker = new THREE.MeshStandardMaterial({
        map: numTex(num),
        transparent: true,
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), sticker);
        m.position.set(s * 0.872, 1.08, 0.5);
        m.rotation.y = (s * Math.PI) / 2;
        body.add(m);
      }
      const beam = new THREE.Mesh(coneGeo, beamMat);
      beam.position.set(0, 1.0, 2.2);
      beam.renderOrder = 5;
      body.add(beam);
    }
    // The axles stay with the wheels while the body moves on its springs.
    g.add(
      mesh(
        mergeParts([
          [cyl(0.07, 1.6, 8).rotateZ(Math.PI / 2), [0, WHEEL_SIZE, 1.42], BLACK],
          [cyl(0.07, 1.6, 8).rotateZ(Math.PI / 2), [0, WHEEL_SIZE, -1.4], BLACK],
          [new THREE.SphereGeometry(0.16, 12, 8), [0.15, WHEEL_SIZE, 1.42], BLACK],
          [new THREE.SphereGeometry(0.16, 12, 8), [0.15, WHEEL_SIZE, -1.4], BLACK]
        ]),
        trim
      )
    );
    const wheels = TRACK.map(([x, z]) => {
      const st = new THREE.Group();
      const w = mesh(tyreGeo, trim);
      st.position.set(x, WHEEL_SIZE, z);
      st.add(w);
      g.add(st);
      return { st, w };
    });
    const blob = new THREE.Mesh(blobGeo, blobMat);
    blob.position.y = 0.06;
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
      kind: 'car',
      track: TRACK,
      wheelSize: WHEEL_SIZE,
      // How far each wheel can move up and down on its spring, in metres.
      travel: 0.2
    };
  };
  const buildRide = Vehicles.build;
  Vehicles.build = (kind, type, color, num) =>
    kind === 'car' && CARS[type]?.style === 'offroad'
      ? Vehicles.offroader(type, color, num)
      : buildRide(kind, type, color, num);
})();
