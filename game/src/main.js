// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, caught and escaped.
//
// ?seed=N fixes the run's pattern. ?shot=title|play|dodge|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
//
// window.__turkey is a small debug hook for play-testing: the live state,
// the current screen, and ways to start, warp, hurt and finish a run.
import { BEST_KEY, LIVES, PX_PER_METER, STEP } from './config.js';
import { makeRandom } from './random.js';
import {
  createWorld, EVENT_CORN, EVENT_ESCAPED, EVENT_FLAP, EVENT_HIT, EVENT_JUMP, EVENT_OVER,
} from './world.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import {
  BUTTONS, createRenderer, SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(makeRandom(seed));
const renderer = createRenderer(canvas);
const audio = makeAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = makeInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.gobble();
    announce(`Playing. ${LIVES} lives. Outrun the farmer 1000 metres.`);
  }

  function endGame(escaped) {
    screen = escaped ? SCREEN_ESCAPED : SCREEN_CAUGHT;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (escaped) audio.win();
    else audio.caught();
    const meters = Math.floor(world.state.distancePx / PX_PER_METER);
    announce(
      escaped
        ? `Escaped! You reached the forest at ${meters} metres. Score ${world.state.score}.`
        : `Caught at ${meters} metres. Score ${world.state.score}. Best ${best}.`,
    );
  }

  function inside(click, button) {
    return (
      click
      && click.x >= button.x && click.x <= button.x + button.width
      && click.y >= button.y && click.y <= button.y + button.height
    );
  }

  function handleTitleInput() {
    const click = input.takeClick();
    if (input.jumpPressed() || input.confirmPressed() || inside(click, BUTTONS.title)) {
      audio.unlock();
      audio.click();
      startGame();
    }
  }

  function handleEndInput() {
    const click = input.takeClick();
    if (input.jumpPressed() || input.confirmPressed() || inside(click, BUTTONS.end)) {
      audio.unlock();
      audio.click();
      startGame();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { jump: false, duck: false }, true);
      return;
    }
    const events = world.step(STEP, { jump: input.jumpPressed(), duck: input.duckHeld() }, false);
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_FLAP) audio.flap();
    if (events & EVENT_CORN) audio.pickup();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(
        world.state.lives === 1
          ? 'Hit. 1 life left. The farmer is closing in.'
          : `Hit. ${world.state.lives} lives left.`,
      );
    }
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_ESCAPED) endGame(true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE) {
      handleTitleInput();
    } else if (screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) {
      handleEndInput();
    } else if (screen === SCREEN_PLAY) {
      // Nothing to consume here: jump presses belong to step(), below.
      // Audio unlocks from the gesture listener further down.
    }
    // P / Escape pauses a run; any key resumes.
    if (screen === SCREEN_PLAY && (pressedPause())) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (input.anyPressed() || input.takeClick())) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // P and Escape are read here, not in input.js, so pausing never also jumps.
  const pauseKeys = new Set();
  // Any gesture unlocks audio (browsers block sound before the first one).
  window.addEventListener('keydown', () => audio.unlock(), { once: false });
  window.addEventListener('mousedown', () => audio.unlock(), { once: false });
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'p' || key === 'escape') pauseKeys.add(key);
    if (key === 'm') {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
  });
  window.addEventListener('keyup', (event) => {
    pauseKeys.delete(event.key.toLowerCase());
  });
  function pressedPause() {
    const hit = pauseKeys.size > 0;
    pauseKeys.clear();
    return hit;
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A small debug hook for headless play-testing (never used by the game itself).
  window.__turkey = {
    state: world.state,
    screen: () => screen,
    best: () => best,
    start: () => startGame(),
    warp(meters) {
      world.state.distancePx = meters * PX_PER_METER;
    },
    setLives(n) {
      world.state.lives = n;
    },
    setGap(n) {
      world.state.gap = n;
    },
    // Drop an oven right on the turkey so the next step registers a hit.
    forceHit() {
      for (const e of world.state.entities) {
        if (e.active) continue;
        e.active = true;
        e.kind = 'oven';
        e.x = 230;
        e.y = 600 - 66;
        e.width = 56;
        e.height = 66;
        e.speed = 0;
        e.bob = 0;
        return true;
      }
      return false;
    },
  };

  announce('Turkey Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
