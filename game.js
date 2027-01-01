// THE HEART OF THE GAME. gameLoop() at the bottom runs about 60 times a second and calls everything else:
//   gameLoop -> updateGame (move everything) -> drawFrame (draw it, in graphics.js)
// This file also loads worlds, starts and ends races, and shows the results.
'use strict';

// ---------- world loading ----------
let loadedWorld = -1;
let loadedLight = -1;

// Builds a new world and shows it. Does nothing if it is already loaded.
async function loadWorld(worldIndex, lightIndex, note = true) {
  if (loadedWorld === worldIndex && loadedLight === lightIndex) {
    return;
  }
  const isNewWorld = loadedWorld !== worldIndex;
  if (isNewWorld) {
    loading(true, 'Loading ' + WORLDS[worldIndex].name, worldIndex);
    await new Promise(done => setTimeout(done, 60));
    removeAllDrivers();
    if (world) {
      world.dispose();
    }
    // THE LANDSCAPE IS MADE HERE: Stage for driving, FlightWorld for flying, WaterWorld for the sea.
    world = buildWorld(worldIndex, assets);
    extras = new CourseExtras.Extras(world);
    scene.add(world.group);
    shaderValues.uTc.value.set(1e6, 1e6);
    printsNeedClear = true;
    ripples.clear();
    camera.near = world.fly ? 1 : 0.3;
    camera.far = world.fly ? 7000 : 3200;
    const shadowReach = shadowSize();
    const shadowCamera = sun.shadow.camera;
    shadowCamera.left = shadowCamera.bottom = -shadowReach;
    shadowCamera.right = shadowCamera.top = shadowReach;
    shadowCamera.near = 1;
    shadowCamera.far = world.fly ? 900 : 260;
    shadowCamera.updateProjectionMatrix();
    drawMapPicture();
  }
  setTimeOfDay(lightIndex);
  loadedWorld = worldIndex;
  loadedLight = lightIndex;
  if (isNewWorld) {
    showPreview();
    moveCamera(0);
    updateGame(0.016);
    drawFrame();
  }
  loading(false);
}

// How far the sharp shadows reach, in metres. Big open worlds need more.
const shadowSize = () => (world.fly ? 90 : world.water ? 60 : 48);

// Shows or hides the loading picture.
function loading(b, s, i) {
  if (i != null) {
    $('load').style.backgroundImage = `url(img/w${i}.webp)`;
  }
  if (s) {
    $('loadT').textContent = s;
  }
  $('load').style.opacity = b ? 1 : 0;
  $('load').style.pointerEvents = b ? '' : 'none';
  $('load').style.setProperty('--p', b ? '55%' : '100%');
  $('load').setAttribute('aria-hidden', !b);
}

let previewRide = null;

// Puts your chosen vehicle behind the start screen.
function showPreview() {
  removeAllDrivers();
  clearWeapons();
  extras.reset();
  const kind = previewRide ? previewRide.k : fitKind();
  player = createDriver({
    id: 'me',
    name: settings.nick,
    kind,
    type: previewRide ? previewRide.i : settings[kind],
    col: previewPaint ?? settings.col,
    weapon: settings.weapon,
    num: 7,
    own: true,
    human: true
  });
  // At sea we start a bit further back, so that the start towers do not hide the view.
  placeOnGrid(player, world.water ? 10 : 0);
  if (world.water) {
    world.showRings(kind === 'sub');
  }
  if (player.free) {
    player.v = 0;
  } else {
    player.sf = null;
  }
  camSnap = true;
}

// ---------- race flow ----------
// Adds the computer drivers. sk makes some a little better than others.
function addBots(go, from) {
  const kind = go.k || player.kind;
  for (let i = 0; i < go.a; i++) {
    const r = seededRandom(i * 91 + 5);
    const e = createDriver({
      id: 'bot' + i,
      bot: i,
      name: NAMES[i % NAMES.length],
      // Rivals drive the same kind as you. Aircraft and submarines get the same model too, to keep it fair.
      kind,
      // Everybody drives an off-roader in deep mud.
      type:
        player.free && !race.mp
          ? player.type
          : world.def.deep && player.kind === 'car'
            ? [5, 3][i % 2]
            : world.def.kind === 'river' && player.kind === 'boat'
              ? 3
              : i % 3,
      col: (settings.col + 1 + i) % PAINTS.length,
      num: 11 + i * 9,
      weapon: RIVAL_WEAPONS[go.d][i % RIVAL_WEAPONS[go.d].length],
      sk: (r() - 0.5) * 0.09,
      sd: i % 2,
      own: true
    });
    placeOnGrid(e, from + i);
    e.lane = (r() - 0.5) * (world.fly ? 26 : 6 * world.wide);
    e.cl = null;
    e.cl = undefined;
  }
}

// STARTS A RACE. go says which world, mode, laps and rivals. startTime is when the countdown reaches 0.
async function startRace(go, startTime) {
  clearLevel();
  await loadWorld(go.s, go.t);
  removeAllDrivers();
  if (run && !race.pay && (race.state === 'race' || race.state === 'paused')) {
    saveFile.bank(run.r.coins);
  }
  race.pay = null;
  run = newRun();
  extras.reset();
  previewRide = null;
  previewPaint = null;
  $('pops').replaceChildren();
  race = {
    ...race,
    state: 'race',
    go,
    free: go.m === 1,
    rush: null,
    level: null,
    t0: startTime,
    laps: [],
    lapStart: 0,
    pen: 0,
    last: 9,
    over: false,
    shown: false,
    mp: !!go.id,
    left: 0
  };
  const grid = go.grid || ['me'];
  const myId = net ? net.id : 'me';
  let slot = grid.indexOf(myId);
  if (slot < 0) {
    slot = grid.length + go.a;
  }
  player = createDriver({
    id: myId,
    name: settings.nick,
    kind: go.veh == null ? fitKind() : go.k,
    type: go.veh ?? settings[settings.kind],
    col: settings.col,
    weapon: settings.weapon,
    num: 7,
    own: true,
    human: true
  });
  placeOnGrid(player, slot);
  if (world.water) {
    world.showRings(player.free);
  }
  if (world.setLights) {
    world.setLights(0);
  }
  addBots(go, grid.length);
  // Rush: spread the rivals out along the course.
  if (go.m === 2) {
    startRush();
    drivers.forEach(e => {
      if (e.bot == null) {
        return;
      }
      const i = ((e.bot + 1) * (player.free ? 14 : 34)) % world.M;
      const a = world.yaw[i];
      const o = (e.bot % 2 ? 2.8 : -2.8) * world.wide;
      e.x = world.px[i] + Math.cos(a) * o;
      e.z = world.pz[i] - Math.sin(a) * o;
      e.y = e.free ? world.py[i] : world.ground(e.x, e.z);
      e.yaw = a;
      e.idx = i;
      e.prog = e.s = i;
      e.lane = o;
    });
  }
  // City: add the traffic.
  if (world.theme === 'city' && !go.level) {
    const r = seededRandom(9);
    const n = isTouch ? 8 : 12;
    for (let i = 0; i < n; i++) {
      const same = i % 3 !== 2;
      const q = {
        o: world.M * (0.06 + (0.9 * i) / n),
        sp: same ? 9 + r() * 4 : -9 - r() * 3,
        lat: same ? -3 : 3,
        mod: Vehicles.car(
          [0, 2, 1][i % 3],
          [0x8f969c, 0x22262b, 0xd9d8d2, 0x53606e, 0xe8b21c, 0x6d1f24][(r() * 6) | 0],
          0,
          false
        )
      };
      scene.add(q.mod.g);
      traffic.push(q);
    }
    moveTraffic(0);
  }
  if (go.level) {
    prepareLevel(go.level);
  }
  bestT = store.get(bestKey(), null);
  show(null);
  printsNeedClear = true;
  camSnap = true;
  camMode = camMode === 2 ? 0 : camMode;
  emptyUntil = 0;
  placeItemBoxes();
  drivers.forEach(driver => driver.mount.forEach(mesh => (mesh.visible = weaponsOn())));
  setTouchButtons();
  $('hp').hidden = !weaponsOn();
  $('lock').hidden = true;
  sound.start();
  lastTime = performance.now();
}

// Starts a race alone, with the choices from the start screen. 3600 = 3.6 seconds of countdown.
const startSolo = () =>
  startRace(
    {
      s: settings.s,
      t: settings.t,
      l: settings.l,
      a: settings.m === 1 ? 0 : settings.m === 2 ? 4 : settings.a,
      d: settings.m === 2 ? 0 : settings.d,
      m: settings.m,
      w: settings.arms,
      grid: ['me']
    },
    performance.now() + 3600
  );

const playAgain = () =>
  race.go && race.go.level
    ? startLevel(...race.go.level)
    : race.go && race.go.daily
      ? startDaily()
      : startSolo();

// Today's challenge uses a different kind of ride from day to day.
const dailyKind = d => {
  const kinds = kindsForWorld(d.s);
  return kinds[d.turn % kinds.length];
};

function startDaily() {
  const d = saveFile.daily(WORLDS.length);
  return startRace(
    {
      s: d.s,
      t: d.t,
      l: 1,
      a: 4,
      d: 0,
      m: 2,
      k: dailyKind(d),
      w: settings.arms,
      veh: d.veh,
      daily: 1,
      grid: ['me']
    },
    performance.now() + 3600
  );
}

// Where your best time is saved: one for each world, number of laps and kind of ride.
const bestKey = () =>
  'best.' +
  race.go.s +
  '.' +
  lapCount() +
  (player.kind === 'car' || player.kind === 'plane' ? '' : '.' + player.kind);

// Milliseconds since the start. Below 0 during the countdown.
const raceClock = () => performance.now() - race.t0;

// You finished: save your best time, and show the results after 1.4 seconds.
function finishRace(time) {
  player.fin = time + race.pen;
  race.over = true;
  sound.beep(660, 0.5);
  race.pb = !race.rush && !race.level && (!bestT || player.fin < bestT);
  if (race.pb) {
    store.set(bestKey(), player.fin);
  }
  race.pay = null;
  if (race.rush) {
    showMessage('Time’s up', 1.3);
  }
  setTimeout(() => {
    if (race.state === 'race' && player && player.fin != null) {
      race.state = 'done';
      showResults();
      show('results');
    }
  }, 1400);
}

const star = on => `<svg class="${on ? 'on' : ''}" aria-hidden="true"><use href="#star"/></svg>`;
const num = v => v.toLocaleString('en');

// One mission on the screen.
const missionRow = m => {
  const li = document.createElement('li');
  if (m.ok) {
    li.className = 'ok';
  }
  li.innerHTML = '<span></span><span><span class="coin"></span></span><small></small><i class="b"></i>';
  li.children[0].textContent = m.text;
  li.children[1].append(m.ok ? 'Done +' + m.pay : m.pay);
  li.children[2].textContent = m.ok ? '' : `${m.n} of ${m.goal}`;
  li.children[3].style.setProperty('--v', (m.n / m.goal) * 100 + '%');
  return li;
};

// The lines that show where your coins came from.
const payRows = y =>
  [...y.lines.filter(l => l[1]), ['Total', y.total]].map((l, i, a) => {
    const d = document.createElement('div');
    const x = document.createElement('span');
    const n = document.createElement('span');
    x.textContent = l[0];
    n.innerHTML = '<span class="coin"></span>';
    n.append('+' + num(l[1]));
    d.append(x, n);
    if (i === a.length - 1) {
      d.className = 'sum';
    }
    return d;
  });

// Counts your coins and shows where they came from.
function payCoins(p, field) {
  if (race.pay || !run) {
    return;
  }
  run.r.races = 1;
  if (!race.rush && field > 1 && p <= 3) {
    run.r.podium = 1;
  }
  race.pay = saveFile.settle(run.r, {
    world: race.go.s,
    mode: race.rush ? 'rush' : 'race',
    place: p,
    field,
    score: race.rush ? race.rush.score : 0,
    daily: !!race.go.daily
  });
  const y = race.pay;
  $('pay').replaceChildren(...payRows(y));
  $('resS').hidden = !!race.rush;
  $('resS').innerHTML = [0, 1, 2].map(i => star(i < y.stars)).join('');
  [...$('resS').children].forEach((c, i) => (c.style.animationDelay = i * 0.18 + 's'));
  const g = saveFile.goal();
  const rows = y.missions
    .slice()
    .sort((a, b) => !!b.ok - !!a.ok || b.n / b.goal - a.n / a.goal)
    .slice(0, 1);
  if (g) {
    const nm = (RIDES[g.k] || WEAPONS)[g.i]?.name;
    if (nm) {
      const c = saveFile.P.coins;
      const r = missionRow({
        text: c >= g.c ? `You can unlock ${nm} now` : `Next unlock: ${nm}`,
        n: Math.min(c, g.c),
        goal: g.c,
        pay: num(g.c)
      });
      rows.unshift(r);
    }
  }
  $('resM').className = 'ms';
  $('resM').replaceChildren(...rows.map(r => (r.nodeType ? r : missionRow(r))));
}

// Fills in the results screen.
function showResults() {
  for (const id of ['rNext', 'rMenu']) {
    $(id).classList.remove('wide');
  }
  if (race.level) {
    showLevelResults();
    return;
  }
  $('rNext').textContent = 'Next world';
  const o = raceOrder();
  const p = o.indexOf(player) + 1;
  payCoins(p, o.length);
  const ru = race.rush;
  $('resT').textContent = ru
    ? race.pay.best && race.pay.prev
      ? 'New record!'
      : 'Time’s up!'
    : o.length < 2
      ? 'Finished!'
      : p === 1
        ? 'You won!'
        : p === 2
          ? '2nd place'
          : p === 3
            ? '3rd place'
            : `${p}th place`;
  $('resBig').hidden = !ru;
  $('resL').hidden = !!ru;
  if (ru) {
    $('resBig').textContent = num(ru.score) + ' m';
    $('resN').textContent =
      `${world.def.name}, ${ru.k} ${ru.k === 1 ? 'gate' : 'gates'}. ` +
      (race.pay.best
        ? 'That’s your best here.'
        : `Your best here is ${num(saveFile.P.rush[race.go.s] || 0)} m.`);
  } else {
    $('resN').textContent =
      `${world.def.name}, ${formatTime(player.fin)}. ` +
      (race.pb ? 'That’s your best time here.' : `Your best here is ${formatTime(bestT)}.`) +
      (race.laps.length > 1 ? ` Fastest lap ${formatTime(Math.min(...race.laps))}.` : '');
    const rows = o.map((e, i) => ({ n: i + 1, e, r: e.fin != null ? formatTime(e.fin) : 'Racing' }));
    const cut = rows.length > 3 ? (p <= 3 ? rows.slice(0, 3) : [rows[0], rows[p - 2], rows[p - 1]]) : rows;
    fillResultList($('resL'), cut);
  }
  $('rAgain').textContent = race.mp ? 'Back to room' : 'Play again';
  $('rNext').hidden = $('rMenu').hidden = race.mp;
}

// The list of who finished where.
function fillResultList(ul, rows) {
  ul.replaceChildren(
    ...rows.map(q => {
      const li = document.createElement('li');
      if (q.e === player || q.me) {
        li.className = 'me';
      }
      const b = document.createElement('b');
      const i = document.createElement('i');
      const s = document.createElement('span');
      const t = document.createElement('span');
      b.textContent = q.n;
      i.style.background =
        '#' + PAINTS[clamp((q.e || q).col | 0, 0, PAINTS.length - 1)].toString(16).padStart(6, '0');
      s.textContent = (q.e || q).name;
      t.textContent = q.r;
      li.append(b, i, s, t);
      return li;
    })
  );
}

// MOVES THE WHOLE GAME one frame forward. In this order:
// countdown, controls, movement and crashes, finish line, drawing positions, camera, points, screen, sound, friends, lights.
function updateGame(dt) {
  const live = race.state === 'race' || race.state === 'done';
  shaderValues.uTime.value += dt;
  let time = 0;
  // THE COUNTDOWN: 3, 2, 1, Go.
  if (live) {
    time = raceClock();
    const countdown = Math.ceil(-time / 1000);
    if (time < 0 && countdown <= 3 && countdown !== race.last) {
      race.last = countdown;
      showMessage(String(countdown), 1, false);
      sound.beep(440, 0.18);
      // The red start lights on the F1 tracks: two more each second.
      if (world.setLights) {
        world.setLights((4 - countdown) * 2 - 1);
      }
    }
    if (time >= 0 && race.last !== 0) {
      race.last = 0;
      if (time < 1500) {
        showMessage(
          race.free ? { boat: 'Go', sub: 'Dive', plane: 'Fly', heli: 'Fly' }[player.kind] || 'Drive' : 'Go',
          0.9,
          false
        );
        sound.beep(880, 0.5);
      }
      if (world.setLights) {
        world.setLights(0);
      }
    }
    readControls(dt);
    {
      // Boost: needs the button and something in the boost bar.
      player.nos =
        time >= 0 &&
        player.fin == null &&
        !(player.stun > 0) &&
        controls.nos &&
        run.nos > (player.nos ? 0 : 0.06)
          ? 1
          : 0;
      if (player.nos && !run.was) {
        sound.whoosh();
      }
      run.was = player.nos;
    }
    moveTraffic(time);
    // Movement runs in tiny steps of at most 0.0125 seconds, so a fast car cannot jump through a tree between two frames.
    const smallSteps = Math.max(1, Math.ceil(dt / 0.0125));
    const smallDt = dt / smallSteps;
    for (let k = 0; k < smallSteps; k++) {
      if (time >= 0) {
        for (const driver of drivers) {
          if (!driver.own) {
            continue;
          }
          if (driver.bot != null) {
            if (driver.fin != null && !driver.free) {
              driver.boost = 1;
            }
            // A rival.
            driver.stun > 0 && !driver.free ? moveCar(driver, STUNNED, smallDt) : moveRival(driver, smallDt);
          } else if (driver.fin != null) {
            // You have finished: the computer drives on for you.
            driver.s = driver.s > 0 ? driver.s : driver.prog;
            driver.sk = driver.free ? 0 : -0.2;
            driver.sd = driver.sd || 0;
            moveRival(driver, smallDt);
          } else {
            // You.
            moveRide(driver, driver.stun > 0 ? STUNNED : controls, smallDt);
          }
        }
      } else if (player.free) {
        for (const driver of drivers) {
          if (driver.own) {
            driver.y += Math.sin(performance.now() / 500 + driver.lane) * 0.004;
          }
        }
      }
      if (k === 0) {
        for (const driver of drivers) {
          if (!driver.own) {
            moveFriend(driver, dt);
          }
        }
      }
      checkCarCrashes();
      checkObstacles(time - (smallSteps - 1 - k) * smallDt * 1000);
    }
    // THE FINISH LINE.
    if (!race.free && !race.rush && time > 0) {
      for (const driver of drivers) {
        // In a level, updateLevel looks for your finish.
        if (race.level && driver === player) {
          continue;
        }
        if (driver.fin == null && driver.own && driver.prog >= finishPoint()) {
          driver === player ? finishRace(time) : (driver.fin = time);
        }
      }
    }
    if (race.state === 'done' && (race.rt = (race.rt || 0) - dt) <= 0) {
      race.rt = 0.5;
      showResults();
    }
    if (time < 0) {
      // While you wait you can rev the engine. With automatic gas it revs by itself: vroom, vroom.
      player.thr =
        isTouch && settings.gas && !player.free ? (Math.sin(time / 170) > 0 ? 1 : 0) : controls.gas;
    }
  } else if (player && player.kind === 'sub') {
    // The submarine floats at the surface behind the start screen.
    player.y = waveHeight(player.x, player.z) - 0.35;
    player.thr = 0;
  } else if (player && !player.free) {
    player.y = world.ground(player.x, player.z);
    const f = world.ground(player.x + Math.sin(player.yaw) * 1.25, player.z + Math.cos(player.yaw) * 1.25);
    const b = world.ground(player.x - Math.sin(player.yaw) * 1.25, player.z - Math.cos(player.yaw) * 1.25);
    player.pitch = Math.atan2(f - b, 2.5);
  } else if (player) {
    player.roll = Math.sin(shaderValues.uTime.value * 0.6) * (player.kind === 'heli' ? 0.04 : 0.12);
    player.thr = 0.3;
  }
  for (const driver of drivers) {
    drawDriver(driver, dt);
  }
  moveCamera(dt);
  if (live) {
    updateWeapons(dt, time);
    updateLevel(dt, time);
  }
  updateWater(dt);
  movePuffs(dt);
  moveClods(dt);
  if (world.showGrass) {
    world.showGrass(camera.position.x, camera.position.z, detailLevel ? 90 : 45);
  }
  post.uFlash.value = Math.max(0, post.uFlash.value - dt * 2);
  if (live) {
    if (race.state === 'race') {
      updateScoring(dt, time);
    }
    updateHud(dt, time);
    updateNameTags();
    tips.step(dt, time);
    sound.step(player, player.rpm || 0);
  } else {
    Music.heat = 0;
    if (extras && player) {
      extras.step(player, false);
    }
  }
  sound.music();
  sendPosition();
  if (player) {
    // The sun and its shadows follow you, and so do the headlights.
    const d = world.fly ? 300 : 110;
    const tx = ((2 * shadowSize()) / sun.shadow.mapSize.x) * 4;
    const ahead = world.fly ? 30 : 20;
    const x = Math.round((player.x + Math.sin(player.yaw) * ahead) / tx) * tx;
    const z = Math.round((player.z + Math.cos(player.yaw) * ahead) / tx) * tx;
    const y = Math.round(player.y / tx) * tx;
    sun.target.position.set(x, y, z);
    sun.position.copy(shaderValues.uSun.value).multiplyScalar(d).add(sun.target.position);
    const s = Math.sin(player.yaw);
    const c = Math.cos(player.yaw);
    headlight.position.set(player.x + s * 2, player.y + 1, player.z + c * 2);
    headlight.target.position.set(
      player.x + s * 24,
      player.y + 0.1 + Math.sin(player.pitch) * 24,
      player.z + c * 24
    );
  }
  flakeValues.uCam.value.copy(camera.position);
  // Weather: 0 = snow, 1 = rain, -1 = none.
  const worldWeather = { snow: 0, mud: 1, ice: 0 }[world.water ? world.def.kind : world.theme] ?? -1;
  // Some levels bring their own weather: 1 = rain, 2 = snow.
  const w = race.level && race.level.wet ? { 1: 1, 2: 0 }[race.level.wet] : worldWeather;
  snowfall.visible = !!effects.parts.value && w >= 0 && !underWater;
  flakeValues.uRain.value = Math.max(0, w);
  litColor(w === 1 ? [0.75, 0.8, 0.85] : [1, 1, 1]);
  flakeValues.uC.value.set(litResult[0], litResult[1], litResult[2]).multiplyScalar(1.15);
  pixelsPerMetre.value = sceneTarget.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
  if (player && !world.fly && !world.water) {
    drawPrints(player.x, player.z);
  } else {
    printCount = 0;
  }
}

let lastTime = performance.now();
let frameTime = 16;
let frameCount = 0;

// THE GAME LOOP: THE CODE THAT RUNS EVERYTHING.
// The browser calls it once for every frame, about 60 times a second. It moves the game and then draws it.
function gameLoop(now) {
  // Ask the browser to call this again for the next frame. This is what keeps the game going.
  requestAnimationFrame(gameLoop);
  // Do nothing while paused or loading.
  if (!world || race.state === 'paused' || $('load').style.opacity !== '0') {
    lastTime = now;
    return;
  }
  // Seconds since the last frame.
  const dt = Math.min(0.1, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  frameTime += (dt * 1000 - frameTime) * 0.05;
  // Auto detail: if the phone is slow, draw a smaller picture. If it is fast, make it sharper again.
  if (settings.q === 0 && ++frameCount > 90) {
    frameCount = 0;
    if (frameTime > 25 && renderScale > 0.5) {
      renderScale *= 0.84;
      resizeScreen();
    } else if (frameTime > 30 && detailLevel > 0) {
      detailLevel--;
      resizeScreen();
    } else if (frameTime < 15 && renderScale < 1) {
      renderScale = Math.min(1, renderScale * 1.1);
      resizeScreen();
    }
  }
  updateGame(dt);
  if (!VR.skip) {
    drawFrame();
  }
}
