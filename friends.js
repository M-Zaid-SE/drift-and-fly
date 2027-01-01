// PLAYING WITH FRIENDS: rooms, starting a race together and sharing positions. The connection itself is in net.js.
'use strict';

// ---------- live play ----------
let net = null;
let lastGo = '';
let sendT = 0;
let joinTime = 0;
const r2 = v => Math.round(v * 100) / 100;
const r3 = v => Math.round(v * 1000) / 1000;

// Everyone in the room. The one who came first is the host.
const roomMembers = () =>
  net
    ? net
        .peers()
        .filter(p => isNumber(p.data.jt))
        .sort((a, b) => a.data.jt - b.data.jt || (a.id < b.id ? -1 : 1))
    : [];

const roomHost = () => roomMembers()[0];

const isHost = () => {
  const h = roomHost();
  return !!h && h.me;
};

const roomSetup = () => ({
  s: settings.s,
  t: settings.t,
  m: settings.m,
  l: settings.l,
  a: settings.a,
  d: settings.d,
  w: settings.arms
});

const isValidSetup = o =>
  o && typeof o === 'object' && WORLDS[o.s] && LIGHTS[o.t] && isNumber(o.l) && isNumber(o.a) && isNumber(o.d);

// Checks a start message from a friend, so that broken data cannot break your game.
const checkStartMessage = g =>
  isValidSetup(g) && typeof g.id === 'string'
    ? {
        id: g.id.slice(0, 20),
        s: g.s | 0,
        t: g.t | 0,
        m: g.m === 1 ? 1 : 0,
        l: clamp(g.l | 0, 1, 10),
        a: clamp(g.a | 0, 0, 7),
        d: clamp(g.d | 0, 0, 2),
        // The kind of ride for the computer drivers.
        k: RIDES[g.k] ? g.k : undefined,
        w: g.w ? 1 : 0,
        grid: Array.isArray(g.grid) ? g.grid.slice(0, 16).map(String) : []
      }
    : null;

function myInfo() {
  return {
    v: 1,
    jt: joinTime,
    n: settings.nick,
    k: settings.col,
    kd: settings.kind,
    ty: settings[settings.kind],
    wp: settings.weapon
  };
}

// Opens or joins a room.
async function joinRoom(code) {
  $('bMulti').disabled = true;
  $('bMultiT').textContent = 'Joining';
  if (settings.m === 2) {
    settings.m = 0;
  }
  previewRide = null;
  net = onClaude() ? new ClaudeNet() : new PeerNet(code || Math.random().toString(36).slice(2, 7));
  const n = net;
  n.onChange = () => {
    if (net === n) {
      roomChanged();
    }
  };
  n.onClosed = () => {
    if (net === n && race.state !== 'menu') {
      leave();
      say('The room closed. You can still play solo.');
    }
  };
  try {
    await n.open();
    joinTime = Date.now();
    n.set({ ...myInfo(), set: roomSetup() });
    if (n.kind === 'peer') {
      try {
        history.replaceState(null, '', '#' + n.code);
      } catch {}
    }
    race.state = 'lobby';
    refreshMenu();
    roomChanged();
  } catch (e) {
    n.close();
    net = null;
    race.state = 'menu';
    refreshMenu();
    say(
      onClaude()
        ? 'Live play needs a signed-in Claude account that this page is shared with. Solo works everywhere.'
        : 'Couldn’t reach the room. Check your connection and try again.'
    );
  }
  $('bMulti').disabled = false;
  $('bMultiT').textContent = 'Friends';
}

function leave() {
  if (net) {
    net.close();
    net = null;
  }
  if (!onClaude()) {
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {}
  }
  toMenu();
}

let lastLobbySetup = '';

// Runs each time something arrives: a friend joined, left, changed the world, started the race or moved.
function roomChanged() {
  const c = roomMembers();
  const h = c[0];
  if (!net) {
    return;
  }
  for (const p of c) {
    const go = !p.me && checkStartMessage(p.data.go);
    if (go && go.id !== lastGo && isNumber(p.data.gt)) {
      if (race.state === 'lobby' && p.data.gt < 7000 && go.grid.includes(net.id)) {
        lastGo = go.id;
        net.set({ rid: go.id, f: null, c: null, b: null, ev: null, go: null });
        startRace(go, performance.now() - p.data.gt);
        return;
      }
    }
  }
  if (race.state === 'lobby') {
    if (h && !h.me && isValidSetup(h.data.set)) {
      const k = JSON.stringify(h.data.set);
      if (k !== lastLobbySetup) {
        lastLobbySetup = k;
        const o = h.data.set;
        Object.assign(settings, {
          s: o.s | 0,
          t: o.t | 0,
          m: o.m === 1 ? 1 : 0,
          l: clamp(o.l | 0, 1, 10),
          a: clamp(o.a | 0, 0, 7),
          d: clamp(o.d | 0, 0, 2),
          arms: o.w ? 1 : 0
        });
        // The host may have picked a world that your ride does not fit.
        const before = settings.kind;
        if (fitKind() !== before) {
          net.set(myInfo());
        }
        refreshMenu();
        loadWorld(settings.s, settings.t);
      }
    }
    refreshLobby();
  }
  if (race.state === 'race' || race.state === 'done' || race.state === 'paused') {
    if (!race.mp) {
      return;
    }
    const own = rivalRunner();
    const here = new Set();
    for (const p of c) {
      if (p.me || p.data.rid !== race.go.id) {
        continue;
      }
      here.add(p.id);
      let e = drivers.find(q => q.id === p.id);
      if (!e) {
        e = createDriver({
          id: p.id,
          name: clean(p.data.n),
          kind: String(p.data.kd),
          type: p.data.ty,
          weapon: p.data.wp,
          col: p.data.k,
          num: 20 + drivers.length,
          human: true,
          own: false
        });
        const s = race.go.grid.indexOf(p.id);
        placeOnGrid(e, s < 0 ? drivers.length : s);
      }
      receivePosition(e, p.data.c);
      readFriendEvents(e, p.data.ev);
      if (isNumber(p.data.f)) {
        e.fin = p.data.f;
      }
      if (own === p.id && Array.isArray(p.data.b)) {
        p.data.b.slice(0, 7).forEach((b, i) => {
          const q = drivers.find(x => x.bot === i);
          if (q && Array.isArray(b)) {
            receivePosition(q, b);
            if (isNumber(b[12])) {
              q.fin = b[12];
            }
          }
        });
      }
    }
    for (const e of drivers.slice()) {
      if (e.human && e !== player && !here.has(e.id)) {
        removeDriver(e);
      }
    }
    for (const e of drivers) {
      if (e.bot != null) {
        const o = own === net.id;
        if (o && !e.own) {
          e.s = e.prog;
        }
        e.own = o;
      }
    }
  }
}

// Stores a friend's newest position. Values are limited, so broken data cannot break your game.
function receivePosition(driver, numbers) {
  if (
    !Array.isArray(numbers) ||
    numbers.length < 12 ||
    !numbers.slice(0, 12).every(isNumber) ||
    numbers === driver.raw
  ) {
    return;
  }
  driver.raw = numbers;
  const flags = numbers[11] | 0;
  if (flags & 4 && !(driver.stun > 0)) {
    driver.spinT = 0;
  }
  driver.stun = flags & 4 ? 0.3 : 0;
  driver.wrecked = !!(flags & 8);
  driver.shieldT = flags & 16 ? 1 : 0;
  driver.net = {
    x: clamp(numbers[0], -4e3, 4e3),
    y: clamp(numbers[1], -50, 900),
    z: clamp(numbers[2], -4e3, 4e3),
    yaw: numbers[3],
    p: clamp(numbers[4], -2, 2),
    r: clamp(numbers[5], -2, 2),
    vx: clamp(numbers[6], -250, 250),
    vy: clamp(numbers[7], -250, 250),
    vz: clamp(numbers[8], -250, 250),
    st: clamp(numbers[9], -1, 1),
    prog: numbers[10],
    fl: numbers[11],
    at: performance.now()
  };
  if (driver.far == null) {
    driver.far = 99;
  }
}

// Whoever started the race runs the computer drivers; if they leave, the next person in line takes over.
function rivalRunner() {
  const c = roomMembers().filter(p => p.data.rid === race.go.id);
  const g = c.find(p => p.data.go && p.data.go.id === race.go.id);
  return (g || c[0] || { id: net.id }).id;
}

// Your position as a short list of numbers, in the same order as receivePosition reads them.
const packPosition = e => [
  r2(e.x),
  r2(e.y),
  r2(e.z),
  r3(e.yaw),
  r3(e.pitch),
  r3(e.roll),
  r2(e.vx),
  r2(e.vy),
  r2(e.vz),
  r2(e.steer),
  r2(e.prog),
  // Yes-or-no facts packed in one number: braking, gas, spinning, wrecked, shield.
  (e.brake ? 1 : 0) | (e.thr ? 2 : 0) | (e.stun > 0 ? 4 : 0) | (e.wrecked ? 8 : 0) | (e.shieldT > 0 ? 16 : 0)
];

// Sends your position about 18 times a second.
function sendPosition() {
  if (!net || !race.mp || !player || race.state === 'lobby' || race.state === 'menu') {
    return;
  }
  const now = performance.now();
  if (now - sendT < 55) {
    return;
  }
  sendT = now;
  const message = { c: packPosition(player), rid: race.go.id };
  if (player.fin != null) {
    message.f = Math.round(player.fin);
  }
  if (race.mine) {
    message.gt = Math.round(raceClock());
  }
  if (rivalRunner() === net.id) {
    const rivals = drivers
      .filter(e => e.bot != null && e.own)
      .sort((a, c) => a.bot - c.bot)
      .map(e => {
        const q = packPosition(e);
        if (e.fin != null) {
          q.push(Math.round(e.fin));
        }
        return q;
      });
    if (rivals.length) {
      message.b = rivals;
    }
  }
  net.set(message);
}

// The host starts the race for everyone. 5200 = 5.2 seconds of countdown.
function startFriendsRace() {
  const grid = roomMembers()
    .map(p => p.id)
    .slice(0, 12);
  const go = { ...roomSetup(), k: settings.kind, id: Math.random().toString(36).slice(2, 10), grid };
  go.a = settings.m === 1 ? 0 : Math.min(go.a, Math.max(0, 10 - grid.length));
  lastGo = go.id;
  race.mine = true;
  const t0 = performance.now() + 5200;
  net.set({ go, gt: -5200, rid: go.id, f: null, c: null, b: null, ev: null });
  startRace(go, t0).then(() => {
    race.mine = true;
  });
}

// The list of who is in the room.
function refreshLobby() {
  const c = roomMembers();
  const host = isHost();
  const racing = c.some(p => !p.me && p.data.rid && p.data.gt > 7000 && p.data.go);
  $('lobNote').textContent =
    (c.length < 2
      ? net.kind === 'claude'
        ? 'Share this page with friends. They open it and tap Friends.'
        : 'Send friends the invite link to join you.'
      : host
        ? 'You pick the world and start the race.'
        : `${clean(c[0] && c[0].data.n)} picks the world. You pick your ride.`) +
    (racing ? ' A race is running now.' : '');
  $('who').replaceChildren(
    ...c.map((p, i) => {
      const s = document.createElement('span');
      const d = document.createElement('i');
      d.style.background =
        '#' + PAINTS[clamp(p.data.k | 0, 0, PAINTS.length - 1)].toString(16).padStart(6, '0');
      s.append(d, clean(p.data.n) + (p.me ? ' (you)' : '') + (i === 0 ? ', host' : ''));
      return s;
    })
  );
  refreshPlayButton();
}
