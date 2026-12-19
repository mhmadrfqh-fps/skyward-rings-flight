// missions.js — the sortie: ring gates, a delivery drop, then a precision landing.
// Completing the circuit starts a harder one; score rewards clean, quick flying.

const RING_COURSES = [
  [ { x: 0, z: -120, alt: 318 }, { x: -520, z: -1150, alt: 380 }, { x: -1150, z: -700, alt: 300 },
    { x: -900, z: 250, alt: 430 }, { x: 150, z: 850, alt: 340 } ],
  [ { x: 650, z: -500, alt: 260 }, { x: 1250, z: -1250, alt: 460 }, { x: 350, z: -1900, alt: 320 },
    { x: -800, z: -1600, alt: 520 }, { x: -1400, z: -300, alt: 280 }, { x: -500, z: 900, alt: 400 } ],
];

export function createMissionState() {
  return {
    circuit: 1, phase: 'rings', ringIndex: 0,
    rings: RING_COURSES[0].map((r) => ({ ...r, passed: false })),
    dropTarget: { x: 980, z: 620, radius: 130 },
    crate: null, score: 0, combo: 0, message: '', messageUntil: 0,
    ringsFlown: 0, deliveries: 0, landings: 0,
  };
}

export function activeObjective(missions) {
  if (missions.phase === 'rings') return missions.rings[missions.ringIndex] ?? null;
  if (missions.phase === 'delivery') return missions.dropTarget;
  return { x: 0, z: 0, alt: 0 }; // the runway threshold
}

export function objectiveLabel(missions) {
  if (missions.phase === 'rings') {
    return `MISSION: fly through ring ${missions.ringIndex + 1} of ${missions.rings.length}`;
  }
  if (missions.phase === 'delivery') return 'MISSION: drop the crate (SPACE) into the amber target';
  return 'MISSION: land gently on runway 36';
}

function say(missions, text, now) { missions.message = text; missions.messageUntil = now + 3.2; }

// Returns event names for sound/score feedback; mutates mission + flight score state.
export function updateMissions(missions, flight, now, dropRequested) {
  const events = [];
  if (missions.phase === 'rings') {
    const ring = missions.rings[missions.ringIndex];
    if (ring) {
      const dist = Math.hypot(flight.x - ring.x, flight.z - ring.z, flight.alt - ring.alt);
      if (dist < 95) {
        ring.passed = true;
        missions.ringIndex += 1; missions.ringsFlown += 1; missions.combo += 1;
        const points = 150 + missions.combo * 25 + Math.round(flight.speed);
        missions.score += points;
        say(missions, `Ring clear! +${points}`, now);
        events.push('ring');
        if (missions.ringIndex >= missions.rings.length) {
          missions.phase = 'delivery'; missions.combo = 0;
          say(missions, 'All rings clear — delivery drop next!', now);
        }
      }
    }
  } else if (missions.phase === 'delivery') {
    if (dropRequested && !missions.crate) {
      missions.crate = { x: flight.x, z: flight.z, alt: flight.alt,
        vx: Math.sin(flight.heading) * flight.speed, vz: -Math.cos(flight.heading) * flight.speed, vy: 0 };
      events.push('crate-dropped');
    }
    if (missions.crate) {
      const crate = missions.crate;
      crate.vy -= 22 * 0.016; crate.alt += crate.vy * 0.016;
      crate.x += crate.vx * 0.016; crate.z += crate.vz * 0.016;
      crate.vx *= 0.985; crate.vz *= 0.985;   // parachute drag
      if (crate.alt <= 0) {
        const off = Math.hypot(crate.x - missions.dropTarget.x, crate.z - missions.dropTarget.z);
        const points = off < missions.dropTarget.radius
          ? Math.max(120, 500 - Math.round(off * 2)) : 40;
        missions.score += points; missions.deliveries += 1;
        say(missions, off < missions.dropTarget.radius
          ? `Delivery on target! +${points}` : `Crate down ${Math.round(off)} m off — +${points}`, now);
        missions.crate = null; missions.phase = 'landing';
        events.push('delivery');
      }
    }
  } else if (missions.phase === 'landing' && flight.landed && flight.speed < 4) {
    const centreBonus = Math.max(0, 220 - Math.round(Math.abs(flight.x) * 6));
    missions.score += 300 + centreBonus; missions.landings += 1;
    say(missions, `Touchdown! +${300 + centreBonus} — refuelled for circuit ${missions.circuit + 1}`, now);
    events.push('landing-complete');
    missions.circuit += 1; missions.phase = 'rings'; missions.ringIndex = 0; missions.combo = 0;
    const course = RING_COURSES[(missions.circuit - 1) % RING_COURSES.length];
    missions.rings = course.map((r) => ({ ...r, passed: false }));
  }
  return events;
}
