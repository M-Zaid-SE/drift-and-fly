// The player's progress: coins, unlocks, stars, missions, daily gift and daily challenge.
// Everything is earned by playing. There is nothing to buy with real money.
'use strict';
const GAME_NAME = 'Drift & Fly'; // change the game's name here (and in index.html's <title> and manifest.json)
const PRICE = { car: { 3: 1500, 4: 3500 }, plane: { 3: 2500 }, paint: { 8: 300, 9: 500, 10: 900 } };
const GIFTS = [100, 150, 200, 250, 300, 400, 700];
const MISSIONS = [
  ['coins', 60, 'Collect # coins'], ['drift', 250, 'Drift # metres'], ['races', 2, 'Finish # races'], ['air', 4, 'Land # jumps', 'car'], ['near', 6, 'Make # close passes', 'car'], ['ring', 20, 'Fly through # rings', 'plane'],
  ['cp', 12, 'Reach # Rush checkpoints'], ['combo', 4, 'Reach a x# combo', 0, 1], ['podium', 2, 'Finish in the top 3, # times'], ['skim', 15, 'Fly low for # seconds', 'plane'], ['pass', 8, 'Overtake # rivals'], ['boost', 10, 'Boost for # seconds']
];
function makeProgress(io, today) {
  const P = Object.assign({ coins: 0, own: { car: [0, 1, 2], plane: [0, 1, 2], paint: [0, 1, 2, 3, 4, 5, 6, 7] }, stars: {}, rush: {}, ms: [], next: 0, done: 0, gift: { day: -1, n: 0 }, daily: { day: -1, cp: 0, won: false }, runs: 0 }, io.get());
  const save = () => io.set(P), fill = () => { while (P.ms.length < 3) { const i = P.next++, t = i % MISSIONS.length, tier = Math.floor(i / MISSIONS.length), m = MISSIONS[t]; P.ms.push({ t, goal: m[4] ? Math.min(8, m[1] + tier) : Math.round(m[1] * (1 + tier * 0.5)), n: 0, pay: 120 + tier * 60 }); } };
  fill();
  return {
    P, save,
    owns: (k, i) => !PRICE[k][i] || P.own[k].includes(i), price: (k, i) => PRICE[k][i] || 0,
    buy(k, i) { const c = PRICE[k][i]; if (!c || P.own[k].includes(i) || P.coins < c) return false; P.coins -= c; P.own[k].push(i); save(); return true; },
    starTotal: () => Object.values(P.stars).reduce((a, b) => a + b, 0),
    missions: () => P.ms.map(m => ({ text: MISSIONS[m.t][2].replace('#', m.goal), n: Math.min(m.goal, Math.floor(m.n)), goal: m.goal, pay: m.pay })),
    giftReady: () => P.gift.day < today(), giftIndex: () => P.gift.n % GIFTS.length,
    claim() { if (P.gift.day >= today()) return 0; const c = GIFTS[P.gift.n % GIFTS.length]; P.gift = { day: today(), n: P.gift.n + 1 }; P.coins += c; save(); return c; },
    // the same challenge for everyone on the same date
    daily(worlds) { const d = today(), s = (d * 7 + 3) % worlds; if (P.daily.day !== d) P.daily = { day: d, cp: 0, won: false }; return { s, t: d * 5 % 3, veh: d * 11 % 3, goal: 8, pay: 250, cp: P.daily.cp, won: P.daily.won }; },
    // the closest thing the player can afford next
    goal() { const o = []; for (const k of ['car', 'plane', 'paint']) for (const i in PRICE[k]) if (!P.own[k].includes(+i)) o.push({ k, i: +i, c: PRICE[k][i] }); return o.filter(x => x.k !== 'paint').sort((a, b) => a.c - b.c)[0] || o[0] || null; },
    // ends a run: r = counted moves, o = { world, mode, place, field, score, cp, daily }
    settle(r, o) {
      const lines = [['Coins collected', r.coins]], out = { lines, missions: [], stars: 0, newStars: 0, best: false }; P.runs++;
      if (o.mode === 'race') { const p = o.field > 1 ? [150, 110, 80][o.place - 1] || 40 : 60; lines.push([o.field > 1 ? 'Finishing place' : 'Finishing', p]); out.stars = o.field < 2 ? 1 : o.place === 1 ? 3 : o.place <= 3 ? 2 : 1; const old = P.stars[o.world] || 0; out.newStars = Math.max(0, out.stars - old); if (out.newStars) { P.stars[o.world] = out.stars; lines.push(['New stars', out.newStars * 50]); } }
      if (o.mode === 'rush') { if (r.cp) lines.push(['Checkpoints', r.cp * 12]); const b = P.rush[o.world] || 0; out.best = o.score > b; out.prev = b; if (out.best) P.rush[o.world] = o.score; }
      const style = Math.min(150, Math.round(r.pts / 60)); if (style) lines.push(['Style', style]);
      if (o.daily && P.daily.day === today()) { P.daily.cp = Math.max(P.daily.cp, r.cp); if (!P.daily.won && r.cp >= 8) { P.daily.won = true; lines.push(['Today’s challenge', 250]); } }
      for (const m of P.ms) { const k = MISSIONS[m.t], v = r[k[0]] || 0; m.n = k[4] ? Math.max(m.n, v) : m.n + v; const ok = m.n >= m.goal; out.missions.push({ text: k[2].replace('#', m.goal), n: Math.min(m.goal, Math.floor(m.n)), goal: m.goal, pay: m.pay, ok }); if (ok) { lines.push(['Mission done', m.pay]); P.done++; } }
      P.ms = P.ms.filter(m => m.n < m.goal); fill(); out.total = lines.reduce((a, l) => a + l[1], 0); P.coins += out.total; save(); return out;
    },
    bank(n) { if (n > 0) { P.coins += n; save(); } }
  };
}
const localDay = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
if (typeof module !== 'undefined') module.exports = { makeProgress, PRICE, GIFTS, MISSIONS };
