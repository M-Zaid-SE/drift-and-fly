// DRAWING THE DRIVERS AND THE CAMERA: turns each car or plane the right way, adds spray and smoke, and follows you.
'use strict';

// ---------- drawing the drivers ----------
// Colour of what the wheels throw up on each kind of ground (red, green, blue from 0 to 1).
const SPRAY_COLORS = {
  snow: [0.92, 0.95, 1],
  ice: [0.9, 0.95, 1],
  mud: [0.2, 0.13, 0.08],
  water: [0.55, 0.5, 0.42],
  tar: [0.62, 0.62, 0.64]
};

// Puts the 3D model where the driver is, and adds the effects around it.
function drawDriver(driver, dt) {
  const model = driver.mod;
  model.g.position.set(driver.x, driver.y, driver.z);
  // PLANES: lean, spin the propeller, flame, wing trails.
  if (world.fly) {
    model.g.rotation.set(-driver.pitch, driver.yaw, 0, 'YXZ');
    model.body.rotation.z = driver.roll;
    if (model.prop) {
      model.prop.rotation.z += dt * 38;
    }
    if (model.glow) {
      model.glow.scale.set(1, 1, 0.55 + driver.thr * 0.9 + Math.random() * 0.15);
    }
    const c = Math.cos(driver.roll);
    const s = Math.sin(driver.roll);
    const cy = Math.cos(driver.yaw);
    const sy = Math.sin(driver.yaw);
    driver.tr.forEach((t, i) => {
      const lx = (i ? -1 : 1) * model.tips * c - model.tipY * s;
      const ly = (i ? -1 : 1) * model.tips * s + model.tipY * c;
      const lz = model.tipZ;
      t.add(
        driver.x + lx * cy + lz * sy,
        driver.y + ly + lz * Math.sin(driver.pitch),
        driver.z - lx * sy + lz * cy,
        clamp(0.25 + Math.abs(driver.roll) * 0.8 + driver.thr * 0.35, 0, 1),
        dt
      );
    });
    // Spray from the sea when you fly lower than 15 metres.
    if (driver.y < 15 && world.at(driver.x, driver.z) < 0) {
      for (let i = 0; i < 2; i++) {
        addPuff(
          driver.x + (Math.random() - 0.5) * 6 - sy * 6,
          0.4,
          driver.z + (Math.random() - 0.5) * 6 - cy * 6,
          driver.vx * 0.15 + (Math.random() - 0.5) * 10,
          5 + Math.random() * 7,
          driver.vz * 0.15 + (Math.random() - 0.5) * 10,
          4.5,
          0.8,
          (1 - driver.y / 15) * 0.6,
          9,
          litColor([0.85, 0.92, 1])
        );
      }
    }
    return;
  }
  // CARS: tilt with the ground, and lean a little in bends.
  model.g.rotation.set(-driver.pitch, driver.yaw, driver.roll, 'YXZ');
  const speed = Math.abs(driver.v);
  const lean = clamp((driver.slip || 0) * 0.012 + driver.steer * Math.min(speed, 30) * 0.0016, -0.09, 0.09);
  driver.ln = lerp(driver.ln || 0, lean, 1 - Math.exp(-dt * 8));
  driver.land = Math.max(0, (driver.land || 0) - dt);
  model.body.rotation.z = -driver.ln;
  model.body.rotation.x = lerp(model.body.rotation.x, driver.brake ? 0.022 : driver.thr ? -0.016 : 0, 0.1);
  model.body.position.y =
    (model.lift || 0) -
    Math.sin(driver.land * 15) * 0.07 +
    (speed > 4 ? Math.sin(driver.spin * 1.7) * 0.007 : 0);
  // Boost flames.
  if (driver.nos) {
    const sn = Math.sin(driver.yaw);
    const cs = Math.cos(driver.yaw);
    for (const s of [-0.5, 0.5]) {
      addPuff(
        driver.x - sn * 2.3 + cs * s,
        driver.y + 0.4 + (model.lift || 0),
        driver.z - cs * 2.3 - sn * s,
        driver.vx * 0.72 + (Math.random() - 0.5) * 2,
        0.5 + Math.random(),
        driver.vz * 0.72 + (Math.random() - 0.5) * 2,
        0.36,
        0.16,
        0.6,
        0,
        Math.random() < 0.7 ? [1.9, 0.62, 0.12] : [0.45, 0.8, 1.7]
      );
    }
  }
  // Spin the wheels, and turn the front ones.
  model.wheels.forEach((w, i) => {
    w.w.rotation.x = driver.spin;
    if (i < 2) {
      w.st.rotation.y = -driver.steer * 0.42;
    }
  });
  model.tail.emissiveIntensity = driver.brake ? 5 : shaderValues.uNight.value ? 1.8 : 0.9;
  model.head.emissiveIntensity = 0.5 + 5 * Vehicles.beamMat.uniforms.uHead.value;
  model.blob.visible = !driver.air;
  const cameraDistance = Math.hypot(driver.x - camera.position.x, driver.z - camera.position.z);
  const surface = driver.sf;
  if (!surface || driver.air) {
    driver.wl = null;
    return;
  }
  const sn = Math.sin(driver.yaw);
  const cs = Math.cos(driver.yaw);
  // Tyre marks.
  if (surface.print > 0.05 && cameraDistance < 44) {
    const W4 = model.wheels.map((w, i) => {
      const a = i % 2 ? -0.78 : 0.78;
      const b = i < 2 ? 1.28 : -1.25;
      return [driver.x + cs * a + sn * b, driver.z - sn * a + cs * b];
    });
    if (driver.wl) {
      W4.forEach((p, i) =>
        stampTyre(
          driver.wl[i][0],
          driver.wl[i][1],
          p[0],
          p[1],
          0.26 + Math.min(0.12, Math.abs(driver.slip || 0) * 0.015),
          surface.print * 0.9
        )
      );
    }
    driver.wl = W4;
  } else {
    driver.wl = null;
  }
  // Snow, mud, water or smoke from the back wheels. More when you slide.
  const slide = Math.abs(driver.slip || 0);
  const amount =
    surface.kind === 'tar'
      ? Math.max(0, slide - 4) * 0.12
      : surface.kind === 'ice'
        ? 0.25 + slide * 0.05
        : 0.5 + slide * 0.16;
  if (cameraDistance < 120 && speed + slide > 5) {
    let n = (speed * 0.035 + slide * 0.1) * amount * dt * 60 * (driver === player ? 1 : 0.5);
    while (n > 0 && Math.random() < n) {
      n--;
      const s = Math.random() < 0.5 ? 1 : -1;
      const b = -1.45;
      const px = driver.x + cs * 0.78 * s + sn * b;
      const pz = driver.z - sn * 0.78 * s + cs * b;
      const heavy = surface.kind === 'mud' || surface.kind === 'water';
      addPuff(
        px,
        driver.y + 0.15,
        pz,
        driver.vx * 0.42 + (Math.random() - 0.5) * 3,
        1 + Math.random() * (heavy ? 4.5 : 2.6) + slide * 0.12,
        driver.vz * 0.42 + (Math.random() - 0.5) * 3,
        heavy ? 0.55 + Math.random() * 0.6 : 1.1 + Math.random() * 1.5,
        heavy ? 0.6 : 0.9 + Math.random() * 0.5,
        heavy ? 0.75 : 0.34,
        heavy ? 11 : 1.6,
        litColor(SPRAY_COLORS[surface.kind])
      );
    }
  }
}

const litResult = [1, 1, 1];

// Makes a colour fit the time of day, so snow is not bright white at night.
const litColor = c => {
  const n = shaderValues.uNight.value;
  const s = shaderValues.uSunCol.value;
  const h = shaderValues.uHor.value;
  litResult[0] = c[0] * (s.r * 0.5 + h.x * 0.55 + n * 0.05);
  litResult[1] = c[1] * (s.g * 0.5 + h.y * 0.55 + n * 0.05);
  litResult[2] = c[2] * (s.b * 0.5 + h.z * 0.55 + n * 0.06);
  return litResult;
};

// ---------- camera ----------
let menuShift = 0.2;
// Which camera: 0 close, 1 far, 2 from the driver. C changes it.
let camMode = 0;
let camSnap = true;
let camYaw = 0;
let camRoll = 0;
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const orbit = { a: 0.75 };

// Moves the camera.
function moveCamera(dt) {
  const driver = player;
  if (!driver) {
    return;
  }
  const fly = world.fly;
  const portrait = screenW < screenH;
  let fieldOfView = portrait ? 74 : 60;
  // Start screen: circle slowly around the vehicle.
  if (race.state === 'menu' || race.state === 'lobby') {
    orbit.a += dt * (lessMotion ? 0 : 0.1);
    const big = driver.mod.lift ? 1.25 : 1;
    const orbitRadius = fly ? (portrait ? 29 : 19) : (portrait ? 10.2 : 7.6) * big;
    const orbitAngle = orbit.a + driver.yaw;
    camPos.set(
      driver.x + Math.sin(orbitAngle) * orbitRadius,
      driver.y + (fly ? 4 : 1.7),
      driver.z + Math.cos(orbitAngle) * orbitRadius
    );
    if (!fly) {
      camPos.y = Math.max(camPos.y, world.ground(camPos.x, camPos.z) + 0.6);
    }
    camera.position.copy(camPos);
    camera.up.set(0, 1, 0);
    camTarget.set(driver.x, driver.y + (fly ? 0 : 0.7), driver.z);
    camera.lookAt(camTarget);
    camera.fov = portrait ? 62 : 44;
    if (!portrait) {
      camera.setViewOffset(screenW, screenH, -screenW * 0.15, 0, screenW, screenH);
    } else {
      camera.setViewOffset(screenW, screenH, 0, screenH * menuShift, screenW, screenH);
    }
    camera.updateProjectionMatrix();
    camSnap = true;
    return;
  }
  camera.clearViewOffset();
  const speed = Math.hypot(driver.vx, driver.vz);
  // In a race: follow behind. In a drift, look a bit towards where the car is really going.
  let targetYaw = driver.yaw;
  if (!fly && speed > 6 && driver.v > 0) {
    targetYaw = driver.yaw + clamp(wrap(Math.atan2(driver.vx, driver.vz) - driver.yaw), -0.7, 0.7) * 0.5;
  }
  if (camSnap) {
    camYaw = targetYaw;
  }
  camYaw = wrap(camYaw + wrap(targetYaw - camYaw) * (1 - Math.exp(-dt * (fly ? 5 : 7.5))));
  const sinYaw = Math.sin(camYaw);
  const cosYaw = Math.cos(camYaw);
  const speedRatio = speed / (fly ? 120 : 55);
  // Wider view at high speed, so it feels faster.
  fieldOfView += Math.min(1.3, speedRatio) * (fly ? 10 : 15);
  if (fly) {
    // How far behind and above a plane, for cameras 0, 1 and 2.
    const distance = [14.5, 24, 1.5][camMode] + speedRatio * 2;
    const height = [3.4, 6, 1.4][camMode];
    const cosPitch = Math.cos(driver.pitch * 0.85);
    const sinPitch = Math.sin(driver.pitch * 0.85);
    camPos.set(
      driver.x - sinYaw * distance * cosPitch,
      driver.y + height - sinPitch * distance,
      driver.z - cosYaw * distance * cosPitch
    );
    camPos.y = Math.max(camPos.y, world.ground(camPos.x, camPos.z) + 1.5);
    camTarget.set(
      driver.x + sinYaw * 30 * cosPitch,
      driver.y + sinPitch * 30 + 1.5,
      driver.z + cosYaw * 30 * cosPitch
    );
    camRoll += (driver.roll * (camMode === 2 ? 0.9 : 0.34) - camRoll) * (1 - Math.exp(-dt * 5));
  } else if (camMode === 2) {
    camPos.set(driver.x + Math.sin(driver.yaw) * 0.5, driver.y + 1.5, driver.z + Math.cos(driver.yaw) * 0.5);
    camTarget.set(
      driver.x + Math.sin(driver.yaw) * 20,
      driver.y + 1.0 + Math.sin(driver.pitch) * 20,
      driver.z + Math.cos(driver.yaw) * 20
    );
    camRoll = -driver.roll * 0.5;
  } else {
    // How far behind and above a car, for cameras 0 and 1.
    const distance = [5.3, 8.2][camMode] + speedRatio * 1.1;
    const height = [1.95, 3.1][camMode];
    camPos.set(driver.x - sinYaw * distance, driver.y + height, driver.z - cosYaw * distance);
    camPos.y = Math.max(camPos.y, world.ground(camPos.x, camPos.z) + 0.9);
    camTarget.set(driver.x + sinYaw * 7, driver.y + 0.85 + Math.sin(driver.pitch) * 3, driver.z + cosYaw * 7);
    camRoll = 0;
  }
  const ease = camSnap ? 1 : 1 - Math.exp(-dt * 22);
  moveCamera.y =
    camSnap || !isNumber(moveCamera.y)
      ? camPos.y
      : moveCamera.y + (camPos.y - moveCamera.y) * (fly ? ease : 1 - Math.exp(-dt * 10));
  camPos.y = camMode === 2 && !fly ? camPos.y : moveCamera.y;
  camSnap = false;
  // CRASH SHAKE: dies out in about half a second. 0.35 is how strong it is.
  driver.shake = Math.max(0, driver.shake - dt * 1.8);
  const shakeAmount = lessMotion
    ? 0
    : driver.shake * 0.35 +
      (fly ? 0 : Math.min(1, speedRatio) * 0.008 * (driver.sf && driver.sf.drag > 0.2 ? 5 : 1));
  camPos.x += (Math.random() - 0.5) * shakeAmount;
  camPos.y += (Math.random() - 0.5) * shakeAmount;
  camera.position.copy(camPos);
  camera.up.set(
    Math.cos(camYaw) * -Math.sin(camRoll) * 1,
    Math.cos(camRoll),
    Math.sin(camYaw) * Math.sin(camRoll)
  );
  camera.lookAt(camTarget);
  camera.fov = fieldOfView;
  camera.updateProjectionMatrix();
  driver.mod.g.visible = camMode !== 2;
  // Motion blur at high speed.
  post.uBlur.value =
    effects.blur.value * smoothStep(fly ? 50 : 14, fly ? 150 : 55, speed) * (fly ? 0.085 : 0.105);
}
