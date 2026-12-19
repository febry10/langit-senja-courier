// The screenshot scenes behind ?shot=start|play|approach|end. Each one flies
// the real mission forward from a fresh world with a simple autopilot that
// steers for the next ring, so every frame is what a real flight looks like
// and the same seed always gives the same frame.
import { PLANE, STEP } from './config.js';
import { nextRing } from './world.js';
import { resetGame, stepGame, SCREEN_DONE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './game.js';

const PLAY_SECONDS = 24;
const SAMPLE = STEP;

/** Steer for the next ring (or the runway when the route is done). A PD
 * controller on bank and pitch: the bank it wants grows with the heading
 * error, and the stick eases off as the bank already held grows, so the
 * plane settles onto the line instead of weaving across it. */
export function autopilot(game) {
  const plane = game.plane;
  const ring = nextRing(game.world);
  const runway = game.world.runway;
  let tx;
  let ty;
  let tz;
  let wantThrottle = 0.62;
  if (ring) {
    tx = ring.x;
    ty = ring.y;
    tz = ring.z;
  } else if (plane.z < runway.z - 250) {
    // Downwind: line up on the centreline, high over the home island.
    tx = runway.x;
    ty = 55;
    tz = runway.z - 250;
    wantThrottle = 0.5;
  } else if (plane.z > runway.z + 220) {
    // Overshot: climb out and go around for another approach.
    tx = runway.x;
    ty = 70;
    tz = runway.z - 700;
    wantThrottle = 0.6;
  } else {
    // Final: descend along the strip. The target stays ahead of the plane
    // and below the ground, so the glide slope holds all the way down and
    // the plane never chases a point it has already passed.
    tx = runway.x;
    ty = -20;
    tz = plane.z + 300;
    wantThrottle = 0.35;
  }
  const dx = tx - plane.x;
  const dz = tz - plane.z;
  const dy = ty - plane.y;
  // Aim with a floored lookahead while the target is ahead: as the ring gets
  // close the bearing to it stops swinging, so the plane settles onto the
  // line instead of weaving. A target behind keeps its real (negative)
  // bearing, so the plane turns around for it instead of flying on.
  const dzAim = dz > 0 ? Math.max(120, dz) : dz;
  const desiredHeading = Math.atan2(dx, dzAim);
  let headingError = desiredHeading - plane.heading;
  while (headingError > Math.PI) headingError -= Math.PI * 2;
  while (headingError < -Math.PI) headingError += Math.PI * 2;
  // Slow down for a hard turn, so the turn radius stays inside the route.
  if (Math.abs(headingError) > 0.5) wantThrottle = Math.min(wantThrottle, 0.45);
  // Feedforward plus damping: the stick asks for the bank angle it wants,
  // and eases off as the bank already held grows, so the plane banks to the
  // angle it wants instead of a fraction of it.
  const maxBank = PLANE.maxBank * Math.PI / 180;
  const desiredBank = Math.max(-0.75, Math.min(0.75, -headingError * 2.0));
  const roll = Math.max(-1, Math.min(1, desiredBank / maxBank + (desiredBank - plane.roll) * 2));
  // Pitch for the ring's height on a fixed 200 m lookahead, so climbs and
  // descents hold their slope instead of shallowing out as the target nears.
  const maxPitch = PLANE.maxPitch * Math.PI / 180;
  const desiredPitch = Math.max(-0.32, Math.min(0.32, Math.atan2(dy, 200)));
  const pitch = Math.max(-1, Math.min(1, desiredPitch / maxPitch + (desiredPitch - plane.pitch) * 2));
  const throttle = Math.max(-1, Math.min(1, (wantThrottle - plane.throttle) * 4));
  return { roll, pitch, throttle };
}

/**
 * Set `game` to the named scene and return the screen to draw over it.
 * start: the title over a live attract flight. play: mid-route, a ring ahead.
 * approach: the final leg, descending for the runway. end: wheels down,
 * mission complete.
 */
export function stageShot(name, game) {
  resetGame(game);
  if (name !== 'play' && name !== 'approach' && name !== 'end') {
    // Title: line the plane up on the first ring and fly a short, level
    // attract leg, so the cover shows the route ahead, not a hard turn.
    const first = game.world.rings[0];
    game.plane.heading = Math.atan2(first.x, first.z);
    game.screen = SCREEN_PLAY;
    for (let i = 0; i < 3 / SAMPLE; i += 1) {
      stepGame(game, autopilot(game), SAMPLE);
      if (game.screen !== SCREEN_PLAY) break;
    }
    game.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  game.screen = SCREEN_PLAY;
  const limit = name === 'play' ? PLAY_SECONDS : 1500;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    if (game.screen !== SCREEN_PLAY) break;
    stepGame(game, autopilot(game), SAMPLE);
    if (name === 'play') {
      // Frame the shot with the next ring a good way ahead: close enough to
      // read, far enough that it does not fill the frame.
      const ring = nextRing(game.world);
      if (ring && game.time > 10) {
        const ahead = ring.z - game.plane.z;
        if (ahead > 120 && ahead < 200) break;
      }
    }
    if (name === 'approach') {
      // Stop on final, lined up and descending, the runway strip ahead.
      if (!nextRing(game.world) && game.plane.z > game.world.runway.z - 250 && game.plane.y < 100) break;
    }
  }
  if (name === 'end') {
    // Keep flying until the wheels touch or the attempt ends.
    for (let i = 0; i < 600 / SAMPLE && game.screen === SCREEN_PLAY; i += 1) {
      stepGame(game, autopilot(game), SAMPLE);
    }
  }
  if (game.screen === SCREEN_OVER) return { screen: SCREEN_OVER };
  if (game.screen === SCREEN_DONE) return { screen: SCREEN_DONE };
  return { screen: SCREEN_PLAY };
}
