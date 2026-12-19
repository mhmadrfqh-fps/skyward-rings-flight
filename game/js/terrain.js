// terrain.js — sky, valley, river, runway and gates, drawn as a pseudo-3D chase view.
// Everything is projected from world metres through one camera, so the runway,
// rings and fields all agree about where "ahead" is.

export function makeProjector(flight, width, height) {
  const focal = height * 1.02;
  const horizon = height * 0.435 + flight.pitch * height * 0.85;
  const camAlt = flight.alt + 16;
  const sinH = Math.sin(flight.heading), cosH = Math.cos(flight.heading);
  return {
    horizon, focal, width, height,
    project(x, z, alt = 0) {
      const dx = x - flight.x, dz = z - flight.z;
      const forward = dx * sinH - dz * cosH;
      const right = dx * cosH + dz * sinH;
      if (forward < 8) return null;
      return {
        x: width / 2 + (right / forward) * focal,
        y: horizon - ((alt - camAlt) / forward) * focal,
        forward, scale: focal / forward,
      };
    },
  };
}

function hash2(a, b) {
  let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function drawSky(ctx, flight, width, height, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  sky.addColorStop(0, '#2e6fb7'); sky.addColorStop(0.45, '#6db3e8');
  sky.addColorStop(0.8, '#cfe9f7'); sky.addColorStop(1, '#f6e3bb');
  ctx.fillStyle = sky; ctx.fillRect(-width * 0.3, -height * 0.3, width * 1.6, height);

  // Sun with a warm halo, drifting slowly across the canopy as you turn.
  const sunX = width * 0.78 - Math.sin(flight.heading) * width * 0.35;
  const sunY = height * 0.13 + flight.pitch * height * 0.4;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,244,196,0.95)'); glow.addColorStop(0.25, 'rgba(255,226,150,0.55)');
  glow.addColorStop(1, 'rgba(255,226,150,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 190, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();

  // Parallax cloud banks.
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  for (let i = 0; i < 14; i++) {
    const drift = ((i * 173 + time * 4 - flight.heading * 420) % (width * 1.5) + width * 1.5) % (width * 1.5);
    const cx = drift - width * 0.25, cy = 30 + hash2(i, 7) * height * 0.17;
    const s = 15 + hash2(i, 3) * 27;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.7, s * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - s * 0.7, cy + s * 0.14, s, s * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + s * 0.75, cy + s * 0.12, s * 1.05, s * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawMountainRidges(ctx, flight, width, horizon) {
  const layers = [
    { base: horizon + 6, amp: 118, color: '#7d9cc4', snow: true, par: 260 },
    { base: horizon + 16, amp: 82, color: '#5d84ad', snow: false, par: 430 },
    { base: horizon + 30, amp: 52, color: '#4a7a63', snow: false, par: 680 },
  ];
  for (const layer of layers) {
    ctx.beginPath(); ctx.moveTo(-width * 0.3, layer.base);
    for (let x = -width * 0.3; x <= width * 1.3; x += 26) {
      const n = Math.sin((x + flight.heading * layer.par) * 0.011)
        + 0.55 * Math.sin((x + flight.heading * layer.par) * 0.027 + 1.7);
      ctx.lineTo(x, layer.base - layer.amp * (0.55 + 0.45 * n));
    }
    ctx.lineTo(width * 1.3, layer.base); ctx.closePath();
    ctx.fillStyle = layer.color; ctx.fill();
    if (layer.snow) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let x = -width * 0.2; x < width * 1.25; x += 148) {
        const peakY = layer.base - layer.amp * (0.55 + 0.45 * Math.sin((x + flight.heading * layer.par) * 0.011));
        ctx.beginPath(); ctx.moveTo(x - 20, peakY + 24); ctx.lineTo(x, peakY); ctx.lineTo(x + 20, peakY + 24);
        ctx.lineTo(x + 7, peakY + 17); ctx.lineTo(x, peakY + 23); ctx.lineTo(x - 8, peakY + 16);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

const FIELD_COLORS = ['#69a84f', '#7cb75a', '#5c9a4a', '#93c25e', '#c9b458', '#86b04e', '#4f8f52', '#a8bf5f'];

export function drawValleyFloor(ctx, flight, projector) {
  const { width, height, horizon } = projector;
  const ground = ctx.createLinearGradient(0, horizon, 0, height);
  ground.addColorStop(0, '#8fbf6d'); ground.addColorStop(1, '#3f7a3c');
  ctx.fillStyle = ground;
  ctx.fillRect(-width * 0.3, horizon, width * 1.6, height - horizon + height * 0.3);

  // Patchwork fields: a world grid of plots, far plots painted first.
  const cell = 320, reach = 4200;
  const cells = [];
  const gx0 = Math.floor((flight.x - reach) / cell), gx1 = Math.floor((flight.x + reach) / cell);
  const gz0 = Math.floor((flight.z - reach) / cell), gz1 = Math.floor((flight.z + reach) / cell);
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const cx = gx * cell + cell / 2, cz = gz * cell + cell / 2;
      const mid = projector.project(cx, cz, 0);
      if (mid) cells.push({ gx, gz, forward: mid.forward });
    }
  }
  cells.sort((a, b) => b.forward - a.forward);
  for (const { gx, gz, forward } of cells) {
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) =>
      projector.project((gx + a) * cell, (gz + b) * cell, 0));
    if (corners.some((p) => !p)) continue;
    ctx.beginPath();
    corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = FIELD_COLORS[Math.floor(hash2(gx, gz) * FIELD_COLORS.length)];
    ctx.globalAlpha = forward > 2600 ? 0.55 : 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (forward < 1900) { ctx.strokeStyle = 'rgba(46,84,40,0.5)'; ctx.lineWidth = 1.4; ctx.stroke(); }
  }

  drawRiver(ctx, projector);
  drawRoad(ctx, projector);
  drawTreesAndFarms(ctx, flight, projector);
}

function drawRiver(ctx, projector) {
  ctx.lineCap = 'round';
  for (let z = -4200; z < 4200; z += 220) {
    const x1 = -1500 + Math.sin(z * 0.0009) * 520;
    const x2 = -1500 + Math.sin((z + 220) * 0.0009) * 520;
    const a = projector.project(x1, z, 0), b = projector.project(x2, z + 220, 0);
    if (!a || !b) continue;
    ctx.strokeStyle = '#4fa8d8';
    ctx.lineWidth = Math.max(1.5, 46 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(0.7, 9 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

function drawRoad(ctx, projector) {
  const points = [[2600, 1500], [900, 780], [180, 520], [120, -80], [420, -900], [1500, -1900]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = projector.project(points[i][0], points[i][1], 0);
    const b = projector.project(points[i + 1][0], points[i + 1][1], 0);
    if (!a || !b) continue;
    ctx.strokeStyle = '#8d8578'; ctx.lineWidth = Math.max(1.2, 15 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,190,0.8)'; ctx.lineWidth = Math.max(0.6, 1.6 * a.scale);
    ctx.setLineDash([8, 9]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawTreesAndFarms(ctx, flight, projector) {
  const items = [];
  const cell = 260, reach = 2600;
  for (let gx = Math.floor((flight.x - reach) / cell); gx <= Math.floor((flight.x + reach) / cell); gx++) {
    for (let gz = Math.floor((flight.z - reach) / cell); gz <= Math.floor((flight.z + reach) / cell); gz++) {
      if (hash2(gx * 3, gz * 5) < 0.42) continue;
      const x = gx * cell + hash2(gx, gz) * cell, z = gz * cell + hash2(gz, gx) * cell;
      if (Math.abs(x) < 130 && Math.abs(z) < 700) continue; // keep the strip clear
      const p = projector.project(x, z, 0);
      if (p && p.forward > 70 && p.forward < 2600) items.push({ p, gx, gz });
    }
  }
  items.sort((a, b) => b.p.forward - a.p.forward);
  for (const { p, gx, gz } of items) {
    const s = Math.min(46, 30 * p.scale);
    if (s < 2.2) continue;
    if (hash2(gx, gz * 9) > 0.86) {           // a farmhouse with a red roof
      ctx.fillStyle = '#e8dcc4'; ctx.fillRect(p.x - s * 0.7, p.y - s * 0.55, s * 1.4, s * 0.55);
      ctx.fillStyle = '#b0492f';
      ctx.beginPath(); ctx.moveTo(p.x - s * 0.85, p.y - s * 0.55); ctx.lineTo(p.x, p.y - s * 1.05);
      ctx.lineTo(p.x + s * 0.85, p.y - s * 0.55); ctx.closePath(); ctx.fill();
    } else {                                   // pine tree
      ctx.fillStyle = '#6b4a2c'; ctx.fillRect(p.x - s * 0.06, p.y - s * 0.3, s * 0.12, s * 0.3);
      ctx.fillStyle = hash2(gz, gx) > 0.5 ? '#2e6b3e' : '#3a7d46';
      for (let tier = 0; tier < 3; tier++) {
        const w = s * (0.62 - tier * 0.16), y = p.y - s * (0.24 + tier * 0.34);
        ctx.beginPath(); ctx.moveTo(p.x - w, y); ctx.lineTo(p.x, y - s * 0.52); ctx.lineTo(p.x + w, y);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

export function drawRunway(ctx, projector, time) {
  const halfW = 23, halfL = 450;
  const corners = [[-halfW, halfL], [halfW, halfL], [halfW, -halfL], [-halfW, -halfL]]
    .map(([x, z]) => projector.project(x, z, 0));
  if (corners.some((p) => !p)) return;
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  const asphalt = ctx.createLinearGradient(0, corners[2].y, 0, corners[0].y);
  asphalt.addColorStop(0, '#5a6068'); asphalt.addColorStop(1, '#33383f');
  ctx.fillStyle = asphalt; ctx.fill();
  ctx.strokeStyle = '#f4f6f8'; ctx.lineWidth = Math.max(1.4, 2.2 * corners[0].scale); ctx.stroke();

  const strip = (x1, z1, x2, z2, color, widthM) => {
    const a = projector.project(x1, z1, 0), b = projector.project(x2, z2, 0);
    if (!a || !b) return;
    ctx.strokeStyle = color; ctx.lineWidth = Math.min(15, Math.max(1, widthM * a.scale));
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  };
  for (let i = -3; i <= 3; i++) if (i) strip(i * 5.6, halfL - 12, i * 5.6, halfL - 74, '#ffffff', 2.4);
  for (let z = halfL - 130; z > -halfL + 40; z -= 92) strip(0, z, 0, z - 46, '#ffd94d', 1.7);
  for (const side of [-1, 1]) {
    for (let z = -halfL; z <= halfL; z += 90) {
      const p = projector.project(side * (halfW + 4), z, 0);
      if (!p) continue;
      ctx.fillStyle = Math.floor(time * 2 + z / 90) % 2 ? '#ffe9a3' : '#ffb84d';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.3, 2.6 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Approach light bars south of the threshold, guiding the eye in.
  for (let i = 1; i <= 5; i++) strip(-16, halfL + i * 62, 16, halfL + i * 62, 'rgba(255,233,163,0.9)', 1.5);

  const num = projector.project(0, halfL - 112, 0);
  if (num && num.scale > 0.25) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.min(64, 46 * num.scale)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('36', num.x, num.y);
  }
  drawAirfieldBuildings(ctx, projector);
}

function drawAirfieldBuildings(ctx, projector) {
  const hangar = projector.project(-150, 120, 0);
  if (hangar) {
    const s = Math.min(84, 46 * hangar.scale);
    ctx.fillStyle = '#7c8a96'; ctx.fillRect(hangar.x - s, hangar.y - s * 0.52, s * 2, s * 0.52);
    ctx.fillStyle = '#54626e';
    ctx.beginPath(); ctx.moveTo(hangar.x - s * 1.05, hangar.y - s * 0.52);
    ctx.quadraticCurveTo(hangar.x, hangar.y - s * 1.12, hangar.x + s * 1.05, hangar.y - s * 0.52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#39434c'; ctx.fillRect(hangar.x - s * 0.55, hangar.y - s * 0.44, s * 1.1, s * 0.44);
  }
  const tower = projector.project(150, -60, 0);
  if (tower) {
    const s = Math.min(72, 38 * tower.scale);
    ctx.fillStyle = '#d9dee2'; ctx.fillRect(tower.x - s * 0.16, tower.y - s * 1.25, s * 0.32, s * 1.25);
    ctx.fillStyle = '#274b63'; ctx.fillRect(tower.x - s * 0.34, tower.y - s * 1.55, s * 0.68, s * 0.34);
    ctx.fillStyle = '#ffd94d'; ctx.fillRect(tower.x - s * 0.34, tower.y - s * 1.62, s * 0.68, s * 0.07);
  }
}

export function drawRingGate(ctx, projector, ring, isActive, time) {
  const p = projector.project(ring.x, ring.z, ring.alt);
  if (!p) return;
  const radius = Math.max(9, 62 * p.scale) * (isActive ? 1 + Math.sin(time * 3.4) * 0.035 : 1);
  const ringColor = ring.passed ? 'rgba(120,220,150,0.55)' : isActive ? '#ffb52e' : 'rgba(255,205,110,0.75)';
  ctx.save();
  ctx.shadowColor = ringColor; ctx.shadowBlur = isActive ? 26 : 10;
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = Math.max(2.4, radius * 0.13);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, radius, radius * 0.94, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = Math.max(1.1, radius * 0.045);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, radius * 0.9, radius * 0.85, 0, 0, Math.PI * 2); ctx.stroke();
  // Beacon chevrons point the way through the active gate.
  if (isActive) {
    ctx.fillStyle = '#fff3cf';
    for (const side of [-1, 1]) {
      const bx = p.x + side * radius * 1.22;
      ctx.beginPath();
      ctx.moveTo(bx, p.y - radius * 0.2); ctx.lineTo(bx - side * radius * 0.2, p.y);
      ctx.lineTo(bx, p.y + radius * 0.2); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawDropTarget(ctx, projector, target, time) {
  const centre = projector.project(target.x, target.z, 0);
  if (!centre) return;
  for (const [r, color] of [[1, 'rgba(255,170,40,0.5)'], [0.62, 'rgba(255,200,80,0.65)'], [0.3, 'rgba(255,240,200,0.9)']]) {
    const edge = projector.project(target.x + target.radius * r, target.z, 0);
    if (!edge) continue;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, Math.abs(edge.x - centre.x),
      Math.abs(edge.x - centre.x) * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const pole = projector.project(target.x, target.z, 90 + Math.sin(time * 2.6) * 8);
  if (pole) {
    ctx.strokeStyle = 'rgba(255,220,150,0.85)'; ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 7]); ctx.beginPath(); ctx.moveTo(centre.x, centre.y); ctx.lineTo(pole.x, pole.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffb52e';
    ctx.beginPath(); ctx.moveTo(pole.x, pole.y); ctx.lineTo(pole.x + 30, pole.y + 9);
    ctx.lineTo(pole.x, pole.y + 18); ctx.closePath(); ctx.fill();
  }
}

export function drawCrate(ctx, projector, crate) {
  const p = projector.project(crate.x, crate.z, crate.alt);
  if (!p) return;
  const s = Math.max(5, 15 * p.scale);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(p.x - s, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
  ctx.lineTo(p.x + s, p.y - s * 1.5); ctx.stroke();
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(p.x - s * 0.42, p.y, s * 0.84, s * 0.7);
}
