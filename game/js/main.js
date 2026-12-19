// main.js — Skyward Rings game loop: scene composition, states, objective guide.
// A small-plane sortie over a river valley: thread rings, drop a crate, land home.

import { createFlightState, updateFlight, repairAndRefuel } from './flight-model.js';
import { createMissionState, updateMissions, activeObjective } from './missions.js';
import { makeProjector, drawSky, drawMountainRidges, drawValleyFloor,
  drawRunway, drawRingGate, drawDropTarget, drawCrate } from './terrain.js';
import { drawAircraft, drawAircraftShadow } from './aircraft.js';
import { drawHud, drawTitleOverlay, drawEndOverlay } from './hud.js';
import { createInput } from './input.js';
import { createAudioEngine } from './audio.js';

const canvas = document.getElementById('flight-canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const input = createInput(canvas);
const audio = createAudioEngine();

let flight = createFlightState();
let missions = createMissionState();
let state = 'title';               // title | flying | paused | over
let time = 0, lastStamp = performance.now(), stallBeepAt = 0;

// Deterministic showcase scenes (?shot=cover|bank|rings|landing) so screenshots
// are honest renders of this same code at a chosen moment of the sortie.
function applyShotScene(name) {
  state = 'flying'; time = 12.4;
  if (name === 'cover') {
    Object.assign(flight, { x: -285, z: 745, alt: 262, heading: 0.2, pitch: 0.03, roll: -0.08,
      speed: 64, throttle: 0.68, fuel: 86, hull: 100, verticalSpeed: 2.1 });
    missions.score = 1250;
  } else if (name === 'bank') {
    Object.assign(flight, { x: -1180, z: 520, alt: 540, heading: -0.62, pitch: 0.05, roll: 0.5,
      speed: 71, throttle: 0.74, fuel: 72, hull: 92, verticalSpeed: 3.4 });
    missions.score = 860; missions.ringIndex = 1; missions.rings[0].passed = true;
  } else if (name === 'rings') {
    Object.assign(flight, { x: -420, z: -820, alt: 338, heading: -1.66, pitch: 0.02, roll: -0.2,
      speed: 68, throttle: 0.7, fuel: 64, hull: 100, verticalSpeed: 1.2 });
    missions.score = 2140; missions.ringIndex = 2;
    missions.rings[0].passed = true; missions.rings[1].passed = true;
    missions.message = 'Ring clear! +225'; missions.messageUntil = time + 3;
  } else if (name === 'landing') {
    Object.assign(flight, { x: 96, z: 815, alt: 64, heading: -0.05, pitch: -0.055, roll: 0.03,
      speed: 37, throttle: 0.3, fuel: 41, hull: 88, verticalSpeed: -2.4 });
    missions.score = 3320; missions.phase = 'landing';
    missions.rings.forEach((r) => { r.passed = true; });
  }
}
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) applyShotScene(shotName);

function resetSortie() {
  flight = createFlightState();
  missions = createMissionState();
  state = 'flying';
}

function handleEvents(events) {
  for (const event of events) {
    if (event === 'ring') audio.ringChime(missions.combo);
    else if (event === 'delivery') audio.deliveryBell();
    else if (event === 'crate-dropped') audio.deliveryBell();
    else if (event === 'landing-complete') { audio.fanfare(); repairAndRefuel(flight); }
    else if (event === 'hard-bounce' || event === 'crashed') {
      audio.thud();
      missions.message = event === 'crashed' ? 'That arrival wrote the plane off.' : 'Hard bounce — hull damaged!';
      missions.messageUntil = time + 3;
      if (event === 'crashed') state = 'over';
    } else if (event === 'turn-back') {
      missions.message = 'Edge of the valley — turning back toward the field.';
      missions.messageUntil = time + 2.4;
    }
  }
}

function step(dt) {
  if (state !== 'flying') return;
  const controls = input.readControls();
  const events = [];
  updateFlight(flight, controls, dt, events);
  const dropRequested = input.takePress('Space') || input.takePress('KeyF');
  events.push(...updateMissions(missions, flight, time, dropRequested));
  handleEvents(events);
  if (flight.stall && time > stallBeepAt) { audio.stallWarning(); stallBeepAt = time + 0.9; }
  audio.updateEngine(flight.throttle, flight.speed, !flight.crashed);
}

// Arrow + distance to the active objective, clamped to the screen edge.
function drawObjectiveGuide(projector) {
  const target = activeObjective(missions);
  if (!target) return;
  const dist = Math.round(Math.hypot(flight.x - target.x, flight.z - target.z));
  const p = projector.project(target.x, target.z, target.alt ?? 60);
  const onScreen = p && p.x > 70 && p.x < W - 70 && p.y > 90 && p.y < H - 150;
  if (onScreen) {
    ctx.strokeStyle = '#ffb52e'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 52); ctx.lineTo(p.x + 13, p.y - 39);
    ctx.lineTo(p.x, p.y - 26); ctx.lineTo(p.x - 13, p.y - 39);
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${dist} m`, p.x, p.y - 60);
    return;
  }
  // Off-screen or behind: bearing relative to the nose decides the edge arrow.
  const bearing = Math.atan2(target.x - flight.x, -(target.z - flight.z));
  let rel = bearing - flight.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const ax = W / 2 + Math.sin(rel) * (W / 2 - 120);
  const ay = H * 0.4 - Math.cos(rel) * 120 + (Math.abs(rel) > 2.4 ? 190 : 0);
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
  ctx.fillStyle = '#ffb52e'; ctx.strokeStyle = '#6b4400'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(15, 12); ctx.lineTo(0, 4); ctx.lineTo(-15, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 17px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${dist} m`, ax, ay + 38);
}

function render() {
  const projector = makeProjector(flight, W, H);
  ctx.save();
  // The world banks around the pilot; the HUD stays level, like real instruments.
  ctx.translate(W / 2, H * 0.46);
  ctx.rotate(-flight.roll * 0.5);
  ctx.translate(-W / 2, -H * 0.46);
  drawSky(ctx, flight, W, H, time);
  drawMountainRidges(ctx, flight, W, projector.horizon);
  drawValleyFloor(ctx, flight, projector);
  drawRunway(ctx, projector, time);
  if (missions.phase === 'delivery') drawDropTarget(ctx, projector, missions.dropTarget, time);
  const gates = missions.rings
    .map((ring, i) => ({ ring, i, p: ring.passed ? null : projector.project(ring.x, ring.z, ring.alt) }))
    .filter((g) => g.p).sort((a, b) => b.p.forward - a.p.forward);
  for (const { ring, i } of gates) {
    drawRingGate(ctx, projector, ring, missions.phase === 'rings' && i === missions.ringIndex, time);
  }
  if (missions.crate) drawCrate(ctx, projector, missions.crate);
  drawAircraftShadow(ctx, projector, flight);
  ctx.restore();

  drawAircraft(ctx, flight, W, H, time);
  drawObjectiveGuide(projector);
  drawHud(ctx, flight, missions, W, H, time, audio.muted);
  if (state === 'title') drawTitleOverlay(ctx, W, H, time);
  if (state === 'paused') {
    ctx.fillStyle = 'rgba(7,20,34,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 44px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', W / 2, H / 2);
  }
  if (state === 'over') {
    drawEndOverlay(ctx, W, H, 'SORTIE OVER',
      `Rings ${missions.ringsFlown} · deliveries ${missions.deliveries} · landings ${missions.landings}`,
      missions.score);
  }
}

function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (state !== 'paused') time += dt;
  if (input.takePress('KeyM')) audio.toggleMute();
  if (input.takePress('KeyP') && (state === 'flying' || state === 'paused')) {
    state = state === 'flying' ? 'paused' : 'flying';
  }
  if (input.takePress('KeyR') && state !== 'title') resetSortie();
  if ((input.takePress('Enter') || input.takePress('Space')) && state === 'title') {
    audio.ensureStarted(); resetSortie();
  }
  step(dt);
  render();
  requestAnimationFrame(frame);
}
canvas.addEventListener('pointerdown', () => {
  audio.ensureStarted();
  if (state === 'title') resetSortie();
});
render();
requestAnimationFrame(frame);
