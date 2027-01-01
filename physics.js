// HOW EVERYTHING MOVES: cars, motorcycles, F1 cars, boats, planes, rivals and traffic.
// Submarines and helicopters are in moves.js. CRASHES are here too:
//   bounceOff()       a car, motorcycle or boat hits a tree, rock, house, beach or another car
//   crashAircraft()   a plane or helicopter hits the ground or a rock tower
//   checkCarCrashes() cars hit each other
//   putBackOnCourse() puts you back after a crash or if you leave the map
//
// dt is the time since the last step, in seconds. "x += speed * dt" means the same speed on slow and fast phones.
// Speeds are in metres per second. Multiply by 3.6 for km/h.
'use strict';

// ---------- drivers ----------
// Names of the computer drivers.
const NAMES = ['Ingrid', 'Nils', 'Tuva', 'Leif', 'Maja', 'Sven', 'Åsa', 'Oskar'];
// Everyone in the race (you, rivals and friends), then you, then the city traffic.
let drivers = [];
let player = null;
let traffic = [];
// Facts about this race. state is menu, lobby, race, paused or done. go is the chosen race (same letters as settings).
let race = { state: 'menu', go: null, t0: 0, free: false, over: false };
let bestT = null;

// Removes strange characters from a name.
const clean = s =>
  String(s ?? '')
    .replace(/[^\p{L}\p{N} _.\-]/gu, '')
    .slice(0, 16) || 'Driver';

// Makes one car or plane with its driver, and puts it in the world. Everybody has these same values:
function createDriver(options) {
  const driver = {
    id: '',
    name: '',
    x: 0, // position: x and z on the map, y is height
    y: 0,
    z: 0,
    kind: 'car', // car, bike, f1, boat, sub, plane or heli (the lists in rides.js)
    type: 0, // which one in that list
    yaw: 0, // direction it points
    pitch: 0, // nose up or down
    roll: 0, // leaning to the side
    vx: 0, // speed in each direction
    vy: 0,
    vz: 0,
    steer: 0, // -1 left to 1 right
    yr: 0, // how fast it is turning
    v: 0, // speed forward
    idx: 0, // nearest course point
    prog: 0, // how far it has gone; decides who leads
    air: false, // true while it is in the air
    brake: 0, // is it braking?
    thr: 0, // is it on the gas?
    spin: 0, // how far the wheels have turned
    lane: 0,
    lat: 0,
    shake: 0, // camera shake after a crash, 0 to 1
    off: 0, // metres from the middle of the course
    ring: 0, // next ring to fly through
    lap: 0, // laps finished
    fin: null, // finish time
    vp: 0,
    vr: 0,
    ...options
  };
  // A ride that does not fit this world is swapped for one that does.
  const allowed = kindsForWorld(world.index);
  if (!allowed.includes(driver.kind)) {
    driver.kind = allowed[0];
  }
  driver.type = clamp(driver.type | 0, 0, RIDES[driver.kind].length - 1);
  // The speeds of this ride, from the lists in vehicles.js and rides.js.
  driver.model = RIDES[driver.kind][driver.type];
  // free = it can go up and down by itself: planes, helicopters and submarines.
  driver.free = MOVES[driver.kind] === 'air' || MOVES[driver.kind] === 'deep';
  driver.col = clamp(driver.col | 0, 0, PAINTS.length - 1);
  driver.mod = Vehicles.build(driver.kind, driver.type, PAINTS[driver.col], driver.num);
  if (driver.mod.paint) {
    driver.mod.paint.userData.cD.value.set(DIRT_COLORS[world.theme]);
    driver.mod.paint.userData.uDirt.value = { snow: 0.45, mud: 0.35 }[world.theme] || 0;
    driver.dirt = driver.mod.paint.userData.uDirt.value;
  }
  if (driver.kind === 'plane') {
    driver.tr = [new Trail(), new Trail()];
  }
  scene.add(driver.mod.g);
  drivers.push(driver);
  armDriver(driver, clamp(driver.weapon | 0, 0, WEAPONS.length - 1));
  return driver;
}

function removeDriver(driver) {
  Vehicles.kill(driver.mod);
  if (driver.tr) {
    driver.tr.forEach(t => t.kill());
  }
  if (driver.tag) {
    driver.tag.remove();
  }
  drivers = drivers.filter(q => q !== driver);
}

function removeAllDrivers() {
  drivers.slice().forEach(removeDriver);
  traffic.forEach(t => Vehicles.kill(t.mod));
  traffic = [];
  player = null;
}

// Puts a driver in a start position behind the start line.
function placeOnGrid(driver, slot) {
  const pointCount = world.M;
  const long = driver.kind === 'boat' || driver.kind === 'f1';
  const back = driver.free ? 3 + Math.floor(slot / 2) * 3 : 4 + slot * (long ? 4.2 : 3.2);
  const point = ((Math.round(-back) % pointCount) + pointCount) % pointCount;
  const sideOffset = (slot % 2 ? -1 : 1) * ({ plane: 11, heli: 9, sub: 4, boat: 4 }[driver.kind] || 2.6);
  const courseYaw = world.yaw[point];
  driver.x = world.px[point] + Math.cos(courseYaw) * sideOffset;
  driver.z = world.pz[point] - Math.sin(courseYaw) * sideOffset;
  driver.y = driver.free ? world.py[point] : world.ground(driver.x, driver.z);
  driver.yaw = courseYaw;
  driver.idx = point;
  driver.prog = point - pointCount;
  driver.pitch = driver.roll = 0;
  driver.vx = driver.vz = driver.vy = 0;
  driver.v = driver.kind === 'plane' ? driver.model.v * 0.8 : 0;
  driver.lane = sideOffset;
  driver.lap = 0;
  driver.s = point - pointCount;
}

// Finds the nearest point on the course, and from that how far the driver has gone.
// It only looks a few points back and ahead, so you cannot cheat by cutting across the map.
function updateProgress(driver) {
  const pointCount = world.M;
  let nearest = driver.idx;
  let nearestDist = 1e9;
  for (let k = -8; k <= 26; k++) {
    const point = (driver.idx + k + pointCount) % pointCount;
    const d = (world.px[point] - driver.x) ** 2 + (world.pz[point] - driver.z) ** 2;
    if (d < nearestDist) {
      nearestDist = d;
      nearest = point;
    }
  }
  let d = nearest - driver.idx;
  if (d > pointCount / 2) {
    d -= pointCount;
  }
  if (d < -pointCount / 2) {
    d += pointCount;
  }
  driver.prog += d;
  driver.idx = nearest;
  driver.off = Math.sqrt(nearestDist);
}

// What you are pressing right now (filled in by readControls in controls.js):
// st = steer, up = climb or dive, gas, br = brake, hb = drift, nos = boost, fire
const controls = { st: 0, up: 0, gas: 0, br: 0, hb: 0, nos: 0, fire: 0 };

// MOVES A CAR, MOTORCYCLE, F1 CAR OR BOAT one small step. Rivals use this too, so they follow the same rules as you.
// 1 turn, 2 slide, 3 gas and brake, 4 move, 5 follow the ground, 6 crash check.
function moveCar(car, input, dt) {
  const model = car.model;
  const boat = car.kind === 'boat';
  const surface = world.surface(car.x, car.z);
  let grip = surface.mu * model.grip;
  let drag = surface.drag;
  if (surface.deep && model.mud) {
    // Off-roaders have mud tyres: they keep their grip, and deep mud hardly slows them down.
    grip *= 1.15;
    drag *= 0.3;
  }
  if (car.slick > 0) {
    // Oil or seaweed in a level: hardly any grip for a moment.
    grip *= 0.3;
  }
  if (race.level && race.level.wet === 1) {
    grip *= 0.84;
  }
  if (car.kind === 'f1') {
    // F1 wings press the car down: the faster it goes, the better it holds the road. Off the road that is no help.
    grip *= surface.drag ? 0.6 : 1 + Math.min(0.35, Math.abs(car.v) / 260);
  }
  const sinYaw = Math.sin(car.yaw);
  const cosYaw = Math.cos(car.yaw);
  // Split the speed into forward and sideways. Sideways speed is what makes a drift.
  let forwardSpeed = car.vx * sinYaw + car.vz * cosYaw;
  let sideSpeed = -car.vx * cosYaw + car.vz * sinYaw;
  car.sf = surface;
  // 1. TURN. The wheels turn softly. Steering only works with the wheels on the ground.
  car.steer += clamp(input.st - car.steer, -dt * 5.5, dt * 5.5);
  if (!car.air) {
    const speed = Math.abs(forwardSpeed);
    // Turning is weaker at high speed. The drift button (hb) lets you turn 1.5 times more.
    const turnRate =
      car.steer *
      Math.min(2.3, (23 * grip * (input.hb ? 1.5 : 1)) / Math.max(speed, 5)) *
      Math.min(1, speed / 7) *
      (forwardSpeed < -0.5 ? -1 : 1);
    car.yr += (turnRate - car.yr) * (1 - Math.exp(-dt * (input.hb ? 5 : 7.5 * Math.min(1, grip + 0.1))));
    // 2. SLIDE. Grip stops the sideways speed. The drift button cuts it from 4.3 to 1.0, so the car slides.
    // Boats always slide a bit, because water does not hold them like a road.
    const sideGrip = (input.hb ? 1.0 : 4.3) * grip * (boat ? 0.42 : 1);
    const oldSideSpeed = Math.abs(sideSpeed);
    sideSpeed *= Math.exp(-sideGrip * dt);
    forwardSpeed +=
      Math.sign(forwardSpeed || 1) * (oldSideSpeed - Math.abs(sideSpeed)) * 0.34 * (input.gas ? 1 : 0.4);
    // Measure the slope: uphill slows the car and downhill speeds it up.
    const ahead = 1.3;
    const slope =
      (world.ground(car.x + sinYaw * ahead, car.z + cosYaw * ahead) -
        world.ground(car.x - sinYaw * ahead, car.z - cosYaw * ahead)) /
      (2 * ahead);
    let acceleration = -6.5 * clamp(slope, -0.7, 0.7);
    // 3. GAS AND BRAKE. Boost (nos) gives 1.9 times the power and 1.25 times the top speed.
    if (input.gas > 0) {
      acceleration +=
        input.gas *
        model.acc *
        (0.42 + 0.58 * Math.min(1.15, grip)) *
        (car.nos ? 1.9 : 1) *
        (1 - Math.pow(Math.max(0, forwardSpeed) / (model.vmax * (car.boost || 1) * (car.nos ? 1.25 : 1)), 2));
    }
    // Brake. If the car stands still, it reverses instead.
    if (input.br > 0) {
      acceleration +=
        forwardSpeed > 0.6
          ? -input.br * (boat ? 13 : 25) * (0.35 + 0.65 * Math.min(1.5, grip))
          : -input.br * 7 * (1 - Math.min(1, -forwardSpeed / 9));
    }
    if (input.hb) {
      acceleration -= 6 * Math.sign(forwardSpeed) * Math.min(1, speed / 4);
    }
    acceleration -= forwardSpeed * (0.035 + drag);
    forwardSpeed += acceleration * dt;
    if (!input.gas && !input.br && Math.abs(forwardSpeed) < 0.25) {
      forwardSpeed = 0;
    }
  }
  // 4. MOVE.
  car.yaw = wrap(car.yaw - car.yr * dt);
  const newSinYaw = Math.sin(car.yaw);
  const newCosYaw = Math.cos(car.yaw);
  // grip follows the nose: re-project with the old axes, so the car slides first
  car.vx = forwardSpeed * sinYaw - sideSpeed * cosYaw;
  car.vz = forwardSpeed * cosYaw + sideSpeed * sinYaw;
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.v = forwardSpeed;
  car.slip = sideSpeed;
  car.brake = input.br;
  car.thr = input.gas;
  // 5. FOLLOW THE GROUND. Ask for the height under the front, back, right and left of the car.
  const halfLength = boat ? 2.4 : 1.25;
  const noseX = newSinYaw * halfLength;
  const noseZ = newCosYaw * halfLength;
  const rightX = -newCosYaw * 0.78;
  const rightZ = newSinYaw * 0.78;
  const groundFront = world.ground(car.x + noseX, car.z + noseZ);
  const groundBack = world.ground(car.x - noseX, car.z - noseZ);
  const groundRight = world.ground(car.x + rightX, car.z + rightZ);
  const groundLeft = world.ground(car.x - rightX, car.z - rightZ);
  const groundY = (groundFront + groundBack + groundRight + groundLeft) / 4;
  const oldY = car.y;
  // Gravity pulls the car down. A lower number than 22 gives longer jumps.
  car.vy -= 22 * dt;
  let newY = car.y + car.vy * dt;
  if (newY <= groundY + 0.045) {
    // Landed hard after a jump: shake the camera.
    if (car.air && car.vy < -5) {
      car.shake = Math.min(1, -car.vy / 14);
      car.land = 0.2;
    }
    // A road stops the fall at once. Water is soft, so a boat sinks in a little and comes back up.
    newY += (groundY - newY) * Math.min(1, dt * (boat ? 9 : 26));
    const sink = boat ? 0.7 : 0.12;
    if (newY < groundY - sink) {
      newY = groundY - sink;
    }
    car.vy = clamp((newY - oldY) / dt, -14, 11);
    car.air = false;
  } else {
    // Off the ground, for example after a ramp or the top of a hill.
    car.air = newY > groundY + (boat ? 0.45 : 0.16);
  }
  car.y = newY;
  if (!car.air) {
    // Tilt the car to match the ground.
    const ease = 1 - Math.exp(-dt * 13);
    car.pitch += (Math.atan2(groundFront - groundBack, halfLength * 2) - car.pitch) * ease;
    car.roll += (Math.atan2(groundLeft - groundRight, 1.56) - car.roll) * ease;
  }
  car.spin += (forwardSpeed * dt) / 0.35;
  // 6. CRASH CHECK against trees, rocks, lamps and houses. 1.05 = size of the car. 0.35 = how much it bounces.
  const hit = world.hits(car.x, car.z, { bike: 0.6, boat: 1.5 }[car.kind] || 1.05);
  if (hit) {
    bounceOff(car, hit[0], hit[1], hit[2], 0.35);
  }
  // EDGE OF THE MAP: too far from the middle puts you back on the road (368 metres in the driving worlds).
  if (Math.max(Math.abs(car.x), Math.abs(car.z)) > world.edge) {
    putBackOnCourse(car);
  }
  updateProgress(car);
}

// CAR CRASH: what happens when a car hits something.
// pushX, pushZ = direction away from the thing, overlap = how deep the car is inside it, bounce = how much it bounces.
function bounceOff(car, pushX, pushZ, overlap, bounce) {
  // Move the car out of the thing.
  car.x += pushX * overlap;
  car.z += pushZ * overlap;
  // How fast it was moving into the thing. Below 0 means towards it.
  const impactSpeed = car.vx * pushX + car.vz * pushZ;
  if (impactSpeed < 0) {
    // Turn that speed around, so the car bounces back.
    car.vx -= pushX * impactSpeed * (1 + bounce);
    car.vz -= pushZ * impactSpeed * (1 + bounce);
    // Harder than 5 metres per second (18 km/h): lose 22% of the speed, shake the camera and play the crash sound.
    // A very hard crash also ends your combo (see updateScoring in scoring.js).
    if (impactSpeed < -5) {
      car.vx *= 0.78;
      car.vz *= 0.78;
      car.shake = Math.max(car.shake, Math.min(1, -impactSpeed / 22));
      if (car === player) {
        sound.hit(-impactSpeed);
      }
    }
  }
}

// PUTS YOU BACK on the nearest point of the course: after a plane crash, off the map, stuck, or when you press R.
function putBackOnCourse(driver) {
  const point = driver.idx;
  const courseYaw = world.yaw[point];
  driver.x = world.px[point];
  driver.z = world.pz[point];
  driver.yaw = courseYaw;
  driver.pitch = driver.roll = driver.yr = driver.vy = 0;
  if (driver.free) {
    driver.y = world.py[point];
    driver.v = driver.model.v * 0.75;
  } else {
    driver.y = world.ground(driver.x, driver.z) + 0.4;
    driver.vx = Math.sin(courseYaw) * 4;
    driver.vz = Math.cos(courseYaw) * 4;
  }
  driver.stuck = 0;
  if (driver === player) {
    // The white flash on the screen.
    post.uFlash.value = 0.6;
    camSnap = true;
  }
}

// A plane or helicopter CRASHES: smoke, sound, and back on the course.
function crashAircraft(aircraft) {
  const groundY = world.ground(aircraft.x, aircraft.z);
  // 40 puffs fly out: white over water, brown over land.
  for (let i = 0; i < 40; i++) {
    addPuff(
      aircraft.x,
      aircraft.y,
      aircraft.z,
      (Math.random() - 0.5) * 40,
      Math.random() * 30,
      (Math.random() - 0.5) * 40,
      7,
      1.3,
      0.8,
      10,
      groundY < 0.5 ? [0.8, 0.88, 0.95] : [0.4, 0.33, 0.28]
    );
  }
  if (aircraft === player) {
    // Crash sound, camera shake, and "Crashed" on the screen for 1.2 seconds.
    sound.hit(25);
    aircraft.shake = 1;
    showMessage('Crashed', 1.2);
  }
  putBackOnCourse(aircraft);
}

// MOVES A PLANE one small step. 1 lean and climb, 2 speed, 3 move, 4 height limit, 5 crash check.
function movePlane(plane, input, dt) {
  const model = plane.model;
  // 1. LEAN AND CLIMB. Steering leans the plane, and leaning turns it. Up and down tilt the nose.
  // 1.18 is the biggest lean (about 68 degrees) and 0.82 the steepest climb or dive (about 47 degrees).
  plane.steer += (input.st - plane.steer) * (1 - Math.exp(-dt * 7));
  const climb = settings.inv && plane === player ? -input.up : input.up;
  plane.vr += ((plane.steer * 1.18 - plane.roll) * 4.2 - plane.vr) * (1 - Math.exp(-dt * 9));
  plane.roll += plane.vr * dt;
  plane.vp += ((climb * 0.82 - plane.pitch) * 2.2 - plane.vp) * (1 - Math.exp(-dt * 7));
  plane.pitch += plane.vp * dt;
  // 2. SPEED. Boost makes it faster and the slow button gives 62%. Climbing costs speed and diving gives speed.
  const targetSpeed = model.v * (plane.nos ? model.boost : input.br ? 0.62 : 1) - plane.pitch * 16;
  plane.v += (targetSpeed - plane.v) * (1 - Math.exp(-dt * (plane.nos ? 1.6 : 0.9)));
  plane.yaw = wrap(plane.yaw - Math.sin(plane.roll) * model.turn * dt * (input.br ? 1.3 : 1));
  // 3. MOVE. The nose direction splits the speed into along the map (vx, vz) and up or down (vy).
  const flatSpeed = Math.cos(plane.pitch) * plane.v;
  plane.vx = Math.sin(plane.yaw) * flatSpeed;
  plane.vz = Math.cos(plane.yaw) * flatSpeed;
  plane.vy = Math.sin(plane.pitch) * plane.v;
  plane.x += plane.vx * dt;
  plane.y += plane.vy * dt;
  plane.z += plane.vz * dt;
  plane.thr = plane.nos ? 1 : 0.5;
  // 4. HIGHEST YOU CAN FLY: 620 metres.
  if (plane.y > 620) {
    plane.y = 620;
  }
  updateProgress(plane);
  checkRings(plane);
  // 5. CRASH: lower than 1.1 metres above the ground or sea, or into a rock tower.
  const groundY = world.ground(plane.x, plane.z);
  if (plane.y < groundY + 1.1 || world.hits(plane.x, plane.z, 2, plane.y)) {
    crashAircraft(plane);
  }
  // EDGE OF THE MAP: more than 3100 metres from the middle puts you back on course.
  if (Math.max(Math.abs(plane.x), Math.abs(plane.z)) > world.edge) {
    putBackOnCourse(plane);
  }
}

// Did the plane, helicopter or submarine just pass its next ring, and did it go through?
// through = how close to the middle counts, in metres. bullseye = the same for a perfect hit.
function checkRings(plane, through = 21, bullseye = 7) {
  const ringCount = world.rings.length;
  const ringPoint = world.rings[plane.ring % ringCount];
  const ringYaw = world.yaw[ringPoint];
  const fromRingX = plane.x - world.px[ringPoint];
  const fromRingZ = plane.z - world.pz[ringPoint];
  const metresPast = fromRingX * Math.sin(ringYaw) + fromRingZ * Math.cos(ringYaw);
  if (metresPast > 0 && metresPast < 60) {
    const missDistance = Math.hypot(
      fromRingX * Math.cos(ringYaw) - fromRingZ * Math.sin(ringYaw),
      plane.y - world.py[ringPoint]
    );
    if (missDistance < through * 12) {
      plane.ring++;
      if (plane === player) {
        if (missDistance < through) {
          sound.beep(880, 0.12);
          plane.v += plane.model.v * 0.11;
          run.r.ring++;
          run.streak = (run.streak || 0) + 1;
          if (missDistance < bullseye) {
            award('Bullseye', 120, 0.16);
          } else if (run.streak % 5 === 0) {
            award(run.streak + ' rings in a row', 140, 0.16);
          } else {
            run.nos = Math.min(1, run.nos + 0.12);
          }
        } else if (!race.free) {
          run.streak = 0;
          if (race.level) {
            // In a level the rings only show the way.
            return;
          }
          if (race.rush) {
            race.rush.left -= 3;
            showMessage('Missed ring, -3 s', 1.3);
          } else {
            // Missed: 3 seconds are added to your time (3000 milliseconds).
            race.pen += 3000;
            showMessage('Missed ring, +3 s', 1.3);
          }
          sound.beep(200, 0.25);
        }
      }
    }
  }
}

// ---------- rivals ----------
// THE COMPUTER DRIVERS. They look ahead along the road, steer towards it and brake before bends.
function driveRivalCar(rival, dt) {
  const pointCount = world.M;
  const speed = Math.hypot(rival.vx, rival.vz);
  // How fast they dare to drive: easy 66%, medium 87%, hard 100%.
  let skill = [0.66, 0.87, 1.0][race.go.d] + rival.sk;
  if (rival.kind === 'f1') {
    // F1 cars hold the road better, so their drivers can take the bends faster.
    skill *= Math.sqrt(rival.model.grip) * 0.98;
  }
  // The water course is twice as wide as a road.
  const wide = world.wide;
  const lookAhead = Math.round(3 + speed * 0.34);
  let wantedLane = rival.lane;
  // Change lane for traffic, and then for slower drivers ahead.
  for (const t of traffic) {
    const metresInFront = (t.x - rival.x) * Math.sin(rival.yaw) + (t.z - rival.z) * Math.cos(rival.yaw);
    if (metresInFront > 0 && metresInFront < 14 + speed * 1.2 && Math.abs(t.lat - rival.cl) < 2.6) {
      wantedLane = t.lat > 0 ? -3.1 : 3.1;
    }
  }
  // In a level they steer for the opening in the next row of obstacles.
  const way = race.level && race.level.ways.find(w => w.at > rival.prog - 2);
  for (const o of drivers) {
    if (o !== rival && !o.free) {
      const metresAhead = (o.prog - rival.prog) * world.ds;
      if (
        metresAhead > 0 &&
        metresAhead < 9 * wide &&
        Math.abs((o.cl ?? 0) - rival.cl) < 1.9 * wide &&
        Math.hypot(o.vx, o.vz) < speed
      ) {
        wantedLane = clamp((o.cl ?? 0) + (rival.sd ? 3 : -3) * wide, -4 * wide, 4 * wide);
      }
    }
  }
  if (way && (way.at - rival.prog) * world.ds < 30 + speed * 1.8) {
    wantedLane = way.a;
  }
  rival.cl = rival.cl ?? rival.lane;
  rival.cl += clamp(wantedLane - rival.cl, -dt * 4, dt * 4);
  const aimPoint = (rival.idx + lookAhead) % pointCount;
  const courseYaw = world.yaw[aimPoint];
  const cornerCut = clamp(world.k[aimPoint] * 60, -1, 1) * 1.6;
  const o = clamp(rival.cl + cornerCut, -4.2 * wide, 4.2 * wide);
  const aimX = world.px[aimPoint] + Math.cos(courseYaw) * o;
  const aimZ = world.pz[aimPoint] - Math.sin(courseYaw) * o;
  const steerError = wrap(Math.atan2(aimX - rival.x, aimZ - rival.z) - rival.yaw);
  // Keeps races close: rivals far ahead slow down, and rivals behind you speed up a little.
  let catchUp = 1;
  if (player && !race.mp) {
    catchUp = clamp(
      1 - (rival.prog - player.prog) * (race.go.d ? 0.0013 : 0.003),
      race.go.d ? 0.88 : 0.72,
      1.06
    );
  }
  rival.boost = catchUp;
  let targetSpeed = world.vmax[(rival.idx + 2 + ((speed * 0.12) | 0)) % pointCount] * skill * catchUp;
  if (race.level) {
    // In a level every ride can win, also the free one: the rivals are never much faster than the slowest ride.
    targetSpeed = Math.min(targetSpeed, race.level.rivalTop * (1 + rival.sk) * catchUp);
  }
  const input = {
    st: clamp(-steerError * 2.6, -1, 1),
    gas: speed < targetSpeed || rival.v < 0 ? 1 : 0,
    br: rival.v > 0 && speed > targetSpeed + 2.5 ? clamp((speed - targetSpeed) / 8, 0.2, 1) : 0,
    hb: 0
  };
  // Stuck for more than 2.2 seconds, or far off the road: back on the road.
  rival.stuck = speed < 2.5 ? (rival.stuck || 0) + dt : 0;
  if (rival.stuck > 2.2 || rival.off > 26 * wide) {
    putBackOnCourse(rival);
    rival.stuck = 0;
  }
  moveCar(rival, input, dt);
}

// Computer planes, helicopters and submarines follow the course exactly and sway a little, so they never crash.
function flyRivalPlane(rival, dt) {
  const pointCount = world.M;
  const model = rival.model;
  const deep = rival.kind === 'sub';
  // A weapon hit makes them stop for a while (see weapons.js).
  const speed =
    model.v *
    (rival.stun > 0 ? 0.12 : 1) *
    ([0.82, 0.98, 1.08][race.go.d] + rival.sk) *
    (player && !race.mp ? clamp(1 - (rival.prog - player.prog) * 0.0016, race.go.d ? 0.85 : 0.74, 1.1) : 1);
  rival.v = speed;
  rival.s += (speed * dt) / world.ds;
  const whole = Math.floor(rival.s);
  const between = rival.s - whole;
  const point = ((whole % pointCount) + pointCount) % pointCount;
  const nextPoint = (point + 1) % pointCount;
  const courseYaw = world.yaw[point];
  const sway = deep ? 0.3 : 1;
  const sideOffset = (rival.lane * 0.8 + Math.sin(rival.s * 0.05 + rival.sd * 2) * 5) * sway;
  const newX = lerp(world.px[point], world.px[nextPoint], between) + Math.cos(courseYaw) * sideOffset;
  const newZ = lerp(world.pz[point], world.pz[nextPoint], between) - Math.sin(courseYaw) * sideOffset;
  const newY =
    lerp(world.py[point], world.py[nextPoint], between) +
    (Math.sin(rival.s * 0.07 + rival.sd) * 4 + rival.sd * 2) * sway * (deep ? 0.5 : 1);
  rival.vx = (newX - rival.x) / dt;
  rival.vy = (newY - rival.y) / dt;
  rival.vz = (newZ - rival.z) / dt;
  rival.x = newX;
  rival.y = newY;
  rival.z = newZ;
  const ease = 1 - Math.exp(-dt * 3);
  rival.yaw = wrap(rival.yaw + wrap(courseYaw - rival.yaw) * ease);
  rival.pitch += (world.pit[point] - rival.pitch) * ease;
  rival.roll += (clamp(-world.k[(point + 6) % pointCount] * 190, -1.1, 1.1) - rival.roll) * ease;
  rival.idx = point;
  rival.prog = rival.s;
  rival.off = 0;
}

// Moves a friend's car or plane smoothly between the positions that arrive over the internet.
function moveFriend(friend, dt) {
  const latest = friend.net;
  if (!latest) {
    return;
  }
  const age = Math.min(0.3, (performance.now() - latest.at) / 1000);
  const ease = 1 - Math.exp(-dt * 11);
  if (friend.far > 30) {
    friend.x = latest.x;
    friend.y = latest.y;
    friend.z = latest.z;
    friend.yaw = latest.yaw;
  }
  friend.x += latest.vx * dt;
  friend.y += latest.vy * dt;
  friend.z += latest.vz * dt;
  const errorX = latest.x + latest.vx * age - friend.x;
  const errorY = latest.y + latest.vy * age - friend.y;
  const errorZ = latest.z + latest.vz * age - friend.z;
  friend.far = Math.hypot(errorX, errorZ);
  friend.x += errorX * ease;
  friend.y += errorY * ease;
  friend.z += errorZ * ease;
  friend.yaw = wrap(friend.yaw + wrap(latest.yaw - friend.yaw) * ease);
  friend.pitch += (latest.p - friend.pitch) * ease;
  friend.roll += (latest.r - friend.roll) * ease;
  friend.vx = latest.vx;
  friend.vy = latest.vy;
  friend.vz = latest.vz;
  friend.v = Math.hypot(latest.vx, latest.vz);
  friend.steer = latest.st;
  friend.prog = latest.prog;
  friend.brake = latest.fl & 1;
  friend.thr = latest.fl & 2 ? 1 : 0;
  friend.spin += (friend.v * dt) / 0.35;
  if (!friend.free) {
    const sinYaw = Math.sin(friend.yaw);
    const cosYaw = Math.cos(friend.yaw);
    friend.slip = -friend.vx * cosYaw + friend.vz * sinYaw;
    friend.sf = world.surface(friend.x, friend.z);
    friend.air = friend.y > world.ground(friend.x, friend.z) + 0.3;
  }
  const pointCount = world.M;
  friend.idx = ((Math.round(friend.prog) % pointCount) + pointCount) % pointCount;
}

// The two circles of each kind: [size, how far from the middle], in metres.
const CRASH_CIRCLES = { car: [0.92, 1.05], bike: [0.5, 0.55], f1: [0.95, 1.5], boat: [1.1, 1.6] };

// CAR AGAINST CAR. Each car is two circles, front and back. If two circles touch, both cars are pushed apart.
function checkCarCrashes() {
  for (let i = 0; i < drivers.length; i++) {
    for (let j = i + 1; j < drivers.length; j++) {
      const carA = drivers[i];
      const carB = drivers[j];
      if (carA.free || carB.free || Math.abs(carA.x - carB.x) > 7 || Math.abs(carA.z - carB.z) > 7) {
        continue;
      }
      const [sizeA, lengthA] = CRASH_CIRCLES[carA.kind];
      const [sizeB, lengthB] = CRASH_CIRCLES[carB.kind];
      const touching = sizeA + sizeB;
      for (const p of [lengthA, -lengthA]) {
        for (const q of [lengthB, -lengthB]) {
          const dx = carA.x + Math.sin(carA.yaw) * p - carB.x - Math.sin(carB.yaw) * q;
          const dz = carA.z + Math.cos(carA.yaw) * p - carB.z - Math.cos(carB.yaw) * q;
          const d = Math.hypot(dx, dz);
          if (d < touching && d > 0.01) {
            const pushX = dx / d;
            const pushZ = dz / d;
            const overlap = touching - d;
            const closingSpeed = (carA.vx - carB.vx) * pushX + (carA.vz - carB.vz) * pushZ;
            const shareA = carA.own ? 1 : 0;
            const shareB = carB.own ? 1 : 0;
            const total = shareA + shareB;
            if (!total) {
              continue;
            }
            carA.x += (pushX * overlap * shareA) / total;
            carA.z += (pushZ * overlap * shareA) / total;
            carB.x -= (pushX * overlap * shareB) / total;
            carB.z -= (pushZ * overlap * shareB) / total;
            if (closingSpeed < 0) {
              // Each car takes its share of the crash speed.
              const impulse = (-closingSpeed * 1.15) / total;
              carA.vx += pushX * impulse * shareA;
              carA.vz += pushZ * impulse * shareA;
              carB.vx -= pushX * impulse * shareB;
              carB.vz -= pushZ * impulse * shareB;
              if ((carA === player || carB === player) && closingSpeed < -2) {
                player.shake = Math.max(player.shake, Math.min(0.7, -closingSpeed / 18));
                sound.hit(-closingSpeed);
              }
            }
          }
        }
      }
    }
  }
  // City traffic does not move out of the way: you bounce off it like a wall that drives.
  for (const trafficCar of traffic) {
    for (const driver of drivers) {
      if (driver.own && Math.abs(trafficCar.x - driver.x) < 6 && Math.abs(trafficCar.z - driver.z) < 6) {
        for (const p of [1.05, -1.05]) {
          for (const q of [1.1, -1.1]) {
            const dx = driver.x + Math.sin(driver.yaw) * p - trafficCar.x - Math.sin(trafficCar.yaw) * q;
            const dz = driver.z + Math.cos(driver.yaw) * p - trafficCar.z - Math.cos(trafficCar.yaw) * q;
            const d = Math.hypot(dx, dz);
            if (d < 1.9 && d > 0.01) {
              driver.vx -= trafficCar.vx;
              driver.vz -= trafficCar.vz;
              bounceOff(driver, dx / d, dz / d, 1.9 - d, 0.3);
              driver.vx += trafficCar.vx;
              driver.vz += trafficCar.vz;
            }
          }
        }
      }
    }
  }
}

// City traffic depends only on the race clock, so every player sees the same cars in the same place.
function moveTraffic(time) {
  const pointCount = world.M;
  for (const car of traffic) {
    const along = (((car.o + (car.sp * time) / 1000 / world.ds) % pointCount) + pointCount) % pointCount;
    const point = along | 0;
    const nextPoint = (point + 1) % pointCount;
    const between = along - point;
    const courseYaw = world.yaw[point];
    const x = lerp(world.px[point], world.px[nextPoint], between) + Math.cos(courseYaw) * car.lat;
    const z = lerp(world.pz[point], world.pz[nextPoint], between) - Math.sin(courseYaw) * car.lat;
    const turnAround = car.sp > 0 ? 0 : Math.PI;
    car.x = x;
    car.z = z;
    car.yaw = courseYaw + wrap(world.yaw[nextPoint] - courseYaw) * between + turnAround;
    car.vx = Math.sin(car.yaw) * Math.abs(car.sp);
    car.vz = Math.cos(car.yaw) * Math.abs(car.sp);
    const model = car.mod;
    model.g.position.set(x, world.ground(x, z), z);
    model.g.rotation.y = car.yaw;
    model.wheels.forEach(w => (w.w.rotation.x = (time * 0.001 * Math.abs(car.sp)) / 0.35));
  }
}
