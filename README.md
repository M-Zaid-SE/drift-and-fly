# Drift & Fly

A racing game for phones and computers, on the road, on the water, under the water and in the air. Pick a ride, pick a world, press Play.

**Play it:** https://m-zaid-se.github.io/drift-and-fly/

On a phone, open the link and choose **Add to Home Screen** to get an icon like a normal app.

## What's in it

- **100 levels:** 20 each for cars, motorcycles, F1, water and air. Every level copies an idea from the real sport, such as pit stops, track limits, knockout qualifying, the joker lap, air race gates, mountain rescue and submarine slaloms. The obstacles get harder as you go
- **16 worlds:** snow, mud and city roads, a deep mud forest, two F1 tracks, a river rally through a mountain valley, a coral bay and an icy sea, and three places to fly
- **27 rides:** 6 cars, 4 motorcycles, 3 F1 cars, 4 boats, 3 submarines, 4 planes and 3 helicopters. Most are free from the start; the best ones are unlocked with coins
- **6 weapons:** a small missile is free. Mines, a machine gun, a homing missile, a triple rocket and a mega missile cost coins. Hit rivals to make them spin, and take the orange boxes to reload
- **Real water:** waves, wakes and ripples that spread out, and a whole world below the surface
- **Real mud and snow:** tyres press tracks with tread into the ground, puddles mirror the forest, and dirt and snow build up on your car
- **1 to 10 laps**, with lap times
- **4 ways to play:** Levels, Race against rivals, Rush against the clock, or Free roam
- **Boost:** fill it by drifting, jumping, passing close, flying low and collecting coins
- **Reasons to come back:** stars, missions, a daily gift and a daily challenge
- **Friends:** tap Friends, send the invite link, and race live

Coins are only earned by playing. There is nothing to buy with real money.

## Controls

| | Phone | Keyboard: car, motorcycle, F1, boat | Keyboard: plane, helicopter, submarine |
|---|---|---|---|
| Steer | Left thumb | Left/right or A/D | Arrows or WASD |
| Fire | Fire button | F | F |
| Boost | Boost button | Shift | Space |
| Drift | Drift button | Space | |
| Brake, slow or hover | Brake button | Down or S | Shift |

On a phone you can play upright or sideways. Tap **Sideways** on the start screen to fill the whole screen.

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
| `world.js` | Driving worlds: roads, hills, lakes, trees, city and sky |
| `flight.js` | Flying worlds: land, sea, rings and cloud puffs |
| `raceway.js` | The F1 tracks: kerbs, tyre walls, grandstands and start lights |
| `vehicles.js` | Cars and planes |
| `rides.js` | Motorcycles, F1 cars, boats, submarines, helicopters, and the list of all rides |
| `offroad.js` | The boxy off-roader |
| `water.js` | The water worlds: waves, sea floor, corals and icebergs |
| `river.js` | The river rally: the valley, villages, bridges and trees |
| `extras.js` | Coins, jump ramps, speed pads, Rush gates and music |
| `net.js` | The connection to friends |
| `graphics.js` | Settings, light, reflections and the final picture |
| `effects.js` | Tyre marks, smoke, snow, rain and wing trails |
| `ripples.js` | Ripples and wakes on the water |
| `physics.js` | How cars, motorcycles, boats and planes move, rivals, traffic and crashes |
| `moves.js` | How submarines and helicopters move |
| `camera.js` | The camera, and drawing the rides |
| `sound.js` | Engines, turbo, rotors, explosions and other sounds |
| `hud.js` | What you see on the screen during a race |
| `scoring.js` | Combos, boost, laps and Rush mode |
| `weapons.js` | Missiles, mines, damage and item boxes |
| `levellist.js` | The list of all 100 levels |
| `levels.js` | Plays a level: places the obstacles, checks the rules, gives the stars |
| `obstacles.js` | The obstacles: barriers, rolling logs, hammers, lasers, mines, balloons and more |
| `marks.js` | Slalom gates, pit boxes, landing pads, speed traps and things to pick up |
| `game.js` | Loads worlds, runs races, and the game loop |
| `controls.js` | Keyboard, touch and gamepad |
| `friends.js` | Racing with friends |
| `menu.js` | Start screen and menus. Starts the game |
| `img/` | Pictures used in the menu |

**Want to know how it works?** [CODE-GUIDE.md](CODE-GUIDE.md) explains every feature with links to the exact lines.

To rename the game, change `GAME_NAME` in `progress.js`, the `<title>` in `index.html` and the name in `manifest.json`.

Friends connect browser to browser using the free public [PeerJS](https://peerjs.com) server. Some school and office networks block this.

Uses [three.js](https://threejs.org) 0.160 (MIT), PeerJS 1.5.4 (MIT) and the Barlow fonts (SIL Open Font License), all included in this repository.
