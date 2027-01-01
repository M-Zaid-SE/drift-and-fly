// HOW SUBMARINES AND HELICOPTERS MOVE. Cars, motorcycles, boats and planes are in physics.js.
// Both are called many times per second with dt = seconds since the last step.
'use strict';

// Turns speed and direction into movement along the map (vx, vz) and up or down (vy).
function moveAlongNose(ride, dt) {
  const flatSpeed = Math.cos(ride.pitch) * ride.v;
  ride.vx = Math.sin(ride.yaw) * flatSpeed;
  ride.vz = Math.cos(ride.yaw) * flatSpeed;
  ride.vy = Math.sin(ride.pitch) * ride.v;
  ride.x += ride.vx * dt;
  ride.y += ride.vy * dt;
  ride.z += ride.vz * dt;
}

// ---------- submarine ----------
// 1 steer and dive, 2 speed, 3 jump out of the water, 4 float at the surface, 5 sea floor and rocks.
function moveSub(sub, input, dt) {
  const model = sub.model;
  const surface = waveHeight(sub.x, sub.z);
  const climb = settings.inv && sub === player ? -input.up : input.up;
  // 3. IN THE AIR: come up fast enough and you jump out of the water like a dolphin. Then gravity takes over.
  if (sub.air) {
    sub.vy -= 15 * dt;
    sub.x += sub.vx * dt;
    sub.y += sub.vy * dt;
    sub.z += sub.vz * dt;
    sub.pitch += (Math.atan2(sub.vy, sub.v) - sub.pitch) * (1 - Math.exp(-dt * 5));
    if (sub.y < surface - 0.4) {
      sub.air = false;
      sub.shake = Math.max(sub.shake, 0.3);
      bigSplash(sub.x, sub.z, 1.6);
      if (sub === player) {
        sound.splash(1);
      }
    }
    updateProgress(sub);
    return;
  }
  // 1. STEER AND DIVE. It turns more slowly than a plane, because water is heavy.
  sub.steer += (input.st - sub.steer) * (1 - Math.exp(-dt * 6));
  sub.yr += (sub.steer * model.turn * (input.br ? 1.25 : 1) - sub.yr) * (1 - Math.exp(-dt * 4.5));
  sub.yaw = wrap(sub.yaw - sub.yr * dt);
  sub.roll += (sub.steer * 0.5 - sub.roll) * (1 - Math.exp(-dt * 4));
  sub.vp += ((climb * 0.85 - sub.pitch) * 2.4 - sub.vp) * (1 - Math.exp(-dt * 6));
  sub.pitch += sub.vp * dt;
  // 2. SPEED.
  const targetSpeed = model.v * (sub.nos ? model.boost : input.br ? 0.45 : 1);
  sub.v += (targetSpeed - sub.v) * (1 - Math.exp(-dt * (sub.nos ? 1.8 : 1)));
  sub.thr = sub.nos ? 1 : 0.5;
  moveAlongNose(sub, dt);
  const floatHeight = surface - 0.55;
  if (sub.y > floatHeight) {
    if (sub.vy > 9) {
      // Out of the water!
      sub.air = true;
      sub.vy *= 1.15;
      bigSplash(sub.x, sub.z, 1.3);
      if (sub === player) {
        sound.splash(0.7);
      }
    } else {
      // 4. FLOAT: stay at the surface and follow the waves.
      sub.y += (floatHeight - sub.y) * (1 - Math.exp(-dt * 8));
      sub.pitch += (Math.min(0, sub.pitch) - sub.pitch) * (1 - Math.exp(-dt * 5));
    }
  }
  updateProgress(sub);
  checkRings(sub, SUB_RING + 1.4, 2.4);
  // 5. THE SEA FLOOR AND ROCKS. A submarine is strong: it bounces and loses speed.
  const floor = world.at(sub.x, sub.z) + 1.5;
  if (sub.y < floor) {
    if (sub.vy < -4 && sub === player) {
      sound.hit(-sub.vy * 1.5);
      sub.shake = Math.max(sub.shake, 0.4);
    }
    sub.y = floor;
    sub.pitch = Math.max(sub.pitch, 0.12);
    sub.vp = Math.max(0, sub.vp);
    sub.v *= 1 - dt * 1.2;
    if (floor > -1) {
      // Stranded on a beach.
      putBackOnCourse(sub);
    }
  }
  const hit = world.hits(sub.x, sub.z, 1.3, sub.y);
  if (hit) {
    sub.x += hit[0] * hit[2];
    sub.z += hit[1] * hit[2];
    const into = -(sub.vx * hit[0] + sub.vz * hit[1]);
    if (into > 4) {
      sub.v *= 0.6;
      sub.shake = Math.max(sub.shake, Math.min(0.7, into / 25));
      if (sub === player) {
        sound.hit(into);
      }
    }
  }
  if (Math.max(Math.abs(sub.x), Math.abs(sub.z)) > world.edge) {
    putBackOnCourse(sub);
  }
}

// ---------- helicopter ----------
// A helicopter keeps its own speed in every direction, so it can hover, slide sideways and go straight up.
// 1 turn, 2 speed, 3 up and down, 4 lean, 5 landing and crashing.
function moveHeli(heli, input, dt) {
  const model = heli.model;
  const climb = settings.inv && heli === player ? -input.up : input.up;
  // 1. TURN. Quicker when it is slow.
  heli.steer += (input.st - heli.steer) * (1 - Math.exp(-dt * 7));
  const slow = 1 - clamp(heli.v / model.v, 0, 1);
  heli.yr += (heli.steer * model.turn * (1 + slow * 0.9) - heli.yr) * (1 - Math.exp(-dt * 5));
  heli.yaw = wrap(heli.yaw - heli.yr * dt);
  // 2. SPEED. It flies forward by itself. Hold Hover to stop in the air.
  const targetSpeed = model.v * (heli.nos ? model.boost : input.br ? 0 : 1);
  heli.v += (targetSpeed - heli.v) * (1 - Math.exp(-dt * (input.br ? 1.5 : heli.nos ? 1.4 : 0.8)));
  // The real direction follows the nose a little late, so it slides through bends.
  const follow = 1 - Math.exp(-dt * 2.6);
  heli.vx += (Math.sin(heli.yaw) * heli.v - heli.vx) * follow;
  heli.vz += (Math.cos(heli.yaw) * heli.v - heli.vz) * follow;
  // 3. UP AND DOWN, straight, even when it stands still.
  heli.vy += (climb * model.climb - heli.vy) * (1 - Math.exp(-dt * 3.2));
  heli.x += heli.vx * dt;
  heli.y = Math.min(620, heli.y + heli.vy * dt);
  heli.z += heli.vz * dt;
  // 4. LEAN: nose down when it goes fast, sideways in bends.
  heli.pitch += (-0.3 * (heli.v / model.v) + climb * 0.12 - heli.pitch) * (1 - Math.exp(-dt * 3));
  heli.roll += (heli.steer * 0.5 * (0.35 + heli.v / model.v) - heli.roll) * (1 - Math.exp(-dt * 5));
  heli.thr = heli.nos ? 1 : 0.5;
  updateProgress(heli);
  checkRings(heli);
  // 5. LANDING: come down slowly and you stand on the ground. Too fast and you crash.
  const ground = world.ground(heli.x, heli.z) + 1.55;
  const speed = Math.hypot(heli.vx, heli.vz);
  const tower = world.hits(heli.x, heli.z, 3, heli.y);
  if (heli.y < ground && !tower && speed < 16 && heli.vy > -13 && world.at(heli.x, heli.z) > 0.5) {
    heli.y = ground;
    heli.vy = Math.max(0, heli.vy);
    heli.v *= 1 - dt * 3;
    heli.pitch *= 1 - dt * 6;
    heli.roll *= 1 - dt * 6;
  } else if (heli.y < ground - 0.3 || tower) {
    crashAircraft(heli);
  }
  if (Math.max(Math.abs(heli.x), Math.abs(heli.z)) > world.edge) {
    putBackOnCourse(heli);
  }
}

// Moves any ride of yours or a rival's that is steered by input.
const MOVERS = {
  car: moveCar,
  bike: moveCar,
  f1: moveCar,
  boat: moveCar,
  sub: moveSub,
  plane: movePlane,
  heli: moveHeli
};
const moveRide = (ride, input, dt) => MOVERS[ride.kind](ride, input, dt);
// Moves a computer driver.
const moveRival = (ride, dt) => (ride.free ? flyRivalPlane(ride, dt) : driveRivalCar(ride, dt));

// A big splash: a white column of water, foam and a ring of waves. size 1 = a submarine.
function bigSplash(x, z, size) {
  const color = litColor([0.9, 0.96, 1]).slice();
  for (let i = 0; i < 34 * size; i++) {
    const angle = Math.random() * TAU;
    const out = Math.random() * 5 * size;
    addPuff(
      x + Math.cos(angle) * size,
      waveHeight(x, z) + 0.2,
      z + Math.sin(angle) * size,
      Math.cos(angle) * out,
      4 + Math.random() * 9 * size,
      Math.sin(angle) * out,
      0.5 + Math.random() * 0.9 * size,
      0.8 + Math.random() * 0.5,
      0.6,
      13,
      color
    );
  }
  ripples.drop(x, z, 2.2 * size, 0.55 * size, 1);
}
