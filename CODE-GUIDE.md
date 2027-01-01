# How Drift & Fly works

This guide explains how the game is made and where each thing is in the code. Click a link to jump to the exact line.

The links show the code as it was when this guide was written, so they always point to the right line. To change something, open the same file in the main folder and search for the name in the code.

**Contents:** [What runs everything](#1-what-runs-everything) · [Crashes](#2-crashes) · [Moving around](#3-moving-around-the-map) · [Map size](#4-how-big-the-map-is) · [Landscapes](#5-how-the-landscapes-are-made) · [Clouds and sky](#6-clouds-sky-and-weather) · [Driving](#7-how-driving-works) · [Rivals](#8-rivals-and-traffic) · [Coins, ramps and boost](#9-coins-ramps-boost-and-points) · [Race and Rush](#10-race-rush-and-free-roam) · [Camera, sound and screen](#11-camera-sound-and-screen) · [Friends](#12-friends) · [Menus and saving](#13-menus-coins-and-saving) · [F1 tracks](#14-f1-tracks-and-laps) · [Water](#15-boats-submarines-and-water) · [Motorcycles and helicopters](#16-motorcycles-and-helicopters) · [Weapons](#17-weapons) · [Mud, snow and the river rally](#18-deep-mud-snow-and-the-river-rally) · [The 100 levels](#19-the-100-levels) · [Things to try](#20-things-to-try-changing)

## 1. What runs everything

The most important function is **`gameLoop`**: [game.js line 642](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L642). The browser calls it about 60 times a second. Each time it does two things:

1. It **moves** the game a tiny bit forward: [game.js line 668](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L668)
2. It **draws** one picture: [game.js line 670](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L670)

The line that keeps it going is [game.js line 644](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L644). It asks the browser to call the function again for the next picture.

`updateGame` ([game.js line 456](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L456)) does everything in this order:

| Step | What happens | Where |
|---|---|---|
| 1 | The countdown: 3, 2, 1, Go | [game.js line 463](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L463) |
| 2 | Read your keys, touches or gamepad | [game.js line 487](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L487) |
| 3 | Move the rivals | [game.js line 518](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L518) |
| 4 | Move you | [game.js line 527](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L527) |
| 5 | Check if cars hit each other | [game.js line 544](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L544) |
| 6 | Check if someone finished | [game.js line 549](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L549) |
| 7 | Put the 3D models in the right place | [game.js line 577](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L577) |
| 8 | Move the camera | [game.js line 579](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L579) |
| 9 | Give points and boost | [game.js line 588](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L588) |

When you open the page, the game starts at the very end of the last file: [menu.js line 833](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/menu.js#L833).

The 3D drawing itself is done by [three.js](https://threejs.org), a free library in `lib/`. Our code tells it where things are and what they look like.

### What is in each file

`index.html` loads the files in this order. Later files use things from earlier ones.

| File | What it does |
|---|---|
| `progress.js` | Coins, unlocks, missions, daily gift |
| `world.js` | Driving worlds and the sky |
| `raceway.js` | F1 tracks: kerbs, tyre walls, grandstands |
| `flight.js` | Flying worlds and cloud puffs |
| `vehicles.js` | Cars and planes |
| `rides.js` | Motorcycles, F1 cars, boats, submarines, helicopters |
| `offroad.js` | The boxy off-roader |
| `water.js` | The water worlds and their waves |
| `river.js` | The river rally: valley, villages, bridges, trees |
| `extras.js` | Coins, ramps, speed pads, Rush gates, music |
| `net.js` | The connection to friends |
| `graphics.js` | Settings, light, reflections, final picture |
| `effects.js` | Tyre marks, smoke, snow, rain |
| `ripples.js` | Ripples on the water |
| `physics.js` | Movement, rivals, traffic and **crashes** |
| `moves.js` | How submarines and helicopters move |
| `camera.js` | Camera, and drawing cars and planes |
| `sound.js` | Sounds |
| `hud.js` | What you see on the screen in a race |
| `scoring.js` | Combos, boost, laps, Rush mode |
| `weapons.js` | **Missiles**, mines, damage, item boxes |
| `game.js` | **The game loop**, loading worlds, races, results |
| `controls.js` | Keys, touch, gamepad |
| `friends.js` | Racing with friends |
| `menu.js` | Start screen and buttons |

## 2. Crashes

### A car hits a tree, rock, lamp or house

1. When the world is built, each tree, bigger rock, lamp and house is put in a list of things you can hit. For trees: [world.js line 1272](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1272)
2. Every small step, the car asks "am I touching something?": [physics.js line 282](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L282)
3. The answer comes from `hits`, which checks only the things close to you: [world.js line 1296](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1296)
4. If yes, **`bounceOff`** runs: [physics.js line 295](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L295)

Inside `bounceOff`:

| What happens | Line |
|---|---|
| The car is moved out of the tree | [physics.js line 297](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L297) |
| It bounces back | [physics.js line 303](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L303) |
| Only if you hit harder than 18 km/h, the next three happen | [physics.js line 307](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L307) |
| You lose 22% of your speed | [physics.js line 308](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L308) |
| The camera shakes | [physics.js line 310](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L310) |
| You hear the crash | [physics.js line 312](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L312) |

How much you bounce is the last number, `0.35`, in [physics.js line 284](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L284).

### A plane crashes

The check is [physics.js line 402](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L402). You crash if you are lower than 1.1 metres above the ground or sea, or if you hit a rock tower. Then:

| What happens | Line |
|---|---|
| 40 puffs fly out, white over water and brown over land | [physics.js line 346](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L346) |
| Crash sound | [physics.js line 363](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L363) |
| The camera shakes | [physics.js line 364](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L364) |
| "Crashed" on the screen for 1.2 seconds | [physics.js line 365](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L365) |
| You are put back on the course | [physics.js line 367](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L367) |

### Cars hit each other

`checkCarCrashes`: [physics.js line 618](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L618). Each car counts as two circles, front and back. If two circles touch, both cars are pushed apart. Planes do not hit each other.

### What else a crash does

- **Combo lost:** a hard hit, from about 60 km/h, ends your combo: [scoring.js line 124](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L124)
- **The shaking** itself: [camera.js line 516](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/camera.js#L516)
- **The sound:** [sound.js line 341](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/sound.js#L341)
- **Putting you back**, with a white flash: [physics.js line 319](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L319). The R key uses the same function.

## 3. Moving around the map

Every car and plane has a position with three numbers. `x` and `z` are where it is on the map, and **`y` is the height**. The middle of the map is x = 0, z = 0. All of it is in metres.

All movement comes down to lines like [physics.js line 234](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L234): new position = old position + speed × time.

**From your finger to the car:** `readControls` ([controls.js line 149](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/controls.js#L149)) turns keys, touch or gamepad into a few numbers: steer, climb, gas, brake, drift and boost. They are kept in `controls` ([physics.js line 158](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L158)).

### Left and right

- **Car:** steering turns the car: [physics.js line 182](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L182)
- **Plane:** steering leans the plane ([physics.js line 377](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L377)), and the lean turns it ([physics.js line 384](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L384))

### Up and down in a plane

1. Up and down keys, or your thumb, set `climb`: [controls.js line 163](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/controls.js#L163)
2. That tilts the nose, to about 47 degrees at most: [physics.js line 379](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L379)
3. A tilted nose gives speed upwards or downwards: [physics.js line 389](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L389)
4. That changes your height: [physics.js line 391](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L391)

Climbing costs speed and diving gives speed: [physics.js line 382](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L382).

### Up and down in a car

A car does not choose its height. It follows the ground:

1. It asks how high the ground is under its front, back, left and right: [physics.js line 246](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L246)
2. Gravity pulls it down: [physics.js line 253](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L253)
3. If the ground drops away after a ramp or hilltop, the car is in the air: [physics.js line 271](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L271)

The height of the ground comes from `ground(x, z)`: [world.js line 1079](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1079).

## 4. How big the map is

| | Driving worlds | Flying worlds |
|---|---|---|
| Size of the land | 760 × 760 m: [world.js line 15](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L15) | 5200 × 5200 m, then open sea: [flight.js line 8](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L8) |
| You are put back when you are | 368 m from the middle: [physics.js line 287](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L287) | 3100 m from the middle: [physics.js line 406](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L406) |
| So you can use | 736 × 736 m | 6200 × 6200 m |
| Lowest | The ground, or the lake | The ground, or the sea at 0 m |
| Highest | As high as you can jump | 620 m: [physics.js line 395](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L395) |

You can leave the road and go anywhere inside that square. In driving worlds the land also rises near the edge, like a natural wall. In snow and mud worlds that is [world.js line 893](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L893), and in the city it is [world.js line 882](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L882).

The mountains far away in the driving worlds are only scenery. You cannot reach them.

If you want to change the map size, change more than one number: the map size, the limit in `physics.js`, and the road points should fit together.

## 5. How the landscapes are made

There are no 3D map files. Code builds each world when you pick it: [game.js line 24](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L24).

The trick is **noise**: random numbers that change softly from place to place, like real hills.

- `randomAt` gives each spot a random number: [world.js line 269](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L269)
- `smoothNoise` blends them into soft hills: [world.js line 276](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L276)
- `layeredNoise` adds big, medium and small hills together: [world.js line 299](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L299)

Each world has a **seed**, a number that the random values start from. The same seed always gives the same world.

### Driving worlds

The list of worlds is `STAGES`: [world.js line 28](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L28). Each one has a hill height (`amp`), a seed, a lake and a list of road points.

| Step | What it does | Where |
|---|---|---|
| 1 | Draw a smooth road through the road points | [world.js line 904](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L904) |
| 2 | Shape the hills and dig out the lake | [world.js line 877](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L877) |
| 3 | Press the road into the hills | [world.js line 1011](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1011) |
| 4 | Make a map for the colours: road, ice, rock | [world.js line 1142](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1142) |
| 5 | Place trees and rocks | [world.js line 1231](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1231) |
| 6 | Make the 3D shapes you see | [world.js line 1341](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1341) |

In the city, step 5 places houses and lamps instead: [world.js line 1570](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1570).

How snow, mud, tarmac and water look is in `makeGroundMaterial`: [world.js line 412](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L412). How slippery they are is in `surface`: [world.js line 1095](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L1095).

### Flying worlds

The list is `FLIGHTS`: [flight.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L13).

| What | Where |
|---|---|
| The course and its 18 rings | [flight.js line 70](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L70) |
| Sea Cliffs: steep cliffs around the water | [flight.js line 155](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L155) |
| Snow Peaks: high mountains with a valley | [flight.js line 167](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L167) |
| Red Canyon: land in steps, like stairs | [flight.js line 180](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L180) |
| Rock towers in the water | [flight.js line 402](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L402) |
| The rings you fly through | [flight.js line 492](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L492) |

## 6. Clouds, sky and weather

There are **two kinds of clouds**.

**1. Clouds painted on the sky.** You see them in every world. The sky is a huge ball around the camera ([world.js line 596](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L596)), and a small program decides the colour of every spot on it: [world.js line 546](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L546). For the clouds it does this:

| What | Line |
|---|---|
| Mix big, medium and small noise into cloud shapes | [world.js line 553](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L553) |
| Make them drift. `.0006` is the speed | [world.js line 569](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L569) |
| Decide what is cloud and what is clear sky | [world.js line 571](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L571) |
| Make the side towards the sun brighter | [world.js line 573](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L573) |

These clouds are only a picture. You can never fly up to them.

**2. Cloud puffs that you can fly through.** They are only in the flying worlds: [flight.js line 501](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L501). There are 46 clouds ([flight.js line 508](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L508)), each made of 3 soft pictures that always face you. They hang 330 to 590 metres up ([flight.js line 511](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L511)). They stand still, and you cannot crash into them.

The soft picture itself is painted here: [graphics.js line 135](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/graphics.js#L135).

**Also in the sky:**

- Day, evening and night colours: [world.js line 206](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L206), switched on by [graphics.js line 176](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/graphics.js#L176)
- Stars and northern lights at night: [world.js line 578](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L578)
- Fog: [graphics.js line 197](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/graphics.js#L197)
- Falling snow in snow worlds and rain in mud worlds: [effects.js line 248](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/effects.js#L248), chosen by [game.js line 623](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L623)

## 7. How driving works

Everything is in `moveCar`: [physics.js line 162](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L162). The comments in it are numbered 1 to 6.

- **Drifting:** the car has a forward speed and a sideways speed ([physics.js line 175](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L175)). Grip normally stops the sideways speed. The drift button lowers the grip from 4.3 to 1.0, so the car keeps sliding: [physics.js line 190](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L190)
- **Gas and boost:** [physics.js line 203](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L203)
- **Brake and reverse:** [physics.js line 212](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L212)
- **Each car's speed, power and grip:** [vehicles.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/vehicles.js#L13)
- **Each plane's speed and turning:** [vehicles.js line 75](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/vehicles.js#L75)
- **Steering help**, which nudges you along the road: [controls.js line 213](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/controls.js#L213)

## 8. Rivals and traffic

- **Rival cars** use the same `moveCar` as you. `driveRivalCar` decides what they "press": [physics.js line 459](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L459). They look ahead, steer towards the road and brake before bends.
- **Difficulty** is how fast they dare to drive: [physics.js line 463](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L463)
- **Catching up:** rivals far ahead slow down so that races stay close: [physics.js line 502](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L502)
- **Rival planes** follow the course exactly: [physics.js line 528](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L528)
- **City traffic:** [physics.js line 690](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L690)

## 9. Coins, ramps, boost and points

| Feature | Where |
|---|---|
| Placing coins, ramps and speed pads along the road | [extras.js line 180](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/extras.js#L180) |
| Placing coins in the sky | [extras.js line 300](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/extras.js#L300) |
| Taking a coin | [extras.js line 381](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/extras.js#L381) |
| What a coin and a speed pad give you | [scoring.js line 94](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L94) |
| Ramps are added to the ground height, so cars just drive up them | [extras.js line 229](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/extras.js#L229) |
| The boost bar emptying and filling | [scoring.js line 147](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L147) |
| Points for drifting | [scoring.js line 158](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L158) |
| Points for jumps | [scoring.js line 180](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L180) |
| Points for close passes | [scoring.js line 208](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L208) |
| Points for flying low | [scoring.js line 216](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L216) |
| Points for overtaking | [scoring.js line 235](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L235) |
| The combo, x2 up to x8 | [scoring.js line 64](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L64) |

## 10. Race, Rush and Free roam

| Feature | Where |
|---|---|
| Starting a race | [game.js line 130](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L130) |
| How far you have driven, which also decides who leads | [physics.js line 132](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L132) |
| The finish line | [game.js line 549](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L549) |
| Flying through a ring, or missing it (+3 seconds) | [physics.js line 413](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L413) |
| Rush: the clock, and extra time at each gate | [scoring.js line 307](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L307) |
| The results screen | [game.js line 391](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/game.js#L391) |

Free roam is the same game without rivals and without a finish line.

## 11. Camera, sound and screen

| Feature | Where |
|---|---|
| The camera that follows you, and the three views | [camera.js line 408](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/camera.js#L408) |
| Wheels, leaning, flames and snow spray | [camera.js line 18](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/camera.js#L18) |
| Tyre marks | [effects.js line 67](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/effects.js#L67) |
| Smoke, snow and mud puffs | [effects.js line 201](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/effects.js#L201) |
| Reflections in water and ice | [graphics.js line 345](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/graphics.js#L345) |
| Engine and wind sound | [sound.js line 147](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/sound.js#L147) |
| The music | [extras.js line 430](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/extras.js#L430) |
| Speed, place, lap and small map | [hud.js line 110](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/hud.js#L110) |
| Big messages such as "Crashed" | [hud.js line 27](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/hud.js#L27) |

## 12. Friends

One player's browser is the middle point of the room. Everyone sends their position about 18 times a second, and your browser draws the others smoothly in between.

| Feature | Where |
|---|---|
| Joining a room | [friends.js line 72](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/friends.js#L72) |
| Sending your position | [friends.js line 302](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/friends.js#L302) |
| Receiving a friend's position | [friends.js line 240](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/friends.js#L240) |
| Moving a friend's car smoothly | [physics.js line 568](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L568) |
| The connection itself | [net.js line 86](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/net.js#L86) |

## 13. Menus, coins and saving

| Feature | Where |
|---|---|
| Drawing the start screen | [menu.js line 202](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/menu.js#L202) |
| What each button does | [menu.js line 631](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/menu.js#L631) |
| Prices | [progress.js line 9](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/progress.js#L9) |
| Missions | [progress.js line 24](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/progress.js#L24) |
| Daily gift | [progress.js line 21](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/progress.js#L21) |
| Counting coins after a race | [progress.js line 146](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/progress.js#L146) |
| Saving in the browser | [graphics.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/graphics.js#L13) |
| The game's name | [progress.js line 6](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/progress.js#L6) |

## 14. F1 tracks and laps

The F1 tracks are driving worlds with extra things beside the road.

| Feature | Where |
|---|---|
| The two tracks | [world.js line 134](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L134) |
| Tyre walls, lamps and grandstands | [raceway.js line 53](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/raceway.js#L53) |
| The five red start lights | [raceway.js line 277](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/raceway.js#L277) |
| The three F1 cars | [rides.js line 22](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/rides.js#L22) |
| Lap times and the fastest lap | [scoring.js line 255](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/scoring.js#L255) |
| Gears, revs and the turbo | [sound.js line 20](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/sound.js#L20) |
| How each engine sounds | [sound.js line 7](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/sound.js#L7) |

## 15. Boats, submarines and water

There are two kinds of movement on the water.

**1. Big waves.** They come from a formula, `waveHeight`: [water.js line 65](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/water.js#L65). The same formula moves the picture and the boats, so a boat always sits on the wave you see.

**2. Ripples.** They are a small simulation: [ripples.js line 14](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/ripples.js#L14). The game remembers the height of 512 x 512 points around you, and each point is pulled towards its four neighbours. That is enough to make rings that spread out and fade.

| Feature | Where |
|---|---|
| The two water worlds | [water.js line 15](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/water.js#L15) |
| How boats float | They use `moveCar`, with less sideways grip: [physics.js line 190](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L190) |
| How submarines move | [moves.js line 18](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/moves.js#L18) |
| The splash when something hits the water | [moves.js line 166](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/moves.js#L166) |
| The blue fog under the water | [water.js line 1048](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/water.js#L1048) |
| The boats and submarines | [rides.js line 29](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/rides.js#L29) |

## 16. Motorcycles and helicopters

| Feature | Where |
|---|---|
| The motorcycles. They use `moveCar` too | [rides.js line 7](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/rides.js#L7) |
| The helicopters | [rides.js line 43](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/rides.js#L43) |
| How a helicopter moves | [moves.js line 107](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/moves.js#L107) |
| Which move function each ride uses | [moves.js line 152](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/moves.js#L152) |
| How far away the camera is for each ride | [camera.js line 397](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/camera.js#L397) |

## 17. Weapons

All six weapons are in one list, `WEAPONS`: [weapons.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L13). Each has a number for damage, speed, how well it follows its target, and how many seconds the other one spins.

| Step | What happens | Where |
|---|---|---|
| 1 | You press Fire | [weapons.js line 297](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L297) |
| 2 | The game looks for someone in front of you | [weapons.js line 260](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L260) |
| 3 | The missile flies and turns towards them | [weapons.js line 377](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L377) |
| 4 | It explodes | [weapons.js line 520](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L520) |
| 5 | They lose health and spin. With no health left they stop for 3 seconds | [weapons.js line 570](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L570) |

Also: when rivals shoot at you ([weapons.js line 714](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L714)), the item boxes on the road ([weapons.js line 861](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L861)), and telling friends about a shot ([weapons.js line 955](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L955)). The prices are in [progress.js line 9](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/progress.js#L9).

## 18. Deep mud, snow and the river rally

**Why the mud looks real.** No single trick does it. Many small ones work together:

| What you see | Where |
|---|---|
| The Deep Mud world | [world.js line 177](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/world.js#L177) |
| Two deep ruts along the whole road | [world.js line 438](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/world.js#L438) |
| Puddles that mirror the forest | [graphics.js line 348](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/graphics.js#L348) |
| Tyre marks with a tread pattern | [effects.js line 5](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/effects.js#L5) |
| Lumps of mud that fly from the wheels | [effects.js line 282](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/effects.js#L282) |
| Dirt and snow that build up on the car | [camera.js line 458](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/camera.js#L458) |
| Springs that move with the bumps | [camera.js line 431](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/camera.js#L431) |
| The off-roader itself | [offroad.js line 69](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/offroad.js#L69) |

**The river rally** is a water world with another shape, so it uses the same water, waves and boats as the sea. `RiverWorld` only changes the land:

| Step | What it does | Where |
|---|---|---|
| 1 | The points that the river runs through | [water.js line 52](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/water.js#L52) |
| 2 | Dig the river, then make flat banks and steep hills | [river.js line 31](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/river.js#L31) |
| 3 | Place villages, jetties, trees and rocks | [river.js line 78](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/river.js#L78) |
| 4 | Draw them, with bridges and mountains | [river.js line 225](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/river.js#L225) |
| 5 | The shapes of houses, trees and bridges | [river.js line 340](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/river.js#L340) |

The rally boat is in [rides.js line 838](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/rides.js#L838). Its wake and spray are in `drawBoat`: [camera.js line 31](https://github.com/M-Zaid-SE/drift-and-fly/blob/90ff2fcfd910baad1ab41ac4306224282410ded2/camera.js#L31).

## 19. The 100 levels

All levels are in one list: [levellist.js line 22](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levellist.js#L22). Each level is a few words that say what it needs. For example, `gates: 8` gives eight slalom gates, and `obs: 'block:5'` gives five barriers. The top of that file explains every word.

| Step | What it does | Where |
|---|---|---|
| 1 | Start a level | [levels.js line 240](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levels.js#L240) |
| 2 | Work out how fast you can drive, for the length and the clock | [levels.js line 42](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levels.js#L42) |
| 3 | Place the obstacles, always with a way through | [levels.js line 70](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levels.js#L70) |
| 4 | Build each kind of obstacle | [obstacles.js line 284](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/obstacles.js#L284) and [obstacles.js line 485](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/obstacles.js#L485) |
| 5 | Place gates, pit boxes, landing pads and speed traps | [marks.js line 72](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/marks.js#L72) |
| 6 | Did you hit something? | [levels.js line 514](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levels.js#L514) |
| 7 | The clock, the rules and the finish | [levels.js line 548](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levels.js#L548) |
| 8 | What you must do, as text and numbers | [levels.js line 363](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levels.js#L363) |
| 9 | The three stars | [levels.js line 471](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levels.js#L471) |
| 10 | The level cards on the start screen | [levels.js line 811](https://github.com/M-Zaid-SE/drift-and-fly/blob/5e6d7799560cfd1873b7be452af42709a9a64ba6/levels.js#L811) |

**To change a level,** change its line in `levellist.js`: another world (`s`), more obstacles (`obs`), or a longer course (`sec`).

## 20. Things to try changing

Change one number, save the file, and reload the page. You can always change it back.

| Try this | Change | Line |
|---|---|---|
| Longer jumps | `22` to `12` | [physics.js line 253](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L253) |
| Bouncier crashes | `0.35` to `1` | [physics.js line 284](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L284) |
| Lose less speed in a crash | both `0.78` to `0.95` | [physics.js line 308](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L308) |
| Longer drifts | `1.0` to `0.5` | [physics.js line 190](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L190) |
| Faster cars | a higher `vmax` | [vehicles.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/vehicles.js#L13) |
| Higher hills in Snow Forest | `amp: 15` to `30` | [world.js line 33](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L33) |
| A new forest and new hills | another `seed` | [world.js line 34](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L34) |
| More cloud puffs | `46` to `120` | [flight.js line 508](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L508) |
| Lower cloud puffs | `330` to `150` | [flight.js line 511](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/flight.js#L511) |
| Faster clouds on the sky | `.0006` to `.006` | [world.js line 569](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/world.js#L569) |
| Fly higher | both `620` to `1200` | [physics.js line 395](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/physics.js#L395) |
| A stronger Mini missile | `damage: 34` to `100` | [weapons.js line 20](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/weapons.js#L20) |
| Bigger waves | a higher `height` | [water.js line 52](https://github.com/M-Zaid-SE/drift-and-fly/blob/b0f32d4eb06a37731cb9b39e99ef599d77476f2e/water.js#L52) |

To run it on your own computer, see [README.md](README.md).

## Short names you will meet often

| Name | Meaning |
|---|---|
| `x`, `y`, `z` | Position. `y` is height |
| `vx`, `vy`, `vz` | Speed in each of those directions |
| `yaw`, `pitch`, `roll` | Direction, nose up or down, and lean |
| `dt` | Seconds since the last step |
| `M`, `px`, `pz` | Number of points in the course, and where they are |
| `clamp(v, a, b)` | Keep `v` between `a` and `b` |
| `lerp(a, b, t)` | Blend from `a` to `b` |
| `$('name')` | The part of `index.html` with that id |
