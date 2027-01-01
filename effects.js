// EFFECTS: tyre marks, puffs (snow, mud, smoke, flames), falling snow or rain, and the trails behind wings.
'use strict';

// ---------- tyre prints: a scrolling height map the ground shader reads ----------
const PRINT_PIXELS = 2048;
const printTarget = new THREE.WebGLRenderTarget(PRINT_PIXELS, PRINT_PIXELS, { depthBuffer: false });
printTarget.texture.wrapS = printTarget.texture.wrapT = THREE.RepeatWrapping;
shaderValues.tTracks.value = printTarget.texture;
const printScene = new THREE.Scene();
const printCamera = new THREE.OrthographicCamera(0, PRINT_AREA, PRINT_AREA, 0, -1, 1);
const MAX_PRINTS = 900;
const printPos = new Float32Array(MAX_PRINTS * 12);
const printUv = new Float32Array(MAX_PRINTS * 8);
const printDepth = new Float32Array(MAX_PRINTS * 4);
const printShape = new THREE.BufferGeometry();
let printCount = 0;
let printsNeedClear = true;
let printCell = [1e9, 1e9];

{
  const I = [];
  for (let i = 0; i < MAX_PRINTS; i++) {
    const b = i * 4;
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    for (let k = 0; k < 4; k++) {
      printUv[(b + k) * 2] = k === 1 || k === 2 ? 1 : 0;
      // The second number is the distance along the mark. The tread pattern uses it.
    }
  }
  printShape.setAttribute(
    'position',
    new THREE.BufferAttribute(printPos, 3).setUsage(THREE.DynamicDrawUsage)
  );
  printShape.setAttribute('uv', new THREE.BufferAttribute(printUv, 2).setUsage(THREE.DynamicDrawUsage));
  printShape.setAttribute('a', new THREE.BufferAttribute(printDepth, 1).setUsage(THREE.DynamicDrawUsage));
  printShape.setIndex(I);
  const m = new THREE.Mesh(
    printShape,
    new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader:
        'attribute float a;varying vec2 v;varying float k;void main(){v=uv;k=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v;varying float k;void main(){ if(k<0.){gl_FragColor=vec4(.5,.5,.5,1.);return;} float x=abs(v.x-.5)*2.;float in1=1.-smoothstep(.42,.6,x);in1*=mix(1.,.62,step(.5,fract(v.y*2.6+abs(v.x-.5)*1.4))*(1.-smoothstep(.5,.62,x)));float rim=smoothstep(.45,.68,x)*(1.-smoothstep(.72,1.,x));gl_FragColor=vec4(vec3(mix(.5,.12,in1)+rim*.16),max(in1,rim*.8)*k);}'
    })
  );
  m.frustumCulled = false;
  printScene.add(m);
}

// Saves one piece of tyre mark to be drawn in this frame.
const queuePrint = (p, a, along0 = 0, along1 = 0) => {
  if (printCount >= MAX_PRINTS) {
    return;
  }
  for (let k = 0; k < 4; k++) {
    printPos[printCount * 12 + k * 3] = p[k][0];
    printPos[printCount * 12 + k * 3 + 1] = p[k][1];
    printDepth[printCount * 4 + k] = a;
    printUv[(printCount * 4 + k) * 2 + 1] = k < 2 ? along0 : along1;
  }
  printCount++;
};

// A tyre rolled from x0, z0 to x1, z1: leave a mark w wide and a deep.
function stampTyre(x0, z0, x1, z1, w, a) {
  let dx = x1 - x0;
  let dz = z1 - z0;
  const l = Math.hypot(dx, dz);
  if (l < 0.01 || l > 6) {
    return;
  }
  const along = ((x0 * dx + z0 * dz) / l) % 1000;
  const nx = (-dz / l) * w;
  const nz = (dx / l) * w;
  const ox = Math.floor(x0 / PRINT_AREA) * PRINT_AREA;
  const oz = Math.floor(z0 / PRINT_AREA) * PRINT_AREA;
  x0 -= ox;
  x1 -= ox;
  z0 -= oz;
  z1 -= oz;
  const ex = (dx / l) * 0.04;
  const ez = (dz / l) * 0.04;
  for (const sx of x0 < 5 ? [0, PRINT_AREA] : x0 > PRINT_AREA - 5 ? [0, -PRINT_AREA] : [0]) {
    for (const sz of z0 < 5 ? [0, PRINT_AREA] : z0 > PRINT_AREA - 5 ? [0, -PRINT_AREA] : [0]) {
      queuePrint(
        [
          [x0 - nx - ex + sx, z0 - nz - ez + sz],
          [x0 + nx - ex + sx, z0 + nz - ez + sz],
          [x1 + nx + ex + sx, z1 + nz + ez + sz],
          [x1 - nx + ex + sx, z1 - nz + ez + sz]
        ],
        a,
        along - 0.04,
        along + l + 0.04
      );
    }
  }
}

// Draws the new tyre marks, and wipes old ones that are far away from you.
function drawPrints(px, pz) {
  const q = PRINT_AREA / 16;
  const cx = Math.floor(px / q);
  const cz = Math.floor(pz / q);
  const keep = printCount;
  if (printsNeedClear || Math.abs(cx - printCell[0]) > 6 || Math.abs(cz - printCell[1]) > 6) {
    renderer.setRenderTarget(printTarget);
    const c = renderer.getClearColor(new THREE.Color());
    const o = renderer.getClearAlpha();
    renderer.setClearColor(new THREE.Color().setRGB(0.5, 0.5, 0.5), 1);
    renderer.clear();
    renderer.setClearColor(c, o);
    printsNeedClear = false;
    printCell = [cx, cz];
  }
  // wipe the strips that are about to scroll into view
  while (printCell[0] !== cx) {
    const d = Math.sign(cx - printCell[0]);
    printCell[0] += d;
    const k = ((((printCell[0] + d * 8 - (d < 0 ? 0 : 1)) % 16) + 16) % 16) * q;
    queuePrint(
      [
        [k, 0],
        [k + q, 0],
        [k + q, PRINT_AREA],
        [k, PRINT_AREA]
      ],
      -1
    );
  }
  while (printCell[1] !== cz) {
    const d = Math.sign(cz - printCell[1]);
    printCell[1] += d;
    const k = ((((printCell[1] + d * 8 - (d < 0 ? 0 : 1)) % 16) + 16) % 16) * q;
    queuePrint(
      [
        [0, k],
        [PRINT_AREA, k],
        [PRINT_AREA, k + q],
        [0, k + q]
      ],
      -1
    );
  }
  shaderValues.uTc.value.set(px, pz);
  if (!printCount) {
    return;
  }
  printShape.setDrawRange(0, printCount * 6);
  printShape.attributes.position.needsUpdate = printShape.attributes.a.needsUpdate = true;
  renderer.autoClear = false;
  renderer.setRenderTarget(printTarget);
  renderer.render(printScene, printCamera);
  renderer.autoClear = true;
  printCount = 0;
}

// ---------- particles ----------
// At most 900 puffs at the same time. When they run out, the oldest is used again.
const MAX_PUFFS = 900;
const puffPos = new Float32Array(MAX_PUFFS * 3);
const puffColor = new Float32Array(MAX_PUFFS * 4);
const puffSize = new Float32Array(MAX_PUFFS);

const puffData = Array.from({ length: MAX_PUFFS }, () => ({
  t: 0,
  l: 1,
  vx: 0,
  vy: 0,
  vz: 0,
  s: 1,
  a: 1,
  g: 0
}));

let nextPuff = 0;
const puffShape = new THREE.BufferGeometry();
puffShape.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
puffShape.setAttribute('c', new THREE.BufferAttribute(puffColor, 4));
puffShape.setAttribute('s', new THREE.BufferAttribute(puffSize, 1));
const pixelsPerMetre = { value: 800 };

const puffMesh = new THREE.Points(
  puffShape,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: assets.puff }, uPx: pixelsPerMetre, f: effects.parts },
    vertexShader:
      'attribute vec4 c;attribute float s;varying vec4 k;uniform float uPx;void main(){k=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(s*uPx/-m.z,420.);gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'uniform sampler2D t;uniform float f;varying vec4 k;void main(){float a=texture2D(t,gl_PointCoord).a*k.a*f;if(a<.004)discard;gl_FragColor=vec4(k.rgb,a);}'
  })
);

puffMesh.frustumCulled = false;
puffMesh.renderOrder = 6;
scene.add(puffMesh);

// Adds one puff of smoke, snow, mud, water or flame.
// x, y, z = where; vx, vy, vz = which way it flies; size in metres; life in seconds; opacity 0 to 1.
function addPuff(x, y, z, vx, vy, vz, size, life, opacity, gravity, color) {
  const i = (nextPuff = (nextPuff + 1) % MAX_PUFFS);
  const data = puffData[i];
  data.t = life;
  data.l = life;
  data.vx = vx;
  data.vy = vy;
  data.vz = vz;
  data.s = size;
  data.a = opacity;
  data.g = gravity;
  puffPos[i * 3] = x;
  puffPos[i * 3 + 1] = y;
  puffPos[i * 3 + 2] = z;
  puffColor[i * 4] = color[0];
  puffColor[i * 4 + 1] = color[1];
  puffColor[i * 4 + 2] = color[2];
}

// Moves all puffs. They fall, slow down, grow and fade away.
function movePuffs(dt) {
  for (let i = 0; i < MAX_PUFFS; i++) {
    const data = puffData[i];
    if (data.t <= 0) {
      puffSize[i] = 0;
      puffColor[i * 4 + 3] = 0;
      continue;
    }
    data.t -= dt;
    const age = 1 - data.t / data.l;
    data.vy -= data.g * dt;
    const slowDown = Math.exp(-1.6 * dt);
    data.vx *= slowDown;
    data.vz *= slowDown;
    puffPos[i * 3] += data.vx * dt;
    puffPos[i * 3 + 1] += data.vy * dt;
    puffPos[i * 3 + 2] += data.vz * dt;
    puffSize[i] = data.s * (0.45 + 1.5 * age);
    puffColor[i * 4 + 3] = data.a * (1 - age) * Math.min(1, age * 9);
  }
  puffShape.attributes.position.needsUpdate =
    puffShape.attributes.c.needsUpdate =
    puffShape.attributes.s.needsUpdate =
      true;
}

// LUMPS OF MUD. Small solid pieces that fly off the tyres and fall down again. At most 140 at the same time.
const MAX_CLODS = isTouch ? 90 : 140;
const clodData = Array.from({ length: MAX_CLODS }, () => ({
  t: 0,
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  s: 1
}));
let nextClod = 0;
const clodMesh = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1, 0),
  new THREE.MeshStandardMaterial({ color: 0x3b2617, roughness: 0.45, flatShading: true }),
  MAX_CLODS
);
clodMesh.frustumCulled = false;
clodMesh.castShadow = false;
clodMesh.visible = false;
scene.add(clodMesh);
const clodMatrix = new THREE.Matrix4();
const clodTurn = new THREE.Euler();

function throwClod(x, y, z, vx, vy, vz, size) {
  nextClod = (nextClod + 1) % MAX_CLODS;
  Object.assign(clodData[nextClod], { t: 1.5, x, y, z, vx, vy, vz, s: size });
}

function moveClods(dt) {
  clodMesh.visible = false;
  clodData.forEach((c, i) => {
    if (c.t > 0) {
      c.t -= dt;
      c.vy -= 16 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      // Gone when it hits the ground.
      if (c.vy < 0 && c.y < world.ground(c.x, c.z)) {
        c.t = 0;
      }
      clodMesh.visible = !!effects.parts.value;
    }
    clodTurn.set(c.t * 9 + i, c.t * 7, 0);
    clodMatrix.makeRotationFromEuler(clodTurn);
    clodMatrix.scale(tempVector.setScalar(c.t > 0 ? c.s : 0));
    clodMatrix.setPosition(c.x, c.y, c.z);
    clodMesh.setMatrixAt(i, clodMatrix);
  });
  clodMesh.instanceMatrix.needsUpdate = true;
}

// Falling snow in snow worlds, and rain in mud worlds (uRain = 1). The flakes always stay around the camera.
const FLAKE_COUNT = isTouch ? 1400 : 2600;
const flakePos = new Float32Array(FLAKE_COUNT * 3);
for (let i = 0; i < FLAKE_COUNT * 3; i++) {
  flakePos[i] = Math.random();
}
const flakeShape = new THREE.BufferGeometry();
flakeShape.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));

const flakeValues = {
  uTime: shaderValues.uTime,
  uPx: pixelsPerMetre,
  uCam: { value: new THREE.Vector3() },
  uC: { value: new THREE.Vector3() },
  uRain: { value: 0 },
  uWind: { value: new THREE.Vector3() }
};

const snowfall = new THREE.Points(
  flakeShape,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: flakeValues,
    vertexShader:
      'uniform float uTime,uPx,uRain;uniform vec3 uCam;varying float a;void main(){vec3 b=vec3(42.,24.,42.);vec3 p=position*b;p.y-=uTime*mix(1.5+position.x*1.3,19.,uRain);p.x+=sin(uTime*.7+position.z*40.)*(1.-uRain)*1.2+uTime*1.1;p=mod(p-uCam+b*.5,b)-b*.5;vec4 m=viewMatrix*vec4(p+uCam,1.);float z=-m.z;a=smoothstep(21.,9.,length(p))*smoothstep(.8,2.5,z);gl_PointSize=min(mix(.05+position.y*.05,.42,uRain)*uPx/max(z,.1),40.);gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'uniform vec3 uC;uniform float uRain;varying float a;void main(){vec2 q=gl_PointCoord-.5;float k=mix(1.-smoothstep(.15,.5,length(q)),(1.-smoothstep(.012,.035,abs(q.x)))*(1.-smoothstep(.25,.5,abs(q.y)))*.4,uRain);gl_FragColor=vec4(uC,k*a*.85);}'
  })
);

snowfall.frustumCulled = false;
snowfall.renderOrder = 7;
scene.add(snowfall);

// ---------- wing trails ----------
// The white line behind a wing tip.
class Trail {
  constructor(n = 46) {
    this.n = n;
    this.p = [];
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n * 4), 2));
    const I = [];
    for (let i = 0; i < n - 1; i++) {
      const b = i * 2;
      I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    g.setIndex(I);
    this.m = new THREE.Mesh(g, Trail.mat);
    this.m.frustumCulled = false;
    this.m.renderOrder = 5;
    scene.add(this.m);
    this.t = 0;
  }

  // Adds the newest spot and redraws the line. k is how strong it is.
  add(x, y, z, k, dt) {
    this.t += dt;
    if (this.t > 0.035 || !this.p.length) {
      this.t = 0;
      this.p.unshift([x, y, z, k]);
      if (this.p.length > this.n) {
        this.p.pop();
      }
    }
    const P = this.geo.attributes.position;
    const a = this.geo.attributes.a;
    const c = camera.position;
    for (let i = 0; i < this.n; i++) {
      const q = i ? this.p[Math.min(i, this.p.length - 1)] : [x, y, z, k];
      const r = this.p[Math.min(i + 1, this.p.length - 1)];
      let dx = q[0] - r[0];
      let dy = q[1] - r[1];
      let dz = q[2] - r[2];
      const ex = c.x - q[0];
      const ey = c.y - q[1];
      const ez = c.z - q[2];
      let nx = dy * ez - dz * ey;
      let ny = dz * ex - dx * ez;
      let nz = dx * ey - dy * ex;
      const l = (0.06 + i * 0.016) / (Math.hypot(nx, ny, nz) || 1);
      nx *= l;
      ny *= l;
      nz *= l;
      P.setXYZ(i * 2, q[0] + nx, q[1] + ny, q[2] + nz);
      P.setXYZ(i * 2 + 1, q[0] - nx, q[1] - ny, q[2] - nz);
      const f = i >= this.p.length - 1 ? 0 : q[3] * (1 - i / this.n);
      a.setXY(i * 2, f, 1);
      a.setXY(i * 2 + 1, f, -1);
    }
    P.needsUpdate = a.needsUpdate = true;
  }

  kill() {
    this.m.removeFromParent();
    this.geo.dispose();
  }
}

Trail.mat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uC: flakeValues.uC, f: effects.parts },
  vertexShader:
    'attribute vec2 a;varying vec2 k;void main(){k=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
    'varying vec2 k;uniform vec3 uC;uniform float f;void main(){gl_FragColor=vec4(uC*1.15,k.x*(1.-k.y*k.y)*.75*f);}'
});
