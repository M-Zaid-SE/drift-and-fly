// CONTROLS: keyboard, touch and gamepad. They all end up in one small object called "controls" (in physics.js),
// so the cars and planes do not care how you steer.
'use strict';

// ---------- input ----------
// Which keys are down right now.
const keysDown = {};
const isTyping = () => document.activeElement === $('nick');

// C = camera, R = back on course, Esc or P = pause. The other keys are read in readControls.
addEventListener('keydown', e => {
  if (isTyping()) {
    if (e.key === 'Enter') {
      $('nick').blur();
    }
    return;
  }
  const live = race.state === 'race';
  if (live && /^(Arrow|Space)/.test(e.code)) {
    e.preventDefault();
  }
  if (!e.repeat) {
    if (e.code === 'KeyC' && live) {
      nextCam();
    }
    if (e.code === 'KeyR' && live && player.fin == null) {
      putBackOnCourse(player);
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (live) {
        pause();
      } else if (race.state === 'paused') {
        resume();
      }
    }
  }
  keysDown[e.code] = 1;
});

addEventListener('keyup', e => {
  keysDown[e.code] = 0;
});

addEventListener('blur', () => {
  for (const k in keysDown) {
    keysDown[k] = 0;
  }
});

// Touch: x and y are the left thumb. a, b, c and d are the buttons gas (or plane boost), brake, drift and car boost.
const touch = { x: 0, y: 0, a: 0, b: 0, c: 0, d: 0 };
const steerPad = $('pad');
let steerFinger = null;
let steerStartX = 0;
let steerStartY = 0;

// The left thumb moves the stick. 54 pixels is as far as it goes.
const moveStick = e => {
  const R0 = 54;
  const x = clamp((e.clientX - steerStartX) / R0, -1, 1);
  const y = clamp((e.clientY - steerStartY) / R0, -1, 1);
  touch.x = x;
  touch.y = world.fly ? y : 0;
  $('knob').style.transform = `translate(${x * 46}px,${touch.y * 40}px)`;
};

steerPad.addEventListener('pointerdown', e => {
  steerFinger = e.pointerId;
  try {
    steerPad.setPointerCapture(steerFinger);
  } catch {}
  const b = $('stick').getBoundingClientRect();
  const inside = e.clientX > b.left - 20 && e.clientX < b.right + 20 && e.clientY > b.top - 20;
  steerStartX = inside ? b.left + b.width / 2 : e.clientX;
  steerStartY = inside ? b.top + b.height / 2 : e.clientY;
  moveStick(e);
});

steerPad.addEventListener('pointermove', e => {
  if (e.pointerId === steerFinger) {
    moveStick(e);
  }
});

for (const n of ['pointerup', 'pointercancel']) {
  steerPad.addEventListener(n, e => {
    if (e.pointerId !== steerFinger) {
      return;
    }
    steerFinger = null;
    touch.x = touch.y = 0;
    $('knob').style.transform = '';
  });
}

for (const [id, k] of [
  ['tA', 'a'],
  ['tB', 'b'],
  ['tC', 'c'],
  ['tD', 'd']
]) {
  const b = $(id);
  const s = v => {
    touch[k] = v;
    b.classList.toggle('on', !!v);
  };
  b.addEventListener('pointerdown', e => {
    try {
      b.setPointerCapture(e.pointerId);
    } catch {}
    s(1);
  });
  for (const n of ['pointerup', 'pointercancel']) {
    b.addEventListener(n, () => s(0));
  }
}

addEventListener('contextmenu', e => e.preventDefault());

// Shows the right buttons for a car or a plane.
function setTouchButtons() {
  $('touch').hidden = !isTouch;
  $('stick').className = world.fly ? '' : 'h';
  $('tA').textContent = world.fly ? 'Boost' : 'Gas';
  $('tA').classList.toggle('nf', world.fly);
  $('tB').textContent = world.fly ? 'Slow' : 'Brake';
  $('tC').hidden = $('tD').hidden = world.fly;
  $('tA').hidden = !world.fly && !!settings.gas;
  $('tC').style.cssText =
    !world.fly && settings.gas
      ? 'right:max(22px,env(safe-area-inset-right));bottom:calc(40px + env(safe-area-inset-bottom));width:92px;height:92px'
      : '';
}

// Runs every frame. Turns keys, touch and gamepad into steer, climb, gas, brake, drift and boost.
function readControls() {
  const left = keysDown.ArrowLeft || keysDown.KeyA;
  const right = keysDown.ArrowRight || keysDown.KeyD;
  const upKey = keysDown.ArrowUp || keysDown.KeyW;
  const downKey = keysDown.ArrowDown || keysDown.KeyS;
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  let climb = 0;
  let gas = 0;
  let brake = 0;
  let drift = keysDown.Space ? 1 : 0;
  let boost = keysDown.ShiftLeft || keysDown.ShiftRight ? 1 : 0;
  // UP AND DOWN: in a plane, the up and down keys climb and dive. In a car they are gas and brake.
  if (world.fly) {
    climb = (upKey ? 1 : 0) - (downKey ? 1 : 0);
    brake = keysDown.ShiftLeft || keysDown.ShiftRight ? 1 : 0;
  } else {
    gas = upKey ? 1 : 0;
    brake = downKey ? 1 : 0;
  }
  // Touch screen. Small thumb moves steer gently (the 1.35).
  if (isTouch) {
    if (touch.x) {
      steer = Math.sign(touch.x) * Math.pow(Math.abs(touch.x), 1.35);
    }
    if (world.fly) {
      if (touch.y) {
        climb = -Math.sign(touch.y) * Math.pow(Math.abs(touch.y), 1.3);
      }
      drift = drift || touch.a;
      brake = brake || touch.b;
    } else {
      brake = brake || touch.b;
      drift = drift || touch.c;
      boost = boost || touch.d;
      gas = Math.max(gas, settings.gas ? (brake ? 0 : 1) : touch.a);
    }
  }
  // Gamepad.
  const gamepad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
  if (gamepad) {
    const a = gamepad.axes[0] || 0;
    const b = gamepad.axes[1] || 0;
    const q = i => (gamepad.buttons[i] ? gamepad.buttons[i].value : 0);
    if (Math.abs(a) > 0.12) {
      steer = a;
    }
    if (world.fly) {
      if (Math.abs(b) > 0.12) {
        climb = -b;
      }
      drift = drift || q(7) > 0.3 || q(0);
      brake = brake || q(6) > 0.3;
    } else {
      gas = Math.max(gas, q(7));
      brake = Math.max(brake, q(6));
      drift = drift || q(0);
      boost = boost || q(1) || q(5);
    }
  }
  // STEERING HELP: nudges you along the road. Off while you drift, and you can turn it off in Settings.
  if (settings.help && !world.fly && player && player.v > 7 && !drift && player.off < 14) {
    const pointCount = world.M;
    const i = (player.idx + Math.round(3 + player.v * 0.32)) % pointCount;
    const a0 = world.yaw[player.idx];
    const laneOffset = clamp(
      (player.x - world.px[player.idx]) * Math.cos(a0) - (player.z - world.pz[player.idx]) * Math.sin(a0),
      -4.2,
      4.2
    );
    const a = world.yaw[i];
    const steerError = wrap(
      Math.atan2(
        world.px[i] + Math.cos(a) * laneOffset - player.x,
        world.pz[i] - Math.sin(a) * laneOffset - player.z
      ) - player.yaw
    );
    steer += clamp(-steerError * 2.2, -1, 1) * 0.5 * (1 - 0.55 * Math.abs(steer));
  }
  controls.nos = boost ? 1 : 0;
  controls.st = clamp(steer, -1, 1);
  controls.up = clamp(climb, -1, 1);
  controls.gas = gas;
  controls.br = brake;
  controls.hb = drift ? 1 : 0;
  // Only for testing: lets a script drive.
  if (VR.drive) {
    VR.drive(controls, player, world);
  }
}

const nextCam = () => {
  camMode = (camMode + 1) % 3;
  camSnap = true;
};
