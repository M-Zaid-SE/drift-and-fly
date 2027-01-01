// WEAPONS: missiles, mines and a machine gun, for every ride. Also item boxes, damage, and what happens when you are hit.
//
// How a hit works: damageDriver() takes health away and makes the ride spin for a moment.
// At 0 health it is wrecked: it stands still for three seconds, and then it is repaired.
// Rivals use the same weapons and the same rules as you.
'use strict';

// THE WEAPONS. The first one is free; the others cost coins (PRICES.weapon in progress.js).
//   ammo = shots at the start and from one item box      wait = seconds between two shots
//   damage = health it takes away (everybody has 100)    stun = seconds the other one spins
//   speed = metres per second faster than you            turn = how well it follows its target (0 = straight on)
//   blast = how far the explosion reaches, in metres     life = seconds until it disappears
const WEAPONS = [
  {
    id: 'mini',
    name: 'Mini missile',
    note: 'Flies straight and bends a little. Reloads by itself.',
    ammo: 3,
    wait: 0.5,
    damage: 34,
    stun: 1,
    speed: 42,
    turn: 1.1,
    blast: 0,
    life: 3
  },
  {
    id: 'mine',
    name: 'Mines',
    note: 'Drop them behind you. Great when somebody follows you.',
    ammo: 4,
    wait: 0.5,
    damage: 45,
    stun: 1.3,
    speed: 0,
    turn: 0,
    blast: 0,
    life: 45
  },
  {
    id: 'gun',
    name: 'Machine gun',
    note: 'Hold Fire for a stream of bullets.',
    ammo: 50,
    wait: 0.085,
    damage: 6,
    stun: 0,
    speed: 120,
    turn: 0.7,
    blast: 0,
    life: 1.1
  },
  {
    id: 'homing',
    name: 'Homing missile',
    note: 'Follows the track and hunts the rival ahead.',
    ammo: 3,
    wait: 0.8,
    damage: 45,
    stun: 1.3,
    speed: 34,
    turn: 4.5,
    blast: 0,
    life: 7
  },
  {
    id: 'triple',
    name: 'Triple rocket',
    note: 'Three missiles at once, spread out.',
    ammo: 3,
    wait: 0.9,
    damage: 34,
    stun: 1.1,
    speed: 46,
    turn: 1.6,
    blast: 0,
    life: 3
  },
  {
    id: 'mega',
    name: 'Mega missile',
    note: 'One big bang. Wrecks everyone close to it.',
    ammo: 1,
    wait: 1.2,
    damage: 100,
    stun: 2,
    speed: 32,
    turn: 3,
    blast: 13,
    life: 6
  }
];

// How long you wait when you are wrecked, in seconds, and how long nobody can hit you after a hit.
const WRECK_TIME = 3;
const SAFE_TIME = 2.2;
// Which weapons the rivals have at easy, medium and hard, and the seconds between their shots.
const RIVAL_WEAPONS = [[0], [0, 0, 1, 2], [0, 1, 2, 3, 4]];
const RIVAL_WAIT = [13, 8, 5];

let shots = [];
let itemBoxes = [];
let boxMesh = null;
let aimed = null;
let shotNumber = 0;
const weaponsOn = () => !!(race.go && race.go.w);

// Everything is bigger up in the air, where you see it from far away.
const weaponScale = () => (world.fly ? 3.4 : world.water ? 1.35 : 1);
// How close a shot must come to hit this ride, in metres.
const HIT_SIZE = { car: 1.7, bike: 1.35, f1: 1.8, boat: 2.2, sub: 2.5, plane: 7, heli: 6 };

// ---------- shapes ----------
const arms = (() => {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 0.7) });
  const bubble = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.25, 0.9, 1.4),
    transparent: true,
    opacity: 0.13,
    depthWrite: false
  });
  const STEEL = 0x3a434d;
  const WHITE = 0xf2f2ee;
  const tube = (r, length, x, y, z, color, r2 = r) => [
    new THREE.CylinderGeometry(r2, r, length, 12).rotateX(Math.PI / 2),
    [x, y, z],
    color
  ];
  // A missile that points forward, 1 metre long.
  const missile = color => {
    const parts = [
      tube(0.085, 0.66, 0, 0, 0, WHITE),
      tube(0.087, 0.1, 0, 0, 0.16, color),
      [new THREE.ConeGeometry(0.085, 0.24, 12).rotateX(Math.PI / 2), [0, 0, 0.45], color]
    ];
    for (let i = 0; i < 4; i++) {
      parts.push([
        new THREE.BoxGeometry(0.03, 0.17, 0.2).translate(0, 0.14, 0),
        [0, 0, -0.26],
        color,
        [0, 0, (i * Math.PI) / 2 + Math.PI / 4]
      ]);
    }
    return mergeParts(parts);
  };
  const mine = (() => {
    const parts = [
      [new THREE.SphereGeometry(0.34, 16, 12), [0, 0, 0], 0x22272e],
      [new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16), [0, 0, 0], 0xff5a1f]
    ];
    for (const [x, y, z] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0, 0, -1]
    ]) {
      parts.push([new THREE.SphereGeometry(0.075, 8, 6), [x * 0.38, y * 0.38, z * 0.38], 0xffc42e]);
    }
    return mergeParts(parts);
  })();
  const bullet = new THREE.BoxGeometry(0.06, 0.06, 1.5);
  const shapes = {
    mini: missile(0xff5a1f),
    homing: missile(0xd81f4a),
    triple: missile(0x2c7be5),
    mega: missile(0xffc42e),
    mine,
    gun: bullet
  };
  // What you see on the roof or on the sides of the ride, for each weapon.
  const rocketAt = (x, y, color) => [
    tube(0.1, 0.62, x, y, 0, STEEL),
    [new THREE.ConeGeometry(0.08, 0.2, 10).rotateX(Math.PI / 2), [x, y, 0.38], color]
  ];
  const foot = [new THREE.BoxGeometry(0.16, 0.14, 0.34), [0, 0.02, 0], STEEL];
  const mounts = {
    mini: mergeParts([foot, ...rocketAt(0, 0.18, 0xff5a1f)]),
    homing: mergeParts([foot, ...rocketAt(-0.12, 0.18, 0xd81f4a), ...rocketAt(0.12, 0.18, 0xd81f4a)]),
    triple: mergeParts([
      foot,
      ...rocketAt(-0.2, 0.17, 0x2c7be5),
      ...rocketAt(0.2, 0.17, 0x2c7be5),
      ...rocketAt(0, 0.34, 0x2c7be5)
    ]),
    mega: mergeParts([
      foot,
      tube(0.19, 0.9, 0, 0.27, 0, WHITE),
      [new THREE.ConeGeometry(0.19, 0.4, 14).rotateX(Math.PI / 2), [0, 0.27, 0.65], 0xffc42e]
    ]),
    gun: mergeParts([
      foot,
      [new THREE.BoxGeometry(0.22, 0.2, 0.42), [0, 0.2, -0.08], STEEL],
      tube(0.035, 0.72, -0.06, 0.22, 0.42, 0x15191e),
      tube(0.035, 0.72, 0.06, 0.22, 0.42, 0x15191e)
    ]),
    mine: mergeParts([
      foot,
      [new THREE.BoxGeometry(0.44, 0.24, 0.5), [0, 0.18, 0], STEEL],
      [new THREE.SphereGeometry(0.14, 12, 8), [0, 0.26, -0.24], 0xff5a1f]
    ])
  };
  const shield = new THREE.SphereGeometry(1, 24, 16);
  [...Object.values(shapes), ...Object.values(mounts), shield].forEach(g => Vehicles.kit.shared.add(g));
  [material, glow, bubble].forEach(m => Vehicles.kit.sharedMaterials.add(m));
  return { material, glow, bubble, shapes, mounts, shield };
})();

// Puts the weapon on the ride. Cars have it on the roof; the others have one on each side.
function mountWeapon(driver) {
  if (driver.mount) {
    driver.mount.forEach(mesh => mesh.removeFromParent());
  }
  const model = driver.mod;
  const shape = arms.mounts[WEAPONS[driver.weapon].id];
  let places;
  let size = 1;
  if (driver.kind === 'car') {
    model.roof = model.roof || new THREE.Box3().setFromObject(model.body).max.y - model.g.position.y;
    places = [[0, Math.min(model.roof, 1.9 + (model.lift || 0)) - 0.12 - (model.lift || 0), -0.35]];
  } else {
    const half = model.half || 1;
    const spot = {
      bike: [0.3, 0.62, -0.42],
      f1: [0.55, 0.62, -0.75],
      boat: [half * 0.3, 0.72, half * 0.1],
      sub: [1.05, -0.5, 0.3],
      plane: [(model.tips || 4) * 0.42, -0.5, 0],
      heli: [1.15, -0.75, 0.3]
    }[driver.kind];
    size = { bike: 0.62, f1: 0.7, sub: 1.3, plane: 2, heli: 1.7 }[driver.kind] || 1;
    places = [spot, [-spot[0], spot[1], spot[2]]];
  }
  driver.mount = places.map(([x, y, z]) => {
    const mesh = new THREE.Mesh(shape, arms.material);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    mesh.castShadow = true;
    model.body.add(mesh);
    return mesh;
  });
}

// Gives a driver full health and a loaded weapon.
function armDriver(driver, weapon) {
  driver.weapon = weapon;
  driver.ammo = WEAPONS[weapon].ammo;
  // One free mini missile as a spare, for when a stronger weapon is empty.
  driver.spare = 1;
  driver.health = 100;
  driver.stun = driver.safe = driver.shieldT = driver.gunWait = driver.reload = 0;
  driver.wrecked = false;
  driver.nextShot = 6 + Math.random() * 8;
  mountWeapon(driver);
}

// ---------- aiming and firing ----------
// Finds somebody to shoot at: in front of you, not too far, and close to the middle of your view.
function findTarget(driver, cone = 0.34) {
  const range = { plane: 620, heli: 460, sub: 95, boat: 130 }[driver.kind] || 110;
  let best = null;
  let bestScore = 1e9;
  for (const other of drivers) {
    if (other === driver || other.fin != null || other.wrecked || (driver.bot != null && other.safe > 0)) {
      continue;
    }
    const dx = other.x - driver.x;
    const dz = other.z - driver.z;
    const distance = Math.hypot(dx, dz);
    const angle = Math.abs(wrap(Math.atan2(dx, dz) - driver.yaw));
    // Close by, the cone is wider, because a car next to you moves quickly across your view.
    if (distance > range || distance < 2 || angle > cone + 6 / distance) {
      continue;
    }
    const score = distance * (1 + angle * 3);
    if (score < bestScore) {
      bestScore = score;
      best = other;
    }
  }
  return best;
}

// The next driver ahead of you in the race. The homing missile hunts this one, even behind a bend.
function rivalAhead(driver) {
  const maxGap = world.fly ? 90 : 110;
  return drivers
    .filter(
      o =>
        o !== driver && o.fin == null && !o.wrecked && o.prog > driver.prog && o.prog < driver.prog + maxGap
    )
    .sort((a, b) => a.prog - b.prog)[0];
}

// FIRE! Returns true if a shot left the ride.
function fireWeapon(driver) {
  // Out of ammunition? Then the spare mini missile goes.
  const useSpare = driver.ammo < 1;
  const weaponIndex = useSpare ? 0 : driver.weapon;
  const weapon = WEAPONS[weaponIndex];
  if (driver.gunWait > 0 || (useSpare && driver.spare < 1) || driver.stun > 0 || driver.fin != null) {
    return false;
  }
  driver.gunWait = weapon.wait;
  if (useSpare) {
    driver.spare = 0;
  } else {
    driver.ammo--;
  }
  const target =
    weapon.id === 'homing' || weapon.id === 'mega'
      ? rivalAhead(driver) || findTarget(driver)
      : findTarget(driver);
  // The triple rocket sends three, a little to each side.
  const angles = weapon.id === 'triple' ? [-0.13, 0, 0.13] : [0];
  for (const angle of angles) {
    launchShot(driver, weaponIndex, angle, target);
  }
  if (net && race.mp) {
    tellFriends({ k: 'shot', o: driver.id, w: weaponIndex, t: target ? target.id : null });
  }
  return true;
}

// Makes one shot fly.
function launchShot(driver, weaponIndex, angle, target) {
  const weapon = WEAPONS[weaponIndex];
  const scale = weaponScale();
  const id = weapon.id;
  const mesh = new THREE.Mesh(arms.shapes[id], id === 'gun' ? arms.glow : arms.material);
  mesh.scale.setScalar(scale * (id === 'mega' ? 2.1 : id === 'mine' ? 1.5 : 1.15));
  const side = id === 'gun' && driver.kind !== 'car' ? (driver.ammo % 2 ? 0.6 : -0.6) * scale : 0;
  const yaw = driver.yaw + angle;
  const pitch = driver.kind === 'heli' ? 0 : driver.free ? driver.pitch : 0;
  const forward = id === 'mine' ? -3.2 : 2.2;
  const speed =
    id === 'mine' ? 0 : Math.max(0, driver.v) + weapon.speed * (world.fly ? 2.4 : world.water ? 0.9 : 1);
  const shot = {
    n: shotNumber++,
    weapon,
    owner: driver,
    target,
    mesh,
    x: driver.x + Math.sin(driver.yaw) * forward * scale + Math.cos(driver.yaw) * side,
    y: driver.y + (driver.free ? 0 : 0.85),
    z: driver.z + Math.cos(driver.yaw) * forward * scale - Math.sin(driver.yaw) * side,
    yaw,
    pitch,
    speed,
    life: weapon.life * (world.fly ? 1.4 : 1),
    age: 0
  };
  scene.add(mesh);
  shots.push(shot);
  if (isHeard(driver)) {
    id === 'gun'
      ? sound.gun()
      : id === 'mine'
        ? sound.beep(260, 0.12)
        : sound.launch(id === 'mega' ? 1 : 0.6);
  }
  if (target === player && driver !== player && id !== 'gun') {
    showPop('Missile behind you!');
    sound.beep(1400, 0.1);
    vibrate([40, 40, 40]);
  }
}

// Only sounds close to you are played.
const isHeard = thing => Math.hypot(thing.x - player.x, thing.z - player.z) < (world.fly ? 500 : 90);

// Turns an angle towards another one, by at most step.
const turnTowards = (from, to, step) => wrap(from + clamp(wrap(to - from), -step, step));

// Moves every shot, and checks if it hits somebody or something.
function moveShots(dt) {
  const scale = weaponScale();
  for (const shot of shots.slice()) {
    const { weapon, mesh, target } = shot;
    shot.age += dt;
    shot.life -= dt;
    const oldX = shot.x;
    const oldY = shot.y;
    const oldZ = shot.z;
    const flat = !shot.owner.free;
    if (weapon.id === 'mine') {
      // A mine lies still and bobs a little.
      const floor = flat ? world.ground(shot.x, shot.z) + 0.45 : shot.y;
      mesh.position.set(shot.x, floor + Math.sin(shot.age * 3) * 0.08 * scale, shot.z);
      mesh.rotation.y += dt * 1.5;
      shot.y = floor;
    } else {
      // STEER TOWARDS THE TARGET. A homing missile first follows the course, until it is close.
      if (target && target.fin == null && shot.age > 0.12) {
        let aimX = target.x;
        let aimY = target.y;
        let aimZ = target.z;
        const far = Math.hypot(aimX - shot.x, aimZ - shot.z);
        if (weapon.turn > 2 && far > 45 * scale) {
          const point = nearestPoint(shot);
          const ahead = (point + Math.round((18 * scale) / world.ds)) % world.M;
          aimX = world.px[ahead];
          aimZ = world.pz[ahead];
          aimY = flat ? aimY : world.py[ahead];
        }
        shot.yaw = turnTowards(shot.yaw, Math.atan2(aimX - shot.x, aimZ - shot.z), weapon.turn * dt);
        if (!flat) {
          const wanted = Math.atan2(aimY - shot.y, Math.hypot(aimX - shot.x, aimZ - shot.z));
          shot.pitch = turnTowards(shot.pitch, wanted, (weapon.turn + 1) * dt);
        }
      }
      const step = shot.speed * dt;
      shot.x += Math.sin(shot.yaw) * Math.cos(shot.pitch) * step;
      shot.z += Math.cos(shot.yaw) * Math.cos(shot.pitch) * step;
      if (flat) {
        // On land and sea it follows the ground, just above it.
        const floor = world.ground(shot.x, shot.z) + 0.75;
        shot.y = Math.max(floor, shot.y - 9 * dt);
        shot.pitch = Math.atan2(shot.y - oldY, step || 1);
      } else {
        shot.y += Math.sin(shot.pitch) * step;
        if (shot.owner.kind === 'sub') {
          shot.y = Math.min(shot.y, -0.2);
        }
      }
      mesh.position.set(shot.x, shot.y, shot.z);
      mesh.rotation.set(-shot.pitch, shot.yaw, 0, 'YXZ');
      if (weapon.id !== 'gun') {
        trailSmoke(shot, scale);
      }
    }
    // DID IT HIT SOMEBODY? Checks the whole way it moved in this step, because it is fast.
    let victim = null;
    for (const driver of drivers) {
      const ownMine = driver === shot.owner && (weapon.id !== 'mine' || shot.age < 2.5);
      if (ownMine || driver.fin != null || driver.wrecked) {
        continue;
      }
      const reach = HIT_SIZE[driver.kind] * (weapon.id === 'mine' ? 1.35 : 1);
      if (distanceToPath(driver, oldX, oldY, oldZ, shot) < reach) {
        victim = driver;
        break;
      }
    }
    const age = shot.age > 0.15 && weapon.id !== 'mine';
    const wall =
      age && (world.hits(shot.x, shot.z, 0.2, shot.y) || (!flat && shot.y < world.at(shot.x, shot.z)));
    if (victim || wall || shot.life <= 0) {
      if (victim || wall || weapon.blast) {
        explode(shot, victim);
      }
      shot.mesh.removeFromParent();
      shots = shots.filter(s => s !== shot);
    }
  }
}

// The course point closest to a shot. Each shot remembers the last one, so it only looks a little further.
function nearestPoint(shot) {
  const from = shot.point ?? shot.owner.idx;
  let best = from;
  let bestDistance = 1e9;
  for (let k = -2; k < 24; k++) {
    const point = (from + k + world.M) % world.M;
    const d = (world.px[point] - shot.x) ** 2 + (world.pz[point] - shot.z) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = point;
    }
  }
  shot.point = best;
  return best;
}

// The shortest distance from a driver to the line that a shot just flew.
function distanceToPath(driver, x0, y0, z0, shot) {
  const dx = shot.x - x0;
  const dy = shot.y - y0;
  const dz = shot.z - z0;
  const length = dx * dx + dy * dy + dz * dz || 1;
  const middle = driver.free ? 0 : 0.6;
  const t = clamp(
    ((driver.x - x0) * dx + (driver.y + middle - y0) * dy + (driver.z - z0) * dz) / length,
    0,
    1
  );
  return Math.hypot(x0 + dx * t - driver.x, y0 + dy * t - driver.y - middle, z0 + dz * t - driver.z);
}

// The flame and smoke behind a missile, or bubbles under water.
function trailSmoke(shot, scale) {
  const deep = shot.owner.kind === 'sub';
  const back = 0.5 * scale;
  const x = shot.x - Math.sin(shot.yaw) * back;
  const z = shot.z - Math.cos(shot.yaw) * back;
  const shake = () => (Math.random() - 0.5) * 1.2;
  if (deep) {
    addPuff(x, shot.y, z, shake(), 1, shake(), 0.35, 0.9, 0.7, -0.4, litColor([0.8, 0.95, 1]));
    return;
  }
  const big = shot.weapon.id === 'mega' ? 1.8 : 1;
  addPuff(x, shot.y, z, shake(), shake(), shake(), 0.5 * scale * big, 0.1, 0.9, 0, [2.6, 1.1, 0.25]);
  addPuff(
    x,
    shot.y,
    z,
    shake(),
    0.5,
    shake(),
    0.55 * scale * big,
    0.6,
    0.35,
    -0.3,
    litColor([0.85, 0.85, 0.88])
  );
}

// BOOM. Fire, smoke and sparks, and damage for everyone close enough.
function explode(shot, victim) {
  const { weapon } = shot;
  const scale = weaponScale();
  const big = weapon.id === 'mega' ? 2.6 : weapon.id === 'gun' ? 0.35 : 1;
  const overWater = world.water || (world.fly && world.at(shot.x, shot.z) < 0 && shot.y < 12);
  const count = Math.round(weapon.id === 'gun' ? 3 : 20 * Math.min(big, 1.8));
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * TAU;
    const out = Math.random() * 9 * scale * Math.sqrt(big);
    const up = Math.random() * 7 * scale;
    const fire = i < count * 0.55;
    addPuff(
      shot.x,
      shot.y,
      shot.z,
      Math.cos(angle) * out,
      up,
      Math.sin(angle) * out,
      (fire ? 1.1 : 1.7) * scale * big * (0.6 + Math.random() * 0.6),
      fire ? 0.28 + Math.random() * 0.2 : 0.9 + Math.random() * 0.5,
      fire ? 0.95 : 0.5,
      fire ? 2 : -0.5,
      fire ? [3.2, 1.5 - Math.random() * 0.7, 0.25] : litColor([0.25, 0.24, 0.24])
    );
  }
  if (overWater && weapon.id !== 'gun') {
    if (shot.y > -3) {
      bigSplash(shot.x, shot.z, big * (world.fly ? 2 : 1));
    }
  }
  const d = Math.hypot(shot.x - player.x, shot.z - player.z) / scale;
  if (weapon.id !== 'gun' && d < 70) {
    sound.boom(clamp(1.15 - d / 75, 0.1, 1) * Math.min(1, 0.6 * big));
    player.shake = Math.max(player.shake, clamp(0.7 - d / 30, 0, 0.7));
  }
  if (victim) {
    damageDriver(victim, weapon, shot.owner);
  }
  if (weapon.blast) {
    for (const other of drivers) {
      const distance = Math.hypot(other.x - shot.x, other.y - shot.y, other.z - shot.z);
      if (other !== victim && other !== shot.owner && distance < weapon.blast * scale) {
        damageDriver(other, { ...weapon, damage: 60 }, shot.owner);
      }
    }
  }
}

// ---------- damage ----------
// SOMEBODY IS HIT. With friends, everybody decides over their own ride, so the same hit never counts twice.
function damageDriver(driver, weapon, by) {
  if (!driver.own || driver.safe > 0 || driver.wrecked || driver.fin != null) {
    return;
  }
  if (driver.shieldT > 0) {
    driver.shieldT = 0;
    driver.safe = 0.8;
    if (driver === player) {
      showPop('Shield saved you');
      sound.beep(420, 0.3);
    }
    return;
  }
  driver.health -= weapon.damage;
  driver.hurtAt = performance.now();
  const wrecked = driver.health <= 0;
  driver.wrecked = wrecked;
  if (wrecked || weapon.stun) {
    driver.stun = wrecked ? WRECK_TIME : weapon.stun;
    driver.spinT = 0;
    // On easy, rivals give you more time before the next hit.
    const extra = driver === player && !race.mp ? [3, 1.5, 0][race.go.d] : 0;
    driver.safe = driver.stun + SAFE_TIME + extra;
    if (!driver.free) {
      // Thrown into the air a little, and most of the speed is gone.
      driver.vy = wrecked ? 7 : 4.5;
      driver.vx *= 0.35;
      driver.vz *= 0.35;
    }
  } else if (!driver.free) {
    driver.vx *= 0.975;
    driver.vz *= 0.975;
  }
  if (driver === player) {
    driver.shake = 0.9;
    vibrate(wrecked ? [80, 50, 120] : weapon.stun ? 60 : 10);
    if (weapon.stun || wrecked) {
      showMessage(wrecked ? 'Wrecked!' : 'Hit!', wrecked ? 1.6 : 0.8);
    }
  }
  if (by === player && driver !== player) {
    creditHit(driver, wrecked, weapon);
  }
  if (net && race.mp && by && !by.own && by.human) {
    tellFriends({
      k: 'hit',
      t: by.id,
      v: driver.id,
      x: wrecked ? 1 : 0,
      w: WEAPONS.findIndex(q => q.id === weapon.id)
    });
  }
}

// YOU HIT SOMEBODY: points, and coins. 3 for a hit, 12 for a wreck.
function creditHit(driver, wrecked, weapon) {
  if (!run || (!wrecked && !weapon.stun)) {
    return;
  }
  const coins = wrecked ? 12 : 3;
  run.r.hits++;
  run.r.wrecks += wrecked ? 1 : 0;
  run.r.coins += coins;
  award(wrecked ? 'Wrecked ' + driver.name : 'Hit ' + driver.name, wrecked ? 220 : 120, 0.12);
  sound.coin(wrecked ? 7 : 3);
}

// Counts down for one driver: spinning, waiting, the shield, and the free missile that reloads.
function updateDamage(driver, dt) {
  driver.gunWait -= dt;
  driver.safe = Math.max(0, driver.safe - dt);
  driver.shieldT = Math.max(0, driver.shieldT - dt);
  if (driver.stun > 0) {
    driver.stun -= dt;
    driver.spinT += dt;
    if (driver.wrecked && Math.random() < dt * 40) {
      const scale = weaponScale();
      addPuff(
        driver.x,
        driver.y + 0.8,
        driver.z,
        (Math.random() - 0.5) * 2,
        2 * scale,
        (Math.random() - 0.5) * 2,
        1.3 * scale,
        1,
        0.5,
        -0.5,
        Math.random() < 0.3 ? [2.2, 0.8, 0.15] : litColor([0.2, 0.2, 0.2])
      );
    }
    if (driver.stun <= 0 && driver.wrecked) {
      // Repaired, and back in the race.
      driver.wrecked = false;
      driver.health = 100;
      if (driver === player) {
        putBackOnCourse(driver);
        showPop('Repaired');
      }
    }
  }
  // Mini missiles come back by themselves: one every 5 seconds.
  const room = driver.weapon === 0 ? driver.ammo < WEAPONS[0].ammo : driver.spare < 1;
  if (room && (driver.reload += dt) > 5) {
    driver.reload = 0;
    if (driver.weapon === 0) {
      driver.ammo++;
    } else {
      driver.spare = 1;
    }
  }
  // Slowly repaired when nobody has hit you for a while.
  if (driver.health < 100 && !driver.wrecked && performance.now() - (driver.hurtAt || 0) > 6000) {
    driver.health = Math.min(100, driver.health + dt * 6);
  }
}

// What a driver can do while spinning: nothing but brake.
const STUNNED = { st: 0, up: 0, gas: 0, br: 1, hb: 0, nos: 0 };

// The turning of the 3D model while it spins, and the shield bubble around it.
function drawDamage(driver) {
  if (driver.stun > 0) {
    // Two full turns that get slower. Aircraft and submarines roll instead.
    const turn = (1 - Math.exp(-driver.spinT * 2.6)) * TAU * 2;
    if (driver.free) {
      driver.mod.body.rotation.z += turn;
    } else {
      driver.mod.g.rotation.y += turn;
    }
  }
  if (driver.shieldT > 0 && !driver.bubble) {
    driver.bubble = new THREE.Mesh(arms.shield, arms.bubble);
    driver.bubble.scale.setScalar(
      { car: 2.5, bike: 1.6, f1: 2.9, boat: 3.1, sub: 3.3, plane: 7, heli: 6 }[driver.kind]
    );
    driver.mod.g.add(driver.bubble);
  }
  if (driver.bubble) {
    driver.bubble.visible = driver.shieldT > 0 && (driver.shieldT > 2 || Math.sin(driver.shieldT * 22) > 0);
  }
}

// ---------- rivals shoot too ----------
function rivalShoots(rival, dt) {
  rival.nextShot -= dt;
  if (rival.nextShot > 0 || rival.stun > 0) {
    return;
  }
  const weapon = WEAPONS[rival.weapon];
  const wait = RIVAL_WAIT[race.go.d] * (0.7 + Math.random() * 0.7);
  if (weapon.id === 'mine') {
    // Drops a mine when somebody is close behind.
    const followed = drivers.some(o => o !== rival && o.prog < rival.prog && o.prog > rival.prog - 30);
    if (followed) {
      rival.ammo = 1;
      fireWeapon(rival);
    }
    rival.nextShot = followed ? wait : 1;
    return;
  }
  const target = weapon.id === 'homing' ? rivalAhead(rival) : findTarget(rival, 0.2);
  if (!target) {
    rival.nextShot = 0.5;
    return;
  }
  if (weapon.id === 'gun') {
    // A burst of twelve bullets.
    rival.burst = (rival.burst || 0) + 1;
    rival.ammo = 1;
    fireWeapon(rival);
    rival.nextShot = rival.burst % 12 ? 0.09 : wait;
    return;
  }
  rival.ammo = 1;
  fireWeapon(rival);
  rival.nextShot = wait;
}

// ---------- item boxes ----------
// Rows of three boxes across the course. They refill your weapon, and sometimes give you a shield or boost.
const boxMaterial = new THREE.MeshStandardMaterial({
  emissive: 0xffffff,
  emissiveIntensity: 0.55,
  roughness: 0.3,
  map: paintCanvas(128, 128, g => {
    g.fillStyle = '#ff5a1f';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 12;
    g.strokeRect(6, 6, 116, 116);
    // A white rocket.
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(64, 20);
    g.quadraticCurveTo(86, 42, 80, 78);
    g.lineTo(96, 100);
    g.lineTo(74, 92);
    g.lineTo(54, 92);
    g.lineTo(32, 100);
    g.lineTo(48, 78);
    g.quadraticCurveTo(42, 42, 64, 20);
    g.fill();
    g.fillStyle = '#ff5a1f';
    g.beginPath();
    g.arc(64, 54, 9, 0, 7);
    g.fill();
  })
});
boxMaterial.emissiveMap = boxMaterial.map;
const boxShape = new THREE.BoxGeometry(1.15, 1.15, 1.15);
const boxMatrix = new THREE.Matrix4();
const boxTurn = new THREE.Quaternion();
const boxAxis = new THREE.Vector3(0.3, 1, 0.1).normalize();

// Places the boxes for this race.
function placeItemBoxes() {
  clearWeapons();
  if (!weaponsOn()) {
    return;
  }
  const deep = player.free;
  const gap = world.fly ? 5 : deep ? 2 : 3;
  const rows = deep ? Math.floor(world.rings.length / 2) : clamp(Math.round(world.len / 330), 5, 10);
  const wide = world.fly ? 24 : deep ? 4.2 : 3.1 * world.wide;
  for (let row = 0; row < rows; row++) {
    // In the air and under water they hang halfway between two rings.
    const point = deep
      ? Math.round(((row * 2 + 1.5) / world.rings.length) * world.M) % world.M
      : Math.round(((row + 0.55) / rows) * world.M) % world.M;
    for (const side of [-1, 0, 1]) {
      const yaw = world.yaw[point];
      const x = world.px[point] + Math.cos(yaw) * side * wide;
      const z = world.pz[point] - Math.sin(yaw) * side * wide;
      const y = deep ? world.py[point] : (world.water ? 0 : world.ground(x, z)) + 1.25;
      itemBoxes.push({ x, y, z, wait: 0, reach: gap * 1.15, turn: point + side });
    }
  }
  boxMesh = new THREE.InstancedMesh(boxShape, boxMaterial, itemBoxes.length);
  boxMesh.frustumCulled = false;
  scene.add(boxMesh);
}

// Takes away all shots and boxes.
function clearWeapons() {
  shots.forEach(shot => shot.mesh.removeFromParent());
  shots = [];
  itemBoxes = [];
  aimed = null;
  if (boxMesh) {
    boxMesh.removeFromParent();
    boxMesh.dispose();
    boxMesh = null;
  }
}

// Turns the boxes, and gives the content to whoever drives through one.
function updateItemBoxes(dt) {
  if (!boxMesh) {
    return;
  }
  const time = shaderValues.uTime.value;
  const size = world.fly ? 5 : player.free ? 1.6 : 1;
  itemBoxes.forEach((box, i) => {
    box.wait = Math.max(0, box.wait - dt);
    const scale = size * (box.wait > 0.4 ? 0 : 1 - box.wait / 0.4);
    const y = box.y + Math.sin(time * 2 + i) * 0.12 * size;
    boxTurn.setFromAxisAngle(boxAxis, time * 1.6 + box.turn);
    boxMesh.setMatrixAt(
      i,
      boxMatrix.compose(tempVector.set(box.x, y, box.z), boxTurn, new THREE.Vector3(scale, scale, scale))
    );
    if (box.wait > 0) {
      return;
    }
    for (const driver of drivers) {
      if (
        Math.hypot(driver.x - box.x, driver.z - box.z) < box.reach &&
        Math.abs(driver.y - box.y) < box.reach + 1.5
      ) {
        // Empty for 6 seconds.
        box.wait = 6;
        openBox(driver, box);
        break;
      }
    }
  });
  boxMesh.instanceMatrix.needsUpdate = true;
}

// What is in the box? Always ammunition. One in four also has a shield, and one in four fills your boost.
function openBox(driver, box) {
  const weapon = WEAPONS[driver.weapon];
  driver.ammo = Math.min(weapon.ammo * 2, driver.ammo + weapon.ammo);
  const luck = Math.random();
  // A player in the back half of the field gets a shield more often.
  const behind = driver === player && raceOrder().indexOf(player) >= drivers.length / 2;
  if (luck < (behind ? 0.4 : 0.25)) {
    driver.shieldT = 12;
  }
  if (driver !== player) {
    return;
  }
  for (let i = 0; i < 12; i++) {
    const s = weaponScale() * 5;
    addPuff(
      box.x,
      box.y,
      box.z,
      (Math.random() - 0.5) * s,
      Math.random() * s,
      (Math.random() - 0.5) * s,
      0.4 * weaponScale(),
      0.5,
      0.9,
      3,
      [2.2, 1, 0.3]
    );
  }
  let text = weapon.name + ' +' + weapon.ammo;
  if (driver.shieldT === 12) {
    text = 'Shield!';
  } else if (luck > 0.75) {
    run.nos = 1;
    text = 'Full boost!';
  }
  showPop(text);
  sound.coin(5);
  vibrate(20);
}

// ---------- every frame ----------
let fireWasDown = false;
let emptyUntil = 0;
function updateWeapons(dt, time) {
  if (!weaponsOn()) {
    return;
  }
  if (time >= 0) {
    for (const driver of drivers) {
      updateDamage(driver, dt);
      if (driver.bot != null && driver.own && driver.fin == null && time > 5000) {
        rivalShoots(driver, dt);
      }
    }
    // Your Fire button. Hold it for the machine gun; the others need one press for each shot.
    if (controls.fire && player.fin == null && race.state === 'race') {
      const gun = WEAPONS[player.weapon].id === 'gun';
      if (gun || !fireWasDown) {
        if (!fireWeapon(player) && !fireWasDown && player.ammo + player.spare < 1 && time > emptyUntil) {
          emptyUntil = time + 4000;
          showPop('Empty. Take a box');
          sound.beep(180, 0.15);
        }
      }
    }
    fireWasDown = !!controls.fire;
  }
  moveShots(dt);
  updateItemBoxes(dt);
  drivers.forEach(drawDamage);
  aimed = player.fin == null && !player.wrecked ? findTarget(player) : null;
  drawWeaponHud();
}

// The health bar, the number on the Fire button, and the red marker around the rival you aim at.
function drawWeaponHud() {
  const health = clamp(player.health, 0, 100);
  $('hp').style.setProperty('--h', health + '%');
  $('hp').style.setProperty('--c', health > 60 ? '#62e280' : health > 30 ? '#ffc42e' : '#ff5a3c');
  setText($('ammoN'), String(player.ammo || player.spare));
  $('tFire').classList.toggle('empty', player.ammo + player.spare < 1);
  const lock = $('lock');
  lock.hidden = !aimed;
  if (aimed) {
    tempVector.set(aimed.x, aimed.y + (aimed.free ? 0 : 0.7), aimed.z).project(camera);
    lock.style.transform = `translate(${((tempVector.x * 0.5 + 0.5) * screenW).toFixed(1)}px,${((-tempVector.y * 0.5 + 0.5) * screenH).toFixed(1)}px)`;
    lock.style.setProperty('--h', clamp(aimed.health, 0, 100) + '%');
  }
}

// ---------- with friends ----------
// Sends a shot or a hit to the others. They are numbered, so that nobody reads the same one twice.
let sentEvents = [];
let eventNumber = 0;
function tellFriends(event) {
  sentEvents.push({ n: ++eventNumber, ...event });
  sentEvents = sentEvents.slice(-8);
  net.set({ ev: sentEvents, rid: race.go.id });
}

// Reads the shots and hits of one friend.
function readFriendEvents(friend, events) {
  if (!Array.isArray(events) || !weaponsOn()) {
    return;
  }
  for (const event of events.slice(-8)) {
    if (!event || !isNumber(event.n) || event.n <= (friend.seenEvent || 0)) {
      continue;
    }
    friend.seenEvent = event.n;
    const weaponIndex = event.w | 0;
    const weapon = WEAPONS[weaponIndex];
    if (!weapon) {
      continue;
    }
    if (event.k === 'shot') {
      // The friend's own ride, or one of the rivals that the friend's phone runs.
      const shooter = drivers.find(d => d.id === event.o);
      const target = drivers.find(d => d.id === event.t) || null;
      if (shooter && !shooter.own && shots.length < 80) {
        for (const angle of weapon.id === 'triple' ? [-0.13, 0, 0.13] : [0]) {
          launchShot(shooter, weaponIndex, angle, target);
        }
      }
    } else if (event.k === 'hit' && event.t === player.id) {
      const victim = drivers.find(d => d.id === event.v);
      if (victim) {
        creditHit(victim, !!event.x, weapon);
      }
    }
  }
}
