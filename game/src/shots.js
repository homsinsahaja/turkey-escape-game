// The screenshot scenes behind ?shot=title|play|dodge|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (jump the oven and the low knife, stay down under
// the high knife, chase the corn), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { STEP, TURKEY } from './config.js';
import {
  EVENT_ESCAPED, EVENT_OVER, KIND_CORN, KIND_KNIFE_HIGH, KIND_KNIFE_LOW, KIND_OVEN,
} from './world.js';
import {
  SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 20;
const DODGE_LIMIT_SECONDS = 45;
const END_LIMIT_SECONDS = 600;

/** The nearest active hazard in front of the turkey, or null. */
function nearestHazard(state) {
  let best = null;
  for (const e of state.entities) {
    if (!e.active || e.kind === KIND_CORN) continue;
    if (e.x + e.width < TURKEY.x) continue;
    if (best === null || e.x < best.x) best = e;
  }
  return best;
}

/** The nearest corn ahead, or null. */
function nearestCorn(state) {
  let best = null;
  for (const e of state.entities) {
    if (!e.active || e.kind !== KIND_CORN) continue;
    if (e.x < TURKEY.x) continue;
    if (best === null || e.x < best.x) best = e;
  }
  return best;
}

/**
 * One autopilot decision for this step. It reads every threat ahead, not
 * just the nearest: a high knife right on top of the turkey forbids jumping
 * (it flies at head height), a ground hazard in jump range means jump now,
 * and a wing flap keeps the turkey up over a hazard it is still clearing.
 * Returns { jump, duck }.
 */
function autopilot(state) {
  const player = state.player;
  const speed = state.speed;
  const front = TURKEY.x + TURKEY.width;
  let groundThreat = null; // nearest oven or low knife ahead
  let highThreat = null; // nearest high knife ahead
  for (const e of state.entities) {
    if (!e.active || e.kind === KIND_CORN) continue;
    // Past only once its whole body is behind the turkey: a wide knife can
    // still overlap the turkey while its left edge is already behind.
    if (e.x + e.width < TURKEY.x) continue;
    if (e.kind === KIND_KNIFE_HIGH) {
      if (!highThreat || e.x < highThreat.x) highThreat = e;
    } else if (!groundThreat || e.x < groundThreat.x) {
      groundThreat = e;
    }
  }
  // A high knife about to pass overhead: stay down, never jump into it.
  if (highThreat && highThreat.x - front < 130) {
    return { jump: false, duck: true };
  }
  if (groundThreat) {
    const gap = groundThreat.x - front;
    // Knives fly at the world speed plus their own, so they close faster
    // than an oven does; the jump trigger uses the closing speed, timed so
    // the jump's airborne window is centred on the hazard passing under:
    // jump when it arrives in about a fifth of a second, not sooner.
    const closing = speed + (groundThreat.speed || 0);
    if (player.grounded && gap < closing * 0.2 && gap > -30) {
      return { jump: true, duck: false };
    }
    // Airborne, the autopilot never flaps: a mid-air flap stretches the
    // flight and strands the turkey past the moment it could land and jump
    // again, which is how a safe hop turns into landing on the next oven.
    // The flap stays in the game as a player's own save move.
    return { jump: false, duck: false };
  }
  // No threat: hop for a high corn arc.
  const corn = nearestCorn(state);
  if (corn && player.grounded && corn.x - front < speed * 0.42 && corn.y < 600 - 120) {
    return { jump: true, duck: false };
  }
  if (highThreat && highThreat.x - front < 320) {
    return { jump: false, duck: true };
  }
  return { jump: false, duck: false };
}

/** The dozy autopilot for the end scene: never jumps, never ducks. */
function dozyAutopilot() {
  return { jump: false, duck: false };
}

// Exported for headless play-testing (node can import this module: it has no browser use).
export { autopilot, dozyAutopilot };

/** Place an entity straight into the world's pool (used only to stage a shot). */
function placeEntity(state, kind, x, y, width, height) {
  for (const e of state.entities) {
    if (e.active) continue;
    e.active = true;
    e.kind = kind;
    e.x = x;
    e.y = y;
    e.width = width;
    e.height = height;
    e.speed = 0;
    e.bob = 0;
    return e;
  }
  return null;
}

/**
 * Set `world` to the named scene (title, play, dodge or end; any other name
 * is title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name !== 'play' && name !== 'dodge' && name !== 'end') {
    world.reset();
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { jump: false, duck: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'dodge') {
    world.reset();
    // Run the real game with the autopilot until the frame shows a dodge:
    // the turkey mid-jump over an oven or a low knife, with a knife in the air.
    for (let i = 0; i < DODGE_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(state), false);
      if (events & (EVENT_OVER | EVENT_ESCAPED)) break;
      const player = state.player;
      const hazard = nearestHazard(state);
      const knifeInAir = state.entities.some(
        (e) => e.active && (e.kind === KIND_KNIFE_LOW || e.kind === KIND_KNIFE_HIGH) && e.x > TURKEY.x,
      );
      if (
        !player.grounded && hazard && (hazard.kind === KIND_OVEN || hazard.kind === KIND_KNIFE_LOW)
        && hazard.x - TURKEY.x > 60 && hazard.x - TURKEY.x < 330 && knifeInAir
      ) {
        return { screen: SCREEN_PLAY, best: state.score };
      }
    }
    // Fallback: stage the dodge by hand from the world's own pieces, then
    // freeze it — the same entities the game spawns, in a jump over the oven.
    world.reset();
    for (let i = 0; i < 6 / STEP; i += 1) world.step(STEP, autopilot(state), false);
    placeEntity(state, KIND_OVEN, 520, 600 - 66, 56, 66);
    placeEntity(state, KIND_KNIFE_LOW, 880, 600 - 34, 74, 18);
    placeEntity(state, KIND_KNIFE_HIGH, 700, 600 - 118, 74, 18);
    placeEntity(state, KIND_CORN, 640, 600 - 170, 26, 26);
    state.player.y = 600 - 56 - 120;
    state.player.vy = -220;
    state.player.grounded = false;
    return { screen: SCREEN_PLAY, best: state.score };
  }

  if (name === 'end') {
    world.reset();
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, dozyAutopilot(), false);
      if (events & EVENT_OVER) break;
      if (events & EVENT_ESCAPED) break;
    }
    const screen = state.escaped ? SCREEN_ESCAPED : SCREEN_CAUGHT;
    return { screen, best: state.score };
  }

  // play: a real run, steered well, twenty seconds in. If the pilot is
  // caught before then, say so honestly instead of faking a play frame.
  world.reset();
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(state), false);
    if (events & EVENT_OVER) return { screen: SCREEN_CAUGHT, best: state.score };
    if (events & EVENT_ESCAPED) return { screen: SCREEN_ESCAPED, best: state.score };
  }
  return { screen: SCREEN_PLAY, best: state.score };
}
