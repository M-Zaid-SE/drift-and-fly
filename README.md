# Drift & Fly

A racing and flying game for phones and computers. Pick a ride, pick a world, press Play.

**Play it:** https://m-zaid-se.github.io/drift-and-fly/

On a phone, open the link and choose **Add to Home Screen** to get an icon like a normal app.

## What's in it

- **10 worlds:** snow, mud and city roads for cars, and sea cliffs, snow peaks and a red canyon for planes
- **9 rides:** 5 cars and 4 planes. Six are free from the start; three are unlocked with coins
- **3 ways to play:** Race against rivals, Rush against the clock, or Free roam
- **Boost:** fill it by drifting, jumping, passing close, flying low and collecting coins
- **Reasons to come back:** stars, missions, a daily gift and a daily challenge
- **Friends:** tap Friends, send the invite link, and race live

Coins are only earned by playing. There is nothing to buy with real money.

## Controls

| | Phone | Keyboard, car | Keyboard, plane |
|---|---|---|---|
| Steer | Left thumb | Left/right or A/D | Arrows or WASD |
| Drift | Drift button | Space | |
| Boost | Boost button | Shift | Space |
| Brake or slow | Brake / Slow button | Down or S | Shift |

C changes the camera, R puts you back on course, Esc pauses. Gamepads work too.

## Run it on your computer

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`. There is no build step.

## Files

| File | What it does |
|---|---|
| `index.html` | Screens, menus and layout |
| `progress.js` | Game name, coins, unlocks, missions, daily gift and challenge |
| `extras.js` | Coins, jump ramps, speed pads, Rush gates and music |
| `world.js`, `flight.js` | Driving and flying worlds |
| `vehicles.js` | Cars and planes |
| `net.js` | Playing with friends |
| `game.js` | Physics, rivals, rules, camera, sound and controls |
| `img/` | Pictures used in the menu |

To rename the game, change `GAME_NAME` in `progress.js`, the `<title>` in `index.html` and the name in `manifest.json`.

Friends connect browser to browser using the free public [PeerJS](https://peerjs.com) server. Some school and office networks block this.

Uses [three.js](https://threejs.org) 0.160 (MIT), PeerJS 1.5.4 (MIT) and the Barlow fonts (SIL Open Font License), all included in this repository.
