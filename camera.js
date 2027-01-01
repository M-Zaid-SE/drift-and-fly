// DRAWING THE DRIVERS AND THE CAMERA: turns each ride the right way, adds spray, smoke and ripples, and follows you.
'use strict';

// ---------- drawing the drivers ----------
// Colour of what the wheels throw up on each kind of ground (red, green, blue from 0 to 1).
const SPRAY_COLORS = {
  snow: [0.92, 0.95, 1],
  ice: [0.9, 0.95, 1],
  mud: [0.072, 0.056, 0.043],
  brown: [0.17, 0.145, 0.115], // muddy water
  water: [0.55, 0.5, 0.42],
  tar: [0.62, 0.62, 0.64],
  grass: [0.28, 0.25, 0.14],
  gravel: [0.66, 0.6, 0.5],
  sea: [0.9, 0.96, 1]
};

// Puts the 3D model where the driver is, and adds the effects around it.
function drawDriver(driver, dt) {
  driver.mod.g.position.set(driver.x, driver.y, driver.z);
  const draw = { boat: drawBoat, sub: drawSub, heli: drawHeli, plane: drawPlane }[driver.kind] || drawCar;
  draw(driver, driver.mod, dt);
  // Somebody right in front of the camera would fill the whole screen, so we hide them for that moment.
  if (driver !== player) {
    const size = { boat: 4, sub: 5, heli: 7, plane: 8, f1: 4.4, bike: 2 }[driver.kind] || 3.4;
    driver.mod.g.visible = camera.position.distanceTo(driver.mod.g.position) > size;
  }
}

// BOATS: lift the bow at speed, lean in bends, leave a wake and throw spray to both sides.
function drawBoat(boat, model, dt) {
  const speed = Math.abs(boat.v);
  // model.half is half its length; its width is about a third of that.
  const half = model.half * 0.36;
  const sn = Math.sin(boat.yaw);
  const cs = Math.cos(boat.yaw);
  const plane = smoothStep(4, 22, speed);
  model.g.rotation.set(-boat.pitch, boat.yaw, boat.roll, 'YXZ');
  boat.ln = lerp(
    boat.ln || 0,
    clamp(boat.steer * Math.min(speed, 30) * 0.012, -0.34, 0.34),
    1 - Math.exp(-dt * 5)
  );
  model.body.rotation.z = boat.ln;
  model.body.rotation.x = lerp(
    model.body.rotation.x,
    -0.075 * plane - (boat.nos ? 0.05 : 0),
    1 - Math.exp(-dt * 4)
  );
  // Point 1 on the boat is the stern, point 2 the bow.
  const sternX = boat.x + sn * model.backZ;
  const sternZ = boat.z + cs * model.backZ;
  if (!boat.air) {
    // The wake: push the water from where the stern was to where it is now.
    if (boat.wake && speed > 1 && Math.hypot(sternX - boat.wake[0], sternZ - boat.wake[1]) < 12) {
      const power = clamp(speed / 30, 0.1, 1.2);
      ripples.push(boat.wake[0], boat.wake[1], sternX, sternZ, half * 0.95, 0.3 * power, 0.35 + 0.6 * plane);
      // A wider and thinner strip of foam on both sides. It breaks up into lace.
      // Only for you, because the water can take just a few pushes in every step.
      if (boat === player) {
        ripples.push(boat.wake[0], boat.wake[1], sternX, sternZ, half * 2.5, 0, 0.62 * plane);
      }
    }
    boat.wake = [sternX, sternZ];
  } else {
    boat.wake = null;
  }
  if (boat.wasAir && !boat.air && boat.fell > 3) {
    // Landed after a jump.
    bigSplash(boat.x, boat.z, clamp(boat.fell / 9, 0.4, 1.4));
    if (boat === player) {
      sound.splash(clamp(boat.fell / 10, 0.3, 1));
    }
  }
  boat.wasAir = boat.air;
  boat.fell = -boat.vy;
  const far = Math.hypot(boat.x - camera.position.x, boat.z - camera.position.z);
  if (boat.air || speed < 5 || far > 180) {
    return;
  }
  const color = litColor([1.05, 1.2, 1.42]);
  const mine = boat === player ? 1 : 0.45;
  // Spray from both sides of the bow, more on the outside of a bend.
  let n = speed * 0.022 * mine * dt * 60 * (1 + Math.abs(boat.steer) * 1.2);
  while (n > 0 && Math.random() < n) {
    n--;
    const s = Math.random() < 0.5 + boat.steer * -0.3 ? 1 : -1;
    const along = Math.random() * 1.6 - 0.3;
    const out = (2 + Math.random() * 4) * (0.4 + speed / 34);
    addPuff(
      boat.x + cs * s * half + sn * along,
      boat.y + 0.15,
      boat.z - sn * s * half + cs * along,
      boat.vx * 0.55 + cs * s * out,
      1.2 + Math.random() * 2.6 * (0.5 + speed / 40),
      boat.vz * 0.55 - sn * s * out,
      0.22 + Math.random() * 0.45,
      0.55 + Math.random() * 0.3,
      0.5,
      10,
      color
    );
  }
  // Small bright drops that fly in a fan behind the boat, and a soft mist that hangs over the wake.
  const fan = speed * 0.034 * mine * dt * 60;
  for (let drops = fan; drops > 0 && Math.random() < drops; drops--) {
    const s = Math.random() * 2 - 1;
    const out = s * (3 + Math.random() * 4);
    addPuff(
      sternX + cs * s * half,
      boat.y + 0.1,
      sternZ - sn * s * half,
      boat.vx * (0.25 + Math.random() * 0.35) + cs * out,
      (2 + Math.random() * 4.5) * (0.4 + speed / 45),
      boat.vz * (0.25 + Math.random() * 0.35) - sn * out,
      0.06 + Math.random() * 0.11,
      0.7 + Math.random() * 0.3,
      1,
      11,
      color
    );
  }
  if (speed > 14 && Math.random() < dt * 9 * mine) {
    addPuff(
      sternX - sn * 4,
      boat.y + 0.7,
      sternZ - cs * 4,
      boat.vx * 0.12,
      0.7,
      boat.vz * 0.12,
      3.2,
      1.9,
      0.13,
      0,
      color
    );
  }
  // The white jet behind the engine.
  if (boat.thr && Math.random() < dt * 60 * (boat.nos ? 0.8 : 0.3) * mine) {
    addPuff(
      sternX,
      boat.y + 0.1,
      sternZ,
      boat.vx * 0.3 + (Math.random() - 0.5) * 2,
      2 + Math.random() * (boat.nos ? 7 : 3.5),
      boat.vz * 0.3 + (Math.random() - 0.5) * 2,
      0.7 + Math.random() * 0.8,
      0.7,
      0.45,
      9,
      color
    );
  }
}

// SUBMARINES: lean, spin the propeller, bubbles, and ripples when they touch the surface.
function drawSub(sub, model, dt) {
  const sn = Math.sin(sub.yaw);
  const cs = Math.cos(sub.yaw);
  model.g.rotation.set(-sub.pitch, sub.yaw, 0, 'YXZ');
  model.body.rotation.z = sub.roll;
  model.prop.rotation.z += dt * (3 + sub.v * 0.8);
  model.head.emissiveIntensity = 1.5 + clamp(-sub.y / 12, 0, 1) * 4;
  const backX = sub.x + sn * model.backZ;
  const backZ = sub.z + cs * model.backZ;
  const top = waveHeight(backX, backZ);
  const near = sub.y > top - 2.2;
  if (near && !sub.air && sub.v > 2) {
    if (sub.wake && Math.hypot(backX - sub.wake[0], backZ - sub.wake[1]) < 12) {
      ripples.push(sub.wake[0], sub.wake[1], backX, backZ, 1.3, 0.12, sub.y > top - 1.2 ? 0.7 : 0.15);
    }
    sub.wake = [backX, backZ];
  } else {
    sub.wake = null;
  }
  // Bubbles behind the propeller. Many more when you boost.
  let n = dt * 60 * (sub.nos ? 1.6 : 0.5) * (sub === player ? 1 : 0.6);
  while (sub.y < top - 0.8 && n > 0 && Math.random() < n) {
    n--;
    const size = 0.1 + Math.random() * 0.22;
    addPuff(
      backX + (Math.random() - 0.5) * 0.9,
      sub.y + (Math.random() - 0.5) * 0.9,
      backZ + (Math.random() - 0.5) * 0.9,
      sub.vx * 0.25 + (Math.random() - 0.5) * 1.5,
      1.2 + Math.random() * 1.5,
      sub.vz * 0.25 + (Math.random() - 0.5) * 1.5,
      size * 1.6,
      clamp((top - sub.y) / 2.5, 0.2, 1.4),
      0.85,
      -0.6,
      litColor([0.75, 0.95, 1])
    );
  }
}

// HELICOPTERS: lean, spin both rotors, and blow up water or dust when they fly low.
function drawHeli(heli, model, dt) {
  model.g.rotation.set(-heli.pitch, heli.yaw, 0, 'YXZ');
  model.body.rotation.z = heli.roll;
  model.rotor.rotation.y += dt * 27;
  model.tailRotor.rotation.x += dt * 41;
  const ground = world.ground(heli.x, heli.z);
  const height = heli.y - ground;
  if (height > 24) {
    return;
  }
  const power = 1 - height / 24;
  const overSea = world.at(heli.x, heli.z) < 0;
  if (overSea) {
    // The wind presses rings into the water.
    const angle = Math.random() * TAU;
    const r = 2 + Math.random() * 4;
    ripples.drop(heli.x + Math.cos(angle) * r, heli.z + Math.sin(angle) * r, 1.6, 0.16 * power, 0.35 * power);
  }
  let n = dt * 60 * 1.6 * power;
  while (n > 0 && Math.random() < n) {
    n--;
    const angle = Math.random() * TAU;
    const speed = 8 + Math.random() * 10;
    addPuff(
      heli.x + Math.cos(angle) * 4,
      ground + 0.3,
      heli.z + Math.sin(angle) * 4,
      Math.cos(angle) * speed + heli.vx * 0.3,
      0.6 + Math.random() * 2,
      Math.sin(angle) * speed + heli.vz * 0.3,
      1.6 + Math.random() * 2.2,
      0.9,
      0.28 * power,
      1.5,
      litColor(overSea ? SPRAY_COLORS.sea : SPRAY_COLORS.gravel)
    );
  }
}

// PLANES: lean, spin the propeller, flame, wing trails.
function drawPlane(driver, model, dt) {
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
    ripples.drop(driver.x - sy * 4, driver.z - cy * 4, 2.4, 0.2 * (1 - driver.y / 15), 0.5);
  }
}

// CARS, MOTORCYCLES AND F1 CARS: tilt with the ground, and lean a little in bends.
function drawCar(driver, model, dt) {
  model.g.rotation.set(-driver.pitch, driver.yaw, driver.roll, 'YXZ');
  const speed = Math.abs(driver.v);
  const lean = clamp((driver.slip || 0) * 0.012 + driver.steer * Math.min(speed, 30) * 0.0016, -0.09, 0.09);
  const bike = driver.kind === 'bike';
  // Cars lean out of the bend. A motorcycle leans far into it, up to about 50 degrees.
  const bikeLean = bike ? clamp(-driver.steer * Math.min(speed, 32) * 0.03, -0.88, 0.88) : 0;
  driver.ln = lerp(driver.ln || 0, bike ? bikeLean : lean, 1 - Math.exp(-dt * (bike ? 6 : 8)));
  driver.land = Math.max(0, (driver.land || 0) - dt);
  model.body.rotation.z = -driver.ln * (model.travel ? 1.7 : 1);
  // Nose down when braking, nose up on the gas. A motorcycle with boost rides on its back wheel.
  const soft = model.travel ? 2.4 : 1;
  const dive = (driver.brake ? 0.022 : driver.thr ? -0.016 : 0) * soft;
  const wheelie = bike && driver.nos && speed < 62 && !driver.air ? -0.34 : 0;
  model.body.rotation.x = lerp(model.body.rotation.x, dive + wheelie, 0.1);
  model.body.position.y =
    (model.lift || 0) -
    Math.sin(driver.land * 15) * 0.07 +
    (speed > 4 ? Math.sin(driver.spin * 1.7) * 0.007 : 0) -
    // Keep the back wheel on the ground during a wheelie.
    (wheelie ? Math.sin(model.body.rotation.x) * 0.62 : 0);
  // Boost flames.
  if (driver.nos) {
    const sn = Math.sin(driver.yaw);
    const cs = Math.cos(driver.yaw);
    const back = model.backZ ? -model.backZ : 2.3;
    for (const s of bike || driver.kind === 'f1' ? [-0.12, 0.12] : [-0.5, 0.5]) {
      addPuff(
        driver.x - sn * back + cs * s,
        driver.y + 0.4 + (model.lift || 0),
        driver.z - cs * back - sn * s,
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
    w.w.rotation.x = (driver.spin * 0.35) / (model.wheelSize || 0.35);
    if (w.front ?? i < 2) {
      w.st.rotation.y = -driver.steer * (bike ? 0.16 : 0.42);
    }
  });
  model.tail.emissiveIntensity = driver.brake ? 5 : shaderValues.uNight.value ? 1.8 : 0.9;
  model.head.emissiveIntensity = 0.5 + 5 * Vehicles.beamMat.uniforms.uHead.value;
  if (model.blob) {
    model.blob.visible = !driver.air;
  }
  const cameraDistance = Math.hypot(driver.x - camera.position.x, driver.z - camera.position.z);
  moveSprings(driver, model, dt, cameraDistance);
  const surface = driver.sf;
  getDirty(driver, model, surface, speed, dt);
  if (!surface || driver.air) {
    driver.wl = null;
    return;
  }
  const sn = Math.sin(driver.yaw);
  const cs = Math.cos(driver.yaw);
  // Tyre marks.
  if (surface.print > 0.05 && cameraDistance < 44) {
    const W4 = model.wheels.map((w, i) => {
      // Where this wheel is. Bikes and F1 cars have their own list; the cars all have the same places.
      const [a, b] = model.track ? model.track[i] : [i % 2 ? -0.78 : 0.78, i < 2 ? 1.28 : -1.25];
      return [driver.x + cs * a + sn * b, driver.z - sn * a + cs * b];
    });
    if (driver.wl) {
      W4.forEach((p, i) =>
        stampTyre(
          driver.wl[i][0],
          driver.wl[i][1],
          p[0],
          p[1],
          (bike ? 0.2 : 0.26) + Math.min(0.12, Math.abs(driver.slip || 0) * 0.015),
          surface.print * 0.9
        )
      );
    }
    driver.wl = W4;
  } else {
    driver.wl = null;
  }
  // Cars in water make waves and foam.
  if (surface.kind === 'water') {
    if (driver.wake && speed > 2 && Math.hypot(driver.x - driver.wake[0], driver.z - driver.wake[1]) < 10) {
      ripples.push(driver.wake[0], driver.wake[1], driver.x, driver.z, 1.2, 0.05 + speed * 0.004, 0.55);
    }
    driver.wake = [driver.x, driver.z];
  } else {
    driver.wake = null;
  }
  if (!bike) {
    splashPuddle(driver, surface, speed, cameraDistance, dt);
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
      const s = (Math.random() < 0.5 ? 1 : -1) * (bike ? 0.08 : 0.78);
      const b = bike ? -0.9 : -1.45;
      const px = driver.x + cs * s + sn * b;
      const pz = driver.z - sn * s + cs * b;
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
        litColor(SPRAY_COLORS[surface.kind === 'water' && world.theme === 'mud' ? 'brown' : surface.kind])
      );
      // Lumps of mud that fly off the tyres.
      if (surface.kind === 'mud' && Math.random() < 0.8) {
        throwClod(
          px,
          driver.y + 0.2,
          pz,
          driver.vx * 0.45 + (Math.random() - 0.5) * 4,
          2.5 + Math.random() * 5,
          driver.vz * 0.45 + (Math.random() - 0.5) * 4,
          0.035 + Math.random() * Math.random() * 0.13
        );
      }
    }
  }
}

// SPRINGS: each wheel follows the ground under it, so you see the wheels work on a bumpy road.
function moveSprings(driver, model, dt, cameraDistance) {
  if (driver.kind !== 'car' || world.paved || cameraDistance > 70) {
    return;
  }
  const travel = model.travel || 0.07;
  const sn = Math.sin(driver.yaw);
  const cs = Math.cos(driver.yaw);
  for (const wheel of model.wheels) {
    const a = wheel.st.position.x;
    const b = wheel.st.position.z;
    wheel.rest = wheel.rest ?? wheel.st.position.y;
    // In the air the wheels hang down.
    let move = -travel;
    if (!driver.air) {
      const carHeight = driver.y + Math.sin(driver.pitch) * b + Math.sin(driver.roll) * a;
      move = clamp(
        world.ground(driver.x + cs * a + sn * b, driver.z - sn * a + cs * b) - carHeight,
        -travel,
        travel
      );
    }
    wheel.move = lerp(wheel.move || 0, move, 1 - Math.exp(-dt * 18));
    wheel.st.position.y = wheel.rest + wheel.move;
  }
}

// Mud sticks to the car while you drive, and the river washes some of it off.
function getDirty(driver, model, surface, speed, dt) {
  if (!model.paint || !surface || driver.air) {
    return;
  }
  const paint = model.paint.userData;
  if (world.theme === 'snow') {
    // Powder snow sticks to the sides, and slowly covers the roof and the bonnet.
    driver.dirt = Math.min(1.35, driver.dirt + speed * 0.0006 * dt);
    paint.uDirt.value = driver.dirt;
    paint.uSnow.value = clamp((driver.dirt - 0.45) * 1.3, 0, 1);
    return;
  }
  if (world.theme !== 'mud') {
    return;
  }
  const washing = surface.kind === 'water' && world.onLake(driver.x, driver.z);
  driver.dirt = clamp(
    driver.dirt + (washing ? -0.35 : speed * 0.0011 * (surface.deep ? 1.7 : 1)) * dt,
    0.3,
    1.6
  );
  paint.uDirt.value = driver.dirt;
}

// Driving through a puddle throws a sheet of water out to both sides.
function splashPuddle(driver, surface, speed, cameraDistance, dt) {
  if (surface.kind !== 'water' || speed < 7 || cameraDistance > 70) {
    return;
  }
  const sn = Math.sin(driver.yaw);
  const cs = Math.cos(driver.yaw);
  const color = litColor(SPRAY_COLORS[world.theme === 'mud' ? 'brown' : 'water']);
  const power = Math.min(1, speed / 28);
  for (let n = dt * 60 * (driver === player ? 2.4 : 1); n > 0 && Math.random() < n; n--) {
    const s = Math.random() < 0.5 ? 1 : -1;
    const out = (3 + Math.random() * 5) * power * s;
    addPuff(
      driver.x + cs * s * 0.95 + sn * 1.3,
      driver.y + 0.15,
      driver.z - sn * s * 0.95 + cs * 1.3,
      driver.vx * 0.5 + cs * out,
      (2 + Math.random() * 4.5) * power,
      driver.vz * 0.5 - sn * out,
      0.35 + Math.random() * 0.6,
      0.65,
      0.55,
      12,
      color
    );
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
// How the camera follows each kind of ride, in metres. Each pair is for camera 0 (close) and camera 1 (far).
// back = behind, up = above, fast = the speed that feels like full speed, menu = distance on the start screen.
const CAMERAS = {
  car: { back: [5.3, 8.2], up: [1.95, 3.1], fast: 55, menu: 7.6 },
  bike: { back: [4.3, 6.9], up: [1.75, 2.7], fast: 55, menu: 5.6 },
  f1: { back: [5.7, 8.8], up: [1.75, 3], fast: 72, menu: 8.6 },
  boat: { back: [7.8, 11.5], up: [2.9, 4.4], fast: 42, menu: 10 },
  sub: { back: [9.5, 15, 0.4], up: [2.2, 3.6, 0.9], fast: 34, menu: 11 },
  heli: { back: [14, 23, 1.6], up: [4.4, 7, 0.2], fast: 84, menu: 17 },
  plane: { back: [14.5, 24, 1.5], up: [3.4, 6, 1.4], fast: 120, menu: 19 }
};

// Moves the camera.
function moveCamera(dt) {
  const driver = player;
  if (!driver) {
    return;
  }
  const fly = driver.free;
  const view = CAMERAS[driver.kind];
  const portrait = screenW < screenH;
  let fieldOfView = portrait ? 74 : 60;
  // Start screen: circle slowly around the vehicle.
  if (race.state === 'menu' || race.state === 'lobby') {
    orbit.a += dt * (lessMotion ? 0 : 0.1);
    const big = driver.mod.lift ? 1.25 : 1;
    const orbitRadius = view.menu * (portrait ? (fly ? 1.5 : 1.34) : 1) * big;
    const inAir = world.fly;
    const orbitAngle = orbit.a + driver.yaw;
    camPos.set(
      driver.x + Math.sin(orbitAngle) * orbitRadius,
      driver.y + (inAir ? 4 : world.water ? 2.6 : 1.7),
      driver.z + Math.cos(orbitAngle) * orbitRadius
    );
    if (!inAir) {
      camPos.y = Math.max(camPos.y, world.ground(camPos.x, camPos.z) + 0.6);
    }
    camera.position.copy(camPos);
    camera.up.set(0, 1, 0);
    camTarget.set(driver.x, driver.y + (inAir ? 0 : 0.7), driver.z);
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
  const speedRatio = speed / view.fast;
  // Wider view at high speed, so it feels faster.
  fieldOfView += Math.min(1.3, speedRatio) * (fly ? 10 : driver.kind === 'f1' ? 19 : 15);
  if (fly) {
    const distance = (view.back[camMode] + speedRatio * 2) * (camMode === 2 ? -0.6 : 1);
    const height = view.up[camMode];
    // A helicopter flies nose down, so its camera stays level instead.
    const tilt = driver.kind === 'heli' ? clamp(driver.vy / 90, -0.3, 0.3) : driver.pitch * 0.85;
    const cosPitch = Math.cos(tilt);
    const sinPitch = Math.sin(tilt);
    camPos.set(
      driver.x - sinYaw * distance * cosPitch,
      driver.y + height - sinPitch * distance,
      driver.z - cosYaw * distance * cosPitch
    );
    if (world.water) {
      // Stay above the sea floor, and clearly under or clearly over the surface, never half in.
      const surface = waveHeight(camPos.x, camPos.z);
      const deep = driver.y < waveHeight(driver.x, driver.z) - 2.4;
      camPos.y = deep ? Math.min(camPos.y, surface - 0.7) : Math.max(camPos.y, surface + 1.3);
      camPos.y = Math.max(camPos.y, world.at(camPos.x, camPos.z) + 0.8);
    } else {
      camPos.y = Math.max(camPos.y, world.ground(camPos.x, camPos.z) + 1.5);
    }
    camTarget.set(
      driver.x + sinYaw * 30 * cosPitch,
      driver.y + sinPitch * 30 + 1.5,
      driver.z + cosYaw * 30 * cosPitch
    );
    const follow = camMode === 2 ? 0.9 : driver.kind === 'plane' ? 0.34 : 0.14;
    camRoll += (driver.roll * follow - camRoll) * (1 - Math.exp(-dt * 5));
  } else if (camMode === 2) {
    camPos.set(driver.x + Math.sin(driver.yaw) * 0.5, driver.y + 1.5, driver.z + Math.cos(driver.yaw) * 0.5);
    camTarget.set(
      driver.x + Math.sin(driver.yaw) * 20,
      driver.y + 1.0 + Math.sin(driver.pitch) * 20,
      driver.z + Math.cos(driver.yaw) * 20
    );
    camRoll = -driver.roll * 0.5;
  } else {
    const distance = view.back[camMode] + speedRatio * 1.1;
    const height = view.up[camMode];
    camPos.set(driver.x - sinYaw * distance, driver.y + height, driver.z - cosYaw * distance);
    camPos.y = Math.max(camPos.y, world.ground(camPos.x, camPos.z) + 0.9);
    camTarget.set(driver.x + sinYaw * 7, driver.y + 0.85 + Math.sin(driver.pitch) * 3, driver.z + cosYaw * 7);
    // On a motorcycle the view leans a little with you.
    const lean = driver.kind === 'bike' && !lessMotion ? (driver.ln || 0) * -0.16 : 0;
    camRoll += (lean - camRoll) * (1 - Math.exp(-dt * 6));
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
      (fly || driver.kind === 'boat'
        ? 0
        : Math.min(1, speedRatio) * 0.008 * (driver.sf && driver.sf.drag > 0.2 ? 5 : 1));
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
    effects.blur.value * smoothStep(view.fast * 0.3, view.fast * 1.1, speed) * (fly ? 0.085 : 0.105);
}
