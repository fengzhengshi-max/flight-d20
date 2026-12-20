// main.js — Dawn Ring Run: fly eight dawn gates over the valley, mind the
// fuel, then put No. 7 down on the home strip. Flight model, missions,
// scoring, engine sound and the menu / debrief screens live here.
import { RING_GATES, RUNWAY, COURSE_END, nextGate } from './world.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function freshState() {
  return {
    phase: 'menu', palette: 'dawn', time: 0,
    x: 0, alt: 185, z: 120, speed: 58, heading: 360,
    pitch: 0.04, roll: 0, throttle: 0.68,
    fuel: 100, hull: 100, score: 0, ringsHit: 0,
    gates: RING_GATES.map((g) => ({ ...g, done: false, missed: false })),
    nextGate: null, banner: '', bannerUntil: 0,
    missionTitle: 'DAWN RING RUN', missionText: 'Thread the eight dawn gates',
    nextText: 'Gate 1 · 780 m', result: null, resultLines: [],
    smoothBonus: 0, startedAt: 0,
  };
}

let state = freshState();
state.nextGate = nextGate(state.gates, state.z);

function say(text, seconds = 2.6) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
}

function startFlight() {
  const keepPalette = state.palette;
  state = freshState();
  state.palette = keepPalette;
  state.phase = 'flying';
  state.startedAt = state.time;
  state.nextGate = nextGate(state.gates, state.z);
  say('Gate 1 ahead — climb through the gold ring');
  startEngineSound();
}

function endFlight(result, lines) {
  state.phase = 'ended';
  state.result = result;
  state.resultLines = lines;
  state.banner = '';
}

// --- Engine sound: two detuned oscillators through a low-pass, pitch and
// --- loudness following the throttle. Starts on the first pilot action.
let audio = null;
function startEngineSound() {
  if (audio || shot) return;
  try {
    const ac = new AudioContext();
    const oscA = ac.createOscillator(); oscA.type = 'sawtooth';
    const oscB = ac.createOscillator(); oscB.type = 'square';
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = ac.createGain(); gain.gain.value = 0.0;
    oscA.connect(filter); oscB.connect(filter); filter.connect(gain); gain.connect(ac.destination);
    oscA.start(); oscB.start();
    audio = { ac, oscA, oscB, filter, gain };
  } catch { audio = null; }
}
function updateEngineSound() {
  if (!audio) return;
  const rpm = 52 + state.throttle * 88 + state.speed * 0.22;
  audio.oscA.frequency.value = rpm;
  audio.oscB.frequency.value = rpm * 1.5 + 3;
  audio.filter.frequency.value = 300 + state.throttle * 650;
  audio.gain.gain.value = state.phase === 'flying' ? 0.028 + state.throttle * 0.05 : 0.012;
}

const input = createInput(canvas, (action) => {
  if (action === 'throttle-up') state.throttle = Math.min(1, state.throttle + 0.08);
  if (action === 'throttle-down') state.throttle = Math.max(0, state.throttle - 0.08);
  if ((action === 'enter' || action === 'click') && state.phase !== 'flying') startFlight();
  if (action === 'r' && state.phase !== 'menu') startFlight();
  if (action === '1') state.palette = 'dawn';
  if (action === '2') state.palette = 'day';
  if (action === '3') state.palette = 'dusk';
});

function judgeGate(gate) {
  const dx = state.x - gate.x, dalt = state.alt - gate.alt;
  const offset = Math.hypot(dx, dalt);
  if (offset <= gate.r) {
    gate.done = true;
    state.ringsHit += 1;
    const centred = Math.round(160 * (1 - offset / gate.r));
    const points = 300 + centred;
    state.score += points;
    say(offset < gate.r * 0.35 ? `Dead centre! +${points}` : `Gate ${state.ringsHit} threaded  +${points}`);
  } else {
    gate.missed = true;
    state.hull = Math.max(0, state.hull - 4);
    say('Gate missed — the valley keeps its secrets', 2.2);
  }
  state.nextGate = nextGate(state.gates, state.z);
}

function stepFlight(dt) {
  const axes = input.axes(performance.now() / 1000);
  state.throttle = Math.max(0, Math.min(1, state.throttle + axes.throttle * dt * 0.55));
  if (state.fuel <= 0) state.throttle = Math.max(0, state.throttle - dt * 0.4);

  const targetRoll = axes.bank * 0.88;
  const targetPitch = axes.pitch * 0.44;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 3.4);
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 2.6);

  const targetSpeed = 26 + state.throttle * 66 - state.pitch * 38 - (axes.brake ? 16 : 0);
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.55);
  state.speed = Math.max(14, Math.min(108, state.speed));

  const lift = (state.speed - 34) * 0.055;
  let climb = state.pitch * state.speed * 0.62 + lift;
  if (state.speed < 32) climb -= (32 - state.speed) * 0.9; // stall sink
  state.alt += climb * dt;
  state.x += Math.sin(state.roll) * state.speed * dt * 1.15;
  state.x = Math.max(-620, Math.min(620, state.x));
  state.heading = 360 + state.roll * 34;
  const prevZ = state.z;
  state.z += Math.cos(state.roll * 0.4) * state.speed * dt;
  state.fuel = Math.max(0, state.fuel - dt * (0.32 + state.throttle * 0.85));

  for (const gate of state.gates) {
    if (!gate.done && !gate.missed && prevZ < gate.z && state.z >= gate.z) judgeGate(gate);
  }
  state.nextGate = nextGate(state.gates, state.z);

  const onStrip = state.z > RUNWAY.z - 40 && state.z < RUNWAY.z + RUNWAY.length;
  if (state.alt <= 1.5) {
    state.alt = Math.max(0, state.alt);
    if (onStrip && Math.abs(state.x) < RUNWAY.width / 2) {
      if (state.speed * 3.6 > 215) return crashLanding('Too fast — No. 7 ran out of strip');
      state.smoothBonus = Math.max(0, Math.round(420 - Math.abs(climb) * 46 - Math.abs(state.x) * 3));
      state.score += 500 + state.smoothBonus + Math.round(state.fuel * 4);
      state.speed = 0; state.throttle = 0; state.pitch = 0; state.roll = 0;
      return endFlight('LANDED — HOME FOR BREAKFAST', [
        `Gates threaded   ${state.ringsHit} of ${state.gates.length}`,
        `Touchdown bonus  +${500 + state.smoothBonus}  (gentle hands, centred strip)`,
        `Fuel remaining   ${Math.round(state.fuel)}%   ·   Hull ${Math.round(state.hull)}%`,
        `FINAL SCORE      ${state.score}`,
      ]);
    }
    if (Math.abs(climb) > 13 || state.speed * 3.6 > 240) return crashLanding('The valley floor arrived all at once');
    // A rough field landing: survivable, expensive, and the end of the sortie.
    state.hull = Math.max(0, state.hull - 38);
    state.speed = 0; state.throttle = 0;
    return endFlight('DOWN IN A FIELD', [
      `Gates threaded   ${state.ringsHit} of ${state.gates.length}`,
      'No. 7 is bent but whole. The farmer offers tea and a tow.',
      `Fuel ${Math.round(state.fuel)}%   ·   Hull ${Math.round(state.hull)}%`,
      `FINAL SCORE      ${state.score}`,
    ]);
  }
  if (state.z > COURSE_END + 500) {
    return endFlight('OVERSHOT THE VALLEY', [
      `Gates threaded   ${state.ringsHit} of ${state.gates.length}`,
      'The strip slid past underneath. Circle back next dawn.',
      `FINAL SCORE      ${state.score}`,
    ]);
  }
  if (state.alt > 950) { state.alt = 950; say('Thin air — ease the nose down', 1.6); }
  refreshMission();
}

function crashLanding(reason) {
  state.hull = Math.max(0, state.hull - 70);
  state.speed = 0; state.throttle = 0;
  endFlight('A HARD ARRIVAL', [
    reason + '.',
    `Gates threaded   ${state.ringsHit} of ${state.gates.length}`,
    'The crew will mend No. 7. Press R and fly the dawn again.',
    `FINAL SCORE      ${state.score}`,
  ]);
}

function refreshMission() {
  if (state.nextGate) {
    const n = state.gates.indexOf(state.nextGate) + 1;
    state.missionTitle = 'DAWN RING RUN';
    state.missionText = `Thread gate ${n} of ${state.gates.length}, then land home`;
    state.nextText = `Gate ${n} · ${Math.max(0, Math.round(state.nextGate.z - state.z))} m`;
  } else {
    state.missionTitle = 'FINAL APPROACH';
    state.missionText = 'Line up the strip · under 215 km/h · gentle sink';
    state.nextText = state.z < RUNWAY.z
      ? `Runway · ${Math.round(RUNWAY.z - state.z)} m`
      : 'Over the strip — put her down';
  }
}

function roundPanel(x, y, w, h) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = 'rgba(7,18,32,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,130,0.65)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(str, x, y, size, colour = '#f4ecd8', align = 'center', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia,serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawMenu() {
  roundPanel(W / 2 - 400, 92, 800, 330);
  text('DAWN RING RUN', W / 2, 152, 58, '#ffe9ad', 'center', true);
  text('Eight gold gates over the river valley. One strip to come home to.', W / 2, 202, 20, '#dceef8');
  text('↑ ↓  or W S — pitch        ← →  or A D — bank', W / 2, 252, 19);
  text('Shift / Ctrl — throttle      Space — air brake      Mouse — steer, wheel — throttle', W / 2, 286, 19);
  text('Keys 1 · 2 · 3 — dawn, day, dusk      R — restart the sortie', W / 2, 320, 19);
  text('Centre each ring for bonus points. Watch fuel, hull and stall speed.', W / 2, 358, 18, '#9fe8bb');
  text('Press ENTER or click to take off', W / 2, 396, 22, '#ffc63f', 'center', true);
}

function drawDebrief() {
  roundPanel(W / 2 - 380, 120, 760, 300);
  text(state.result, W / 2, 176, 36, '#ffe9ad', 'center', true);
  state.resultLines.forEach((line, i) => {
    const last = i === state.resultLines.length - 1;
    text(line, W / 2, 232 + i * 42, last ? 27 : 20, last ? '#ffc63f' : '#f4ecd8', 'center', last);
  });
  text('Press ENTER or R to fly again', W / 2, 392, 19, '#9fe8bb');
}

// Frozen poses for the maker's screenshots: real game state, rendered by the
// same code path as play, with the clock held still.
function applyShotPose() {
  state.phase = 'flying';
  if (shot === '1') {
    Object.assign(state, { z: 2380, x: 44, alt: 188, speed: 63, roll: 0.22, pitch: 0.08, throttle: 0.72, fuel: 84, score: 1240, ringsHit: 2, time: 4.2 });
    state.gates[0].done = state.gates[1].done = true;
    say('Gate 3 — through the gold ring!', 99);
  } else if (shot === '2') {
    Object.assign(state, { z: 7480, x: -18, alt: 118, speed: 47, roll: -0.10, pitch: -0.06, throttle: 0.38, fuel: 41, score: 3980, ringsHit: 8, time: 9.6 });
    state.gates.forEach((g) => { g.done = true; });
    say('Final approach — runway ahead, ease her down', 99);
  } else if (shot === '3') {
    state.palette = 'dusk';
    Object.assign(state, { z: 4980, x: -90, alt: 302, speed: 71, roll: 0.58, pitch: 0.16, throttle: 0.86, fuel: 63, score: 2610, ringsHit: 5, time: 7.3 });
    state.gates.slice(0, 5).forEach((g) => { g.done = true; });
    say('Dead centre! +452', 99);
  } else if (shot === '4') {
    Object.assign(state, { z: 8420, x: 4, alt: 16, speed: 0, roll: 0, pitch: 0, throttle: 0, fuel: 37, score: 4862, ringsHit: 8, time: 12.1 });
    state.gates.forEach((g) => { g.done = true; });
    state.phase = 'ended';
    state.result = 'LANDED — HOME FOR BREAKFAST';
    state.resultLines = [
      'Gates threaded   8 of 8',
      'Touchdown bonus  +812  (gentle hands, centred strip)',
      'Fuel remaining   37%   ·   Hull 96%',
      'FINAL SCORE      4862',
    ];
  }
  state.heading = 360 + state.roll * 34;
  state.nextGate = nextGate(state.gates, state.z);
  refreshMission();
  if (shot === '4') { state.missionTitle = 'SORTIE COMPLETE'; state.nextText = 'Home strip · parked'; }
}
if (shot) applyShotPose();

let last = performance.now();
function frame(now) {
  const dt = shot ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    state.time += dt;
    if (state.phase === 'flying') stepFlight(dt);
    else if (state.phase === 'menu') {
      // A gentle demo circuit behind the title.
      state.z += state.speed * dt;
      state.roll = Math.sin(state.time * 0.35) * 0.30;
      state.alt = 210 + Math.sin(state.time * 0.5) * 36;
      state.x = Math.sin(state.time * 0.22) * 120;
      state.heading = 360 + state.roll * 34;
      if (state.z > 6800) { const p = state.palette; state = freshState(); state.palette = p; }
      state.nextGate = nextGate(state.gates, state.z);
      refreshMission();
    }
    if (state.banner && state.time > state.bannerUntil) state.banner = '';
    updateEngineSound();
  }
  drawScene(ctx, state, W, H);
  drawHud(ctx, state, W, H);
  if (state.phase === 'menu') drawMenu();
  if (state.phase === 'ended') drawDebrief();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
