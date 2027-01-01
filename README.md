# Vinterrally

A 3D rally and flying game for the browser. Race on snow, mud or city streets, or fly a ring course past sea cliffs, snow peaks and a desert canyon. Play alone or live with friends.

## Play it from GitHub Pages

1. Create a repository and upload every file in this folder to its top level.
2. Open **Settings > Pages**, set the source to **Deploy from a branch**, and pick `main` and `/ (root)`.
3. After a minute or two the game is at `https://YOUR-NAME.github.io/YOUR-REPO/`.

There is no build step.

## Run it on your computer

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Play with friends

Tap **Play with friends**, then **Copy invite link**. Anyone who opens that link joins your room. The first person in is the host, picks the stage and starts the race. If the host leaves, the room closes.

Players connect browser to browser with [PeerJS](https://peerjs.com), using its free public server to find each other. Some strict school or office networks block this. For a busier game, run your own PeerJS server and set `window.VR_PEER_OPTIONS = { host, port, path, secure: true }` before `net.js` loads.

## Controls

| | Car | Plane |
|---|---|---|
| Steer | Left/right arrows or A/D | Left/right arrows or A/D |
| Up/W | Gas | Climb |
| Down/S | Brake, reverse | Dive |
| Space | Handbrake, drift | Boost |
| Shift | | Slow down, turn tighter |

C changes camera, R puts you back on course, Esc pauses. Phones get on-screen controls, and a gamepad works too.

## Files

| File | What it does |
|---|---|
| `index.html` | Page, menus and HUD layout |
| `world.js` | Driving stages, terrain, snow/mud/city materials, sky |
| `flight.js` | Flying landscapes and ring courses |
| `vehicles.js` | Cars and planes |
| `net.js` | Live play |
| `game.js` | Physics, rivals, rules, camera, sound, controls |

To add a driving stage, add an entry to `STAGES` in `world.js`: a theme, a name, a list of track points and a lake position.

Uses [three.js](https://threejs.org) 0.160 and PeerJS 1.5.4 from a CDN. Everything else, including the textures, models and sounds, is generated in code.
