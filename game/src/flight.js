// The flight model: an arcade prop plane. Throttle sets the speed the plane
// chases, the stick banks it into turns and pitches it up and down, and fuel
// turns every sortie into a decision about how hard to push.
import { PLANE, STEP } from './config.js';

const DEG = Math.PI / 180;

export function createPlane() {
  return {
    x: 0,
    y: PLANE.startAltitude,
    z: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    speed: 62,
    throttle: 0.72,
    fuel: PLANE.fuelStart,
    /** Smoothed stick inputs, so the plane feels weighty, not twitchy. */
    rollInput: 0,
    pitchInput: 0,
  };
}

/**
 * Advance the plane one fixed step. `stick` is { roll, pitch, throttle } with
 * roll/pitch in [-1, 1] and throttle a delta in [-1, 1] per second.
 * Returns nothing; the game reads the plane's new position.
 */
export function stepPlane(plane, stick, dt = STEP) {
  plane.rollInput += (stick.roll - plane.rollInput) * Math.min(1, dt * 5);
  plane.pitchInput += (stick.pitch - plane.pitchInput) * Math.min(1, dt * 5);

  plane.throttle = Math.max(0, Math.min(1, plane.throttle + stick.throttle * dt));
  const targetSpeed = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * PLANE.speedResponse * 2.2);

  // Banking turns the plane; the turn tightens with speed.
  const bank = plane.rollInput * PLANE.maxBank * DEG;
  plane.roll = bank;
  plane.heading += -bank * PLANE.turnPerBank * plane.speed * dt;

  // Pitch climbs and dives; a stalled wing drops the nose.
  let pitch = plane.pitchInput * PLANE.maxPitch * DEG;
  if (plane.speed < PLANE.stallSpeed) pitch -= (PLANE.stallSpeed - plane.speed) * 0.02;
  plane.pitch = pitch;

  const forward = Math.cos(pitch);
  plane.x += Math.sin(plane.heading) * plane.speed * forward * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * forward * dt;
  plane.y += Math.sin(pitch) * plane.speed * dt;

  // Fuel: pushing the throttle drinks it; out of fuel the engine quits.
  plane.fuel = Math.max(0, plane.fuel - (PLANE.fuelIdle + PLANE.fuelThrottle * plane.throttle) * dt);
  if (plane.fuel <= 0) {
    plane.throttle = 0;
    plane.speed = Math.max(22, plane.speed - 14 * dt);
  }

  if (plane.y < 0) plane.y = 0;
}
