// THE CARS AND PLANES: their names, speeds and colours, and the code that builds them from simple shapes.
// All designs are original.
'use strict';

// The colours you can pick, as colour codes.
const PAINTS = [
  0xe8420f, 0x1257c9, 0xf4c20d, 0xf1f2f0, 0x1d8a4c, 0xd11f45, 0x17191d, 0x12a5b8, 0xff6fa8, 0x7a3df0, 0xd9a520
];

// THE CARS. Change these numbers to change how they drive:
//   vmax = top speed in metres per second (54 is about 194 km/h)   acc = how fast it speeds up
//   grip = how well it holds the road (1 is normal)                roof = the shape of the cabin from the side
const CARS = [
  {
    name: 'Moose',
    note: 'All-round hatch',
    vmax: 54,
    acc: 15.5,
    grip: 1,
    // prettier-ignore
    roof: [
      [-1.88, 0.96], [-1.62, 1.4], [-1.36, 1.5], [0.02, 1.5], [0.86, 0.97]
    ]
  },
  {
    name: 'Wolf',
    note: 'Quick coupe, loose tail',
    vmax: 59,
    acc: 16.5,
    grip: 0.92,
    // prettier-ignore
    roof: [
      [-1.7, 0.98], [-0.95, 1.36], [-0.6, 1.4], [-0.1, 1.4], [0.82, 0.96]
    ]
  },
  {
    name: 'Bear',
    note: 'Heavy wagon, sure grip',
    vmax: 50,
    acc: 14.5,
    grip: 1.1,
    // prettier-ignore
    roof: [
      [-1.98, 0.96], [-1.84, 1.44], [-1.7, 1.52], [0.02, 1.52], [0.84, 0.97]
    ]
  },
  {
    name: 'Bull',
    note: 'Monster truck, flies off ramps',
    vmax: 52,
    acc: 17,
    grip: 1.16,
    mud: 1,
    lift: 0.62,
    tyre: 1.75,
    // prettier-ignore
    roof: [
      [-0.75, 0.98], [-0.62, 1.46], [-0.4, 1.54], [0.25, 1.54], [0.95, 0.97]
    ]
  },
  {
    name: 'Bolt',
    note: 'Low supercar, top speed',
    vmax: 65,
    acc: 18.5,
    grip: 1.02,
    squat: 0.84,
    // prettier-ignore
    roof: [
      [-1.75, 1.0], [-0.9, 1.34], [-0.45, 1.4], [0.05, 1.38], [1.15, 0.93]
    ]
  },
  {
    // The boxy off-roader. Its model is in offroad.js. mud = it hardly slows down in deep mud.
    name: 'Baron',
    note: 'Boxy luxury 4x4, king of mud',
    vmax: 51,
    acc: 16,
    grip: 1.08,
    mud: 1,
    style: 'offroad'
  }
];

// THE PLANES. v = normal speed in metres per second, turn = how tightly it turns, boost = how many times faster with boost.
const PLANES = [
  { name: 'Falcon', note: 'Fast jet', v: 112, turn: 0.92, boost: 1.45 },
  { name: 'Swallow', note: 'Nimble propeller racer', v: 88, turn: 1.25, boost: 1.4 },
  { name: 'Crane', note: 'Slow, steady biplane', v: 66, turn: 1.55, boost: 1.35 },
  { name: 'Arrow', note: 'Delta wing, fastest of all', v: 124, turn: 1.0, boost: 1.5 }
];

// Builds the 3D models. car() and plane() at the end are what the rest of the game uses.
// Motorcycles, F1 cars, boats, submarines and helicopters are in rides.js. They borrow the tools in "kit".
const Vehicles = (() => {
  const dark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1116, roughness: 0.06, metalness: 0.5 });
  const rim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const shape = p => {
    const s = new THREE.Shape();
    p.forEach((q, i) => (i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])));
    return s;
  };
  const ext = (s, w, b = 0.05) =>
    new THREE.ExtrudeGeometry(s, {
      depth: w - 2 * b,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b * 0.8,
      bevelSegments: 3,
      curveSegments: 14
    })
      .translate(0, 0, -(w - 2 * b) / 2)
      .rotateY(-Math.PI / 2);
  const taper = (g, y0, k) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > y0) {
        p.setX(i, p.getX(i) * (1 - (y - y0) * k));
      }
    }
    g.computeVertexNormals();
    return g;
  };
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const cyl = (r, h, n = 16, r2 = r) => new THREE.CylinderGeometry(r, r2, h, n);
  const wheelGeo = (() => {
    const P = [
      [cyl(0.35, 0.25, 22).rotateZ(Math.PI / 2), [0, 0, 0], 0x0d0d0e],
      [cyl(0.235, 0.262, 18).rotateZ(Math.PI / 2), [0, 0, 0], 0x1a1b1d]
    ];
    for (let i = 0; i < 6; i++) {
      P.push([box(0.275, 0.075, 0.42), [0, 0, 0], 0xe9e6dc, [(i * Math.PI) / 6, 0, 0]]);
    }
    P.push([cyl(0.06, 0.29, 10).rotateZ(Math.PI / 2), [0, 0, 0], 0x2a2b2d]);
    return mergeParts(P);
  })();
  const lower = (() => {
    const s = new THREE.Shape();
    const a = 0.43;
    s.moveTo(-2.02, 0.36);
    s.lineTo(-2.06, 0.62);
    s.lineTo(-2.0, 0.98);
    s.lineTo(-1.7, 1.02);
    s.lineTo(0.86, 0.99);
    s.quadraticCurveTo(1.55, 0.93, 1.94, 0.78);
    s.quadraticCurveTo(2.08, 0.66, 2.06, 0.34);
    s.lineTo(1.28 + a, 0.32);
    s.absarc(1.28, 0.34, a, 0, Math.PI, false);
    s.lineTo(-1.25 + a, 0.32);
    s.absarc(-1.25, 0.34, a, 0, Math.PI, false);
    s.lineTo(-2.02, 0.36);
    return taper(ext(s, 1.74, 0.07), 0.6, 0.16);
  })();
  const civLower = lower;
  // Car paint: a colour with a clear shiny layer on top, and dirt that covers it from below.
  // shared = use the dirt values of another material, so that both get dirty together.
  const paintMat = (color, race, shared) => {
    const m = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.38,
      metalness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.06
    });
    const u = shared || {
      cB: { value: new THREE.Color(race && color === 0xf1f2f0 ? 0xe8420f : 0xf3f3ef) },
      uDirt: { value: race ? 1 : 0 },
      cD: { value: new THREE.Color(0xe6ecf5) },
      uSnow: { value: 0 },
      uRace: { value: race ? 1 : 0 }
    };
    m.userData = u;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, { tNoise: shaderValues.tNoise });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vL;varying float vUp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vUp=normal.y;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vL;varying float vUp;uniform vec3 cB,cD;uniform float uDirt,uRace,uSnow;uniform sampler2D tNoise;'
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      float q=vL.z-vL.y*.9; float st=max(step(-2.15,q)*step(q,-1.72),step(-1.6,q)*step(q,-1.48)); st=max(st,step(.16,abs(vL.x))*step(abs(vL.x),.34)*step(.7,vL.y)*step(.85,vL.z)); st=max(st,step(.16,abs(vL.x))*step(abs(vL.x),.34)*step(1.38,vL.y)); st=max(st,step(vL.y,.47)); diffuseColor.rgb=mix(diffuseColor.rgb,cB,st*uRace);
      // Dirt: thick at the bottom, and it climbs higher when uDirt grows. Small splashes reach further up.
      vec2 dp=vec2(vL.z*.6+vL.x*.3,vL.y*.8); float nz=texture2D(tNoise,dp).r, nf=texture2D(tNoise,dp*3.7+.3).r;
      float dirt=min(uDirt,1.)*smoothstep(.95,.3,vL.y-max(0.,uDirt-.7)*1.1+(.5-nz)*1.5+(nf-.5)*.5+step(vL.z,-1.9)*-.25);
      dirt=max(dirt,smoothstep(.66,.72,nf)*smoothstep(.5,1.3,uDirt)*smoothstep(1.9,.9,vL.y)*.9);
      // Snow lies on everything that points up.
      dirt=max(dirt,uSnow*smoothstep(.55,.9,vUp)*smoothstep(1.,.35,nz+nf*.5-uSnow*.35));
      diffuseColor.rgb=mix(diffuseColor.rgb,cD*(.75+.5*nf),dirt*.92);`
        )
        .replace(
          '#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-dirt;\n#endif'
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.95,dirt);');
    };
    m.customProgramCacheKey = () => 'paint';
    return m;
  };
  const numTex = n =>
    paintCanvas(128, 128, g => {
      g.fillStyle = '#f6f5f0';
      g.beginPath();
      g.arc(64, 64, 62, 0, 7);
      g.fill();
      g.fillStyle = '#131416';
      g.font = '800 88px "Barlow Condensed","Arial Narrow",sans-serif';
      g.textAlign = 'center';
      g.fillText(n, 64, 94);
    });
  const mesh = (g, m, sh = true) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = sh;
    o.receiveShadow = false;
    return o;
  };
  const coneGeo = new THREE.ConeGeometry(2.6, 15, 20, 1, true)
    .translate(0, -7.5, 0)
    .rotateX(-Math.PI / 2 + 0.035);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uHead: { value: 0 },
      f: effects.volume,
      uTime: shaderValues.uTime,
      tNoise: shaderValues.tNoise
    },
    vertexShader:
      'varying vec3 vP,vN,vV;varying vec3 vWp;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);vWp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'varying vec3 vP,vN,vV,vWp;uniform float uHead,f,uTime;uniform sampler2D tNoise;void main(){float z=clamp(vP.z/15.,0.,1.);float e=pow(abs(dot(normalize(vN),normalize(vV))),2.);float n=.6+.8*texture2D(tNoise,vWp.xz*.05+uTime*.03).r;gl_FragColor=vec4(vec3(1.,.92,.74)*e*n*pow(1.-z,1.8)*.17*uHead*f,1.);}'
  });
  const shadowTex = paintCanvas(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(0,0,0,.75)');
    r.addColorStop(0.55, 'rgba(0,0,0,.42)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  const blobMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });
  const blobGeo = new THREE.PlaneGeometry(2.9, 5.1).rotateX(-Math.PI / 2);
  function car(type, color, num, race = true) {
    const T = CARS[type] || CARS[0];
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const paint = paintMat(color, race);
    body.add(mesh(lower.clone(), paint));
    const r = T.roof;
    const gl = taper(ext(shape([...r, [r[0][0], r[0][1]]]), 1.5, 0.06), 0.97, 0.3);
    body.add(mesh(gl, glass));
    const top = r.slice(1, 4);
    const ro = [
      [top[0][0] + 0.02, top[0][1] + 0.01],
      [top[1][0], top[1][1] + 0.05],
      [top[2][0], top[2][1] + 0.05],
      [top[2][0] + 0.16, top[2][1] - 0.06],
      [top[2][0] - 0.05, top[2][1] - 0.02],
      [top[1][0], top[1][1] - 0.03]
    ];
    body.add(mesh(taper(ext(shape(ro), 1.54, 0.05), 0.97, 0.3), paint));
    const pil = (a, b, w) => {
      const dz = b[0] - a[0];
      const dy = b[1] - a[1];
      for (const s of [-1, 1]) {
        const y = (a[1] + b[1]) / 2;
        const m = mesh(box(0.05, Math.hypot(dz, dy) + 0.04, w), paint);
        m.position.set(s * (0.755 * (1 - (y - 0.97) * 0.3)), y, (a[0] + b[0]) / 2);
        m.rotation.order = 'YXZ';
        m.rotation.set(Math.atan2(dz, dy), 0, s * 0.22);
        body.add(m);
      }
    };
    pil(r[4], r[3], 0.1);
    pil(r[0], r[1], 0.24);
    pil([-0.42, 0.97], [-0.46, r[2][1] - 0.02], 0.12);
    const D = [];
    const c2 = 0x141517;
    D.push(
      [box(1.8, 0.1, 0.5), [0, 0.28, 1.95], c2],
      [box(1.5, 0.15, 0.06), [0, 0.52, 2.1], c2],
      [box(1.72, 0.16, 0.24), [0, 0.3, -2.0], c2],
      [box(1.66, 0.12, 2.1), [0, 0.28, 0], c2],
      [cyl(0.05, 0.3, 10).rotateX(Math.PI / 2), [0.5, 0.33, -2.12], 0x8a8d90]
    );
    for (const s of [-1, 1]) {
      D.push([box(0.2, 0.13, 0.12), [s * 0.9, 1.06, 0.62], c2]);
    }
    for (const z of [1.28, -1.25]) {
      for (const s of [-1, 1]) {
        D.push([
          new THREE.TorusGeometry(0.45, 0.07, 6, 16, Math.PI).rotateY(Math.PI / 2),
          [s * 0.84, 0.34, z],
          c2,
          [0, 0, 0],
          [1.1, 1, 1]
        ]);
      }
    }
    if (race) {
      const wy = T.roof[1][1] + (type === 1 ? -0.08 : 0.14);
      const wz = type === 1 ? -1.9 : -1.86;
      D.push([box(1.62, 0.035, 0.36), [0, wy, wz], c2, [0.14, 0, 0]]);
      for (const s of [-1, 1]) {
        D.push(
          [box(0.035, 0.26, 0.44), [s * 0.81, wy - 0.02, wz], 0xe9e6dc],
          [box(0.04, 0.34, 0.16), [s * 0.45, wy - 0.16, wz + 0.05], c2],
          [box(0.34, 0.24, 0.03), [s * 0.72, 0.2, -1.72], 0xc51d1d]
        );
      }
      D.push(
        [box(0.34, 0.07, 0.4), [0, T.roof[3][1] + 0.08, -0.25], c2],
        [cyl(0.008, 0.6, 5), [0.3, T.roof[3][1] + 0.3, -0.8], c2, [-0.35, 0, 0]],
        [box(1.2, 0.08, 0.1), [0, 0.74, 2.05], c2]
      );
    }
    body.add(mesh(mergeParts(D), dark));
    const head = new THREE.MeshStandardMaterial({
      color: 0xf5f2e6,
      emissive: 0xfff0d2,
      emissiveIntensity: 1,
      roughness: 0.2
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
      LP.push([box(0.36, 0.15, 0.1), [s * 0.6, 0.68, 2.03], 0xffffff]);
      if (race) {
        LP.push(
          [cyl(0.115, 0.1, 16).rotateX(Math.PI / 2), [s * 0.16, 0.81, 2.08], 0xffffff],
          [cyl(0.115, 0.1, 16).rotateX(Math.PI / 2), [s * 0.44, 0.8, 2.05], 0xffffff]
        );
      }
      TP.push([box(0.4, 0.14, 0.06), [s * 0.58, 0.8, -2.07], 0xffffff]);
    }
    body.add(mesh(mergeParts(LP), head, false), mesh(mergeParts(TP), tail, false));
    if (race) {
      const nm = new THREE.MeshStandardMaterial({
        map: numTex(num),
        transparent: true,
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), nm);
        m.position.set(s * 0.866, 0.71, 0.1);
        m.rotation.set(0, (s * Math.PI) / 2, 0);
        body.add(m);
      }
      const b = new THREE.Mesh(coneGeo, beamMat);
      b.position.set(0, 0.72, 2.1);
      b.renderOrder = 5;
      body.add(b);
    }
    const wheels = [];
    for (const [x, z] of [
      [0.78, 1.28],
      [-0.78, 1.28],
      [0.78, -1.25],
      [-0.78, -1.25]
    ]) {
      const st = new THREE.Group();
      const w = mesh(wheelGeo, rim);
      const big = T.tyre || 1;
      st.position.set(x * (big > 1 ? 1.22 : 1), 0.35 * big, z);
      w.scale.set(big > 1 ? 1.5 : 1, big, big);
      st.add(w);
      g.add(st);
      wheels.push({ st, w });
    }
    const blob = new THREE.Mesh(blobGeo, blobMat);
    blob.position.y = 0.06;
    g.add(blob);
    if (T.squat) {
      body.scale.set(1.04, T.squat, 1.05);
    }
    if (T.lift) {
      const ax = mesh(
        mergeParts([
          [cyl(0.09, 1.9, 8).rotateZ(Math.PI / 2), [0, 0.6, 1.28], 0x2b2d31],
          [cyl(0.09, 1.9, 8).rotateZ(Math.PI / 2), [0, 0.6, -1.25], 0x2b2d31],
          [box(0.9, 0.16, 3.4), [0, 0.78, 0], 0x2b2d31]
        ]),
        dark
      );
      g.add(ax);
    }
    return { g, body, lift: T.lift || 0, wheels, head, tail, paint, blob, kind: 'car' };
  }
  const wing = (pts, t, y, s, col) => {
    const sh = shape(pts.map(p => [p[0] * s, p[1]]));
    return [
      new THREE.ExtrudeGeometry(sh, {
        depth: t,
        bevelEnabled: true,
        bevelThickness: t * 0.4,
        bevelSize: 0.04,
        bevelSegments: 2
      }).rotateX(Math.PI / 2),
      [0, y, 0],
      col
    ];
  };
  const fin = (pts, t, x, col) => [
    new THREE.ExtrudeGeometry(shape(pts), {
      depth: t,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2
    })
      .translate(0, 0, -t / 2)
      .rotateY(-Math.PI / 2),
    [x, 0, 0],
    col
  ];
  const lathe = (pts, col, sx = 1, sy = 1, y = 0) => [
    new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(p[0], p[1])),
      20
    ).rotateX(Math.PI / 2),
    [0, y, 0],
    col,
    [0, 0, 0],
    [sx, sy, 1]
  ];
  const planeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.22,
    side: THREE.DoubleSide
  });
  function plane(type, color, num) {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const P = [];
    const w = 0xf3f2ec;
    const k = 0x17181b;
    let canopy;
    let tips;
    let prop = null;
    let glowAt = null;
    if (type === 0 || type === 3) {
      const dl = type === 3;
      P.push(
        lathe(
          [
            [0.02, 6.2],
            [0.16, 5.5],
            [0.42, 4.2],
            [0.66, 2.6],
            [0.78, 0.6],
            [0.8, -2],
            [0.66, -4.3],
            [0.62, -4.8]
          ],
          color,
          1,
          1.05
        ),
        [cyl(0.03, 1.3, 6).rotateX(Math.PI / 2), [0, 0, 6.6], k],
        [cyl(0.6, 0.9, 20, 0.7).rotateX(Math.PI / 2), [0, 0, -5.1], 0x2c2d30]
      );
      if (dl) {
        for (const s of [-1, 1]) {
          P.push(
            wing(
              [
                [0.4, 4.0],
                [1.5, 1.4],
                [4.9, -3.7],
                [4.9, -4.5],
                [0.4, -4.9]
              ],
              0.12,
              0.02,
              s,
              color
            ),
            wing(
              [
                [3.5, -1.6],
                [4.94, -3.72],
                [4.94, -4.52],
                [3.5, -4.62]
              ],
              0.14,
              0.03,
              s,
              w
            ),
            [box(0.5, 0.66, 4.2), [s * 0.82, -0.14, -0.2], k],
            fin(
              [
                [-2.7, 0.5],
                [-4.4, 2.5],
                [-5.2, 2.5],
                [-4.9, 0.4]
              ],
              0.1,
              s * 1.5,
              color
            ),
            fin(
              [
                [-3.8, 1.9],
                [-4.4, 2.54],
                [-5.22, 2.54],
                [-5.1, 1.9]
              ],
              0.13,
              s * 1.5,
              w
            )
          );
        }
      } else {
        for (const s of [-1, 1]) {
          P.push(
            wing(
              [
                [0.6, 1.6],
                [5.1, -1.7],
                [5.1, -2.7],
                [0.6, -2.9]
              ],
              0.12,
              0.02,
              s,
              color
            ),
            wing(
              [
                [3.9, -0.83],
                [5.14, -1.72],
                [5.14, -2.72],
                [3.9, -2.77]
              ],
              0.14,
              0.03,
              s,
              w
            ),
            wing(
              [
                [0.5, -3.5],
                [2.5, -4.7],
                [2.5, -5.3],
                [0.5, -5.1]
              ],
              0.1,
              0.0,
              s,
              color
            ),
            [box(0.5, 0.72, 3.4), [s * 0.82, -0.12, 0.5], color],
            [box(0.42, 0.6, 0.06), [s * 0.82, -0.12, 2.2], k]
          );
        }
        P.push(
          fin(
            [
              [-2.5, 0.6],
              [-4.5, 2.7],
              [-5.3, 2.7],
              [-5.0, 0.5]
            ],
            0.1,
            0,
            color
          ),
          fin(
            [
              [-3.9, 2.07],
              [-4.5, 2.74],
              [-5.32, 2.74],
              [-5.22, 2.07]
            ],
            0.13,
            0,
            w
          )
        );
      }
      canopy = [0.44, 0.52, 1.5, 0.62, 2.2];
      tips = type === 3 ? 4.9 : 5.1;
      glowAt = [0, 0, -5.56, 0.5];
    } else {
      const bi = type === 2;
      P.push(
        lathe(
          bi
            ? [
                [0.5, 3.2],
                [0.78, 3.0],
                [0.82, 1.8],
                [0.72, 0],
                [0.45, -2.6],
                [0.14, -4.6]
              ]
            : [
                [0.3, 4.0],
                [0.62, 3.4],
                [0.72, 2],
                [0.7, 0],
                [0.42, -2.8],
                [0.12, -4.8]
              ],
          color,
          1,
          1.12
        ),
        [new THREE.ConeGeometry(0.34, 0.8, 18).rotateX(Math.PI / 2), [0, 0, bi ? 3.5 : 4.3], w]
      );
      for (const s of [-1, 1]) {
        if (bi) {
          const q = [
            [0, 1.9],
            [4.5, 1.9],
            [4.8, 1.3],
            [4.7, 0.5],
            [0, 0.4]
          ];
          P.push(
            wing(q, 0.12, 1.55, s, color),
            wing(
              q.map(p => [p[0] * 0.92, p[1] - 0.5]),
              0.12,
              -0.42,
              s,
              color
            ),
            wing(
              [
                [3.5, 1.92],
                [4.5, 1.92],
                [4.82, 1.3],
                [4.72, 0.48],
                [3.5, 0.44]
              ],
              0.14,
              1.56,
              s,
              w
            )
          );
          for (const z of [0.6, 1.4]) {
            P.push([cyl(0.04, 1.95, 6), [s * 3.2, 0.55, z], w], [cyl(0.03, 0.9, 6), [s * 0.5, 1.15, z], w]);
          }
        } else {
          P.push(
            wing(
              [
                [0.4, 1.4],
                [4.5, 0.85],
                [4.7, 0.5],
                [4.6, -0.1],
                [0.4, -0.5]
              ],
              0.13,
              -0.28,
              s,
              color
            ),
            wing(
              [
                [3.3, 1.03],
                [4.5, 0.87],
                [4.73, 0.5],
                [4.63, -0.12],
                [3.3, -0.23]
              ],
              0.15,
              -0.27,
              s,
              w
            )
          );
        }
        P.push(
          wing(
            [
              [0, -3.5],
              [1.6, -3.9],
              [1.6, -4.6],
              [0, -4.7]
            ],
            0.08,
            0.1,
            s,
            color
          ),
          [cyl(0.05, 1.0, 6), [s * 0.75, -1.1, 1.3], k, [0, 0, s * 0.35]],
          [cyl(0.28, 0.14, 14).rotateZ(Math.PI / 2), [s * 0.95, -1.5, 1.3], k]
        );
      }
      P.push(
        fin(
          [
            [-3.2, 0.3],
            [-4.2, 1.6],
            [-4.9, 1.6],
            [-4.9, 0.1]
          ],
          0.08,
          0,
          w
        )
      );
      canopy = [0.4, 0.48, 1.1, 0.72, 0.3];
      tips = bi ? 4.7 : 4.6;
      prop = new THREE.Group();
      prop.position.z = bi ? 3.35 : 4.1;
      const bl = mesh(
        mergeParts([
          [box(0.16, 2.9, 0.05), [0, 0, 0], k],
          [box(2.9, 0.16, 0.05), [0, 0, 0], k]
        ]),
        planeMat
      );
      prop.add(bl);
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(1.48, 28),
        new THREE.MeshBasicMaterial({
          color: 0xdfe6ee,
          transparent: true,
          opacity: 0.13,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      prop.add(disc);
      body.add(prop);
    }
    body.add(mesh(mergeParts(P), planeMat));
    const c = mesh(new THREE.SphereGeometry(1, 20, 12), glass);
    c.scale.set(canopy[0], canopy[1], canopy[2]);
    c.position.set(0, canopy[3], canopy[4]);
    body.add(c);
    const nm = new THREE.MeshStandardMaterial({
      map: numTex(num),
      transparent: true,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const q = new THREE.Mesh(new THREE.CircleGeometry(type % 3 === 0 ? 0.62 : 0.55, 24), nm);
    q.rotation.set(-Math.PI / 2, 0, Math.PI);
    q.position.set(
      2.7,
      type === 2 ? 1.64 : type ? -0.2 : 0.1,
      type % 3 === 0 ? -1.2 : type === 1 ? 0.35 : 1.1
    );
    body.add(q);
    let glow = null;
    if (glowAt) {
      glow = new THREE.Mesh(
        new THREE.ConeGeometry(0.46, 2.6, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -1.3),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(3.2, 1.25, 0.35),
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      glow.position.set(...glowAt.slice(0, 3));
      body.add(glow);
    }
    return {
      g,
      body,
      prop,
      glow,
      tips,
      tipZ: type === 3 ? -4.1 : type === 0 ? -2.2 : 0.4,
      tipY: type === 2 ? 1.5 : 0,
      kind: 'plane',
      wheels: []
    };
  }
  // Shapes and materials that many vehicles share. They are never thrown away.
  const shared = new Set([wheelGeo, coneGeo, blobGeo]);
  const sharedMaterials = new Set([dark, glass, rim, beamMat, blobMat, planeMat]);
  const kill = m => {
    m.g.removeFromParent();
    m.g.traverse(o => {
      if (o.geometry && !shared.has(o.geometry)) {
        o.geometry.dispose();
      }
      if (o.material && !sharedMaterials.has(o.material)) {
        if (o.material.map) {
          o.material.map.dispose();
        }
        o.material.dispose();
      }
    });
  };
  const kit = {
    dark,
    glass,
    planeMat,
    blobMat,
    blobGeo,
    beamMat,
    coneGeo,
    shared,
    sharedMaterials,
    shape,
    ext,
    taper,
    box,
    cyl,
    lathe,
    wing,
    fin,
    mesh,
    paintMat,
    numTex
  };
  return { car, plane, kill, beamMat, kit };
})();
