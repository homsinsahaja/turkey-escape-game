// The game's rules and state, with no drawing and no browser in it: the
// turkey, the farmer chasing from behind, the oven and knife hazards, the
// corn, the scrolling farm, the distance to the forest gate. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react (and play sounds) without the world knowing about screens or sound.
import {
  FARMER, GOAL_METERS, GROUND_Y, LIVES, PHYSICS, PX_PER_METER,
  SCORE, SPAWN, SPEED, STAGES, TURKEY, VIEW,
} from './config.js';

export const KIND_OVEN = 'oven';
export const KIND_KNIFE_LOW = 'knifeLow';
export const KIND_KNIFE_HIGH = 'knifeHigh';
export const KIND_CORN = 'corn';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4; // caught: lives out, or the farmer closed the gap
export const EVENT_ESCAPED = 8;
export const EVENT_JUMP = 16;
export const EVENT_FLAP = 32;

const POOL_SIZE = 48;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** The turkey's hitbox, a little smaller than its drawing. */
function turkeyBox(player) {
  const h = player.ducking ? TURKEY.duckHeight : TURKEY.height;
  return {
    x: TURKEY.x + TURKEY.hitShrinkX,
    y: player.y + TURKEY.hitShrinkY,
    width: TURKEY.width - TURKEY.hitShrinkX * 2,
    height: h - TURKEY.hitShrinkY,
  };
}

export function createWorld(random) {
  const player = {
    y: GROUND_Y - TURKEY.height, vy: 0, grounded: true, ducking: false,
    flaps: 0, invulnerable: 0, runCycle: 0,
  };
  const entities = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    entities.push({ active: false, kind: KIND_CORN, x: 0, y: 0, width: 0, height: 0, speed: 0, bob: 0 });
  }
  const state = {
    player, entities,
    time: 0, distancePx: 0, speed: SPEED.start,
    score: 0, corn: 0, lives: LIVES, gap: FARMER.startGap,
    lastHitAt: -99, spawnTimer: SPAWN.firstDelay, over: false, escaped: false,
    stageIndex: 0, scroll: 0, shake: 0,
  };

  function reset() {
    player.y = GROUND_Y - TURKEY.height;
    player.vy = 0;
    player.grounded = true;
    player.ducking = false;
    player.flaps = 0;
    player.invulnerable = 0;
    player.runCycle = 0;
    for (const e of entities) e.active = false;
    state.time = 0;
    state.distancePx = 0;
    state.speed = SPEED.start;
    state.score = 0;
    state.corn = 0;
    state.lives = LIVES;
    state.gap = FARMER.startGap;
    state.lastHitAt = -99;
    state.spawnTimer = SPAWN.firstDelay;
    state.over = false;
    state.escaped = false;
    state.stageIndex = 0;
    state.scroll = 0;
    state.shake = 0;
  }

  function freeEntity() {
    for (let i = 0; i < entities.length; i += 1) if (!entities[i].active) return entities[i];
    return null;
  }

  function spawn(kind, x, y, width, height, speed) {
    const e = freeEntity();
    if (!e) return null;
    e.active = true;
    e.kind = kind;
    e.x = x;
    e.y = y;
    e.width = width;
    e.height = height;
    e.speed = speed;
    e.bob = random.range(0, Math.PI * 2);
    return e;
  }

  function spawnCornRow() {
    // An arc of cobs over the turkey's jump path: jump through them to collect.
    const baseX = VIEW.width + 60;
    const n = random.int(3, 5);
    for (let i = 0; i < n; i += 1) {
      spawn(KIND_CORN, baseX + i * 44, GROUND_Y - 150 - Math.sin((i / (n - 1)) * Math.PI) * 90, 26, 26, 0);
    }
  }

  function spawnCornLine() {
    const baseX = VIEW.width + 60;
    const n = random.int(3, 4);
    for (let i = 0; i < n; i += 1) {
      spawn(KIND_CORN, baseX + i * 46, GROUND_Y - 34, 26, 26, 0);
    }
  }

  function spawnOven() {
    spawn(KIND_OVEN, VIEW.width + 60, GROUND_Y - 66, 56, 66, 0);
  }

  function spawnKnifeLow() {
    // Skims the ground: jump it. Flies a little faster than the world,
    // but not so fast it catches the oven from the pattern before it.
    spawn(KIND_KNIFE_LOW, VIEW.width + 60, GROUND_Y - 34, 74, 18, 50);
  }

  function spawnKnifeHigh() {
    // Flies at head height: stay down (or duck) — jumping into it hurts.
    // Only a little faster than the world, so it cannot catch up to an
    // oven from an earlier pattern and land on top of it.
    spawn(KIND_KNIFE_HIGH, VIEW.width + 60, GROUND_Y - 118, 74, 18, 30);
  }

  /** One spawn pattern: every pattern leaves a fair way through. */
  function spawnPattern() {
    const meters = state.distancePx / PX_PER_METER;
    const roll = random.next();
    if (meters < 60) {
      // The opening stretch is gentle: corn only, learn to jump.
      if (roll < 0.6) spawnCornRow();
      else spawnCornLine();
      return;
    }
    if (roll < 0.16) {
      spawnOven();
      if (random.chance(0.5)) spawnCornRow();
    } else if (roll < 0.32) {
      spawnKnifeLow();
    } else if (roll < 0.46) {
      spawnKnifeHigh();
      if (random.chance(0.4)) spawnCornLine();
    } else if (roll < 0.58) {
      spawnCornRow();
    } else if (roll < 0.72) {
      // Oven first, then a high knife a beat behind it: jump the oven,
      // land, duck under the knife. Never spawned on top of each other —
      // a jump into a high knife and an oven at once is no fair choice.
      spawnOven();
      spawn(KIND_KNIFE_HIGH, VIEW.width + 60 + 260, GROUND_Y - 118, 74, 18, 30);
    } else if (roll < 0.84) {
      // Two ovens with a hop between them; the gap is always jumpable.
      spawnOven();
      const second = spawn(KIND_OVEN, VIEW.width + 60 + 210, GROUND_Y - 66, 56, 66, 0);
      if (second && random.chance(0.6)) spawn(KIND_CORN, VIEW.width + 60 + 150, GROUND_Y - 170, 26, 26, 0);
    } else if (roll < 0.93) {
      spawnKnifeLow();
      spawnCornRow();
    } else {
      spawnCornLine();
    }
  }

  function spawnInterval() {
    const meters = state.distancePx / PX_PER_METER;
    const shrink = Math.min(0.45, meters * SPAWN.intervalShrink);
    return random.range(SPAWN.intervalMin, SPAWN.intervalMax - shrink);
  }

  function stageFor(meters) {
    let index = 0;
    for (let i = 0; i < STAGES.length; i += 1) {
      if (meters >= STAGES[i].from) index = i;
    }
    return index;
  }

  /**
   * One fixed step. `input` is { jump: bool (edge), duck: bool (held) }.
   * With `harmless` set (the title screen's backdrop) the world scrolls and
   * hazards pass, but nothing touches the player and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.time += dt;
    state.speed = Math.min(SPEED.max, SPEED.start + state.time * SPEED.rampPerSecond);
    const scrollDelta = state.speed * dt;
    state.distancePx += scrollDelta;
    state.scroll += scrollDelta;
    state.stageIndex = stageFor(state.distancePx / PX_PER_METER);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    // --- the turkey: run, jump, flap, duck ---
    player.ducking = input.duck && player.grounded;
    if (input.jump) {
      if (player.grounded) {
        player.vy = PHYSICS.jumpVelocity;
        player.grounded = false;
        player.flaps = 0;
        events |= EVENT_JUMP;
      } else if (player.flaps === 0) {
        player.vy = PHYSICS.flapVelocity;
        player.flaps = 1;
        events |= EVENT_FLAP;
      }
    }
    player.vy += PHYSICS.gravity * dt;
    player.y += player.vy * dt;
    const groundTop = GROUND_Y - (player.ducking ? TURKEY.duckHeight : TURKEY.height);
    if (player.y >= groundTop) {
      player.y = groundTop;
      player.vy = 0;
      player.grounded = true;
      player.flaps = 0;
    }
    if (player.grounded) player.runCycle += dt * state.speed * 0.045;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // --- the farmer closes in on hits, and drifts back while you run clean ---
    if (!harmless && state.time - state.lastHitAt > FARMER.regenDelay) {
      state.gap = Math.min(100, state.gap + FARMER.regenPerSecond * dt);
    }

    // --- spawning ---
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPattern();
      state.spawnTimer = spawnInterval();
    }

    // --- entities move, collide, score ---
    const box = turkeyBox(player);
    for (let i = 0; i < entities.length; i += 1) {
      const e = entities[i];
      if (!e.active) continue;
      e.x -= (state.speed + e.speed) * dt;
      e.bob += dt * 4;
      if (e.x + e.width < -40) {
        e.active = false;
        continue;
      }
      if (harmless) continue;
      if (!overlaps(e, box)) continue;
      if (e.kind === KIND_CORN) {
        e.active = false;
        state.corn += 1;
        state.score += SCORE.corn;
        events |= EVENT_CORN;
      } else if (player.invulnerable === 0) {
        e.active = false;
        state.lives -= 1;
        state.gap = Math.max(0, state.gap - FARMER.hitLoss);
        state.lastHitAt = state.time;
        player.invulnerable = 1.4;
        state.shake = 0.6;
        events |= EVENT_HIT;
        if (state.lives <= 0 || state.gap <= 0) {
          state.over = true;
          events |= EVENT_OVER;
        }
      }
    }

    // --- distance score and the escape (never on the title backdrop) ---
    const meters = state.distancePx / PX_PER_METER;
    if (!harmless) {
      state.score = Math.max(state.score, Math.floor(meters) * SCORE.perMeter + state.corn * SCORE.corn);
    }
    if (!harmless && meters >= GOAL_METERS && !state.escaped) {
      state.escaped = true;
      events |= EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step, playerBox: () => turkeyBox(player) };
}
