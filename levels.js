// PLAYING THE LEVELS. The list of levels is in levellist.js, the obstacles are in obstacles.js,
// and the gates, pit boxes and other marks are in marks.js. This file puts them together:
//   startLevel()    starts a level            planObstacles()  decides where the obstacles stand
//   updateLevel()   checks the rules          levelTasks()     what you must do, and how far you are
//   endLevel()      you made it, or not       refreshLevels()  the cards on the start screen
'use strict';

const LEVEL_COUNT = 20;
const START_HEARTS = 3;
const isFree = kind => MOVES[kind] === 'air' || MOVES[kind] === 'deep';

// The facts of level n in a group, with the values that are not in the list filled in.
// hard goes from 0 (level 1) to 1 (level 20). Later levels have faster obstacles, smaller openings and less time.
function levelFacts(id, n) {
  const level = LEVELS[id][n - 1];
  const hard = (n - 1) / (LEVEL_COUNT - 1);
  return {
    hearts: START_HEARTS,
    hold: 2,
    ...level,
    id,
    n,
    hard,
    // Races against rivals have no clock. Everything else does.
    clock: !level.rivals,
    spare: level.spare || lerp(1.62, 1.45, hard),
    pace: lerp(0.75, 1.5, hard),
    room: 1 - hard
  };
}

// 'block:6 slick:3' becomes [['block', 6], ['slick', 3]].
const readObstacles = text =>
  (text || '')
    .split(' ')
    .filter(Boolean)
    .map(part => [part.split(':')[0], +part.split(':')[1]]);

// HOW FAST YOU CAN DRIVE HERE. Returns the time (seconds) when a careful driver in the slowest ride of this kind
// reaches each course point. We use it for the length of the level, and to space the obstacles.
// With rides = [your own ride] it is the time for the clock.
function paceOfCourse(kind, pointsMax, rides = RIDES[kind]) {
  const free = isFree(kind);
  const top = Math.min(...rides.map(r => (free ? r.v : r.vmax))) * (free ? 1 : 0.86);
  const power = free ? 30 : Math.min(...rides.map(r => r.acc)) * 0.62;
  const times = [0];
  let v = free ? top * 0.8 : 2;
  for (let i = 1; i <= pointsMax; i++) {
    const limit = free ? top : Math.min(top, world.vmax[i % world.M] * 0.84);
    const gain = power * Math.max(0, 1 - (v / top) ** 2);
    v = Math.min(limit, Math.sqrt(v * v + 2 * gain * world.ds));
    v = Math.max(v, 4);
    times.push(times[i - 1] + world.ds / v);
  }
  return times;
}

// The course point that you reach after t seconds.
function pointAtTime(times, t) {
  let i = 0;
  while (i < times.length - 1 && times[i] < t) {
    i++;
  }
  return i;
}

// PLACES THE OBSTACLES in rows. The same level always looks the same, because the random numbers start from the level.
// There is always a way through: every row keeps an opening, and it is near the opening of the row before.
// busy = parts of the course [from, to] that must stay free. ways = where the openings are, for the computer drivers.
function planObstacles(facts, kind, times, endPoint, half, scale, busy) {
  const sky = isFree(kind);
  const r = seededRandom(facts.n * 977 + facts.id.charCodeAt(0) * 131 + facts.id.length * 7);
  const plain = sky ? 'ball' : 'block';
  // How many of one kind stand in one row.
  const most = { block: [2, 4], ball: [2, 4], slick: [1, 2], roller: [1, 2], rocket: [1, 2], lift: [1, 2] };
  const rows = [];
  for (const [type, count] of readObstacles(facts.obs)) {
    const [low, high] = most[type] || [1, 1];
    const size = Math.round(lerp(low, high, facts.hard));
    for (let rest = count; rest > 0; rest -= size) {
      rows.push({ type, n: Math.min(size, rest) });
    }
  }
  // Mix the rows, but start with an easy one.
  for (let i = rows.length - 1; i > 0; i--) {
    const j = (r() * (i + 1)) | 0;
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  const easy = rows.findIndex(row => row.type === plain);
  if (easy > 0) {
    rows.unshift(...rows.splice(easy, 1));
  }
  // The free places on the course, a tenth of a second apart.
  const total = times[endPoint];
  const places = [];
  for (let t = 4; t < total - 1.2; t += 0.1) {
    const at = pointAtTime(times, t);
    if (!busy.some(([from, to]) => at >= from && at <= to)) {
      places.push(at);
    }
  }
  const bridges = world.def.kind === 'river' ? [0.115, 0.48] : [];
  const plan = [];
  const ways = [];
  const add = (type, at, o) =>
    plan.push({ type, at, area: facts.id, a: 0, u: 0, phase: r() * 6.28, speed: facts.pace, ...o });
  // The opening. On the ground it is measured in metres, in the sky in ring sizes.
  const opening = sky ? lerp(0.44, 0.64, facts.room) : lerp(2.45, 3.3, facts.room) * (scale > 1 ? 1.75 : 1);
  const reach = sky ? 0.62 : half - opening;
  let way = 0;
  const nextWay = () => (way = clamp(way + (r() - 0.5) * 2.3 * reach, -reach, reach));
  // A row of simple obstacles that leaves the opening free.
  const plainRow = (at, n) => {
    const free = nextWay();
    if (sky) {
      // Around the opening, in a circle.
      const start = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const angle = start + (i * 6.28) / Math.max(2, n);
        const size = lerp(0.42, 0.3, facts.room);
        const d = opening + size + 0.04;
        add(plain, at, { a: free * 0.6 + Math.cos(angle) * d, u: Math.sin(angle) * d, r: size });
      }
      return;
    }
    const width = 1.2 * scale;
    const spots = [];
    for (let a = -half + width; a <= half - width + 0.01; a += width * 2) {
      if (Math.abs(a - free) > opening + width) {
        spots.push(a);
      }
    }
    // The spots nearest to the opening first, so you have to aim.
    spots.sort((p, q) => Math.abs(p - free) - Math.abs(q - free));
    for (let i = 0; i < n; i++) {
      // If the row is full, the rest stands right behind it.
      const layer = Math.floor(i / Math.max(1, spots.length));
      add(plain, at + Math.ceil((layer * 1.5 * scale) / world.ds), { a: spots[i % spots.length] ?? half });
    }
  };
  rows.forEach((row, k) => {
    // Every row gets its own part of the course, and stands on the straightest spot there.
    // A narrow opening in the middle of a sharp bend would not be fair.
    const slot = places.length / rows.length;
    let at = places[Math.min(places.length - 1, Math.floor((k + 0.2 + r() * 0.3) * slot))];
    if (!sky) {
      const bend = p => Math.abs(world.k[p % world.M]) + Math.abs(world.k[(p + world.M - 6) % world.M]) * 0.7;
      for (let i = Math.floor((k + 0.1) * slot); i < (k + 0.68) * slot && i < places.length; i++) {
        if (bend(places[i]) < bend(at) - 0.001) {
          at = places[i];
        }
      }
    }
    const n = row.n;
    let type = row.type;
    // Low bridges over the river: nothing tall there.
    if (bridges.some(b => Math.abs((at % world.M) / world.M - b) < 0.012)) {
      type = plain;
    }
    const behind = Math.max(1, pointAtTime(times, times[at] + 0.28) - at);
    if (type === plain) {
      plainRow(at, n);
    } else if (type === 'slick') {
      const free = nextWay();
      const sides = free > 0 ? [-1, 1] : [1, -1];
      for (let i = 0; i < n; i++) {
        add(type, at + i, { a: clamp(free + sides[i] * (opening + 1.5 * scale), -half, half) });
      }
    } else if (type === 'slider' || type === 'lift' || type === 'slide') {
      const phase = r() * 6.28;
      for (let i = 0; i < n; i++) {
        add(type, at + i * behind, {
          phase: phase + i * 2.1,
          speed: facts.pace * (0.9 + r() * 0.3),
          r: lerp(0.46, 0.36, facts.room),
          a: type === 'lift' ? (i - (n - 1) / 2) * 0.95 : 0,
          u: type === 'slide' ? (r() - 0.5) * 0.5 : 0
        });
      }
    } else if (type === 'roller' || type === 'rocket') {
      const swap = r() < 0.5 ? -1 : 1;
      for (let i = 0; i < n; i++) {
        add(type, at + i * behind, {
          a: (i ? 0.62 : -0.62 * r()) * swap * (sky ? 0.8 : half),
          u: sky ? (r() - 0.5) * 0.5 : 0,
          speed: facts.pace * (sky ? Math.min(...RIDES[kind].map(ride => ride.v)) * 0.22 : 7),
          wake: sky ? 9 * scale : kind === 'f1' ? 120 : 80
        });
      }
    } else if (type === 'gate' || type === 'wall') {
      add(type, at, { a: nextWay(), u: sky ? (r() - 0.5) * 0.7 : 0, gap: opening });
    } else if (type === 'mover') {
      way = 0;
      add(type, at, {
        u: sky ? (r() - 0.5) * 0.5 : 0,
        slides: reach * 0.75,
        gap: opening * 1.1,
        speed: facts.pace * 0.55
      });
    } else {
      // Spinning bars, hammers, lasers, crushers, windmills and circling balls.
      way = 0;
      const fast = { laser: 0.62, jaws: 1.1, mill: 0.7, orbit: 0.7 }[type] || 1;
      const turn = type === 'hammer' || type === 'laser' || type === 'jaws' || r() < 0.5 ? 1 : -1;
      add(type, at, { gap: opening * 0.95, speed: facts.pace * fast * turn });
    }
    ways.push({ at, a: way });
  });
  return { plan: plan.sort((p, q) => p.at - q.at), ways };
}

// ---------- starting ----------
// How many levels are open: all that you have finished, and two more. So one hard level never stops you.
function openLevels(id) {
  const stars = saveFile.levels(id);
  let first = 0;
  while (stars[first]) {
    first++;
  }
  let last = 0;
  stars.forEach((s, i) => s && (last = i + 1));
  return Math.min(LEVEL_COUNT, Math.max(first + 2, last));
}

// The level to play next: the first one that is not finished.
function nextLevel(id) {
  const stars = saveFile.levels(id);
  for (let i = 0; i < LEVEL_COUNT; i++) {
    if (!stars[i]) {
      return i + 1;
    }
  }
  return LEVEL_COUNT;
}

// The level that is chosen on the start screen.
const chosenLevel = id => clamp((settings.lv || {})[id] || nextLevel(id), 1, openLevels(id));

// STARTS LEVEL n in a group. In areas with two kinds of ride the level decides which kind you need.
async function startLevel(id, n) {
  const facts = levelFacts(id, n);
  const kind = facts.kind || GROUPS.find(g => g.id === id).kinds[0];
  settings.lv = { ...settings.lv, [id]: n };
  settings.kind = kind;
  settings['in_' + id] = kind;
  settings.s = facts.s;
  settings.t = facts.t;
  save();
  await startRace(
    {
      s: facts.s,
      t: facts.t,
      l: facts.laps || 1,
      a: facts.rivals || 0,
      d: facts.d || 0,
      m: 3,
      w: facts.hits ? 1 : 0,
      level: [id, n],
      k: kind,
      veh: settings[kind],
      grid: ['me']
    },
    performance.now() + 3600
  );
}

// Called by startRace when the world is ready: makes the obstacles, the marks and the clock.
function prepareLevel([id, n]) {
  const facts = levelFacts(id, n);
  const kind = player.kind;
  const sky = player.free;
  // Everything is bigger on the water. In the air, 1 means the size of a ring.
  const scale = sky ? (world.fly ? 21 : SUB_RING) : world.water ? 1.6 : 1;
  const half = sky ? 1 : world.water ? HALF_SEA_LANE - 0.6 : HALF_ROAD - 0.4;
  const times = paceOfCourse(kind, world.M * Math.max(3, facts.laps || 0));
  const endPoint = facts.knock ? 1e6 : facts.laps ? facts.laps * world.M : pointAtTime(times, facts.sec);
  const lastPoint = Math.min(endPoint, world.M * 3);
  const marks = Marks.plan(facts, times, lastPoint, half, sky);
  // Big ramps are only there in races, and in levels where you must jump.
  extras.showRamps(!!facts.rivals);
  if (facts.jumps) {
    extras.levelRamps(facts.jumps + 3, lastPoint);
    // Keep the ramps free, before and after.
    for (const ramp of extras.ramps.filter(ramp => !ramp.off)) {
      marks.busy.push([ramp.m - Math.round(28 / world.ds), ramp.m + Math.round(45 / world.ds)]);
    }
  }
  const { plan, ways } = facts.obs
    ? planObstacles(facts, kind, times, lastPoint, half, scale, marks.busy)
    : { plan: [], ways: [] };
  Obstacles.build(plan, endPoint, sky, scale, half);
  Marks.build(marks.list, sky, scale, half, kind);
  if (facts.fog) {
    scene.fog.density *= facts.fog;
  }
  // The clock: the time of a good run, some spare time, and the time for stopping and for slow parts.
  const pause = (facts.stops || 0) * (facts.hold + (sky ? 7 : 5)) + marks.slowTime;
  const own = paceOfCourse(kind, lastPoint, [player.model]);
  // The rings make aircraft faster, so they get less time.
  const clockTime = own[lastPoint] * (sky && world.fly ? lerp(0.82, 1, facts.hard) : 1);
  const limit = Math.round(clockTime * facts.spare + 3 + pause * lerp(1.3, 1.1, facts.hard));
  race.level = {
    ...facts,
    sky,
    endPoint,
    ways,
    limit,
    left: limit,
    gold: Math.round(limit * 0.82),
    full: facts.hearts,
    lostHearts: 0,
    safe: 0,
    away: 0,
    speeding: 0,
    half: half * (sky ? scale : 1),
    rivalTop:
      Math.min(...RIDES[kind].map(ride => ride.vmax || ride.v)) *
      [0.74, 0.84, 0.93][facts.d || 0] *
      (world.def.lake ? 0.88 : 1),
    nextOut: facts.knock || 0,
    // How many you have done of each task.
    done: { gates: 0, missed: 0, stops: 0, surface: 0, items: 0, traps: 0, joker: 0 },
    lost: null
  };
  // Chasing: the rivals start ahead of you.
  const ahead = facts.ahead || (facts.hits ? (world.fly ? 260 : 45) : 0);
  if (ahead) {
    for (const rival of drivers) {
      if (rival.bot != null) {
        const point = Math.round((ahead + rival.bot * (world.fly ? 90 : 14)) / world.ds);
        rival.x = world.px[point];
        rival.z = world.pz[point];
        rival.y = rival.free ? world.py[point] : world.ground(rival.x, rival.z);
        rival.yaw = world.yaw[point];
        rival.idx = point;
        rival.prog = rival.s = point;
        rival.lane = 0;
      }
    }
  }
  drawHearts();
}

// Takes away the obstacles and the fog of the last level.
function clearLevel() {
  if (!race.level) {
    return;
  }
  Obstacles.clear();
  Marks.clear();
  if (extras) {
    extras.removeLevelRamps();
    extras.showRamps(true);
  }
  setTimeOfDay(loadedLight);
  race.level = null;
  drawHearts();
}

// ---------- the tasks ----------
// WHAT YOU MUST DO in a level. Used on the start screen, during the level and on the results screen.
// Each task: text, short (for the top of the screen), n of need, and ok.
function levelTasks(level) {
  const done = level.done || { gates: 0, missed: 0, stops: 0, surface: 0, items: 0, traps: 0, joker: 0 };
  const counted = (level.done && run && run.r) || { drift: 0, air: 0, skim: 0, hits: 0 };
  const list = [];
  const add = (text, short, n, need) =>
    list.push({ text, short, n: Math.min(need, Math.floor(n)), need, ok: n >= need });
  if (level.gates) {
    const how =
      { flat: ' with level wings', knife: ' on the wing edge', mix: ' (blue: level, red: on edge)' }[
        level.bank
      ] || '';
    // You do not need every gate, but a miss costs time.
    list.push({
      text: `${level.gates} gates${how}. A miss costs ${MISS_TIME} seconds`,
      short: 'Gates',
      n: done.gates,
      need: level.gates,
      ok: true
    });
  }
  if (level.joker) {
    add(
      `Take the purple ${{ bike: 'long-lap', water: 'long-lap' }[level.id] || 'joker'} gate once`,
      'Joker',
      done.joker,
      1
    );
  }
  if (level.stops) {
    const where = level.pit
      ? 'in the pit box'
      : level.kind === 'heli'
        ? 'above the landing pad'
        : 'in the green box';
    add(
      `Stop ${where}${level.stops > 1 ? ', ' + level.stops + ' times' : ''}. Hold for ${level.hold} seconds`,
      'Stops',
      done.stops,
      level.stops
    );
  }
  if (level.surface) {
    add(`Come up inside ${level.surface} floating rings`, 'Surface', done.surface, level.surface);
  }
  if (level.items) {
    add(
      `Take ${level.items[1]} of ${level.items[0]} ${level.items[2]}`,
      level.items[2][0].toUpperCase() + level.items[2].slice(1),
      done.items,
      level.items[1]
    );
  }
  if (level.trap) {
    add(
      `Pass ${level.trap[1]} of ${level.trap[0]} speed traps at ${level.trap[2]} km/h or more`,
      'Traps',
      done.traps,
      level.trap[1]
    );
  }
  if (level.drift) {
    add(`Drift ${level.drift} metres`, 'Drift', counted.drift, level.drift);
  }
  if (level.jumps) {
    add(`Land ${level.jumps} big jumps`, 'Jumps', counted.air, level.jumps);
  }
  if (level.low) {
    add(`Fly lower than 20 metres for ${level.low} seconds`, 'Low', counted.skim, level.low);
  }
  if (level.hits) {
    add(`Hit rivals ${level.hits} times`, 'Hits', counted.hits, level.hits);
  }
  return list;
}

// The rules that are not counted, as short texts.
function levelRules(level) {
  const rules = [];
  if (level.knock) {
    rules.push(`Every ${level.knock} seconds the last one is out. Be the last one left`);
  } else if (level.top) {
    rules.push(level.top === 1 ? 'Finish first' : `Finish in the top ${level.top} of ${level.rivals + 1}`);
  } else if (level.clock) {
    rules.push('Reach the green finish before the clock runs out');
  }
  if (level.slow) {
    rules.push(`${level.slow[2]}: ${level.slow[1]} km/h or slower between the yellow posts`);
  }
  if (level.limits) {
    rules.push('Stay on the track, or you lose a heart');
  }
  if (level.slip) {
    rules.push('Your boost fills up close behind a rival');
  }
  if (level.obs) {
    rules.push('Do not hit the obstacles');
  }
  return rules;
}

// The three stars: you made it, no hearts lost, and the gold star.
function goldRule(level, seconds) {
  if (level.clock) {
    return seconds ? `Faster than ${formatTime(seconds * 1000)}` : 'Faster than the gold time';
  }
  return level.top > 1 ? 'Finish first' : 'Make a x4 combo';
}

function levelStars(level) {
  const place = raceOrder().indexOf(player) + 1;
  const gold = level.clock
    ? level.limit - level.left <= level.gold
    : level.top > 1
      ? place === 1
      : run.r.combo >= 4;
  return [true, level.lostHearts === 0, gold];
}

// ---------- hearts ----------
// Draws your hearts under the boost bar.
function drawHearts() {
  const level = race.level;
  $('hearts').hidden = !level;
  if (level) {
    $('hearts').innerHTML = Array.from(
      { length: level.full },
      (_, i) => `<svg class="${i < level.hearts ? 'on' : ''}"><use href="#heart"/></svg>`
    ).join('');
    $('hearts').setAttribute('aria-label', `${level.hearts} hearts left`);
  }
}

// You lose a heart. why = a short text for the screen.
function loseHeart(why) {
  const level = race.level;
  level.hearts--;
  level.lostHearts++;
  // Nothing can hurt you for a moment, so one mistake never costs two hearts.
  level.safe = 1.8;
  drawHearts();
  run.combo = 0;
  sound.hit(20);
  vibrate(120);
  if (level.hearts <= 0) {
    endLevel('You lost all your hearts');
  } else {
    showMessage(`${why} ${level.hearts === 1 ? 'Last heart' : level.hearts + ' hearts left'}`, 1.4);
  }
}

// Called in every small step of the movement. time = milliseconds since the start.
function checkObstacles(time) {
  const level = race.level;
  if (!level || level.lost || player.fin != null || time < 0) {
    return;
  }
  const hit = Obstacles.check(player, time / 1000);
  if (!hit) {
    return;
  }
  if (Obstacles.soft(hit)) {
    // Oil and seaweed do not hurt. You only slide (see moveCar in physics.js).
    if (!(player.slick > 0)) {
      showPop(player.kind === 'boat' ? 'Seaweed!' : 'Slippery!');
      sound.beep(180, 0.2);
    }
    player.slick = 0.7;
    return;
  }
  if (level.safe > 0) {
    return;
  }
  Obstacles.smash(hit);
  // You lose more than half of your speed.
  player.vx *= 0.45;
  player.vz *= 0.45;
  player.v *= 0.45;
  player.shake = 1;
  loseHeart('Ouch!');
}

// ---------- every frame ----------
const MISS_TIME = 3;

// Moves the obstacles, counts down the clock, checks the rules and looks for the finish.
function updateLevel(dt, time) {
  const level = race.level;
  if (!level) {
    return;
  }
  const seconds = time / 1000;
  Obstacles.step(Math.max(0, seconds), time > 0 ? dt : 0);
  player.slick = Math.max(0, (player.slick || 0) - dt);
  level.safe -= dt;
  // You blink while nothing can hurt you.
  player.mod.g.visible = !(level.safe > 0 && player.fin == null && Math.floor(level.safe * 12) % 2);
  const playing = () => player.fin == null && race.state === 'race' && time >= 0;
  Marks.step(level, dt, playing());
  if (!playing()) {
    return;
  }
  if (level.clock) {
    level.left = Math.max(0, level.limit - seconds - race.pen / 1000);
    const second = Math.ceil(level.left);
    if (level.left < 6 && second !== level.beeped) {
      level.beeped = second;
      sound.beep(700, 0.09);
    }
  }
  checkRoad(level, dt);
  if (level.slip) {
    slipstream(dt);
  }
  aroundIt(level);
  if (level.knock && playing()) {
    knockOut(level, seconds);
  }
  if (!playing()) {
    return;
  }
  if (level.hits && run.r.hits >= level.hits) {
    // Shooting levels are over as soon as you have all your hits.
    endLevel(null);
  } else if (player.prog >= level.endPoint) {
    reachFinish(level);
  } else if (level.clock && level.left <= 0) {
    endLevel('The clock ran out');
  }
}

// You cannot drive around the obstacles: too long off the road costs a heart. With track limits it goes much faster.
function checkRoad(level, dt) {
  if (player.free) {
    return;
  }
  const strict = level.limits && player.off > HALF_ROAD * world.wide + 1.3;
  // The joker gate stands beside the road, so near it you may leave the road.
  if ((strict || player.off > level.half + 6 * world.wide) && !Marks.nearJoker()) {
    level.away += dt * (strict ? 5 : 1);
    showMessage(strict ? 'Track limits!' : world.water ? 'Back to the course!' : 'Back to the road!', 0.2);
    if (level.away > 2.5) {
      level.away = 0;
      if (level.safe <= 0) {
        if (player.off > level.half + 6 * world.wide) {
          putBackOnCourse(player);
        }
        loseHeart('Off the track!');
      }
    }
  } else {
    level.away = 0;
  }
}

// Driving around an obstacle that closes the whole road costs time.
const ROAD_CLOSERS = ['gate', 'mover', 'laser', 'jaws', 'hammer', 'spinner'];
function aroundIt(level) {
  if (player.free) {
    return;
  }
  for (const o of Obstacles.list) {
    if (!o.passed && player.prog >= o.at && ROAD_CLOSERS.includes(o.type)) {
      o.passed = true;
      if (!o.broken && player.off > level.half + 1.2) {
        race.pen += MISS_TIME * 1000;
        showMessage(`You drove around it −${MISS_TIME} s`, 1.2);
        sound.beep(200, 0.25);
      }
    }
  }
}

// SLIPSTREAM and DRS: within one second behind a rival your boost fills up quickly.
function slipstream(dt) {
  const speed = Math.max(10, player.v);
  const close = drivers.some(rival => {
    const gap = ((rival.prog - player.prog) * world.ds) / speed;
    return rival !== player && gap > 0.05 && gap < 1;
  });
  if (close && !player.nos) {
    run.nos = Math.min(1, run.nos + dt * 0.3);
  }
  race.level.close = close;
}

// KNOCKOUT: when the clock reaches 0, the last one is out. When you are alone, you have won.
function knockOut(level, seconds) {
  if (seconds < level.nextOut) {
    return;
  }
  level.nextOut += level.knock;
  const order = raceOrder();
  const last = order[order.length - 1];
  if (last === player) {
    endLevel('You were last when the time ran out');
    return;
  }
  for (let i = 0; i < 14; i++) {
    addPuff(
      last.x,
      last.y + 1,
      last.z,
      (Math.random() - 0.5) * 8,
      2 + Math.random() * 5,
      (Math.random() - 0.5) * 8,
      2,
      1.1,
      0.6,
      1,
      [0.5, 0.5, 0.52]
    );
  }
  showMessage(`${last.name} is out`, 1.5);
  sound.beep(330, 0.4);
  removeDriver(last);
  if (drivers.length < 2) {
    endLevel(null);
  }
}

// You are at the finish: did you do everything?
function reachFinish(level) {
  const missing = levelTasks(level).find(task => !task.ok);
  const place = raceOrder().indexOf(player) + 1;
  if (missing) {
    endLevel(`You still had to do this: ${missing.text.toLowerCase()} (${missing.n} of ${missing.need})`);
  } else if (level.top && place > level.top) {
    endLevel(`You finished as number ${place}`);
  } else {
    endLevel(null);
  }
}

// The level is over. lost = null when you made it, or a text that says why not.
function endLevel(lost) {
  const level = race.level;
  level.lost = lost;
  level.stars = lost ? [false, false, false] : levelStars(level);
  finishRace(raceClock());
  showMessage(lost ? 'Not this time' : 'You made it!', 1.3);
  if (!lost) {
    sound.beep(988, 0.4);
  }
}

// ---------- screens ----------
// The line under the speed, such as "Gates 3/8 · 420 m left".
function levelStatus(level) {
  const parts = levelTasks(level).map(task => `${task.short} ${task.n}/${task.need}`);
  if (level.knock) {
    parts.push(`${drivers.length} left`);
  } else {
    parts.push(
      `${Math.max(0, Math.round((level.endPoint - player.prog) * world.ds)).toLocaleString('en')} m left`
    );
  }
  return parts.slice(-3).join(' · ');
}

// One line with a tick or a star.
function checkRow(text, ok, icon) {
  const li = document.createElement('li');
  li.className = ok ? 'ok' : '';
  li.innerHTML = `<svg class="${ok ? 'on' : ''}"><use href="#${icon}"/></svg><span></span>`;
  li.lastChild.textContent = text;
  return li;
}

// Fills in the results screen after a level.
function showLevelResults() {
  const level = race.level;
  const won = !level.lost;
  const last = level.n === LEVEL_COUNT;
  if (!race.pay) {
    race.pay = saveFile.settle(run.r, {
      mode: 'level',
      id: level.id,
      n: level.n,
      stars: level.stars.reduce((mask, on, i) => mask | (on ? 1 << i : 0), 0)
    });
    $('pay').replaceChildren(...payRows(race.pay));
  }
  $('resT').textContent = won ? (last ? 'Champion!' : 'Level done!') : 'Try again!';
  $('resS').hidden = !won;
  $('resS').innerHTML = level.stars
    .filter(Boolean)
    .concat([false, false, false])
    .slice(0, 3)
    .map(star)
    .join('');
  [...$('resS').children].forEach((c, i) => (c.style.animationDelay = i * 0.18 + 's'));
  $('resBig').hidden = true;
  $('resL').hidden = true;
  $('resN').textContent = won
    ? `Level ${level.n}: ${level.name}`
    : `Level ${level.n}: ${level.name}. ${level.lost}.`;
  $('resM').className = 'checks';
  $('resM').replaceChildren(
    ...(won
      ? ['Made it', 'No hearts lost', goldRule(level, level.gold)].map((text, i) =>
          checkRow(text, level.stars[i], 'star')
        )
      : [])
  );
  $('rAgain').textContent =
    won && !last ? `Level ${level.n + 1}: ${LEVELS[level.id][level.n].name}` : 'Try again';
  $('rNext').textContent = won ? 'Play again' : 'All levels';
  $('rNext').hidden = last && won;
  $('rMenu').hidden = !won;
  $('rNext').classList.toggle('wide', !won);
  $('rMenu').classList.toggle('wide', last && won);
}

// The big button on the results screen: the next level, or the same one if you did not make it.
function playNextLevel() {
  const level = race.level;
  const won = !level.lost && level.n < LEVEL_COUNT;
  if (won) {
    showBrief(level.id, level.n + 1);
  } else {
    startLevel(level.id, level.n);
  }
}

// THE BRIEFING: what the real sport does, what you must do, and how to get the stars.
let briefLevel = null;
function showBrief(id, n) {
  briefLevel = [id, n];
  const facts = levelFacts(id, n);
  const stars = saveFile.levels(id)[n - 1] || 0;
  $('briefT').textContent = facts.name;
  $('briefN').textContent = `Level ${n} of ${LEVEL_COUNT} · ${WORLDS[facts.s].name} · ${facts.hearts} hearts`;
  $('briefI').style.backgroundImage = `url(img/w${facts.s}.webp)`;
  $('briefI').lastChild.textContent = facts.real;
  $('briefL').replaceChildren(
    ...[...levelRules(facts), ...levelTasks(facts).map(task => task.text)].map(text =>
      checkRow(text, false, 'dot')
    )
  );
  $('briefS').replaceChildren(
    ...['Finish the level', 'Lose no hearts', goldRule(facts)].map((text, i) =>
      checkRow(text, stars & (1 << i), 'star')
    )
  );
  show('brief');
}

// THE CARDS of the levels on the start screen.
function refreshLevels(group) {
  const stars = saveFile.levels(group.id);
  const open = openLevels(group.id);
  const chosen = chosenLevel(group.id);
  $('lvStars').innerHTML = '<svg><use href="#star"/></svg>';
  $('lvStars').append(`${stars.reduce((a, b) => a + starsIn(b), 0)}/${LEVEL_COUNT * 3}`);
  replaceCards(
    $('levels'),
    LEVELS[group.id].map((level, i) => {
      const n = i + 1;
      const locked = n > open;
      const b = card(`img/w${level.s}.webp`, level.name, n === chosen, () => {
        if (n === chosenLevel(group.id)) {
          showBrief(group.id, n);
        } else {
          changeSettings({ lv: { ...settings.lv, [group.id]: n } });
        }
      });
      const number = document.createElement('b');
      number.textContent = n;
      const corner = document.createElement('span');
      corner.className = 'st';
      corner.innerHTML = locked
        ? '<svg class="k"><use href="#padlock"/></svg>'
        : [0, 1, 2].map(k => star(k < starsIn(stars[i]))).join('');
      b.append(number, corner);
      b.disabled = locked;
      b.setAttribute(
        'aria-label',
        `Level ${n}, ${level.name}${locked ? ', locked' : `, ${starsIn(stars[i])} stars`}`
      );
      return b;
    })
  );
}
