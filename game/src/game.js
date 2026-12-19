// The mission state machine: title, flying, paused, crashed, landed. It owns the
// score, the timer, the fuel and the ring checks; the renderer only paints it.
import { MISSION, PLANE, SCORE, STEP } from './config.js';
import { createPlane, stepPlane } from './flight.js';
import { createWorld, nextRing, resetWorld } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_DONE = 'done';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_DELIVERY = 2;
export const EVENT_NEAR_MISS = 4;
export const EVENT_CRASH = 8;
export const EVENT_LANDED = 16;

export function createGame(random) {
  const world = createWorld(random);
  const game = {
    world,
    plane: createPlane(),
    screen: SCREEN_TITLE,
    score: 0,
    best: 0,
    time: 0,
    ringsPassed: 0,
    deliveries: 0,
    nearMisses: 0,
    crashReason: '',
    /** Short-lived centre-screen announcements, { text, until } in game time. */
    banner: null,
    /** Floating score popups, each { text, x, y, until }. */
    popups: [],
    /** Engine trail sparkle, cosmetic. */
    trail: [],
    /** Time since the attempt started, for animations. */
    clock: 0,
  };
  return game;
}

export function resetGame(game) {
  game.plane = createPlane();
  resetWorld(game.world);
  game.score = 0;
  game.time = 0;
  game.ringsPassed = 0;
  game.deliveries = 0;
  game.nearMisses = 0;
  game.crashReason = '';
  game.banner = null;
  game.popups = [];
  game.trail = [];
  game.screen = SCREEN_PLAY;
}

function showBanner(game, text, seconds = 2.2) {
  game.banner = { text, until: game.clock + seconds };
}

function addPopup(game, text, seconds = 1.6) {
  game.popups.push({ text, until: game.clock + seconds });
}

/** Distance from the plane to an island's centre, in the horizontal plane.
 * The runway strip is clear ground: touching down on it never counts as a
 * hill strike. */
function islandHit(game, island) {
  const dx = game.plane.x - island.x;
  const dz = game.plane.z - island.z;
  const d = Math.hypot(dx, dz);
  if (d >= island.radius * 0.92 || game.plane.y >= island.height + 2) return false;
  const runway = game.world.runway;
  const overStrip = Math.abs(game.plane.x - runway.x) < runway.width * 0.9
    && game.plane.z > runway.z - runway.length / 2
    && game.plane.z < runway.z + runway.length / 2;
  return !overStrip;
}

/**
 * One fixed step of the mission. `stick` is the pilot's input for this step.
 * Returns an event bitmask (EVENT_RING, EVENT_CRASH, ...).
 */
export function stepGame(game, stick, dt = STEP) {
  game.clock += dt;
  if (game.screen !== SCREEN_PLAY) return EVENT_NONE;
  game.time += dt;

  const plane = game.plane;
  const prevZ = plane.z;
  stepPlane(plane, stick, dt);

  // A gentle trail of sunlit exhaust behind the prop.
  if (game.trail.length < 40 && Math.random() < 0.5) {
    game.trail.push({ x: plane.x, y: plane.y - 1, z: plane.z - 8, life: 0.9 });
  }
  for (const puff of game.trail) puff.life -= dt;
  game.trail = game.trail.filter((puff) => puff.life > 0);

  let events = EVENT_NONE;

  // Ring checks: the plane crossed the ring's plane this step.
  const ring = nextRing(game.world);
  if (ring && prevZ < ring.z && plane.z >= ring.z) {
    const dx = plane.x - ring.x;
    const dy = plane.y - ring.y;
    const miss = Math.hypot(dx, dy);
    if (miss <= ring.radius) {
      ring.passed = true;
      game.ringsPassed += 1;
      if (ring.delivery) {
        game.deliveries += 1;
        game.score += SCORE.deliveryRing;
        showBanner(game, `PARCEL DELIVERED — ${ring.name.toUpperCase()}  +${SCORE.deliveryRing}`);
        addPopup(game, `+${SCORE.deliveryRing}`);
        events |= EVENT_DELIVERY;
      } else {
        game.score += SCORE.ring;
        addPopup(game, `RING +${SCORE.ring}`);
        events |= EVENT_RING;
      }
      if (game.ringsPassed === game.world.totalRings) {
        showBanner(game, 'ALL PARCELS DELIVERED — LAND ON THE RUNWAY!', 3.5);
      }
    } else if (miss <= ring.radius * 1.9) {
      game.nearMisses += 1;
      game.score += SCORE.nearMiss;
      addPopup(game, `NEAR MISS +${SCORE.nearMiss}`);
      events |= EVENT_NEAR_MISS;
    }
  }
  // A ring flown past without threading it is lost: the route never turns
  // back, it moves on to the next ring.
  if (ring && !ring.passed && plane.z > ring.z + 130) {
    ring.passed = true;
    ring.missed = true;
    game.missedRings = (game.missedRings ?? 0) + 1;
    addPopup(game, 'RING MISSED');
  }

  // Landing: slow, low and lined up over the runway strip.
  const runway = game.world.runway;
  const overRunway = Math.abs(plane.x - runway.x) < runway.width * 0.9
    && plane.z > runway.z - runway.length / 2
    && plane.z < runway.z + runway.length / 2;
  if (game.ringsPassed >= game.world.totalRings && overRunway && plane.y <= 6 && plane.speed < 65) {
    const timeBonus = Math.max(0, Math.round((MISSION.timeLimit - game.time) * SCORE.timeBonusPerSecond));
    game.score += SCORE.landing + timeBonus;
    game.screen = SCREEN_DONE;
    showBanner(game, `MISSION COMPLETE  +${SCORE.landing}  TIME BONUS +${timeBonus}`, 6);
    return events | EVENT_LANDED;
  }

  // Crashes: the sea, an island hill, or the clock.
  if (plane.y <= 2.5) {
    if (overRunway && plane.speed < 65 && game.ringsPassed >= game.world.totalRings) {
      // Touching down a touch early on the strip still counts as a landing.
      const timeBonus = Math.max(0, Math.round((MISSION.timeLimit - game.time) * SCORE.timeBonusPerSecond));
      game.score += SCORE.landing + timeBonus;
      game.screen = SCREEN_DONE;
      return events | EVENT_LANDED;
    }
    game.crashReason = plane.fuel <= 0 ? 'Out of fuel — ditched in the sea' : 'Ditched in the sea';
    game.screen = SCREEN_OVER;
    return events | EVENT_CRASH;
  }
  for (const island of game.world.islands) {
    if (islandHit(game, island)) {
      game.crashReason = `Clipped ${island.name} — watch the hills`;
      game.screen = SCREEN_OVER;
      return events | EVENT_CRASH;
    }
  }
  if (game.time > MISSION.timeLimit) {
    game.crashReason = 'Out of time — the parcels are late';
    game.screen = SCREEN_OVER;
    return events | EVENT_CRASH;
  }
  return events;
}

/** Heading in degrees, 0 = north along the route, for the HUD compass. */
export function headingDegrees(plane) {
  const deg = (-plane.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

/** Speed in km/h for the HUD. */
export function speedKmh(plane) {
  return Math.round(plane.speed * 3.6);
}
