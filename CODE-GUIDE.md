# How Drift & Fly works

This guide explains how the game is made and where each thing is in the code. Click a link to jump to the exact line.

The links show the code as it was when this guide was written, so they always point to the right line. To change something, open the same file in the main folder and search for the name in the code.

**Contents:** [What runs everything](#1-what-runs-everything) · [Crashes](#2-crashes) · [Moving around](#3-moving-around-the-map) · [Map size](#4-how-big-the-map-is) · [Landscapes](#5-how-the-landscapes-are-made) · [Clouds and sky](#6-clouds-sky-and-weather) · [Driving](#7-how-driving-works) · [Rivals](#8-rivals-and-traffic) · [Coins, ramps and boost](#9-coins-ramps-boost-and-points) · [Race and Rush](#10-race-rush-and-free-roam) · [Camera, sound and screen](#11-camera-sound-and-screen) · [Friends](#12-friends) · [Menus and saving](#13-menus-coins-and-saving) · [Things to try](#14-things-to-try-changing)

## 1. What runs everything

The most important function is **`gameLoop`**: [game.js line 562](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L562). The browser calls it about 60 times a second. Each time it does two things:

1. It **moves** the game a tiny bit forward: [game.js line 588](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L588)
2. It **draws** one picture: [game.js line 590](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L590)

The line that keeps it going is [game.js line 564](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L564). It asks the browser to call the function again for the next picture.

`updateGame` ([game.js line 399](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L399)) does everything in this order:

| Step | What happens | Where |
|---|---|---|
| 1 | The countdown: 3, 2, 1, Go | [game.js line 406](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L406) |
| 2 | Read your keys, touches or gamepad | [game.js line 419](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L419) |
| 3 | Move the rivals | [game.js line 444](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L444) |
| 4 | Move you | [game.js line 457](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L457) |
| 5 | Check if cars hit each other | [game.js line 474](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L474) |
| 6 | Check if someone finished | [game.js line 479](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L479) |
| 7 | Put the 3D models in the right place | [game.js line 501](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L501) |
| 8 | Move the camera | [game.js line 503](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L503) |
| 9 | Give points and boost | [game.js line 508](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L508) |

When you open the page, the game starts at the very end of the last file: [menu.js line 708](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/menu.js#L708).

The 3D drawing itself is done by [three.js](https://threejs.org), a free library in `lib/`. Our code tells it where things are and what they look like.

### What is in each file

`index.html` loads the files in this order. Later files use things from earlier ones.

| File | What it does |
|---|---|
| `progress.js` | Coins, unlocks, missions, daily gift |
| `world.js` | Driving worlds and the sky |
| `flight.js` | Flying worlds and cloud puffs |
| `vehicles.js` | Cars and planes |
| `extras.js` | Coins, ramps, speed pads, Rush gates, music |
| `net.js` | The connection to friends |
| `graphics.js` | Settings, light, reflections, final picture |
| `effects.js` | Tyre marks, smoke, snow, rain |
| `physics.js` | Movement, rivals, traffic and **crashes** |
| `camera.js` | Camera, and drawing cars and planes |
| `sound.js` | Sounds |
| `hud.js` | What you see on the screen in a race |
| `scoring.js` | Combos, boost, Rush mode |
| `game.js` | **The game loop**, loading worlds, races, results |
| `controls.js` | Keys, touch, gamepad |
| `friends.js` | Racing with friends |
| `menu.js` | Start screen and buttons |

## 2. Crashes

### A car hits a tree, rock, lamp or house

1. When the world is built, each tree, bigger rock, lamp and house is put in a list of things you can hit. For trees: [world.js line 1173](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L1173)
2. Every small step, the car asks "am I touching something?": [physics.js line 259](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L259)
3. The answer comes from `hits`, which checks only the things close to you: [world.js line 1197](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L1197)
4. If yes, **`bounceOff`** runs: [physics.js line 272](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L272)

Inside `bounceOff`:

| What happens | Line |
|---|---|
| The car is moved out of the tree | [physics.js line 274](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L274) |
| It bounces back | [physics.js line 280](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L280) |
| Only if you hit harder than 18 km/h, the next three happen | [physics.js line 284](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L284) |
| You lose 22% of your speed | [physics.js line 285](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L285) |
| The camera shakes | [physics.js line 287](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L287) |
| You hear the crash | [physics.js line 289](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L289) |

How much you bounce is the last number, `0.35`, in [physics.js line 261](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L261).

### A plane crashes

The check is [physics.js line 351](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L351). You crash if you are lower than 1.1 metres above the ground or sea, or if you hit a rock tower. Then:

| What happens | Line |
|---|---|
| 40 puffs fly out, white over water and brown over land | [physics.js line 353](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L353) |
| Crash sound | [physics.js line 370](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L370) |
| The camera shakes | [physics.js line 371](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L371) |
| "Crashed" on the screen for 1.2 seconds | [physics.js line 372](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L372) |
| You are put back on the course | [physics.js line 374](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L374) |

### Cars hit each other

`checkCarCrashes`: [physics.js line 577](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L577). Each car counts as two circles, front and back. If two circles touch, both cars are pushed apart. Planes do not hit each other.

### What else a crash does

- **Combo lost:** a hard hit, from about 60 km/h, ends your combo: [scoring.js line 122](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L122)
- **The shaking** itself: [camera.js line 291](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/camera.js#L291)
- **The sound:** [sound.js line 153](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/sound.js#L153)
- **Putting you back**, with a white flash: [physics.js line 296](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L296). The R key uses the same function.

## 3. Moving around the map

Every car and plane has a position with three numbers. `x` and `z` are where it is on the map, and **`y` is the height**. The middle of the map is x = 0, z = 0. All of it is in metres.

All movement comes down to lines like [physics.js line 214](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L214): new position = old position + speed × time.

**From your finger to the car:** `readControls` ([controls.js line 136](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/controls.js#L136)) turns keys, touch or gamepad into a few numbers: steer, climb, gas, brake, drift and boost. They are kept in `controls` ([physics.js line 144](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L144)).

### Left and right

- **Car:** steering turns the car: [physics.js line 163](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L163)
- **Plane:** steering leans the plane ([physics.js line 326](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L326)), and the lean turns it ([physics.js line 333](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L333))

### Up and down in a plane

1. Up and down keys, or your thumb, set `climb`: [controls.js line 149](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/controls.js#L149)
2. That tilts the nose, to about 47 degrees at most: [physics.js line 328](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L328)
3. A tilted nose gives speed upwards or downwards: [physics.js line 338](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L338)
4. That changes your height: [physics.js line 340](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L340)

Climbing costs speed and diving gives speed: [physics.js line 331](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L331).

### Up and down in a car

A car does not choose its height. It follows the ground:

1. It asks how high the ground is under its front, back, left and right: [physics.js line 225](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L225)
2. Gravity pulls it down: [physics.js line 232](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L232)
3. If the ground drops away after a ramp or hilltop, the car is in the air: [physics.js line 248](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L248)

The height of the ground comes from `ground(x, z)`: [world.js line 1005](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L1005).

## 4. How big the map is

| | Driving worlds | Flying worlds |
|---|---|---|
| Size of the land | 760 × 760 m: [world.js line 15](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L15) | 5200 × 5200 m, then open sea: [flight.js line 8](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L8) |
| You are put back when you are | 368 m from the middle: [physics.js line 264](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L264) | 3100 m from the middle: [physics.js line 377](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L377) |
| So you can use | 736 × 736 m | 6200 × 6200 m |
| Lowest | The ground, or the lake | The ground, or the sea at 0 m |
| Highest | As high as you can jump | 620 m: [physics.js line 344](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L344) |

You can leave the road and go anywhere inside that square. In driving worlds the land also rises near the edge, like a natural wall. In snow and mud worlds that is [world.js line 818](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L818), and in the city it is [world.js line 807](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L807).

The mountains far away in the driving worlds are only scenery. You cannot reach them.

If you want to change the map size, change more than one number: the map size, the limit in `physics.js`, and the road points should fit together.

## 5. How the landscapes are made

There are no 3D map files. Code builds each world when you pick it: [game.js line 24](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L24).

The trick is **noise**: random numbers that change softly from place to place, like real hills.

- `randomAt` gives each spot a random number: [world.js line 229](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L229)
- `smoothNoise` blends them into soft hills: [world.js line 236](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L236)
- `layeredNoise` adds big, medium and small hills together: [world.js line 259](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L259)

Each world has a **seed**, a number that the random values start from. The same seed always gives the same world.

### Driving worlds

The list of worlds is `STAGES`: [world.js line 28](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L28). Each one has a hill height (`amp`), a seed, a lake and a list of road points.

| Step | What it does | Where |
|---|---|---|
| 1 | Draw a smooth road through the road points | [world.js line 829](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L829) |
| 2 | Shape the hills and dig out the lake | [world.js line 804](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L804) |
| 3 | Press the road into the hills | [world.js line 937](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L937) |
| 4 | Make a map for the colours: road, ice, rock | [world.js line 1056](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L1056) |
| 5 | Place trees and rocks | [world.js line 1135](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L1135) |
| 6 | Make the 3D shapes you see | [world.js line 1242](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L1242) |

In the city, step 5 places houses and lamps instead: [world.js line 1467](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L1467).

How snow, mud, tarmac and water look is in `makeGroundMaterial`: [world.js line 360](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L360). How slippery they are is in `surface`: [world.js line 1018](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L1018).

### Flying worlds

The list is `FLIGHTS`: [flight.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L13).

| What | Where |
|---|---|
| The course and its 18 rings | [flight.js line 67](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L67) |
| Sea Cliffs: steep cliffs around the water | [flight.js line 152](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L152) |
| Snow Peaks: high mountains with a valley | [flight.js line 164](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L164) |
| Red Canyon: land in steps, like stairs | [flight.js line 177](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L177) |
| Rock towers in the water | [flight.js line 398](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L398) |
| The rings you fly through | [flight.js line 488](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L488) |

## 6. Clouds, sky and weather

There are **two kinds of clouds**.

**1. Clouds painted on the sky.** You see them in every world. The sky is a huge ball around the camera ([world.js line 528](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L528)), and a small program decides the colour of every spot on it: [world.js line 478](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L478). For the clouds it does this:

| What | Line |
|---|---|
| Mix big, medium and small noise into cloud shapes | [world.js line 485](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L485) |
| Make them drift. `.0006` is the speed | [world.js line 501](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L501) |
| Decide what is cloud and what is clear sky | [world.js line 503](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L503) |
| Make the side towards the sun brighter | [world.js line 505](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L505) |

These clouds are only a picture. You can never fly up to them.

**2. Cloud puffs that you can fly through.** They are only in the flying worlds: [flight.js line 497](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L497). There are 46 clouds ([flight.js line 504](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L504)), each made of 3 soft pictures that always face you. They hang 330 to 590 metres up ([flight.js line 507](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L507)). They stand still, and you cannot crash into them.

The soft picture itself is painted here: [graphics.js line 119](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/graphics.js#L119).

**Also in the sky:**

- Day, evening and night colours: [world.js line 166](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L166), switched on by [graphics.js line 143](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/graphics.js#L143)
- Stars and northern lights at night: [world.js line 510](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L510)
- Fog: [graphics.js line 164](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/graphics.js#L164)
- Falling snow in snow worlds and rain in mud worlds: [effects.js line 248](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/effects.js#L248), chosen by [game.js line 543](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L543)

## 7. How driving works

Everything is in `moveCar`: [physics.js line 148](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L148). The comments in it are numbered 1 to 6.

- **Drifting:** the car has a forward speed and a sideways speed ([physics.js line 156](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L156)). Grip normally stops the sideways speed. The drift button lowers the grip from 4.3 to 1.0, so the car keeps sliding: [physics.js line 170](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L170)
- **Gas and boost:** [physics.js line 183](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L183)
- **Brake and reverse:** [physics.js line 192](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L192)
- **Each car's speed, power and grip:** [vehicles.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/vehicles.js#L13)
- **Each plane's speed and turning:** [vehicles.js line 75](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/vehicles.js#L75)
- **Steering help**, which nudges you along the road: [controls.js line 196](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/controls.js#L196)

## 8. Rivals and traffic

- **Rival cars** use the same `moveCar` as you. `driveRivalCar` decides what they "press": [physics.js line 430](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L430). They look ahead, steer towards the road and brake before bends.
- **Difficulty** is how fast they dare to drive: [physics.js line 434](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L434)
- **Catching up:** rivals far ahead slow down so that races stay close: [physics.js line 467](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L467)
- **Rival planes** follow the course exactly: [physics.js line 493](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L493)
- **City traffic:** [physics.js line 650](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L650)

## 9. Coins, ramps, boost and points

| Feature | Where |
|---|---|
| Placing coins, ramps and speed pads along the road | [extras.js line 176](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/extras.js#L176) |
| Placing coins in the sky | [extras.js line 291](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/extras.js#L291) |
| Taking a coin | [extras.js line 346](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/extras.js#L346) |
| What a coin and a speed pad give you | [scoring.js line 92](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L92) |
| Ramps are added to the ground height, so cars just drive up them | [extras.js line 225](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/extras.js#L225) |
| The boost bar emptying and filling | [scoring.js line 145](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L145) |
| Points for drifting | [scoring.js line 156](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L156) |
| Points for jumps | [scoring.js line 178](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L178) |
| Points for close passes | [scoring.js line 206](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L206) |
| Points for flying low | [scoring.js line 214](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L214) |
| Points for overtaking | [scoring.js line 233](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L233) |
| The combo, x2 up to x8 | [scoring.js line 62](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L62) |

## 10. Race, Rush and Free roam

| Feature | Where |
|---|---|
| Starting a race | [game.js line 115](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L115) |
| How far you have driven, which also decides who leads | [physics.js line 118](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L118) |
| The finish line | [game.js line 479](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L479) |
| Flying through a ring, or missing it (+3 seconds) | [physics.js line 383](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L383) |
| Rush: the clock, and extra time at each gate | [scoring.js line 280](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/scoring.js#L280) |
| The results screen | [game.js line 335](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/game.js#L335) |

Free roam is the same game without rivals and without a finish line.

## 11. Camera, sound and screen

| Feature | Where |
|---|---|
| The camera that follows you, and the three views | [camera.js line 196](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/camera.js#L196) |
| Wheels, leaning, flames and snow spray | [camera.js line 15](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/camera.js#L15) |
| Tyre marks | [effects.js line 67](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/effects.js#L67) |
| Smoke, snow and mud puffs | [effects.js line 201](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/effects.js#L201) |
| Reflections in water and ice | [graphics.js line 307](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/graphics.js#L307) |
| Engine and wind sound | [sound.js line 72](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/sound.js#L72) |
| The music | [extras.js line 395](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/extras.js#L395) |
| Speed, place, lap and small map | [hud.js line 86](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/hud.js#L86) |
| Big messages such as "Crashed" | [hud.js line 27](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/hud.js#L27) |

## 12. Friends

One player's browser is the middle point of the room. Everyone sends their position about 18 times a second, and your browser draws the others smoothly in between.

| Feature | Where |
|---|---|
| Joining a room | [friends.js line 60](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/friends.js#L60) |
| Sending your position | [friends.js line 273](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/friends.js#L273) |
| Receiving a friend's position | [friends.js line 219](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/friends.js#L219) |
| Moving a friend's car smoothly | [physics.js line 530](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L530) |
| The connection itself | [net.js line 86](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/net.js#L86) |

## 13. Menus, coins and saving

| Feature | Where |
|---|---|
| Drawing the start screen | [menu.js line 164](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/menu.js#L164) |
| What each button does | [menu.js line 514](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/menu.js#L514) |
| Prices | [progress.js line 8](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/progress.js#L8) |
| Missions | [progress.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/progress.js#L13) |
| Daily gift | [progress.js line 10](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/progress.js#L10) |
| Counting coins after a race | [progress.js line 120](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/progress.js#L120) |
| Saving in the browser | [graphics.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/graphics.js#L13) |
| The game's name | [progress.js line 6](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/progress.js#L6) |

## 14. Things to try changing

Change one number, save the file, and reload the page. You can always change it back.

| Try this | Change | Line |
|---|---|---|
| Longer jumps | `22` to `12` | [physics.js line 232](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L232) |
| Bouncier crashes | `0.35` to `1` | [physics.js line 261](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L261) |
| Lose less speed in a crash | both `0.78` to `0.95` | [physics.js line 285](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L285) |
| Longer drifts | `1.0` to `0.5` | [physics.js line 170](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L170) |
| Faster cars | a higher `vmax` | [vehicles.js line 13](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/vehicles.js#L13) |
| Higher hills in Snow Forest | `amp: 15` to `30` | [world.js line 33](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L33) |
| A new forest and new hills | another `seed` | [world.js line 34](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L34) |
| More cloud puffs | `46` to `120` | [flight.js line 504](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L504) |
| Lower cloud puffs | `330` to `150` | [flight.js line 507](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/flight.js#L507) |
| Faster clouds on the sky | `.0006` to `.006` | [world.js line 501](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/world.js#L501) |
| Fly higher | both `620` to `1200` | [physics.js line 344](https://github.com/M-Zaid-SE/drift-and-fly/blob/a1bfd6e380939f2dc3542da5bfc79cf55ab75ca2/physics.js#L344) |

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
