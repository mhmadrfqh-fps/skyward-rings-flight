// aircraft.js — the player's little high-wing monoplane, painted from behind-above
// in the chase view: striped wings, glass canopy, spinning prop blur, nav lights.

export function drawAircraftShadow(ctx, projector, flight) {
  const p = projector.project(flight.x, flight.z, 0);
  if (!p) return;
  const size = Math.max(8, 120 * p.scale) * Math.max(0.25, 1 - flight.alt / 1400);
  ctx.fillStyle = `rgba(20,40,25,${Math.max(0.05, 0.34 - flight.alt / 2600)})`;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, size, size * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(p.x - size * 0.1, p.y - size * 0.3, size * 0.2, size * 0.6);
}

export function drawAircraft(ctx, flight, width, height, time) {
  const cx = width / 2;
  const cy = height * 0.69 - flight.pitch * height * 0.16;
  const s = height / 720;                       // design scale
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.roll * 0.82);
  ctx.scale(s * 0.84, s * 0.72);                // foreshortened chase view

  // Propeller blur disc ahead of the cowling, flickering with throttle.
  const propR = 86 + flight.throttle * 14;
  ctx.fillStyle = 'rgba(240,246,250,0.16)';
  ctx.beginPath(); ctx.ellipse(0, -118, propR, propR * 0.96, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(70,80,90,0.4)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -118, propR, propR * 0.96, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,68,78,0.55)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  const bladeAngle = time * (14 + flight.throttle * 46);
  for (const off of [0, Math.PI]) {
    ctx.beginPath(); ctx.moveTo(0, -118);
    ctx.lineTo(Math.cos(bladeAngle + off) * propR * 0.94, -118 + Math.sin(bladeAngle + off) * propR * 0.9);
    ctx.stroke();
  }

  // Main wing: long, slightly dihedral, cream with teal tips and stripe.
  const wing = (side) => {
    const grad = ctx.createLinearGradient(0, 0, side * 300, 0);
    grad.addColorStop(0, '#f3ead6'); grad.addColorStop(0.72, '#eadfc6'); grad.addColorStop(1, '#1d7a8c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -46);
    ctx.lineTo(side * 302, -66);
    ctx.quadraticCurveTo(side * 322, -64, side * 318, -44);
    ctx.lineTo(side * 300, -8);
    ctx.lineTo(side * 30, 16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,80,60,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#e4572e';                  // accent stripe near each tip
    ctx.beginPath();
    ctx.moveTo(side * 238, -60); ctx.lineTo(side * 262, -62);
    ctx.lineTo(side * 258, -14); ctx.lineTo(side * 236, -12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,80,60,0.35)';    // aileron hinge line
    ctx.beginPath(); ctx.moveTo(side * 120, -4); ctx.lineTo(side * 296, -22); ctx.stroke();
    // Wing struts down to the fuselage.
    ctx.strokeStyle = '#cbbd9c'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(side * 150, -18); ctx.lineTo(side * 30, 52); ctx.stroke();
  };
  wing(-1); wing(1);

  // Tailplane and fin, behind and below the wing in this view.
  ctx.fillStyle = '#eadfc6';
  ctx.beginPath();
  ctx.moveTo(-108, 118); ctx.lineTo(108, 118); ctx.lineTo(92, 142); ctx.lineTo(-92, 142);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,80,60,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.moveTo(-9, 66); ctx.lineTo(0, 6); ctx.lineTo(11, 66); ctx.lineTo(11, 132);
  ctx.lineTo(-9, 132); ctx.closePath(); ctx.fill();

  // Fuselage: tapered body from cowling (far) to tail (near), teal cheatline.
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, '#d9cdb2'); body.addColorStop(0.5, '#f7f0dd'); body.addColorStop(1, '#cdbfa4');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, -128);
  ctx.quadraticCurveTo(-54, -70, -50, -6);
  ctx.quadraticCurveTo(-44, 66, -20, 128);
  ctx.lineTo(20, 128);
  ctx.quadraticCurveTo(44, 66, 50, -6);
  ctx.quadraticCurveTo(54, -70, 30, -128);
  ctx.quadraticCurveTo(0, -142, -30, -128);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,80,60,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#1d7a8c';
  ctx.beginPath();
  ctx.moveTo(-50, 6); ctx.quadraticCurveTo(0, 22, 50, 6);
  ctx.lineTo(47, 26); ctx.quadraticCurveTo(0, 42, -47, 26);
  ctx.closePath(); ctx.fill();

  // Cowling and spinner.
  ctx.fillStyle = '#175f6e';
  ctx.beginPath(); ctx.ellipse(0, -122, 31, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.ellipse(0, -128, 11, 13, 0, 0, Math.PI * 2); ctx.fill();

  // Glass canopy with a sky reflection and the pilot's helmet inside.
  const glass = ctx.createLinearGradient(0, -104, 0, -18);
  glass.addColorStop(0, '#bfe6f5'); glass.addColorStop(0.55, '#5d9ec4'); glass.addColorStop(1, '#2c5f80');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-27, -18);
  ctx.quadraticCurveTo(-30, -88, 0, -102);
  ctx.quadraticCurveTo(30, -88, 27, -18);
  ctx.quadraticCurveTo(0, -6, -27, -18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,50,66,0.65)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#f2c14e';                    // helmet
  ctx.beginPath(); ctx.arc(0, -52, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#274b63'; ctx.fillRect(-13, -58, 26, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';     // canopy glint
  ctx.beginPath(); ctx.ellipse(-12, -78, 6, 17, 0.35, 0, Math.PI * 2); ctx.fill();

  // Fixed landing gear with spats, and a wisp of exhaust at high throttle.
  ctx.strokeStyle = '#8a7d63'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 34, 44); ctx.lineTo(side * 62, 96); ctx.stroke();
    ctx.fillStyle = '#1d7a8c';
    ctx.beginPath(); ctx.ellipse(side * 64, 104, 13, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2f36';
    ctx.beginPath(); ctx.ellipse(side * 64, 118, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (flight.throttle > 0.55) {
    ctx.fillStyle = 'rgba(230,235,238,0.35)';
    for (let i = 0; i < 4; i++) {
      const puff = (time * 2.2 + i * 0.27) % 1;
      ctx.beginPath();
      ctx.arc(38 + puff * 26, -84 + puff * 92, 5 + puff * 13, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Navigation lights: red left, green right, strobing white tail.
  const blink = Math.floor(time * 1.6) % 2 === 0;
  const lamp = (x, y, color, r = 7) => {
    ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 16;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  };
  lamp(-314, -42, '#ff4040'); lamp(314, -42, '#35e065');
  if (blink) lamp(0, 140, '#ffffff', 5.5);

  ctx.restore();
}
