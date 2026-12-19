// hud.js — lit instruments over the chase view: altitude and speed tapes, a
// heading compass, throttle/fuel/hull gauges, artificial horizon and minimap.

import { altitudeFeet, headingDegrees, speedKnots } from './flight-model.js';
import { objectiveLabel } from './missions.js';

const PANEL = 'rgba(10,24,38,0.78)';
const EDGE = 'rgba(140,210,240,0.65)';
const INK = '#eaf6ff';
const AMBER = '#ffb52e';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL; ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function tape(ctx, x, y, w, h, label, value, unit, step, format) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  ctx.font = '600 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  const centre = y + h / 2;
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    const ty = centre - (v - value) / step * 34;
    if (ty < y + 14 || ty > y + h - 8) continue;
    ctx.fillStyle = 'rgba(200,230,250,0.75)';
    ctx.fillText(format(v), x + w / 2, ty + 5);
    ctx.fillRect(x + 6, ty, 12, 2); ctx.fillRect(x + w - 18, ty, 12, 2);
  }
  ctx.restore();
  // Current-value window in the middle of the tape.
  ctx.fillStyle = '#0e2c42'; ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - 4, centre - 21, w + 8, 42, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = 'bold 25px "Trebuchet MS", sans-serif';
  ctx.fillText(format(Math.round(value)), x + w / 2, centre + 9);
  ctx.fillStyle = AMBER; ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText(`${label} ${unit}`, x + w / 2, y - 9);
}

function compassStrip(ctx, flight, width) {
  const w = 430, x = width / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 52);
  const hdg = headingDegrees(flight);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, 52, 12); ctx.clip();
  ctx.textAlign = 'center'; ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 15) {
    const value = ((hdg + d) % 360 + 360) % 360;
    const snapped = Math.round(value / 15) * 15 % 360;
    const px = width / 2 + (snapped - hdg + 540) % 360 - 180;
    const sx = width / 2 + (((snapped - hdg + 540) % 360) - 180) * 3.4;
    if (sx < x + 16 || sx > x + w - 16) continue;
    ctx.fillStyle = names[snapped] ? AMBER : 'rgba(200,230,250,0.8)';
    ctx.fillText(names[snapped] ?? String(snapped).padStart(3, '0'), sx, y + 24);
    ctx.fillRect(sx - 1, y + 32, 2, 10);
    void px;
  }
  ctx.restore();
  ctx.fillStyle = '#ff5a4d';
  ctx.beginPath(); ctx.moveTo(width / 2 - 9, y + 52); ctx.lineTo(width / 2 + 9, y + 52);
  ctx.lineTo(width / 2, y + 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, width / 2, y + 82);
}

function gaugeBar(ctx, x, y, w, label, fraction, color, text) {
  ctx.fillStyle = INK; ctx.font = 'bold 14px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right'; ctx.fillText(text, x + w, y - 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * Math.max(0, Math.min(1, fraction))), 13, 6); ctx.fill();
}

function artificialHorizon(ctx, flight, cx, cy, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-flight.roll);
  const pitchPx = flight.pitch * r * 1.5;
  ctx.fillStyle = '#3f8fd2'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.6, pitchPx - 1.5, r * 3.2, 3);
  ctx.restore();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - r * 0.55, cy); ctx.lineTo(cx - r * 0.16, cy);
  ctx.lineTo(cx, cy + r * 0.14); ctx.lineTo(cx + r * 0.16, cy); ctx.lineTo(cx + r * 0.55, cy); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = 'bold 11px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('ATT', cx, cy + r - 5);
}

function minimap(ctx, flight, missions, cx, cy, r) {
  panel(ctx, cx - r - 8, cy - r - 26, r * 2 + 16, r * 2 + 40);
  ctx.fillStyle = INK; ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('VALLEY MAP', cx, cy - r - 9);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#2c5a3c'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / 2400;
  const plot = (x, z) => [cx + (x - flight.x) * scale, cy + (z - flight.z) * scale];
  ctx.strokeStyle = '#4fa8d8'; ctx.lineWidth = 5; ctx.beginPath();   // river
  for (let z = -3600; z <= 3600; z += 300) {
    const [px, py] = plot(-1500 + Math.sin(z * 0.0009) * 520, z);
    if (z === -3600) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  const [rx, ry] = plot(0, 0);                                       // runway
  ctx.fillStyle = '#e8edf0'; ctx.fillRect(rx - 3, ry - 26, 6, 52);
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.fillText('RWY 36', rx + 26, ry + 4);
  missions.rings.forEach((ring, i) => {
    const [px, py] = plot(ring.x, ring.z);
    ctx.strokeStyle = ring.passed ? '#57d977' : i === missions.ringIndex && missions.phase === 'rings' ? AMBER : '#ffe2a8';
    ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.stroke();
  });
  if (missions.phase === 'delivery') {
    const [px, py] = plot(missions.dropTarget.x, missions.dropTarget.z);
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // Player arrow, pointing along the heading.
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(flight.heading);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#12344c'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 10); ctx.lineTo(0, 5); ctx.lineTo(-8, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.fillStyle = AMBER; ctx.font = 'bold 14px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r + 16);
}

export function drawHud(ctx, flight, missions, width, height, time, muted) {
  compassStrip(ctx, flight, width);
  tape(ctx, 26, height * 0.24, 104, 300, 'ALT', altitudeFeet(flight), 'FT', 200, (v) => String(v));
  tape(ctx, width - 130, height * 0.24, 104, 300, 'SPD', speedKnots(flight), 'KT', 20, (v) => String(v));

  // Mission banner and score, top-left / top-right.
  panel(ctx, 22, 16, 392, 64);
  ctx.fillStyle = AMBER; ctx.font = 'bold 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`SKYWARD RINGS · CIRCUIT ${missions.circuit}`, 38, 40);
  ctx.fillStyle = INK; ctx.font = '600 16.5px "Trebuchet MS", sans-serif';
  ctx.fillText(objectiveLabel(missions), 38, 64);
  panel(ctx, width - 236, 16, 214, 64);
  ctx.fillStyle = AMBER; ctx.font = 'bold 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('SCORE', width - 42, 40);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.fillText(String(missions.score), width - 42, 70);

  // Bottom instrument panel: attitude, engine/fuel/hull, vertical speed.
  const panelY = height - 118;
  panel(ctx, width / 2 - 330, panelY, 660, 104);
  artificialHorizon(ctx, flight, width / 2 - 262, panelY + 46, 38);
  gaugeBar(ctx, width / 2 - 196, panelY + 30, 210, 'THROTTLE', flight.throttle,
    '#57d977', `${Math.round(flight.throttle * 100)}%`);
  gaugeBar(ctx, width / 2 - 196, panelY + 62, 210, 'FUEL', flight.fuel / 100,
    flight.fuel < 22 ? '#ff5a4d' : '#ffb52e', `${Math.round(flight.fuel)}%`);
  gaugeBar(ctx, width / 2 + 44, panelY + 30, 210, 'HULL', flight.hull / 100,
    flight.hull < 35 ? '#ff5a4d' : '#6fd3e7', `${Math.round(flight.hull)}%`);
  const vsFpm = Math.round(flight.verticalSpeed * 197);
  ctx.fillStyle = INK; ctx.font = 'bold 14px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('VERTICAL SPEED', width / 2 + 44, panelY + 57);
  ctx.fillStyle = vsFpm >= 0 ? '#57d977' : '#ffb52e';
  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  ctx.fillText(`${vsFpm >= 0 ? '+' : ''}${vsFpm} FT/MIN`, width / 2 + 44, panelY + 84);
  ctx.fillStyle = 'rgba(220,240,255,0.85)'; ctx.font = '600 13.5px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('W/S throttle · ←→ bank · ↑ climb ↓ dive · SPACE drop · P pause · M sound', width / 2, panelY + 98);

  minimap(ctx, flight, missions, width - 112, height - 128, 82);

  // Centre reticle the pilot aims through rings with.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(width / 2, height * 0.42, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width / 2 - 30, height * 0.42); ctx.lineTo(width / 2 - 19, height * 0.42);
  ctx.moveTo(width / 2 + 19, height * 0.42); ctx.lineTo(width / 2 + 30, height * 0.42);
  ctx.stroke();

  // Warnings and transient mission messages.
  const warnings = [];
  if (flight.stall) warnings.push('STALL — nose down, add throttle!');
  if (flight.fuel <= 0) warnings.push('FUEL EMPTY — glide to the runway!');
  else if (flight.fuel < 18) warnings.push('LOW FUEL');
  if (flight.hull < 35) warnings.push('HULL CRITICAL');
  warnings.forEach((text, i) => {
    if (Math.floor(time * 2.4) % 2 === 0 || i > 0) {
      ctx.fillStyle = 'rgba(120,18,12,0.82)';
      const w = ctx.measureText(text).width + 90;
      ctx.beginPath(); ctx.roundRect(width / 2 - w / 2, 112 + i * 40, w, 34, 9); ctx.fill();
      ctx.fillStyle = '#ffe3de'; ctx.font = 'bold 19px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(text, width / 2, 136 + i * 40);
    }
  });
  if (missions.message && time < missions.messageUntil) {
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    const w = ctx.measureText(missions.message).width + 56;
    ctx.fillStyle = 'rgba(12,44,30,0.85)';
    ctx.beginPath(); ctx.roundRect(width / 2 - w / 2, height * 0.2, w, 48, 12); ctx.fill();
    ctx.strokeStyle = '#57d977'; ctx.stroke();
    ctx.fillStyle = '#d9ffe2'; ctx.textAlign = 'center';
    ctx.fillText(missions.message, width / 2, height * 0.2 + 33);
  }
  if (muted) {
    ctx.fillStyle = 'rgba(234,246,255,0.8)'; ctx.font = '600 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left'; ctx.fillText('SOUND OFF (M)', 28, height - 18);
  }
}

export function drawTitleOverlay(ctx, width, height, time) {
  ctx.fillStyle = 'rgba(7,20,34,0.42)'; ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 360, height * 0.16, 720, 330, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER; ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
  ctx.fillText('SKYWARD RINGS', width / 2, height * 0.16 + 86);
  ctx.fillStyle = INK; ctx.font = '600 21px "Trebuchet MS", sans-serif';
  ctx.fillText('Thread the amber rings, drop the crate, grease the landing.', width / 2, height * 0.16 + 128);
  ctx.font = '18px "Trebuchet MS", sans-serif'; ctx.fillStyle = 'rgba(220,240,255,0.92)';
  const lines = [
    'W / S or Shift / Ctrl — throttle      Arrow keys / A,D — climb, dive, bank',
    'Hold the mouse to steer toward the pointer      SPACE — drop crate',
    'Watch fuel and hull: steep banks and hard arrivals cost you.',
    'P pause · M sound · R restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, width / 2, height * 0.16 + 176 + i * 34));
  if (Math.floor(time * 1.8) % 2 === 0) {
    ctx.fillStyle = '#57d977'; ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillText('Press ENTER or click to take off', width / 2, height * 0.16 + 306);
  }
}

export function drawEndOverlay(ctx, width, height, title, detail, score) {
  ctx.fillStyle = 'rgba(7,20,34,0.55)'; ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 320, height * 0.28, 640, 240, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a'; ctx.font = 'bold 48px "Trebuchet MS", sans-serif';
  ctx.fillText(title, width / 2, height * 0.28 + 76);
  ctx.fillStyle = INK; ctx.font = '600 21px "Trebuchet MS", sans-serif';
  ctx.fillText(detail, width / 2, height * 0.28 + 122);
  ctx.fillStyle = AMBER; ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.fillText(`Final score ${score}`, width / 2, height * 0.28 + 172);
  ctx.fillStyle = '#57d977'; ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText('Press R to fly again', width / 2, height * 0.28 + 212);
}
