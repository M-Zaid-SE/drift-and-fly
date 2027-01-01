// GRAPHICS: saved settings, the 3D screen, light and time of day, water reflections and the final picture.
'use strict';

// Short helpers. $("menu") finds the part of index.html with id="menu".
const $ = id => document.getElementById(id);
// A full turn, in radians. Angles in the code are radians: 3.14 is half a turn.
const TAU = Math.PI * 2;
// Keeps an angle between minus half a turn and half a turn.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const isNumber = v => typeof v === 'number' && isFinite(v);

// Saves things in the browser, so they are still there tomorrow.
const store = {
  get(k, d) {
    try {
      const v = JSON.parse(localStorage.getItem('vr.' + k));
      return v ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('vr.' + k, JSON.stringify(v));
    } catch {}
  }
};

const isTouch = matchMedia('(pointer:coarse)').matches;
const lessMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Your choices. These are the values for a new player; saved ones replace them.
const settings = Object.assign(
  {
    s: 0, // world (its place in the WORLDS list)
    kind: '', // what you drive: car, bike, f1, boat, sub, plane or heli
    t: 1, // time of day: 0 day, 1 evening, 2 night
    m: 3, // mode: 0 race, 1 free roam, 2 Rush, 3 levels
    lv: {}, // the level you chose in each group
    l: 1, // laps
    a: 5, // number of rivals
    d: 0, // difficulty: 0 easy, 1 medium, 2 hard
    car: 0, // which one of each kind
    bike: 0,
    f1: 0,
    boat: 0,
    sub: 0,
    plane: 0,
    heli: 0,
    weapon: 0, // the weapon you use (the WEAPONS list in weapons.js)
    arms: 1, // weapons on
    col: 0, // colour
    nick: 'Driver ' + ((10 + Math.random() * 89) | 0),
    q: 0, // detail: 0 auto, 1 low, 2 medium, 3 high
    snd: 1, // sound on
    mus: 1, // music on
    help: 1, // steering help on
    gas: 1, // automatic gas on touch screens
    inv: 0, // 1 = up and down swapped when flying
    last: {}, // the last world you used in each group on the start screen
    tut: 0, // how many first tips you have seen
    tech: {} // graphics effects you turned on or off
  },
  store.get('set', {})
);

if (!WORLDS[settings.s]) {
  settings.s = 0;
}
// A ride that fits the world. It also gives older saved settings, which had no kind, the right one.
const fitKind = () => {
  const allowed = kindsForWorld(settings.s);
  if (!allowed.includes(settings.kind)) {
    settings.kind = allowed[0];
  }
  return settings.kind;
};
fitKind();
const save = () => store.set('set', settings);

// The graphics effects listed in Settings.
const TECH = [
  ['noise', 'Procedural noise'],
  ['normal', 'Normal maps'],
  ['rough', 'Roughness map'],
  ['ao', 'Ambient occlusion'],
  ['hdri', 'HDRI sky light'],
  ['shadow', 'Soft shadows'],
  ['mirror', 'Planar reflection'],
  ['sss', 'Subsurface snow glow'],
  ['parts', 'Particles'],
  ['volume', 'Volumetric light'],
  ['blur', 'Motion blur'],
  ['grade', 'Color grade']
];

const effectIsOn = k => settings.tech[k] ?? !(lessMotion && k === 'blur');
TECH.forEach(([k]) => (effects[k].value = effectIsOn(k) ? 1 : 0));

// ---------- renderer ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas: $('gl'),
    antialias: false,
    powerPreference: 'high-performance'
  });
} catch {
  $('loadT').textContent = 'This browser can’t start 3D graphics. Try another browser or update this one.';
  throw new Error('no webgl');
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = true;
renderer.info.autoReset = false;
// scene holds everything you can see. camera is the eye that looks at it.
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 3200);
const sun = new THREE.DirectionalLight(0xffffff, 3);
const skyFill = new THREE.HemisphereLight(0xffffff, 0xffffff, 0);
const headlight = new THREE.SpotLight(0xfff0d2, 0, 130, 0.5, 0.75, 1.7);
scene.add(sun, sun.target, skyFill, headlight, headlight.target);
scene.fog = new THREE.FogExp2(0xffffff, 0.002);
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
sun.shadow.radius = 3;
const sky = makeSky(1);
const envMaker = new THREE.PMREMGenerator(renderer);
sky.renderOrder = -10;
sky.frustumCulled = false;
scene.add(sky);
const assets = makeAssets();

// One soft white puff, painted from 46 see-through circles. Smoke, snow spray and the cloud puffs all use it.
assets.puff = paintCanvas(128, 128, g => {
  const r = seededRandom(4);
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU;
    const d = r() * 30;
    const x = 64 + Math.cos(a) * d;
    const y = 64 + Math.sin(a) * d;
    const q = 12 + r() * 20;
    const gr = g.createRadialGradient(x, y, 0, x, y, q);
    gr.addColorStop(0, 'rgba(255,255,255,.16)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
});

// The world you are in now: a Stage (world.js), a FlightWorld (flight.js) or a WaterWorld (water.js).
let world = null;
let envMap = null;
let previewPaint = null;
const THEME_TINT = {
  snow: [1, 1, 1],
  mud: [0.96, 1, 0.94],
  city: [1, 0.97, 1],
  fly: [1, 1, 1],
  gp: [1, 1, 1],
  water: [0.96, 1, 1]
};
const DIRT_COLORS = {
  snow: 0xe6ecf5,
  mud: 0x3a2415,
  city: 0x777777,
  fly: 0xffffff,
  gp: 0x777777,
  water: 0xffffff
};

// The normal fog, so we can go back to it when you come up out of the water.
const airFog = new THREE.Color();

// Sets sun, sky, fog and lamps for day, evening or night (the LIGHTS list in world.js).
function setTimeOfDay(i) {
  const preset = LIGHTS[i];
  const theme = world.theme;
  const tint = THEME_TINT[theme];
  const mud = theme === 'mud';
  const fly = world.fly;
  shaderValues.uSun.value.set(...preset.sun).normalize();
  const sc = new THREE.Color(preset.sunCol);
  sun.color.copy(sc);
  sun.intensity = preset.sunI * (mud ? 0.85 : 1);
  shaderValues.uSunCol.value.copy(sc).multiplyScalar(sun.intensity / Math.PI);
  shaderValues.uZen.value.set(...preset.zen);
  shaderValues.uHor.value.set(preset.hor[0] * tint[0], preset.hor[1] * tint[1], preset.hor[2] * tint[2]);
  if (mud && !preset.night) {
    shaderValues.uZen.value.lerp(new THREE.Vector3(0.36, 0.4, 0.44), 0.55);
  }
  shaderValues.uGlow.value.set(...preset.glow);
  shaderValues.uNight.value = preset.night;
  const f = shaderValues.uHor.value.clone().lerp(shaderValues.uZen.value, 0.18);
  scene.fog.color.setRGB(f.x, f.y, f.z);
  // Flying worlds have thinner fog, so you can see far.
  scene.fog.density =
    preset.fog *
    (fly ? 0.15 : mud ? 1.25 : theme === 'gp' ? 0.6 : theme === 'water' ? world.def.haze || 0.5 : 1);
  renderer.setClearColor(scene.fog.color, 1);
  const m = {
    snow: [0x4a4c56, 0xdfe8f5],
    mud: [0x25301f, 0x59603f],
    city: [0x3b4438, 0x6b6c55],
    fly: [0x777777, 0xffffff],
    gp: [0x3f4a33, 0x66733f],
    water: [0x777777, 0xffffff]
  }[theme];
  shaderValues.uRockC.value.set(m[0]);
  shaderValues.uTopC.value.set(m[1]);
  assets.uLit.value = preset.night ? 1 : i === 1 ? 0.42 : 0.03;
  Vehicles.beamMat.uniforms.uHead.value = preset.head;
  headlight.intensity = fly ? 0 : preset.head * 900;
  post.uExp.value =
    preset.exp * (theme === 'city' ? (preset.night ? 1.05 : 1.25) : mud ? 1.35 : fly ? 1.15 : 1);
  airFog.copy(scene.fog.color);
  airFog.density = scene.fog.density;
  if (envMap) {
    envMap.dispose();
  }
  const es = new THREE.Scene();
  es.add(makeSky(0));
  envMap = envMaker.fromScene(es, 0, 1, 5000);
  applyLightSwitches();
}

// Turns shadows and sky light on or off.
function applyLightSwitches() {
  const h = effects.hdri.value;
  scene.environment = h && envMap ? envMap.texture : null;
  skyFill.intensity = h ? 0 : 1.1;
  skyFill.color.setRGB(0.6, 0.62, 0.66);
  skyFill.groundColor.setRGB(0.5, 0.5, 0.52);
  sun.castShadow = !!effects.shadow.value;
}

// ---------- post: motion blur, bloom, light shafts, grade ----------
const post = {
  tA: { value: null },
  tB: { value: null },
  uBlur: { value: 0 },
  uExp: { value: 1 },
  uT: { value: 0 },
  uSunP: { value: new THREE.Vector3() },
  uAsp: { value: 1 },
  uFlash: { value: 0 },
  fG: effects.grade,
  fV: effects.volume,
  uNight: shaderValues.uNight,
  uC: { value: new THREE.Vector2(0.5, 0.54) }
};

const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const quadScene = new THREE.Scene();
quadMesh.frustumCulled = false;
quadScene.add(quadMesh);
const QUAD_VERTEX_SHADER = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';

// A "pass" draws the finished picture once more with an effect on top.
const makeScreenPass = (u, fs) =>
  new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: QUAD_VERTEX_SHADER,
    fragmentShader: 'varying vec2 v;' + fs,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });

// Finds the very bright parts of the picture.
const brightPass = makeScreenPass(
  { t: { value: null }, p: { value: new THREE.Vector2() } },
  'uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.);c+=min(texture2D(t,v+o*p).rgb,vec3(12.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.35,2.6,l),1.);}'
);

// Blurs them, which gives the glow around lights.
const blurPass = makeScreenPass(
  { t: { value: null }, d: { value: new THREE.Vector2() } },
  'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.2;c+=(texture2D(t,v+d).rgb+texture2D(t,v-d).rgb)*.16;c+=(texture2D(t,v+d*2.2).rgb+texture2D(t,v-d*2.2).rgb)*.12;c+=(texture2D(t,v+d*3.8).rgb+texture2D(t,v-d*3.8).rgb)*.08;c+=(texture2D(t,v+d*5.8).rgb+texture2D(t,v-d*5.8).rgb)*.04;gl_FragColor=vec4(c,1.);}'
);

// Puts it together: motion blur at high speed, glow, sun rays, colours, dark corners, and the white flash (uFlash)
// you see when you are put back on course.
const finalPass = makeScreenPass(
  post,
  `uniform sampler2D tA,tB;uniform float uBlur,uExp,uT,uAsp,uFlash,fG,fV,uNight;uniform vec3 uSunP;uniform vec2 uC;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){ vec2 d=v-uC; float r=length(d*vec2(uAsp>1.?1.:uAsp*1.3,1.)); vec2 cd=(v-vec2(.5,.36))*vec2(uAsp>1.?uAsp*.95:1.15,1.45); float k=uBlur*smoothstep(.07,.62,r)*smoothstep(.20,.42,length(cd)); vec3 c;
 if(k>.0008){c=vec3(0.);float j=h(v*719.);for(int i=0;i<9;i++){c+=texture2D(tA,v-d*k*(float(i)+j)/9.).rgb;}c/=9.;}else c=texture2D(tA,v).rgb;
 c+=texture2D(tB,v).rgb*.34; if(uSunP.z>0.){vec3 s=vec3(0.);vec2 st=(uSunP.xy-v)/13.;vec2 q=v;float w=1.;for(int i=0;i<12;i++){q+=st;s+=texture2D(tB,q).rgb*w;w*=.90;}c+=s*.040*uSunP.z*fV;}
 c*=uExp; vec3 g=aces(c*.82); float l=dot(g,vec3(.2126,.7152,.0722)); g=mix(vec3(l),g,1.10); g=mix(g,g*g*(3.-2.*g),.26); g+=vec3(-.002,.003,.009)*(1.-l)*(1.-l)+vec3(.020,.006,-.014)*l*l*(1.-uNight); g*=1.-.34*smoothstep(.35,.95,length((v-.5)*vec2(1.05,1.))*1.25); 
 vec3 pl=c/(1.+c*.55); c=mix(pl,g,fG); c=mix(c,vec3(1.),uFlash); c=pow(max(c,0.),vec3(1./2.2)); c+=(h(v*431.)-.5)*.022*fG; gl_FragColor=vec4(c,1.);}`
);

let sceneTarget;
let glowTarget;
let glowTarget2;
let mirrorTarget;
let screenW = 1;
let screenH = 1;
let renderScale = 1;
let detailLevel = 2;
const HALF_FLOAT = THREE.HalfFloatType;

// Picks the detail level. On auto, phones get medium and computers get high.
function applyQuality() {
  detailLevel = settings.q === 0 ? (isTouch ? 1 : 2) : settings.q - 1;
  renderScale = 1;
  camera.far = world && world.fly ? 7000 : 3200;
  resizeScreen();
}

// Fits the picture to the window. Runs when you turn the phone.
function resizeScreen() {
  screenW = innerWidth;
  screenH = innerHeight;
  const pr =
    Math.min(devicePixelRatio || 1, [1, 1.5, 2][detailLevel]) * renderScale * (detailLevel === 0 ? 0.8 : 1);
  renderer.setPixelRatio(pr);
  renderer.setSize(screenW, screenH, false);
  camera.aspect = screenW / screenH;
  const w = Math.max(2, (screenW * pr) | 0);
  const h = Math.max(2, (screenH * pr) | 0);
  [sceneTarget, glowTarget, glowTarget2, mirrorTarget].forEach(t => t && t.dispose());
  sceneTarget = new THREE.WebGLRenderTarget(w, h, { type: HALF_FLOAT, samples: [0, 2, 4][detailLevel] });
  const o = { type: HALF_FLOAT, depthBuffer: false };
  glowTarget = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o);
  glowTarget2 = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o);
  mirrorTarget = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: HALF_FLOAT });
  shaderValues.tMirror.value = mirrorTarget.texture;
  post.uAsp.value = screenW / screenH;
  layout();
}

addEventListener('resize', () => resizeScreen());
const mirrorCamera = new THREE.PerspectiveCamera();
const pl = new THREE.Plane();
const v4 = new THREE.Vector4();
const tempVector = new THREE.Vector3();
const fr = new THREE.Frustum();
const pv = new THREE.Matrix4();

let skipMirror = false;

// Water and ice reflections: draws the world once more, upside down, from below the surface.
function drawReflection() {
  const lk = world.lake;
  let y = world.lakeY;
  // Puddles on a muddy road stand at different heights, so we use the height of the road where you are.
  const puddles = world.theme === 'mud' && player;
  const puddle = shaderValues.uPuddle.value;
  const oldPicture = puddle.x;
  shaderValues.uMirrorOn.value = 0;
  puddle.x = 0;
  if (!lk || !effects.mirror.value || detailLevel === 0) {
    return;
  }
  camera.updateMatrixWorld();
  fr.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let clipAt = -0.05;
  const l = world.def.lake;
  const lakeInView =
    world.fly ||
    world.water ||
    (Math.hypot(camera.position.x - l.x, camera.position.z - l.z) < l.r + (puddles ? 40 : 190) &&
      fr.intersectsObject(lk));
  if (!lakeInView) {
    if (!puddles) {
      return;
    }
    // Medium detail draws this picture only every second time.
    skipMirror = !skipMirror;
    if (detailLevel === 1 && skipMirror && oldPicture) {
      puddle.x = 1;
      return;
    }
    puddle.y = Math.abs(player.y - puddle.y) > 3 ? player.y : lerp(puddle.y, player.y, 0.15);
    y = puddle.y;
    // Leave out the bumpy ground itself, or it would cover the trees in the picture.
    clipAt = 0.6;
  }
  if (camera.position.y < y + 0.1) {
    return;
  }
  mirrorCamera.copy(camera, false);
  const e = camera.matrixWorld.elements;
  const f = tempVector.set(-e[8], e[9], -e[10]);
  const t = new THREE.Vector3(
    camera.position.x + f.x,
    2 * y - camera.position.y + f.y,
    camera.position.z + f.z
  );
  mirrorCamera.position.set(camera.position.x, 2 * y - camera.position.y, camera.position.z);
  mirrorCamera.up.set(e[4], -e[5], e[6]).multiplyScalar(-1);
  mirrorCamera.lookAt(t);
  mirrorCamera.updateMatrixWorld();
  mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
  mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  shaderValues.uMirrorM.value
    .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    .multiply(mirrorCamera.projectionMatrix)
    .multiply(mirrorCamera.matrixWorldInverse);
  pl.setFromNormalAndCoplanarPoint(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, y + clipAt, 0)
  ).applyMatrix4(mirrorCamera.matrixWorldInverse);
  v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
  const p = mirrorCamera.projectionMatrix.elements;
  const q = new THREE.Vector4(
    (Math.sign(v4.x) + p[8]) / p[0],
    (Math.sign(v4.y) + p[9]) / p[5],
    -1,
    (1 + p[10]) / p[14]
  );
  v4.multiplyScalar(2 / v4.dot(q));
  p[2] = v4.x;
  p[6] = v4.y;
  p[10] = v4.z + 1;
  p[14] = v4.w;
  const sv = snowfall.visible;
  const wasVisible = lk.visible;
  lk.visible = false;
  snowfall.visible = false;
  const grassShown = (world.grass || []).map(m => m.visible);
  (world.grass || []).forEach(m => (m.visible = false));
  const au = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(mirrorTarget);
  renderer.clear();
  renderer.render(scene, mirrorCamera);
  renderer.shadowMap.autoUpdate = au;
  lk.visible = wasVisible;
  snowfall.visible = sv;
  (world.grass || []).forEach((m, i) => (m.visible = grassShown[i]));
  if (lakeInView) {
    shaderValues.uMirrorOn.value = 1;
  } else {
    puddle.x = 1;
  }
}

// Draws one pass over the whole screen.
function drawQuad(m, rt) {
  quadMesh.material = m;
  renderer.setRenderTarget(rt);
  renderer.render(quadScene, quadCamera);
}

// DRAWS ONE FRAME: reflections, then the world, then the glow, then the final picture.
function drawFrame() {
  sky.position.copy(camera.position);
  sky.scale.setScalar(world.fly ? 2.4 : 1);
  drawReflection();
  renderer.setRenderTarget(sceneTarget);
  renderer.render(scene, camera);
  brightPass.uniforms.t.value = sceneTarget.texture;
  brightPass.uniforms.p.value.set(1 / sceneTarget.width, 1 / sceneTarget.height);
  drawQuad(brightPass, glowTarget);
  for (const s of [1, 2.3]) {
    blurPass.uniforms.t.value = glowTarget.texture;
    blurPass.uniforms.d.value.set(s / glowTarget.width, 0);
    drawQuad(blurPass, glowTarget2);
    blurPass.uniforms.t.value = glowTarget2.texture;
    blurPass.uniforms.d.value.set(0, s / glowTarget.height);
    drawQuad(blurPass, glowTarget);
  }
  tempVector.copy(shaderValues.uSun.value).multiplyScalar(1000).add(camera.position).project(camera);
  const inF = shaderValues.uSun.value.dot(camera.getWorldDirection(new THREE.Vector3())) > 0.1;
  post.uSunP.value.set(
    tempVector.x * 0.5 + 0.5,
    tempVector.y * 0.5 + 0.5,
    inF
      ? smoothStep(1.9, 0.7, Math.max(Math.abs(tempVector.x), Math.abs(tempVector.y))) *
          (1 - 0.8 * shaderValues.uNight.value)
      : 0
  );
  post.tA.value = sceneTarget.texture;
  post.tB.value = glowTarget.texture;
  post.uT.value = (performance.now() / 1000) % 10;
  drawQuad(finalPass, null);
}
