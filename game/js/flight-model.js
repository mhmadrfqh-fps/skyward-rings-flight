// flight-model.js — the aeroplane's physics: throttle, lift, turns, fuel, damage.
// World units are metres; heading is radians, 0 = north (-z), growing clockwise.

export const RUNWAY = { x: 0, z: 0, length: 900, width: 46, heading: 0 };

export function createFlightState() {
  return {
    x: 0, z: 1150, alt: 330,           // start south of the field, lined up on final
    heading: 0, pitch: 0.02, roll: 0,  // radians; pitch up positive, roll right positive
    speed: 62, throttle: 0.62,         // m/s and 0..1
    fuel: 100, hull: 100, verticalSpeed: 0,
    airborne: true, crashed: false, landed: false, stall: false,
    distanceFlown: 0, flightTime: 0,
  };
}

export function headingDegrees(flight) {
  const deg = Math.round((flight.heading * 180 / Math.PI) % 360);
  return (deg + 360) % 360;
}

export function speedKnots(flight) { return Math.round(flight.speed * 1.944); }
export function altitudeFeet(flight) { return Math.round(flight.alt * 3.281); }

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// One physics step. `controls` carries -1..1 pitch/roll wishes and throttle nudges.
export function updateFlight(flight, controls, dt, events) {
  if (flight.crashed) return;
  flight.flightTime += dt;

  // Throttle spools toward the lever; an empty tank means a dead engine.
  flight.throttle = clamp(flight.throttle + controls.throttleDelta * dt, 0, 1);
  const enginePower = flight.fuel > 0 ? flight.throttle : 0;
  flight.fuel = Math.max(0, flight.fuel - enginePower * dt * 0.55);

  // Pitch and roll answer the stick, then settle back toward level flight.
  const authority = clamp(flight.speed / 55, 0.35, 1.15);
  flight.pitch = clamp(flight.pitch + controls.pitch * 0.85 * authority * dt, -0.52, 0.46);
  flight.roll = clamp(flight.roll + controls.roll * 1.7 * authority * dt, -1.05, 1.05);
  if (!controls.pitch) flight.pitch -= flight.pitch * 0.55 * dt;
  if (!controls.roll) flight.roll -= flight.roll * 1.5 * dt;

  // Banked wings turn the nose; steep banks bleed speed and lift.
  flight.heading += Math.sin(flight.roll) * 0.42 * authority * dt;

  // Energy: thrust fights drag, climbing trades speed for height and back.
  const thrust = enginePower * 34;
  const drag = 0.0042 * flight.speed * flight.speed + Math.abs(flight.roll) * 3.2;
  flight.speed = clamp(flight.speed + (thrust - drag - Math.sin(flight.pitch) * 26) * dt, 0, 118);

  // Lift needs airspeed: below the stall the nose drops and the plane sinks.
  flight.stall = flight.speed < 34 && flight.alt > 2;
  const liftSink = flight.stall ? -9 : 0;
  flight.verticalSpeed = Math.sin(flight.pitch) * flight.speed + liftSink
    - Math.max(0, Math.abs(flight.roll) - 0.55) * 7;
  flight.alt += flight.verticalSpeed * dt;

  flight.x += Math.sin(flight.heading) * flight.speed * dt;
  flight.z -= Math.cos(flight.heading) * flight.speed * dt;
  flight.distanceFlown += flight.speed * dt;

  // Keep the sortie in the valley: a gentle headwind pushes wanderers home.
  const range = Math.hypot(flight.x, flight.z);
  if (range > 5200) {
    flight.heading += Math.sin(Math.atan2(-flight.x, flight.z) - flight.heading) * 0.25 * dt;
    events.push('turn-back');
  }

  if (flight.alt <= 0) touchDown(flight, events);
}

// Ground contact: on the runway, slow and level is a landing; anything else hurts.
function touchDown(flight, events) {
  flight.alt = 0;
  const onRunway = Math.abs(flight.x - RUNWAY.x) < RUNWAY.width / 2
    && Math.abs(flight.z - RUNWAY.z) < RUNWAY.length / 2;
  const gentle = flight.verticalSpeed > -6.5 && Math.abs(flight.roll) < 0.3;
  if (flight.landed && flight.throttle > 0.68 && flight.speed > 36 && flight.pitch > 0.02) {
    flight.landed = false; flight.alt = 3;      // rotate and climb away again
    events.push('takeoff');
    return;
  }
  if (onRunway && gentle && flight.speed < 72) {
    flight.landed = true;
    flight.speed = Math.max(0, flight.speed - 26 * 0.016);
    flight.pitch *= 0.9; flight.roll *= 0.9;
    if (flight.speed < 3) events.push('stopped-on-runway');
    else events.push('rolling-on-runway');
    return;
  }
  const impact = Math.abs(flight.verticalSpeed) + flight.speed * 0.35 + Math.abs(flight.roll) * 30;
  flight.hull = Math.max(0, flight.hull - impact);
  flight.speed *= 0.35;
  flight.verticalSpeed = 0;
  if (flight.hull <= 0 || impact > 62) {
    flight.crashed = true;
    events.push('crashed');
  } else {
    flight.alt = 6;               // a hard bounce: hurt, but still flying
    flight.pitch = 0.12;
    events.push('hard-bounce');
  }
}

export function repairAndRefuel(flight) {
  flight.fuel = 100; flight.hull = Math.min(100, flight.hull + 45);
  flight.landed = false;
}
