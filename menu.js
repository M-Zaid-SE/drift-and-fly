// THE MENUS: start screen, settings, daily gift, missions, pause, and what every button does.
// The very last lines start the game.
'use strict';

// ---------- menus ----------
const SHEETS = ['menu', 'pause', 'results', 'gfx', 'opt', 'gift', 'missions', 'daily', 'arms', 'brief'];

// Shows one screen and hides the others. show(null) hides them all, for racing.
function show(id) {
  for (const k of SHEETS) {
    $(k).hidden = k !== id;
  }
  $('hud').hidden =
    !(race.state === 'race' || race.state === 'paused' || race.state === 'done') || id === 'results';
  if (id === 'gfx') {
    refreshSettings();
  }
  if (id === 'menu') {
    refreshMenu();
    centreVehicle();
  }
}

// Makes a row of buttons to choose from.
function fillOptions(id, arr, val, fn) {
  $(id).replaceChildren(
    ...arr.map((a, i) => {
      const b = document.createElement('button');
      const v = Array.isArray(a) ? a[1] : i;
      b.textContent = Array.isArray(a) ? a[0] : a;
      b.setAttribute('aria-pressed', v === val);
      b.onclick = () => fn(v);
      return b;
    })
  );
}

// keep the vehicle centred in the space above the panel
function centreVehicle() {
  if (screenW < screenH && !$('menu').hidden) {
    const t = $($('side').hidden ? 'bar' : 'side').getBoundingClientRect().bottom;
    const p = $('ride').getBoundingClientRect().top;
    menuShift = 0.5 - (t + p) / 2 / screenH;
  }
}

// PLAY SIDEWAYS: fills the screen and turns the game. iPhones do not let a web page do that, so there we tell you how.
async function playSideways() {
  const page = document.documentElement;
  try {
    await page.requestFullscreen({ navigationUI: 'hide' });
  } catch {}
  try {
    await screen.orientation.lock('landscape');
  } catch {
    if (screenW < screenH) {
      say('Turn your phone sideways to play that way. Rotation lock must be off.');
    }
  }
}

// With friends, only the host picks the world.
const canPick = () => !net || isHost();

// Changes a choice, saves it and updates the screen.
const changeSettings = o => {
  Object.assign(settings, o);
  save();
  refreshMenu();
  if (net) {
    net.set({ ...myInfo(), ...(isHost() ? { set: roomSetup() } : {}) });
  }
};

let sayUntil = 0;

// Shows a short message under the vehicle name.
function say(s) {
  $('rideD').textContent = s;
  sayUntil = performance.now() + 6000;
}

// Remembers the last world you used with each group of rides.
const rememberWorld = i => (settings.last[groupOfKind(settings.kind).id] = i);

// You tapped a tab: Cars, Bikes, F1, Water or Air.
function pickGroup(group) {
  // The ride you used last in this group.
  const kind = group.kinds.includes(settings['in_' + group.id]) ? settings['in_' + group.id] : group.kinds[0];
  $('vehs')._k = $('worlds')._k = null;
  pickRide(kind, settings[kind]);
}

// You tapped a world.
async function pickWorld(i) {
  if (!canPick() || i === settings.s) {
    return;
  }
  sound.start();
  previewRide = null;
  previewPaint = null;
  rememberWorld(i);
  // Some worlds look best in a certain light. You can still pick another one.
  changeSettings({ s: i, t: WORLDS[i].light ?? settings.t });
  await loadWorld(i, settings.t);
  refreshMenu();
}

// You tapped a ride. If it does not fit the world, the world changes too.
async function pickRide(k, i) {
  sound.start();
  const group = groupOfKind(k);
  const fits = group.worlds.includes(settings.s);
  if (!fits && !canPick()) {
    say('The host picked ' + WORLDS[settings.s].name + '. Choose a ride that fits there.');
    return;
  }
  const own = saveFile.owns(k, i);
  previewRide = own ? null : { k, i };
  previewPaint = null;
  if (own) {
    settings[k] = i;
  }
  settings.kind = k;
  settings['in_' + group.id] = k;
  if (!fits) {
    const last = settings.last[group.id];
    changeSettings({ s: group.worlds.includes(last) ? last : group.worlds[0] });
    await loadWorld(settings.s, settings.t);
  } else {
    changeSettings({});
  }
  showPreview();
  refreshMenu();
}

// The locked ride or colour that you are looking at, if any.
const lockedChoice = () =>
  previewRide
    ? {
        ...previewRide,
        c: saveFile.price(previewRide.k, previewRide.i),
        name: RIDES[previewRide.k][previewRide.i].name
      }
    : previewPaint != null
      ? { k: 'paint', i: previewPaint, c: saveFile.price('paint', previewPaint), name: 'colour' }
      : null;

// The big button: Play, or Unlock if the ride is locked.
function refreshPlayButton() {
  const b = $('bSolo');
  const q = lockedChoice();
  const host = !net || isHost();
  b.className = 'btn ' + (q ? 'gold' : 'hot');
  b.disabled = q ? saveFile.P.coins < q.c : !host;
  if (q) {
    b.innerHTML = saveFile.P.coins < q.c ? '' : '<span class="coin"></span>';
    b.append(
      saveFile.P.coins < q.c
        ? `${num(q.c - saveFile.P.coins)} more coins to unlock`
        : `Unlock for ${num(q.c)}`
    );
  } else {
    b.textContent = !net
      ? settings.m === 3
        ? `Level ${chosenLevel(groupOfKind(fitKind()).id)}`
        : 'Play'
      : host
        ? 'Start race'
        : 'Waiting for host';
  }
}

const card = (bg, label, sel, fn) => {
  const b = document.createElement('button');
  const s = document.createElement('span');
  b.className = 'card';
  b.style.backgroundImage = `url(${bg})`;
  s.textContent = label;
  b.append(s);
  b.setAttribute('aria-pressed', sel);
  b.onclick = fn;
  return b;
};

// Redraws a row of cards without losing where you had scrolled.
const replaceCards = (el, kids) => {
  const x = el.scrollLeft;
  el.replaceChildren(...kids);
  el.scrollLeft = x;
  const c = el.querySelector('[aria-pressed=true]');
  if (c && c !== el._c) {
    const k = [...kids].indexOf(c);
    if (k !== el._k) {
      el._k = k;
      el.scrollLeft = c.offsetLeft - el.clientWidth / 2 + c.offsetWidth / 2;
    }
  }
};

const TYPE = { snow: 'Snow', mud: 'Mud', city: 'City', fly: 'Flying', gp: 'F1 track', water: 'Sea' };
// Above the cards when a tab has two kinds of ride.
const KIND_NAMES = { boat: 'Boat', sub: 'Submarine', plane: 'Plane', heli: 'Helicopter' };

// How many laps you can choose.
const LAP_CHOICES = [1, 2, 3, 5, 10];

// Redraws the whole start screen from your settings and save file.
function refreshMenu() {
  const fk = previewRide ? previewRide.k : fitKind();
  const fi = previewRide ? previewRide.i : settings[fk];
  const T = RIDES[fk][fi];
  const group = groupOfKind(fk);
  const P = saveFile.P;
  $('coinT').innerHTML = '<span class="coin"></span>';
  $('coinT').append(num(P.coins));
  $('starT').innerHTML = '<svg><use href="#star"/></svg>';
  $('starT').append(`${saveFile.starTotal()}/${WORLDS.length * 3}`);
  $('bGift').classList.toggle('new', saveFile.giftReady());
  $('bDaily').classList.toggle('new', !saveFile.daily(WORLDS.length).cp);
  $('side').hidden = !!net;
  $('bWide').hidden = !isTouch || !!document.fullscreenElement;
  $('bWide').lastChild.textContent = screenW < screenH ? 'Sideways' : 'Full screen';
  $('rideN').textContent = T.name;
  if (performance.now() > sayUntil) {
    $('rideD').textContent = T.note;
  }
  // The three bars compare rides of the same kind: the best one fills the bar.
  const keys = T.vmax
    ? [
        ['Speed', 'vmax'],
        ['Power', 'acc'],
        ['Grip', 'grip']
      ]
    : [
        ['Speed', 'v'],
        ['Turning', 'turn'],
        ['Boost', 'boost']
      ];
  const bars = keys.map(([label, key]) => {
    const all = RIDES[fk].map(ride => ride[key]);
    const low = Math.min(...all);
    const high = Math.max(...all);
    return [label, 0.4 + 0.6 * ((T[key] - low) / (high - low || 1))];
  });
  $('stats').innerHTML = bars
    .map(b => `<div>${b[0]}<i style="--v:${Math.round(clamp(b[1], 0.1, 1) * 100)}%"></i></div>`)
    .join('');
  $('tabs').replaceChildren(
    ...GROUPS.map(g => {
      const b = document.createElement('button');
      b.textContent = g.name;
      b.setAttribute('aria-pressed', g === group);
      b.disabled = !canPick() && !g.worlds.includes(settings.s);
      b.onclick = () => g !== group && pickGroup(g);
      return b;
    })
  );
  const veh = [];
  for (const k of group.kinds) {
    RIDES[k].forEach((v, i) => {
      const own = saveFile.owns(k, i);
      const b = card(
        `img/${k}${i}.webp`,
        own ? v.name : num(saveFile.price(k, i)),
        fk === k && fi === i,
        () => pickRide(k, i)
      );
      if (group.kinds.length > 1) {
        const s = document.createElement('small');
        s.textContent = KIND_NAMES[k];
        b.append(s);
      }
      b.setAttribute('aria-label', own ? v.name : `${v.name}, locked, ${saveFile.price(k, i)} coins`);
      if (!own) {
        b.classList.add('lock');
        const c = document.createElement('span');
        c.className = 'coin';
        c.style.position = 'static';
        b.firstChild.prepend(c);
      }
      veh.push(b);
    });
  }
  replaceCards($('vehs'), veh);
  replaceCards(
    $('worlds'),
    group.worlds.map(i => {
      const q = WORLDS[i];
      const b = card(`img/w${i}.webp`, q.name, i === settings.s, () => pickWorld(i));
      const s = document.createElement('small');
      const st = document.createElement('span');
      s.textContent = `${q.kind === 'river' ? 'River' : TYPE[q.theme]}. ${q.note}`;
      b.lastChild.append(s);
      st.className = 'st';
      st.innerHTML = [0, 1, 2].map(n => star(n < (P.stars[i] || 0))).join('');
      b.append(st);
      b.disabled = !canPick();
      return b;
    })
  );
  const pc = previewPaint ?? settings.col;
  $('paints').replaceChildren(
    ...PAINTS.map((c, i) => {
      const b = document.createElement('button');
      const k = document.createElement('i');
      const own = saveFile.owns('paint', i);
      k.style.background = '#' + c.toString(16).padStart(6, '0');
      b.append(k);
      if (!own) {
        b.className = 'lock';
      }
      b.setAttribute('aria-pressed', i === pc);
      b.setAttribute('aria-label', 'Colour ' + (i + 1) + (own ? '' : ', locked'));
      b.onclick = () => {
        if (own) {
          previewPaint = null;
          changeSettings({ col: i });
        } else {
          previewRide = null;
          previewPaint = i;
        }
        showPreview();
        refreshMenu();
      };
      return b;
    })
  );
  document.querySelectorAll('#modes [data-m]').forEach(b => {
    const m = +b.dataset.m;
    b.setAttribute('aria-pressed', settings.m === m);
    b.hidden = !!net && m > 1;
    b.disabled = !canPick();
    b.onclick = () => changeSettings({ m });
  });
  $('bOpt').disabled = !canPick();
  fillOptions(
    'oLight',
    LIGHTS.map(l => l.name),
    settings.t,
    v => {
      changeSettings({ t: v });
      loadWorld(settings.s, v);
    }
  );
  // How many laps: minus, the number, plus.
  const lapAt = Math.max(0, LAP_CHOICES.indexOf(settings.l));
  $('laps').hidden = settings.m !== 0;
  // In Levels mode the cards of the worlds make place for the cards of the levels.
  const levelMode = settings.m === 3 && !net;
  $('levelH').hidden = $('levels').hidden = !levelMode;
  $('worldH').hidden = $('worlds').hidden = levelMode;
  if (levelMode) {
    refreshLevels(group);
  }
  $('lapN').textContent = settings.l === 1 ? '1 lap' : settings.l + ' laps';
  $('lapLess').disabled = !canPick() || lapAt <= 0;
  $('lapMore').disabled = !canPick() || lapAt >= LAP_CHOICES.length - 1;
  $('lapLess').onclick = () => changeSettings({ l: LAP_CHOICES[lapAt - 1] });
  $('lapMore').onclick = () => changeSettings({ l: LAP_CHOICES[lapAt + 1] });
  fillOptions(
    'oAi',
    [
      ['0', 0],
      ['3', 3],
      ['5', 5],
      ['7', 7]
    ],
    settings.a,
    v => changeSettings({ a: v })
  );
  fillOptions('oDiff', ['Easy', 'Medium', 'Hard'], settings.d, v => changeSettings({ d: v }));
  for (const id of ['oAi', 'oDiff']) {
    $(id).parentElement.hidden = settings.m !== 0 || (id === 'oDiff' && !settings.a);
  }
  if (document.activeElement !== $('nick')) {
    $('nick').value = settings.nick;
  }
  $('lobby').hidden = !net || race.state !== 'lobby';
  $('bMulti').hidden = !!net;
  $('bInvite').textContent = onClaude() ? 'Invite friends' : 'Copy invite link';
  if (net && race.state === 'lobby') {
    refreshLobby();
  } else {
    refreshPlayButton();
  }
}

// Small drawings of the weapons, for the list.
const WEAPON_ICONS = {
  mini: '<path fill="#f2f2ee" d="M10 12h22v6H10z"/><path fill="#ff5a1f" d="M32 12l8 3-8 3zM10 12L5 7h7l3 5zM10 18l-5 5h7l3-5z"/>',
  mine: '<circle cx="23" cy="15" r="9" fill="#4a5560"/><path stroke="#ffc42e" stroke-width="3" stroke-linecap="round" d="M23 2v2M23 26v2M10 15h2M34 15h2M14 6l1 1M32 6l-1 1M14 24l1-1M32 24l-1-1"/><circle cx="23" cy="15" r="3.500" fill="#ff5a1f"/>',
  gun: '<path fill="#8a97a3" d="M5 11h15v9H5z"/><path fill="#c9d3dc" d="M20 12h20v2.500H20zM20 16.500h20V19H20z"/><path fill="#ffc42e" d="M42 11h3v9h-3z"/>',
  homing:
    '<path fill="#f2f2ee" d="M7 12h20v6H7z"/><path fill="#ff3b6b" d="M27 12l8 3-8 3zM7 12L3 7h6l3 5zM7 18l-4 5h6l3-5z"/><circle cx="36" cy="15" r="7" fill="none" stroke="#ff3b6b" stroke-width="2"/>',
  triple:
    '<path fill="#f2f2ee" d="M12 4h18v5H12zM12 12.500h18v5H12zM12 21h18v5H12z"/><path fill="#4c9bff" d="M30 4l7 2.500L30 9zM30 12.500l7 2.500-7 2.500zM30 21l7 2.500-7 2.500zM12 4H6l2 2.500L6 9h6zM12 12.500H6L8 15l-2 2.500h6zM12 21H6l2 2.500L6 26h6z"/>',
  mega: '<path fill="#f2f2ee" d="M9 8h20v14H9z"/><path fill="#ffc42e" d="M29 8c8 1 12 4 14 7-2 3-6 6-14 7zM9 8L2 2h9l6 6zM9 22l-7 6h9l6-6z"/>'
};

// THE WEAPONS SCREEN: tap one that you have to use it, or buy one with coins.
function refreshWeapons() {
  const coins = saveFile.P.coins;
  $('armL').replaceChildren(
    ...WEAPONS.map((weapon, i) => {
      const b = document.createElement('button');
      const own = saveFile.owns('weapon', i);
      const price = saveFile.price('weapon', i);
      const used = own && settings.weapon === i;
      b.className = 'arm' + (!own && coins >= price ? ' can' : '');
      b.setAttribute('aria-pressed', used);
      b.innerHTML = `<svg viewBox="0 0 46 30" aria-hidden="true">${WEAPON_ICONS[weapon.id]}</svg><span><b></b><small></small></span><em></em>`;
      b.querySelector('b').textContent = weapon.name;
      b.querySelector('small').textContent = weapon.note;
      const label = b.querySelector('em');
      if (own) {
        label.textContent = used ? 'In use' : 'Use';
      } else {
        label.innerHTML = '<span class="coin"></span>';
        label.append(num(price));
      }
      b.onclick = () => {
        if (!own && !saveFile.buy('weapon', i)) {
          label.textContent = `${num(price - coins)} more`;
          return;
        }
        if (!own) {
          sound.coin(6);
        }
        changeSettings({ weapon: i });
        showPreview();
        refreshWeapons();
      };
      return b;
    })
  );
  fillOptions(
    'oArms',
    [
      ['On', 1],
      ['Off', 0]
    ],
    settings.arms,
    v => {
      if (canPick()) {
        changeSettings({ arms: v });
        refreshWeapons();
      }
    }
  );
}

// The daily gift screen.
function refreshGift() {
  const ready = saveFile.giftReady();
  const at = saveFile.giftIndex();
  $('days').replaceChildren(
    ...GIFTS.map((c, i) => {
      const d = document.createElement('div');
      const got = ready ? i < at : i < (at || 7);
      d.className = got ? 'got' : i === at && ready ? 'now' : '';
      d.innerHTML = '<small></small><span><span class="coin"></span></span>';
      d.firstChild.textContent = got ? 'Collected' : 'Gift ' + (i + 1);
      d.lastChild.append(c);
      return d;
    })
  );
  $('bClaim').disabled = !ready;
  $('bClaim').textContent = ready ? 'Collect' : 'Back tomorrow';
}

// Today's challenge screen.
function refreshDaily() {
  const d = saveFile.daily(WORLDS.length);
  const w = WORLDS[d.s];
  $('dayN').textContent =
    `${w.name} with ${RIDES[dailyKind(d)][d.veh].name}, ${LIGHTS[d.t].name.toLowerCase()} light. Everyone gets the same challenge today. Reach each gate before the clock runs out.`;
  $('dayL').replaceChildren(
    missionRow({
      text: `Reach ${d.goal} gates in one run`,
      n: Math.min(d.cp, d.goal),
      goal: d.goal,
      pay: d.pay,
      ok: d.won
    })
  );
}

// Leaves the race and goes back to the start screen. You keep the coins you took.
function toMenu() {
  if (race.state !== 'done' && run && !race.pay && race.state !== 'menu') {
    saveFile.bank(run.r.coins);
  }
  race.pay = null;
  clearLevel();
  race.state = net ? 'lobby' : 'menu';
  race.mine = false;
  race.mp = false;
  race.rush = null;
  sound.quiet();
  if (net) {
    net.set({ rid: null, go: null, gt: null, c: null, b: null, f: null });
  }
  const far = loadedWorld !== settings.s || loadedLight !== settings.t;
  if (far) {
    loadWorld(settings.s, settings.t).then(() => showPreview());
  } else {
    showPreview();
  }
  show('menu');
  if (net) {
    roomChanged();
  }
}

let pausedAt = 0;

// Pause. With friends the race goes on, because the others are still driving.
function pause() {
  if (race.mp) {
    show('pause');
    $('pRestart').hidden = true;
    return;
  }
  $('pRestart').hidden = false;
  pausedAt = performance.now();
  race.state = 'paused';
  sound.quiet();
  show('pause');
}

// Go on. The clock skips the time you were paused.
function resume() {
  if (race.state === 'paused') {
    race.t0 += performance.now() - pausedAt;
    race.state = 'race';
  }
  show(null);
  lastTime = performance.now();
  setTouchButtons();
}

let settingsCameFrom = 'menu';

// The settings screen.
function refreshSettings() {
  $('tech').replaceChildren(
    ...TECH.map(([k, n]) => {
      const b = document.createElement('button');
      b.textContent = n;
      b.setAttribute('aria-pressed', !!effects[k].value);
      b.onclick = () => {
        effects[k].value = effects[k].value ? 0 : 1;
        settings.tech[k] = !!effects[k].value;
        save();
        b.setAttribute('aria-pressed', !!effects[k].value);
        applyLightSwitches();
        if (race.state === 'paused') {
          updateGame(0.0001);
          drawFrame();
        }
      };
      return b;
    })
  );
  fillOptions('oQual', ['Auto', 'Low', 'Medium', 'High'], settings.q, v => {
    settings.q = v;
    save();
    applyQuality();
    refreshSettings();
  });
  fillOptions(
    'oSnd',
    [
      ['On', 1],
      ['Off', 0]
    ],
    settings.snd,
    v => {
      settings.snd = v;
      save();
      v ? sound.start() : sound.quiet();
      refreshSettings();
    }
  );
  fillOptions(
    'oMus',
    [
      ['On', 1],
      ['Off', 0]
    ],
    settings.mus,
    v => {
      settings.mus = v;
      save();
      if (v) {
        sound.start();
      }
      refreshSettings();
    }
  );
  fillOptions(
    'oHelp',
    [
      ['On', 1],
      ['Off', 0]
    ],
    settings.help,
    v => {
      settings.help = v;
      save();
      refreshSettings();
    }
  );
  fillOptions(
    'oGas',
    [
      ['Automatic on touch', 1],
      ['Button', 0]
    ],
    settings.gas,
    v => {
      settings.gas = v;
      save();
      refreshSettings();
    }
  );
  fillOptions(
    'oInv',
    [
      ['Up climbs', 0],
      ['Inverted', 1]
    ],
    settings.inv,
    v => {
      settings.inv = v;
      save();
      refreshSettings();
    }
  );
  $('keys').hidden = isTouch;
}

// ---------- what each button does ----------
// The ids, such as bSolo, are in index.html. bSolo is the big Play button.
$('bGfx').onclick = () => {
  settingsCameFrom = 'menu';
  show('gfx');
};

$('pGfx').onclick = () => {
  settingsCameFrom = 'pause';
  show('gfx');
};

$('gBack').onclick = () => {
  show(settingsCameFrom);
};

$('bSolo').onclick = () => {
  sound.start();
  const q = lockedChoice();
  if (q) {
    if (saveFile.buy(q.k, q.i)) {
      if (q.k === 'paint') {
        settings.col = q.i;
      } else {
        settings[q.k] = q.i;
      }
      previewRide = null;
      previewPaint = null;
      changeSettings({});
      showPreview();
      sound.coin(4);
      setTimeout(() => sound.coin(8), 130);
      say('Unlocked!');
      refreshMenu();
    }
    return;
  }
  if (!net && settings.m === 3) {
    const id = groupOfKind(fitKind()).id;
    showBrief(id, chosenLevel(id));
    return;
  }
  net ? startFriendsRace() : startSolo();
};

$('bMulti').onclick = () => {
  sound.start();
  joinRoom(roomCode());
};

$('bBriefGo').onclick = () => startLevel(...briefLevel);

$('bOpt').onclick = () => show('opt');

$('bArms').onclick = () => {
  refreshWeapons();
  show('arms');
};

$('bWide').onclick = playSideways;
document.addEventListener('fullscreenchange', () => $('menu').hidden || refreshMenu());

$('bGift').onclick = () => {
  sound.start();
  refreshGift();
  show('gift');
};

$('bClaim').onclick = () => {
  const c = saveFile.claim();
  if (c) {
    sound.coin(6);
    refreshGift();
    $('bClaim').textContent = `+${c} coins`;
  }
};

$('bMis').onclick = () => {
  $('misL').replaceChildren(...saveFile.missions().map(missionRow));
  show('missions');
};

$('bDaily').onclick = () => {
  refreshDaily();
  show('daily');
};

$('bDayGo').onclick = () => {
  sound.start();
  startDaily();
};

document.querySelectorAll('[data-home]').forEach(b => (b.onclick = () => show('menu')));

$('rNext').onclick = () => {
  if (race.level) {
    const level = race.level;
    level.lost ? toMenu() : startLevel(level.id, level.n);
    return;
  }
  const l = groupOfKind(fitKind()).worlds;
  const n = l[(l.indexOf(settings.s) + 1) % l.length];
  rememberWorld(n);
  changeSettings({ s: n });
  startSolo();
};

$('bLeave').onclick = leave;
$('bPause').onclick = () => race.state === 'race' && pause();
$('bCam').onclick = nextCam;
$('bReset').onclick = () => race.state === 'race' && player.fin == null && putBackOnCourse(player);
$('pResume').onclick = resume;
$('pRestart').onclick = playAgain;
$('pQuit').onclick = toMenu;
$('rMenu').onclick = toMenu;
$('rAgain').onclick = () => (race.mp ? toMenu() : race.level ? playNextLevel() : playAgain());

$('nick').oninput = e => {
  settings.nick = clean(e.target.value);
  save();
  if (net) {
    net.set(myInfo());
  }
};

$('bInvite').onclick = async () => {
  const b = $('bInvite');
  if (onClaude()) {
    try {
      const u = await window.claude.use('ui');
      if (u && !b.sh) {
        b.sh = await u.share({
          at: b,
          change(s) {
            b.st = s;
          }
        });
      }
      if (b.sh && b.st) {
        b.sh.set({ open: !b.st.open });
        return;
      }
    } catch {}
    $('lobNote').textContent = 'Use the Share button on this page to invite people, then send them its link.';
    return;
  }
  const url = location.href.split('#')[0] + '#' + net.code;
  try {
    await navigator.clipboard.writeText(url);
    b.textContent = 'Link copied';
  } catch {
    $('lobNote').textContent = url;
  }
};

// The room code at the end of an invite link, after the #.
const roomCode = () => {
  const h = location.hash.slice(1);
  return /^[a-z0-9]{3,12}$/.test(h) ? h : '';
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden && race.state === 'race' && !race.mp) {
    pause();
  }
});

function layout() {
  centreVehicle();
}
document.title = GAME_NAME;
document.querySelectorAll('[data-name]').forEach(e => (e.textContent = GAME_NAME));

// For testing from the browser console. Try VR.me to see your car, or VR.G to see the race.
const VR = (window.VR = {
  get Z() {
    return run;
  },
  get X() {
    return extras;
  },
  prog: saveFile,
  show,
  start: startRace,
  finish: () => finishRace(raceClock()),
  snd: sound,
  skip: false,
  drive: null,
  get G() {
    return race;
  },
  get ents() {
    return drivers;
  },
  get me() {
    return player;
  },
  get world() {
    return world;
  },
  step: updateGame,
  draw: drawFrame,
  S: settings,
  inp: controls,
  ensure: loadWorld,
  cam: camera,
  get ft() {
    return frameTime;
  },
  get net() {
    return net;
  }
});

// ---------- THE GAME STARTS HERE ----------
// Load the fonts, build the first world, show the start screen and start the game loop.
(async () => {
  try {
    await Promise.race([
      document.fonts.load('800 40px "Barlow Condensed"'),
      new Promise(r => setTimeout(r, 1500))
    ]);
  } catch {}
  loading(true, 'Loading ' + WORLDS[settings.s].name, settings.s);
  await new Promise(r => setTimeout(r, 50));
  applyQuality();
  await loadWorld(settings.s, settings.t);
  show('menu');
  requestAnimationFrame(gameLoop);
  if (!onClaude() && roomCode()) {
    joinRoom(roomCode());
  }
})().catch(e => {
  console.error(e);
  $('loadT').textContent = 'The game couldn’t start: ' + e.message;
});
