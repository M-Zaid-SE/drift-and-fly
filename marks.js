// THE MARKS IN A LEVEL: things you must drive through or stop at. Slalom gates, pit boxes, landing pads, speed traps,
// slow zones, things to pick up, the joker gate, and the rings where a submarine comes up.
// Obstacles hurt you; marks do not. Which level has which marks is in levellist.js.
//
// Like the obstacles, every mark has its own small map: a = metres to the side, u = up, l = along the course.
'use strict';

const Marks = (() => {
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const pipe = (r, h, n = 12) => new THREE.CylinderGeometry(r, r, h, n);
  const COLORS = { any: 0xff7a1a, flat: 0x2f8cff, knife: 0xff2f2f, joker: 0xa04dff, pipe: 0xff2f2f };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  paint.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance+=vColor.rgb*.45;'
    );
  };
  const glow = (r, g, b, opacity) =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(r, g, b),
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  const green = glow(0.1, 1.1, 0.5, 0.42);
  const yellow = glow(2.2, 1.5, 0.2, 0.9);
  const cyan = glow(0.4, 2, 2.6, 0.95);

  let list = [];
  let group = null;
  let env = null;
  let trash = [];

  const keep = thing => {
    trash.push(thing);
    return thing;
  };
  const mesh = (geometry, material = paint) => new THREE.Mesh(keep(geometry), material);

  // A sign with a short text on it. w and h in metres.
  function sign(text, w, h, back, ink) {
    const map = keep(
      paintCanvas(256, Math.round((256 * h) / w), (g, cw, ch) => {
        const H = Math.round((256 * h) / w);
        g.fillStyle = back;
        g.fillRect(0, 0, 256, H);
        g.strokeStyle = ink;
        g.lineWidth = 10;
        g.strokeRect(8, 8, 240, H - 16);
        g.fillStyle = ink;
        let size = H * 0.72;
        do {
          size -= 4;
          g.font = `800 ${size}px "Barlow Condensed","Arial Narrow",sans-serif`;
        } while (g.measureText(text).width > 220 && size > 20);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, 128, H / 2 + 4);
      })
    );
    const material = keep(new THREE.MeshBasicMaterial({ map }));
    const m = mesh(new THREE.PlaneGeometry(w, h), material);
    // It must face you, and you come from behind (z is forward).
    m.rotation.y = Math.PI;
    return m;
  }

  // ---------- WHERE THE MARKS STAND ----------
  // Returns the marks, the parts of the course that obstacles must leave free, and how much time slow zones cost.
  function plan(facts, times, endPoint, half, sky) {
    const r = seededRandom(facts.n * 331 + facts.id.charCodeAt(0) * 17);
    const total = times[endPoint];
    const marks = [];
    const busy = [];
    let slowTime = 0;
    const at = t => pointAtTime(times, t);
    const M = world.M;
    // Puts n things evenly on the course. before and after = how many free seconds they need around them.
    const spread = (n, before, after, place, from = 4.5, to = total - 2.5) => {
      for (let i = 0; i < n; i++) {
        let t = from + ((i + 0.5) / n) * (to - from);
        // Look for a place that is still free, first here and then a bit further on or back.
        for (let k = 0; k < 40; k++) {
          const q = clamp(t + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, 3, total - 1.5);
          if (!busy.some(([a, b]) => at(q + after) >= a && at(q - before) <= b)) {
            t = q;
            break;
          }
        }
        busy.push([at(t - before), at(t + after)]);
        place(at(t), i, t);
      }
    };
    if (facts.slow) {
      const [n, kmh] = facts.slow;
      // In the pit lane the box is inside the slow zone.
      const long = facts.pit ? 130 : world.water ? 110 : 120;
      const points = Math.round(long / world.ds);
      spread(n, 1.5, 3.5, (point, i) => {
        marks.push({ kind: 'zone', at: point, end: point + points, kmh, label: facts.slow[2] });
        busy.push([point, point + points + 4]);
        const seconds = long / (kmh / 3.6);
        slowTime += Math.max(1, seconds - (times[Math.min(endPoint, point + points)] - times[point])) + 2;
        if (facts.pit && i < facts.stops) {
          marks.push({ kind: 'stop', at: point + Math.round(points * 0.6), a: half * 0.5, w: 4 });
        }
      });
    }
    if (facts.stops && !facts.pit) {
      spread(facts.stops, 2.5, 1.6, point => {
        const wide = sky ? 0.85 * 21 : 5 * (world.water ? 1.7 : 1);
        marks.push({ kind: 'stop', at: point, a: sky ? 0 : (r() - 0.5) * half * 0.7, w: wide });
      });
    }
    if (facts.joker) {
      // Three chances: the gate stands beside the road, so it is a longer way.
      spread(3, 1.5, 1.5, (point, i) => {
        marks.push({
          kind: 'gate',
          look: 'joker',
          at: point,
          a: (i % 2 ? -1 : 1) * (half + (world.water ? 7 : 2.5)),
          w: world.water ? 5 : 2.9
        });
      });
    }
    if (facts.trap) {
      // Speed traps stand on the fastest parts of the track.
      const n = facts.trap[0];
      const from = Math.round(endPoint * 0.08);
      const spots = [];
      for (let p = from; p < endPoint - 10; p++) {
        spots.push([world.vmax[p % M] + Math.min(0, ((p * 7) % 5) - 4) * 0.01, p]);
      }
      // Fast for a while before it, not only right there.
      const score = p => {
        let sum = 0;
        for (let k = 0; k < 70; k += 5) {
          sum += world.vmax[(p - k + M * 4) % M];
        }
        return sum;
      };
      const best = spots.map(([, p]) => [score(p), p]).sort((a, b) => b[0] - a[0]);
      const chosen = [];
      for (const [, p] of best) {
        if (chosen.length < n && chosen.every(q => Math.abs(q - p) > 45)) {
          chosen.push(p);
        }
      }
      chosen.forEach(p => {
        marks.push({ kind: 'trap', at: p, a: 0, w: half + 2, kmh: facts.trap[2] });
        busy.push([at(times[p] - 2.5), at(times[p] + 0.6)]);
      });
    }
    if (facts.surface) {
      spread(facts.surface, 1.8, 1.8, point => marks.push({ kind: 'surface', at: point, a: 0, w: 12 }));
    }
    if (facts.items) {
      let side = 1;
      spread(facts.items[0], 0.5, 0.3, point => {
        side = -side;
        const a = side * (0.35 + r() * 0.5) * (sky ? 0.75 : half);
        marks.push({ kind: 'item', at: point, a, u: sky ? (r() - 0.5) * 1.1 : 0 });
      });
    }
    if (facts.gates) {
      let side = r() < 0.5 ? 1 : -1;
      spread(facts.gates, 0.75, 0.55, (point, i) => {
        side = -side;
        // From gate to gate you change sides, and further out in later levels.
        const out = lerp(0.45, 0.8, facts.hard) * (0.75 + r() * 0.35);
        const look = facts.bank === 'mix' ? (i % 2 ? 'knife' : 'flat') : facts.bank || (sky ? 'pipe' : 'any');
        const room = sky
          ? lerp(0.62, 0.48, facts.hard)
          : lerp(2.9, 2.3, facts.hard) * (world.water ? 1.75 : 1);
        marks.push({
          kind: 'gate',
          look,
          at: point,
          a: sky ? side * out * 0.75 : side * Math.min(half - room * 0.6, out * half),
          u: sky ? (r() - 0.5) * 0.5 : 0,
          w: room
        });
      });
    }
    return { list: marks.sort((p, q) => p.at - q.at), busy, slowTime };
  }

  // ---------- SHAPES ----------
  const MAKE = {
    gate(m, { sky, K }) {
      const color = COLORS[m.look];
      const w = sky ? m.w * K : m.w;
      if (sky) {
        // Two tall cones in the air, or two pipes under the water.
        const tall = world.fly ? 46 : 11;
        const r = world.fly ? 2.6 : 0.34;
        const P = [];
        for (const s of [-1, 1]) {
          for (let i = 0; i < 6; i++) {
            const y = -tall / 2 + (tall / 6) * (i + 0.5);
            const top = world.fly ? r * (1 - (i + 1) / 7.5) : r;
            const low = world.fly ? r * (1 - i / 7.5) : r;
            P.push([
              new THREE.CylinderGeometry(top, low, tall / 6, 14),
              [s * (w + r * 0.6), y, 0],
              i % 2 ? 0xffffff : m.look === 'pipe' && s > 0 ? 0xf4f2ea : color
            ]);
          }
        }
        m.g.add(mesh(mergeParts(P)));
        return;
      }
      const big = world.water ? 1.7 : 1;
      const P = [];
      for (const s of [-1, 1]) {
        P.push(
          [new THREE.ConeGeometry(0.34 * big, 0.95 * big, 14), [s * w, 0.45 * big, 0], color],
          [pipe(0.05 * big, 3 * big), [s * w, 1.5 * big, 0], 0xf4f2ea],
          [box(0.06, 0.62 * big, 0.95 * big), [s * w, 2.6 * big, -0.45 * big], color]
        );
      }
      if (m.look === 'joker') {
        P.push([box(w * 2 + 0.3, 0.3, 0.3), [0, 3.1 * big, 0], color]);
        const text = sign(
          race.go.level[0] === 'car' ? 'JOKER' : 'LONG LAP',
          3.4 * big,
          1.1 * big,
          '#a04dff',
          '#ffffff'
        );
        text.position.y = 3.8 * big;
        m.g.add(text);
      }
      m.g.add(mesh(mergeParts(P)));
    },

    stop(m, { sky, K }) {
      if (sky) {
        // A landing pad with an H, on a tall tower.
        const pad = mesh(
          mergeParts([
            [pipe(11, 1.2, 28), [0, -9, 0], 0x3b444e],
            [new THREE.TorusGeometry(10, 0.5, 8, 40).rotateX(Math.PI / 2), [0, -8.3, 0], 0xffc21a],
            [box(1.3, 0.2, 9), [-2.6, -8.3, 0], 0xffffff],
            [box(1.3, 0.2, 9), [2.6, -8.3, 0], 0xffffff],
            [box(4, 0.2, 1.3), [0, -8.3, 0], 0xffffff],
            [new THREE.CylinderGeometry(2, 3.4, 260, 12), [0, -140, 0], 0x8b939b]
          ])
        );
        const ring = mesh(new THREE.TorusGeometry(m.w, 0.5, 8, 44).rotateX(Math.PI / 2), green);
        m.g.add(pad, ring);
        m.light = ring;
        return;
      }
      const big = world.water ? 1.7 : 1;
      const long = m.w * 1.35;
      const floor = mesh(new THREE.PlaneGeometry(m.w * 1.5, long * 2).rotateX(-Math.PI / 2), green);
      floor.position.y = 0.12;
      const P = [];
      for (const s of [-1, 1]) {
        for (const e of [-1, 1]) {
          P.push(
            [pipe(0.14 * big, 1.6 * big), [s * m.w * 0.75, 0.8 * big, e * long], 0xf4f2ea],
            [new THREE.SphereGeometry(0.26 * big, 12, 8), [s * m.w * 0.75, 1.7 * big, e * long], 0x35d98a]
          );
        }
      }
      const text = sign(
        race.level && race.level.pit ? 'PIT' : 'STOP',
        2.6 * big,
        1.2 * big,
        '#35d98a',
        '#06210f'
      );
      text.position.set(-m.w * 0.75 - 1.6 * big, 2.4 * big, long);
      P.push([pipe(0.07 * big, 2.4 * big), [-m.w * 0.75 - 1.6 * big, 1.2 * big, long + 0.05], 0xf4f2ea]);
      m.g.add(floor, text, mesh(mergeParts(P)));
      m.light = floor;
    },

    // A yellow zone: posts on both sides, and a sign with the highest speed.
    zone(m, { half }) {
      const P = [];
      const side = half + (world.water ? 1 : 0.9);
      const big = world.water ? 1.5 : 1;
      const M = world.M;
      for (let p = m.at; p <= m.end; p += Math.max(2, Math.round(10 / world.ds))) {
        const i = ((p % M) + M) % M;
        for (const s of [-1, 1]) {
          const x = world.px[i] + Math.cos(world.yaw[i]) * s * side - m.x;
          const z = world.pz[i] - Math.sin(world.yaw[i]) * s * side - m.z;
          const y = (world.water ? 0 : world.ground(x + m.x, z + m.z)) - m.y;
          P.push(
            [pipe(0.13 * big, 1.5 * big, 8), [x, y + 0.7 * big, z], 0xffc21a],
            [pipe(0.14 * big, 0.3 * big, 8), [x, y + 1.1 * big, z], 0x1d2127]
          );
        }
      }
      // The posts are already in the right place on the map, so they must not turn with the sign.
      const posts = mesh(mergeParts(P));
      posts.rotation.y = -m.yaw;
      m.g.add(posts);
      for (const s of [-1, 1]) {
        const board = sign(String(m.kmh), 2.2 * big, 1.7 * big, '#ffc21a', '#15171a');
        board.position.set(s * (side + 1.3 * big), 2.6 * big, 0);
        m.g.add(board);
      }
    },

    trap(m) {
      const P = [];
      for (const s of [-1, 1]) {
        P.push([box(0.3, 5.4, 0.3), [s * m.w, 2.7, 0], 0x1d2127]);
      }
      P.push([box(m.w * 2, 0.3, 0.3), [0, 5.3, 0], 0x1d2127]);
      const line = mesh(box(m.w * 2, 0.06, 0.7), cyan);
      line.position.y = 0.08;
      const text = sign(`${m.kmh} km/h`, 5.4, 1.4, '#10222c', '#5ff0ff');
      text.position.y = 6.1;
      m.g.add(mesh(mergeParts(P)), line, text);
    },

    item(m, { K, sky }) {
      const size = sky ? K * (world.fly ? 0.17 : 0.2) : 0.75 * (world.water ? 1.6 : 1);
      const gem = mesh(new THREE.OctahedronGeometry(size), cyan);
      gem.scale.y = 1.35;
      const ring = mesh(new THREE.TorusGeometry(size * 1.5, size * 0.1, 6, 30), yellow);
      gem.position.y = ring.position.y = sky ? 0 : 1.5 * (world.water ? 1.4 : 1);
      m.g.add(gem, ring);
      m.light = gem;
    },

    surface(m) {
      const ring = mesh(new THREE.TorusGeometry(m.w, 0.55, 8, 8).rotateX(Math.PI / 2), paintFor(0xff7a1a));
      const light = mesh(pipe(m.w * 0.93, 26, 8), glowTube);
      light.position.y = -13;
      m.g.add(ring, light);
      m.light = light;
    }
  };
  const glowTube = glow(0.4, 1.9, 1.4, 0.16);
  const paints = {};
  const paintFor = color =>
    (paints[color] =
      paints[color] || new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4 }));

  function clear() {
    trash.forEach(thing => thing.dispose());
    trash = [];
    list = [];
    if (group) {
      group.removeFromParent();
    }
    group = null;
  }

  // Makes the marks of a level.
  function build(marks, sky, K, half, kind) {
    clear();
    env = { sky, K, half, kind };
    group = new THREE.Group();
    scene.add(group);
    list = marks;
    for (const m of list) {
      const i = m.at % world.M;
      const yaw = world.yaw[i];
      m.sin = Math.sin(yaw);
      m.cos = Math.cos(yaw);
      m.yaw = yaw;
      // a and u are in ring sizes in the sky, and in metres on the ground.
      const unit = sky ? K : 1;
      const a = (m.a || 0) * unit;
      m.x = world.px[i] + m.cos * a;
      m.z = world.pz[i] - m.sin * a;
      m.y = m.kind === 'surface' ? 0 : sky ? world.py[i] + (m.u || 0) * unit : world.ground(m.x, m.z);
      m.g = new THREE.Group();
      m.g.position.set(m.x, m.y, m.z);
      m.g.rotation.y = yaw;
      m.held = 0;
      m.before = null;
      MAKE[m.kind](m, env);
      group.add(m.g);
    }
  }

  // ---------- CHECKS ----------
  // You missed something that you had to do.
  function miss(level, m, text) {
    m.done = true;
    if (m.kind === 'gate') {
      level.done.missed++;
      race.pen += MISS_TIME * 1000;
      showMessage(`${text} −${MISS_TIME} s`, 1.1);
      sound.beep(200, 0.25);
    } else if (level.safe <= 0) {
      // So that the level does not end without a word at the finish, a missed stop costs a heart but still counts.
      loseHeart(text);
    }
  }

  function good(level, m, name, text) {
    m.done = true;
    level.done[name]++;
    sound.beep(880, 0.14);
    vibrate(20);
    run.nos = Math.min(1, run.nos + 0.08);
    if (text) {
      showPop(text);
    }
  }

  const PASS = {
    gate(level, m, a, u) {
      const unit = env.sky ? env.K : 1;
      const through =
        Math.abs(a) < m.w * unit + (env.sky ? 0 : 0.4) && (!env.sky || Math.abs(u) < (world.fly ? 25 : 6));
      if (m.look === 'joker') {
        if (through && !level.done.joker) {
          good(level, m, 'joker', level.id === 'car' ? 'Joker taken' : 'Long lap done');
        }
        return;
      }
      if (!through) {
        miss(level, m, 'Missed gate');
        return;
      }
      const lean = Math.abs(player.roll);
      if (
        env.kind === 'plane' &&
        ((m.look === 'flat' && lean > 0.5) || (m.look === 'knife' && lean < 0.55))
      ) {
        m.done = true;
        level.done.gates++;
        race.pen += 2000;
        showMessage(m.look === 'flat' ? 'Wings not level −2 s' : 'Not on edge −2 s', 1.1);
        sound.beep(300, 0.2);
        return;
      }
      good(level, m, 'gates', null);
    },
    trap(level, m) {
      const speed = Math.round(Math.hypot(player.vx, player.vz) * 3.6);
      if (speed >= m.kmh) {
        good(level, m, 'traps', `${speed} km/h!`);
      } else {
        m.done = true;
        showPop(`${speed} km/h. Too slow`);
        sound.beep(200, 0.2);
      }
    }
  };

  // Runs every frame.
  function step(level, dt, live) {
    if (!group) {
      return;
    }
    const time = shaderValues.uTime.value;
    const reach = world.fly ? 1900 : world.water ? 320 : 260;
    const speed = Math.hypot(player.vx, player.vz, player.free ? player.vy : 0);
    let inZone = null;
    for (const m of list) {
      const ahead = (m.at - player.prog) * world.ds;
      const back = m.end ? (m.end - m.at) * world.ds + 30 : world.fly ? 120 : 40;
      m.g.visible =
        ahead < reach && ahead > -back && !(m.done && (m.kind === 'item' || m.kind === 'surface'));
      if (!m.g.visible) {
        continue;
      }
      if (world.water && !env.sky && m.kind !== 'zone') {
        m.g.position.y = waveHeight(m.x, m.z);
      }
      if (m.kind === 'item') {
        m.light.rotation.y = time * 2.4;
      }
      if (m.kind === 'stop') {
        m.light.visible = !m.done && (m.held > 0 || Math.floor(time * 3) % 2 === 0);
      }
      if (!live || m.done) {
        continue;
      }
      if (m.kind !== 'zone' && Math.abs(ahead) > (world.fly ? 420 : 200)) {
        // The road turns, so a mark that is far away can seem to be behind you.
        continue;
      }
      // Where you are, seen from the mark.
      const dx = player.x - m.x;
      const dz = player.z - m.z;
      const a = dx * m.cos - dz * m.sin;
      const l = dx * m.sin + dz * m.cos;
      const u = player.y - m.y;
      if (m.kind === 'zone') {
        if (ahead < Math.max(80, speed * 3.2) && ahead > 0) {
          showMessage(`${m.label}: slow down to ${m.kmh}`, 0.15);
        } else if (player.prog >= m.at && player.prog <= m.end) {
          inZone = m;
        }
      } else if (m.kind === 'item') {
        const near = env.sky ? env.K * 0.5 : world.water ? 3.6 : 2.3;
        if (Math.hypot(a, l, env.sky ? u : 0) < near) {
          good(level, m, 'items', null);
          sound.coin(level.done.items);
        } else if (ahead < -20) {
          m.done = true;
        }
      } else if (m.kind === 'stop') {
        const inside = env.sky
          ? Math.hypot(a, l) < m.w && Math.abs(u) < 14
          : Math.abs(a) < m.w * 0.95 && Math.abs(l) < m.w * 1.5;
        if (inside && speed < (env.sky ? 9 : world.water ? 4 : 1.6)) {
          m.held += dt;
          showMessage(`Hold ${Math.max(0, level.hold - m.held).toFixed(1)}`, 0.15);
          if (m.held >= level.hold) {
            good(level, m, 'stops', level.pit ? 'Go, go, go!' : 'Done!');
          }
        } else if (l > m.w * 2.2 + (env.sky ? 45 : 8)) {
          level.done.stops++;
          miss(level, m, 'Missed the stop!');
        } else if (ahead < (env.sky ? 30 : 40) + speed * 2.6 && !inside && l < 0) {
          showMessage(level.pit ? 'Stop in the box' : 'Stop here', 0.15);
        } else if (inside) {
          showMessage(env.kind === 'heli' ? 'Hover!' : 'Brake!', 0.15);
        }
      } else if (m.kind === 'surface') {
        if (Math.hypot(a, l) < m.w && player.y > waveHeight(player.x, player.z) - 1.7) {
          good(level, m, 'surface', 'Fresh air!');
        } else if (l > m.w + 6) {
          level.done.surface++;
          miss(level, m, 'You did not come up!');
        } else if (ahead < 70) {
          showMessage('Come up!', 0.15);
        }
      } else if (m.before != null && m.before <= 0 && l > 0 && l < 60) {
        PASS[m.kind](level, m, a, u);
      }
      m.before = l;
    }
    // Too fast in a slow zone: half a second is forgiven, then it costs a heart.
    if (inZone && speed * 3.6 > inZone.kmh + 4) {
      level.speeding += dt;
      showMessage(`Too fast! ${inZone.kmh} km/h`, 0.15);
      if (level.speeding > 0.7 && level.safe <= 0) {
        level.speeding = 0;
        loseHeart('Speeding!');
      }
    } else {
      level.speeding = Math.max(0, level.speeding - dt);
    }
    level.zone = inZone;
  }

  // Near the joker gate you may leave the road.
  const nearJoker = () =>
    list.some(m => m.look === 'joker' && Math.abs(m.at - player.prog) * world.ds < (world.water ? 110 : 75));

  // The next thing to do, for the small map.
  const next = () => list.find(m => !m.done && m.at > player.prog - 4);

  return {
    plan,
    build,
    clear,
    step,
    nearJoker,
    next,
    get list() {
      return list;
    }
  };
})();
