// POINTS: combos, drifting, jumps, close passes, low flying, the boost bar, Rush mode and the first tips.
'use strict';

// ---------- style: combos, boost and everything that pays coins ----------
// Your score in this race. r is counted and paid out as coins at the end.
let run = null;
let extras = null;

const saveFile = makeProgress({ get: () => store.get('prog', {}), set: p => store.set('prog', p) }, localDay);

// A fresh start: combo = the x2, x3... number, ct = seconds left of the combo, nos = boost bar (0 to 1),
// drift, air and skim = how long the move you are doing right now has lasted.
const newRun = () => ({
  combo: 0,
  ct: 0,
  nos: 0.35,
  drift: 0,
  dt: 0,
  air: 0,
  skim: 0,
  near: new Map(),
  place: 0,
  hitT: 0,
  pt: 0,
  pitch: 0,
  r: {
    coins: 0,
    drift: 0,
    near: 0,
    air: 0,
    ring: 0,
    skim: 0,
    cp: 0,
    combo: 1,
    pass: 0,
    boost: 0,
    races: 0,
    podium: 0,
    hits: 0,
    wrecks: 0,
    pts: 0
  }
});

// Small text that pops up, such as "Big air +250".
function showPop(label, points) {
  const b = document.createElement('b');
  b.textContent = label;
  if (points) {
    const m = document.createElement('em');
    m.textContent = '+' + points;
    b.append(m);
  }
  const P = $('pops');
  P.append(b);
  while (P.children.length > 3) {
    P.firstChild.remove();
  }
  setTimeout(() => b.remove(), 1150);
}

// Gives points for a good move. The combo goes up by 1 (at most 8) and lasts 5 seconds.
function award(label, points, boost = 0.1) {
  run.combo = Math.min(8, run.combo + 1);
  run.ct = 5;
  const scored = Math.round((points * run.combo) / 10) * 10;
  run.r.pts += scored;
  run.r.combo = Math.max(run.r.combo, run.combo);
  run.nos = Math.min(1, run.nos + boost);
  showPop(label, scored);
  sound.beep(520 + run.combo * 70, 0.14);
  vibrate(15);
}

// Makes the phone buzz.
const vibrate = ms => {
  if (isTouch && settings.snd && navigator.vibrate) {
    try {
      navigator.vibrate(ms);
    } catch {}
  }
};

// Runs every frame and looks for everything that gives points or boost.
function updateScoring(dt, t) {
  const driver = player;
  const fly = driver.free;
  const myRun = run;
  if (!myRun || driver.fin != null || t < 0) {
    setText($('live'), '');
    return;
  }
  // COINS and SPEED PADS. The first function runs when you take a coin, the second when you drive over a pad.
  extras.step(
    driver,
    true,
    () => {
      myRun.r.coins++;
      myRun.nos = Math.min(1, myRun.nos + 0.02);
      myRun.pitch = myRun.pt > 0 ? Math.min(12, myRun.pitch + 1) : 0;
      myRun.pt = 1.1;
      sound.coin(myRun.pitch);
    },
    () => {
      if (!(myRun.pad > 0)) {
        myRun.pad = 1;
        // A speed pad adds 11 metres per second (40 km/h).
        const k = 11;
        driver.vx += Math.sin(driver.yaw) * k;
        driver.vz += Math.cos(driver.yaw) * k;
        myRun.nos = Math.min(1, myRun.nos + 0.12);
        showPop('Speed pad');
        sound.whoosh();
        driver.shake = Math.max(driver.shake, 0.25);
      }
    }
  );
  myRun.pt -= dt;
  myRun.pad = (myRun.pad || 0) - dt;
  if (myRun.ct > 0 && (myRun.ct -= dt) <= 0) {
    myRun.combo = 0;
  }
  // A HARD CRASH ends your combo. Hitting a tree at about 60 km/h or more is enough.
  if (driver.shake > 0.75 && !(myRun.hitT > 0)) {
    myRun.hitT = 1;
    if (myRun.combo > 1) {
      showPop('Combo lost');
    }
    myRun.combo = 0;
    myRun.ct = 0;
    myRun.drift = 0;
  }
  myRun.hitT -= dt;
  // no headway for a few seconds means the player is wedged or lost: put them back on the road
  if (!fly && driver.thr && !(driver.stun > 0)) {
    if (driver.prog > (myRun.far ?? -1e9) + 4 || (race.free && Math.abs(driver.v) > 2)) {
      myRun.far = Math.max(myRun.far ?? -1e9, driver.prog);
      myRun.stuck = 0;
    } else if ((myRun.stuck = (myRun.stuck || 0) + dt) > 3.5) {
      myRun.stuck = 0;
      myRun.far = driver.prog - 4;
      putBackOnCourse(driver);
      showPop('Back on track');
    }
  }
  // BOOST BAR: using boost empties a full bar in about 3 seconds. Otherwise it slowly fills.
  if (driver.nos) {
    myRun.nos = Math.max(0, myRun.nos - dt * (fly ? 0.3 : 0.38));
    myRun.r.boost += dt;
  } else {
    myRun.nos = Math.min(1, myRun.nos + dt * (fly ? 0.035 : 0.015));
  }
  let live = '';
  if (!fly) {
    const speed = Math.hypot(driver.vx, driver.vz);
    const slide = Math.abs(driver.slip || 0);
    // DRIFT: sliding sideways faster than 4 m/s, on the road. Longer than 14 metres gives points.
    if (!driver.air && slide > 4 && driver.v > 8 && driver.off < 9 * world.wide) {
      myRun.drift += speed * dt;
      myRun.r.drift += speed * dt;
      myRun.nos = Math.min(1, myRun.nos + dt * 0.17);
      myRun.dt = 0.35;
    } else if ((myRun.dt -= dt) <= 0) {
      if (myRun.drift > 14) {
        award(
          myRun.drift > 70 ? 'Mega drift' : myRun.drift > 35 ? 'Great drift' : 'Drift',
          myRun.drift * 4,
          0.05
        );
      }
      myRun.drift = 0;
    }
    if (myRun.drift > 14) {
      live = `Drift ${Math.round(myRun.drift)} m`;
    }
    // JUMPS: more than 0.42 seconds in the air gives points.
    if (driver.air) {
      myRun.air += dt;
    } else {
      if (myRun.air > 0.42) {
        myRun.r.air++;
        award(myRun.air > 1.1 ? 'Huge air' : 'Big air', 90 + myRun.air * 160, 0.18);
        vibrate(40);
      }
      myRun.air = 0;
    }
    if (myRun.air > 0.42) {
      live = `Air ${myRun.air.toFixed(1)} s`;
    }
    // CLOSE PASS: between 2 and 3.3 metres from another car, without touching it.
    for (const other of [...drivers, ...traffic]) {
      if (other === driver) {
        continue;
      }
      const distance = Math.hypot(other.x - driver.x, other.z - driver.z);
      const passRecord = myRun.near.get(other) || { d: 99, cd: 0 };
      passRecord.cd -= dt;
      if (
        distance < 3.3 &&
        passRecord.d <= distance &&
        passRecord.cd <= 0 &&
        myRun.hitT <= 0 &&
        Math.hypot(other.vx - driver.vx, other.vz - driver.vz) > 3.5 &&
        distance > 2
      ) {
        passRecord.cd = 4;
        myRun.r.near++;
        award('Close pass', 110, 0.14);
      }
      passRecord.d = distance;
      myRun.near.set(other, passRecord);
    }
  } else {
    // LOW FLYING: less than 20 metres above the ground or sea.
    const height = driver.y - world.ground(driver.x, driver.z);
    if (world.fly && height < 20 && driver.v > 40) {
      myRun.skim += dt;
      myRun.r.skim += dt;
      myRun.nos = Math.min(1, myRun.nos + dt * 0.12);
      if (myRun.skim > 0.6) {
        live = `Flying low ${myRun.skim.toFixed(1)} s`;
      }
    } else if (myRun.skim) {
      if (myRun.skim > 1.2) {
        award('Low flying', myRun.skim * 70, 0.05);
      }
      myRun.skim = 0;
    }
  }
  // OVERTAKING.
  if (!race.free && drivers.length > 1) {
    const place = raceOrder().indexOf(driver) + 1;
    if (myRun.place && place < myRun.place && t > 3000) {
      myRun.r.pass += myRun.place - place;
      award(place === 1 ? 'Into the lead' : 'Overtake', 120, 0.1);
    }
    if (!myRun.place || t < 3000 || place < myRun.place) {
      myRun.place = place;
    } else if (place > myRun.place && (myRun.lag = (myRun.lag || 0) + dt) > 1.5) {
      myRun.place = place;
      myRun.lag = 0;
    }
  }
  setText($('live'), live);
  checkLap(t);
  if (race.rush) {
    updateRush(dt);
  }
  // A higher combo adds more instruments to the music.
  Music.heat +=
    (clamp(0.3 + myRun.combo * 0.09 + (driver.nos ? 0.25 : 0), 0, 1) - Music.heat) * Math.min(1, dt * 2);
}

// A NEW LAP: shows your lap time, and says so when it is your fastest or when the last lap begins.
function checkLap(t) {
  if (
    race.free ||
    race.rush ||
    (race.level && !race.level.laps) ||
    player.prog < (player.lap + 1) * world.M
  ) {
    return;
  }
  player.lap++;
  const lapTime = t - race.lapStart;
  race.lapStart = t;
  race.laps.push(lapTime);
  const fastest = race.laps.length > 1 && lapTime <= Math.min(...race.laps);
  if (player.lap >= lapCount()) {
    return;
  }
  showMessage(player.lap === lapCount() - 1 ? 'Final lap' : `Lap ${player.lap + 1}`, 1.5);
  showPop((fastest ? 'Fastest lap ' : 'Lap time ') + formatTime(lapTime));
  sound.beep(988, 0.25);
}

// ---------- Rush: reach the next gate before the clock runs out ----------
// Speed (m/s) that you need to keep up with the clock. Higher = harder.
const RUSH_SPEED = { snow: 22, mud: 22, city: 25, gp: 27, water: 24 };
// Faster rides get less time.
const RUSH_KIND = { car: 1, bike: 1.04, f1: 1.3, boat: 1 };

// Decides where the gates are. Cars get one about every 190 metres; planes use the rings.
function makeRushPlan() {
  const pointCount = world.M;
  if (player.free) {
    const gateCount = world.rings.length;
    return {
      at: k => Math.round(((k + 1) * pointCount) / gateCount),
      v: player.model.v * 0.78,
      first: 9
    };
  }
  const gap = Math.round(190 / world.ds);
  const gateCount = Math.max(4, Math.round(pointCount / gap));
  return {
    at: k => Math.round(((k + 1) * pointCount) / gateCount),
    v: RUSH_SPEED[world.theme] * RUSH_KIND[player.kind],
    first: 7
  };
}

// Starts the clock and shows the first gate.
function startRush() {
  const plan = makeRushPlan();
  const gapLength = (plan.at(0) + 4) * world.ds;
  race.rush = { ...plan, k: 0, left: plan.first + gapLength / plan.v, score: 0, from: player.prog };
  extras.setGate(player.free ? null : plan.at(0) % world.M);
}

// Counts down, and adds time at each gate. Every gate gives a little less time than the one before.
function updateRush(dt) {
  const state = race.rush;
  const nextGate = state.at(state.k);
  state.left -= dt;
  state.score = Math.max(state.score, Math.round(Math.max(0, player.prog - state.from) * world.ds));
  const passed = player.free ? player.ring > state.k : player.prog >= nextGate;
  if (passed) {
    const gapLength = (state.at(state.k + 1) - nextGate) * world.ds;
    const extraTime = gapLength / (state.v * (1 + 0.05 * state.k));
    state.k++;
    run.r.cp = state.k;
    state.left += extraTime;
    showPop('Gate ' + state.k + ', +' + extraTime.toFixed(0) + ' s');
    sound.beep(988, 0.3);
    vibrate(25);
    run.nos = Math.min(1, run.nos + 0.12);
    extras.setGate(player.free ? null : state.at(state.k) % world.M);
  }
  const wholeSeconds = Math.ceil(state.left);
  if (state.left < 5 && wholeSeconds !== state.ls && wholeSeconds > 0) {
    state.ls = wholeSeconds;
    sound.beep(700, 0.09);
  }
  if (state.left <= 0) {
    state.left = 0;
    finishRace(raceClock());
  }
}

// ---------- first-run tips, one at a time, only while they are useful ----------
// The tips for a new player: steer, fill the boost bar, use boost, fire.
const tips = {
  q: null,
  t: 0,
  step(dt, time) {
    const el = $('tip');
    if ((race.level && race.level.n > 2) || settings.tut > (weaponsOn() ? 3 : 2) || !player || player.fin != null || time < 400) {
      el.classList.remove('on');
      return;
    }
    const fly = player.free;
    const k = settings.tut || 0;
    const touch = isTouch;
    let s = '';
    if (k === 0) {
      s = fly
        ? touch
          ? 'Slide your left thumb to fly through the white ring'
          : 'Use the arrow keys to fly through the white ring'
        : touch
          ? settings.gas
            ? 'Slide your left thumb to steer. The gas is automatic'
            : 'Hold Gas to drive. Slide your left thumb to steer'
          : 'Hold the up arrow to drive, left and right to steer';
      if (time > 7000) {
        settings.tut = 1;
        save();
      }
    } else if (k === 1) {
      s = fly
        ? 'Rings and low flying fill your boost bar'
        : touch
          ? 'Hold Drift in a bend to fill your boost bar'
          : 'Hold Space in a bend to drift and fill your boost bar';
      if (run.nos > 0.6 || time > 17000) {
        settings.tut = 2;
        save();
      }
    } else if (k === 3) {
      s = touch ? 'Tap Fire to shoot. Orange boxes refill it' : 'Press F to shoot. Orange boxes refill it';
      if (shots.some(shot => shot.owner === player) || time > 45000) {
        settings.tut = 4;
        save();
      }
    } else {
      s = touch ? 'Hold Boost to go faster' : fly ? 'Hold Space to boost' : 'Hold Shift to boost';
      if (run.r.boost > 0.6 || time > 30000) {
        settings.tut = 3;
        save();
      }
    }
    setText(el, s);
    el.classList.add('on');
  }
};
