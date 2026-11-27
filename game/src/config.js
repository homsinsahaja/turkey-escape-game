// Turkey Run — Thanksgiving Escape: every tunable number in one place, so the
// difficulty ramp, the farmer chase and the 1000 m escape can be tuned together.
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 600; // top edge of the ground the turkey runs on
export const GOAL_METERS = 1000; // reach the forest gate at 1000 m to escape
export const PX_PER_METER = 24; // world scroll per metre of distance
export const STEP = 1 / 60; // fixed simulation step, seconds

export const TURKEY = {
  x: 230, // the turkey holds this screen position; the world scrolls past
  width: 62,
  height: 56,
  duckHeight: 34,
  // Collision is a little forgiving: the drawn turkey is fluffier than its hitbox.
  hitShrinkX: 12,
  hitShrinkY: 6,
};

export const PHYSICS = {
  gravity: 2600, // px per second squared
  jumpVelocity: -980, // first jump from the ground
  flapVelocity: -700, // second jump, mid-air wing flap
};

export const SPEED = {
  start: 280, // world scroll, px per second
  max: 560,
  rampPerSecond: 1.15, // the run gets faster the further you get
};

export const FARMER = {
  startGap: 100, // 100 = far behind and safe, 0 = he grabs the turkey
  hitLoss: 32, // gap lost on every hit
  regenPerSecond: 5, // gap recovers while you run clean
  regenDelay: 2.5, // seconds after a hit before it starts recovering
};

export const LIVES = 3;

export const SCORE = {
  corn: 10, // per cob collected
  perMeter: 1, // per metre survived
};

// Spawning: a pattern is picked every interval; the interval shrinks as the
// run speeds up, but patterns are built with a safe way through, so a fair
// player is never handed an impossible wall.
export const SPAWN = {
  firstDelay: 1.1,
  intervalMin: 1.2,
  intervalMax: 2.1,
  intervalShrink: 0.0005, // seconds shaved per metre run
};

// The three stretches of the escape, each with its own dusk sky and ground.
export const STAGES = [
  { from: 0, name: 'farmyard', skyTop: '#3a2350', skyMid: '#c65a2e', skyLow: '#ffb347', ground: '#6b4a26' },
  { from: 300, name: 'pumpkin patch', skyTop: '#2e1a44', skyMid: '#a83e1e', skyLow: '#ff8c42', ground: '#5d3d1e' },
  { from: 650, name: 'kitchen yard', skyTop: '#241533', skyMid: '#7e2a16', skyLow: '#e86a33', ground: '#4e3319' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
