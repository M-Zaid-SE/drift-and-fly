// THE SCREEN DURING A RACE: speed, place, lap, boost bar, small map, corner arrows and messages.
'use strict';

// ---------- HUD ----------
// Turns milliseconds into 1:23.4.
const formatTime = ms => {
  if (ms == null) {
    return '';
  }
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};

// Changes a text only when it is different, which saves time.
const setText = (el, s) => {
  if (el._t !== s) {
    el._t = s;
    el.textContent = s;
  }
};

$('rev').innerHTML = '<i></i>'.repeat(13);
const revLights = [...$('rev').children];
let messageTime = 0;

// BIG TEXT in the middle of the screen for d seconds: "3, 2, 1", "Crashed", "Missed ring".
function showMessage(s, d, small = true) {
  $('big').className = small ? 's' : '';
  $('big').textContent = s;
  messageTime = d;
}

const speedNumber = document.createElement('span');
const speedUnit = document.createElement('small');
speedUnit.textContent = 'km/h';
$('spd').append(speedNumber, speedUnit);
const placeNumber = document.createElement('span');
const placeTotal = document.createElement('small');
$('pos').append(placeNumber, placeTotal);
const mapPen = $('map').getContext('2d');
let mapPicture = null;

// Draws the course for the small map, once per world.
function drawMapPicture() {
  const c = (mapPicture = document.createElement('canvas'));
  c.width = c.height = 300;
  const pen = c.getContext('2d');
  const mapReach = world.mapReach;
  const mapScale = 140 / mapReach;
  mapPicture.k = mapScale;
  pen.translate(150, 150);
  pen.beginPath();
  for (let i = 0; i <= world.M; i++) {
    const m = i % world.M;
    pen.lineTo(world.px[m] * mapScale, world.pz[m] * mapScale);
  }
  pen.lineJoin = 'round';
  pen.strokeStyle = 'rgba(10,16,24,.55)';
  pen.lineWidth = 15;
  pen.stroke();
  pen.strokeStyle = '#fff';
  pen.lineWidth = 7;
  pen.stroke();
  const a = world.yaw[0];
  pen.strokeStyle = '#ff5a1f';
  pen.lineWidth = 8;
  pen.beginPath();
  pen.moveTo(world.px[0] * mapScale - Math.cos(a) * 13, world.pz[0] * mapScale + Math.sin(a) * 13);
  pen.lineTo(world.px[0] * mapScale + Math.cos(a) * 13, world.pz[0] * mapScale - Math.sin(a) * 13);
  pen.stroke();
}

const lapCount = () => race.go.l;
// How far you must go to finish: laps times the points in one lap.
const finishPoint = () => (race.level ? race.level.endPoint : lapCount() * world.M);

// Everyone in order, leader first.
const raceOrder = () =>
  drivers
    .slice()
    .sort((a, b) => (a.fin != null || b.fin != null ? (a.fin ?? 1e12) - (b.fin ?? 1e12) : b.prog - a.prog));

let hudWait = 0;

// The line under the speed: the lap, the ring, the height or the depth, and the time.
function statusLine(t) {
  if (race.level) {
    return levelStatus(race.level);
  }
  if (race.rush) {
    return `${race.rush.score.toLocaleString('en')} m · gate ${race.rush.k + 1}`;
  }
  if (race.free) {
    if (player.kind === 'sub') {
      return `Depth ${Math.max(0, Math.round(-player.y))} m`;
    }
    return player.free ? `Height ${Math.round(player.y)} m` : world.def.name;
  }
  const lap = clamp(Math.floor(player.prog / world.M) + 1, 1, lapCount());
  const parts = [];
  if (!player.free || lapCount() > 1) {
    parts.push(`Lap ${lap}/${lapCount()}`);
  }
  if (player.free) {
    const ringCount = world.rings.length;
    parts.push(`Ring ${Math.min((player.ring % ringCount) + 1, ringCount)}/${ringCount}`);
  }
  parts.push(formatTime(Math.max(0, t) + race.pen));
  return parts.join(' · ');
}

// Updates everything on the screen during a race.
function updateHud(dt, t) {
  if (!player) {
    return;
  }
  // Speed in km/h.
  const v = Math.hypot(player.vx, player.vz, player.free ? player.vy : 0) * 3.6;
  setText(speedNumber, String(Math.round(v)));
  updateEngine(player, dt);
  const n = Math.round(player.rpm * 13);
  revLights.forEach((r, i) => r.classList.toggle('on', i < n));
  messageTime -= dt;
  if (messageTime <= 0 && $('big').textContent) {
    $('big').textContent = '';
  }
  hudWait -= dt;
  if (hudWait > 0) {
    return;
  }
  hudWait = 0.08;
  const o = raceOrder();
  const p = o.indexOf(player) + 1;
  if (race.level && race.level.clock) {
    setText(placeNumber, 'Lv ' + race.level.n);
    setText(placeTotal, '');
  } else if (race.rush) {
    setText(placeNumber, 'Rush');
    setText(placeTotal, '');
  } else if (race.free) {
    setText(placeNumber, 'Free');
    setText(placeTotal, '');
  } else {
    setText(placeNumber, 'P' + p);
    setText(placeTotal, '/' + o.length);
  }
  setText($('sub'), statusLine(t));
  mapPen.clearRect(0, 0, 300, 300);
  mapPen.drawImage(mapPicture, 0, 0);
  for (const e of drivers.slice().sort((a, b) => (a === player) - (b === player))) {
    mapPen.beginPath();
    mapPen.arc(150 + e.x * mapPicture.k, 150 + e.z * mapPicture.k, e === player ? 13 : 9, 0, TAU);
    mapPen.fillStyle = e === player ? '#ff5a1f' : '#' + PAINTS[e.col].toString(16).padStart(6, '0');
    mapPen.fill();
    mapPen.lineWidth = 3;
    mapPen.strokeStyle = e === player ? '#fff' : '#111';
    mapPen.stroke();
  }
  const mark = race.level && Marks.next();
  if (mark) {
    // The next thing you must do.
    mapPen.beginPath();
    mapPen.arc(150 + mark.x * mapPicture.k, 150 + mark.z * mapPicture.k, 9, 0, TAU);
    mapPen.fillStyle = '#35d98a';
    mapPen.fill();
    mapPen.stroke();
  }
  const clock = race.rush || (race.level && (race.level.clock || race.level.knock) ? race.level : null);
  const left =
    race.level && race.level.knock
      ? Math.max(0, race.level.nextOut - Math.max(0, t) / 1000)
      : clock && clock.left;
  $('hud').classList.toggle('rush', !!clock);
  $('hud').classList.toggle('lvl', !!race.level);
  if (clock) {
    setText($('clockT'), left.toFixed(1));
    $('clockT').classList.toggle('low', left < 5);
  }
  setText($('purseN'), String(run.r.coins));
  $('nos').firstChild.style.transform = `scaleX(${run.nos})`;
  $('nos').className = (run.nos > 0.97 ? 'full ' : '') + (player.nos ? 'use' : '');
  $('tBoost').style.setProperty('--f', Math.round(run.nos * 100) + '%');
  $('combo').classList.toggle('on', run.combo > 1);
  if (run.combo > 1) {
    setText($('comboN'), 'x' + run.combo);
    setText($('comboP'), run.r.pts.toLocaleString('en') + ' pts');
    $('comboB').style.transform = `scaleX(${clamp(run.ct / 5, 0, 1)})`;
  }
  let nn = null;
  if (!player.free) {
    let bd = 1e9;
    for (const c of world.notes) {
      let d = c.at - player.idx;
      if (d < -world.M / 2) {
        d += world.M;
      }
      if (d > world.M / 2) {
        d -= world.M;
      }
      if (d > -3 && d * world.ds < 105 && d < bd) {
        bd = d;
        nn = c;
      }
    }
  }
  $('note').classList.toggle('on', !!nn && t > 0 && messageTime <= 0);
  if (nn) {
    const s = nn.left ? -1 : 1;
    const b = clamp((7 - nn.grade) / 5, 0.15, 1) * 15;
    $('noteP').setAttribute(
      'd',
      nn.hair
        ? `M${24 - 9 * s} 42V18a9 9 0 0 1 ${18 * s} 0V34m${-7 * s} -7l${7 * s} 8l${7 * s} -8`
        : `M24 43V30Q24 20 ${24 + s * b} 10m${-s * 10} 0h${s * 10}v10`
    );
    setText($('noteT'), nn.hair ? 'Hairpin' : (nn.left ? 'Left ' : 'Right ') + nn.grade);
  }
  if (!player.free && !race.free && !race.level && player.off > 30 * world.wide) {
    showMessage(isTouch ? 'Off course! Tap ↺ to return' : 'Off course. Press R to return', 0.3);
  }
  if (player.free) {
    // The next ring is white. On the last lap, rings that you have passed disappear.
    const ringCount = world.rings.length;
    const next = player.ring % ringCount;
    const moreLaps = race.free || race.rush || race.level || player.ring < ringCount * (lapCount() - 1);
    world.ringMesh.forEach((m, i) => {
      m.material = i === next ? world.nextMat : world.ringMat;
      m.visible = moreLaps || i >= next;
    });
  }
}

// Friends' names above their cars.
function updateNameTags() {
  for (const e of drivers) {
    if (e === player || !e.human) {
      continue;
    }
    if (!e.tag) {
      e.tag = document.createElement('b');
      e.tag.textContent = e.name;
      $('tags').append(e.tag);
    }
    tempVector.set(e.x, e.y + (world.fly ? 5 : e.free ? 3.4 : 2.1), e.z).project(camera);
    const d = Math.hypot(e.x - camera.position.x, e.z - camera.position.z);
    const vis = tempVector.z < 1 && d < (world.fly ? 900 : world.water ? 220 : 130);
    e.tag.style.display = vis ? '' : 'none';
    if (vis) {
      e.tag.style.transform = `translate(${(tempVector.x * 0.5 + 0.5) * screenW}px,${(-tempVector.y * 0.5 + 0.5) * screenH}px) translate(-50%,-100%)`;
    }
  }
}
