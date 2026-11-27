// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. All art is
// drawn in code — a dusk farm in three stages (farmyard, pumpkin patch,
// kitchen yard), a running turkey, a chasing farmer, brick ovens, carving
// knives and corn — in one coherent autumn palette.
import {
  FONT, GOAL_METERS, GROUND_Y, LIVES, PX_PER_METER, STAGES, TURKEY, VIEW,
} from './config.js';
import { KIND_CORN, KIND_KNIFE_HIGH, KIND_KNIFE_LOW, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

const PALETTE = {
  text: '#fff3dd',
  muted: '#f7c98a',
  dark: '#2a1608',
  panel: 'rgba(32, 16, 6, 0.88)',
  panelEdge: '#ffb347',
  turkeyBody: '#8a5230',
  turkeyBelly: '#b07a45',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c'],
  turkeyHead: '#e8dcc8',
  wattle: '#e5534b',
  beak: '#f2a541',
  farmerShirt: '#4a6fa5',
  farmerOveralls: '#3a4a6b',
  farmerHat: '#d9b36c',
  ovenBrick: '#8e3b22',
  ovenBrickDark: '#6e2c18',
  ovenFire: ['#ffdd55', '#ff9a2e', '#ff5a1f'],
  knifeBlade: '#dfe6ee',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornHusk: '#7da05a',
  heart: '#e5534b',
  heartEmpty: 'rgba(255,255,255,0.25)',
  gate: '#7da05a',
};

/** The clickable buttons of the current screen, in canvas pixels. */
export const BUTTONS = {
  title: { x: 490, y: 520, width: 300, height: 64, label: 'RUN FOR IT' },
  end: { x: 490, y: 556, width: 300, height: 64, label: 'RUN AGAIN' },
};

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const finalScoreLabel = cachedLabel('SCORE ');
  const finalDistanceLabel = cachedLabel('');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  // ---------------- scenery ----------------

  function drawSky(stage, scroll) {
    const gradient = context.createLinearGradient(0, 0, 0, GROUND_Y);
    gradient.addColorStop(0, stage.skyTop);
    gradient.addColorStop(0.55, stage.skyMid);
    gradient.addColorStop(1, stage.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, VIEW.width, GROUND_Y);
    // Low dusk sun.
    context.fillStyle = '#ffd98a';
    context.beginPath();
    context.arc(1050, 190, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 138, 0.25)';
    context.beginPath();
    context.arc(1050, 190, 70, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds, two parallax speeds.
    context.fillStyle = 'rgba(255, 220, 180, 0.28)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 430 - scroll * 0.08) % 1500 + 1500) % 1500 - 110;
      const cy = 70 + (i % 3) * 46;
      context.beginPath();
      context.ellipse(cx, cy, 74, 18, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 8, 52, 14, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawDistantFarm(stage, scroll) {
    // Barn silhouette + trees, slow parallax.
    const off = (-scroll * 0.15) % 640;
    context.fillStyle = 'rgba(46, 20, 12, 0.55)';
    for (let x = off - 320; x < VIEW.width + 320; x += 640) {
      // Barn: body + gambrel roof.
      context.fillRect(x + 40, 470, 190, 130);
      context.beginPath();
      context.moveTo(x + 30, 472);
      context.lineTo(x + 135, 400);
      context.lineTo(x + 240, 472);
      context.closePath();
      context.fill();
      // Tree blobs.
      context.beginPath();
      context.arc(x + 330, 540, 52, 0, Math.PI * 2);
      context.arc(x + 390, 560, 38, 0, Math.PI * 2);
      context.fill();
    }
    // Stage dressing on the barn wall is drawn by the mid layer.
    void stage;
  }

  function drawMidground(stage, scroll, stageIndex) {
    // Fence posts + hay bales, medium parallax; pumpkins in stage 1,
    // a farmhouse with lit windows in stage 2.
    const off = (-scroll * 0.4) % 220;
    context.fillStyle = 'rgba(58, 32, 14, 0.8)';
    for (let x = off - 220; x < VIEW.width + 220; x += 220) {
      context.fillRect(x, 540, 10, 60);
      context.fillRect(x + 110, 540, 10, 60);
    }
    context.fillRect(0, 556, VIEW.width, 6);
    context.fillRect(0, 578, VIEW.width, 5);
    const baleOff = (-scroll * 0.4 + 90) % 520;
    for (let x = baleOff - 520; x < VIEW.width + 200; x += 520) {
      context.fillStyle = '#c9973f';
      context.beginPath();
      context.arc(x, 585, 26, Math.PI, 0);
      context.fill();
      context.strokeStyle = '#8a6a24';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, 585, 18, Math.PI * 1.15, Math.PI * 1.85);
      context.stroke();
    }
    if (stageIndex === 1) {
      const pumpOff = (-scroll * 0.55 + 160) % 380;
      for (let x = pumpOff - 380; x < VIEW.width + 120; x += 380) {
        drawPumpkin(x, 592, 20);
        drawPumpkin(x + 150, 596, 14);
      }
    }
    if (stageIndex === 2) {
      // Farmhouse with warm lit windows, sliding past.
      const houseOff = (-scroll * 0.4 + 700) % 1400;
      for (let x = houseOff - 1400; x < VIEW.width + 300; x += 1400) {
        context.fillStyle = '#3d2412';
        context.fillRect(x, 430, 260, 170);
        context.beginPath();
        context.moveTo(x - 14, 432);
        context.lineTo(x + 130, 368);
        context.lineTo(x + 274, 432);
        context.closePath();
        context.fill();
        context.fillStyle = '#ffd98a';
        context.fillRect(x + 34, 480, 44, 52);
        context.fillRect(x + 180, 480, 44, 52);
        context.fillStyle = '#2a1608';
        context.fillRect(x + 112, 520, 40, 80);
      }
    }
    void stage;
  }

  function drawPumpkin(x, y, r) {
    context.fillStyle = '#e8762a';
    context.beginPath();
    context.ellipse(x, y, r, r * 0.82, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b85a1a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - r * 0.5, y - r * 0.7);
    context.quadraticCurveTo(x - r * 0.4, y, x - r * 0.5, y + r * 0.7);
    context.moveTo(x + r * 0.5, y - r * 0.7);
    context.quadraticCurveTo(x + r * 0.4, y, x + r * 0.5, y + r * 0.7);
    context.stroke();
    context.strokeStyle = '#5d7a35';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x, y - r * 0.8);
    context.lineTo(x + 4, y - r * 1.15);
    context.stroke();
  }

  function drawGround(stage, scroll) {
    context.fillStyle = stage.ground;
    context.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.fillRect(0, GROUND_Y, VIEW.width, 6);
    // Grass tufts and pebbles rushing past, fast parallax.
    const off = (-scroll) % 130;
    context.strokeStyle = '#7da05a';
    context.lineWidth = 2;
    for (let x = off - 130; x < VIEW.width + 130; x += 130) {
      context.beginPath();
      context.moveTo(x, GROUND_Y + 46);
      context.lineTo(x + 4, GROUND_Y + 34);
      context.moveTo(x + 8, GROUND_Y + 46);
      context.lineTo(x + 10, GROUND_Y + 36);
      context.stroke();
    }
    const pebOff = (-scroll * 1.0 + 60) % 260;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = pebOff - 260; x < VIEW.width + 260; x += 260) {
      context.beginPath();
      context.ellipse(x, GROUND_Y + 88, 10, 4, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  // ---------------- characters and hazards ----------------

  /** The turkey: fanned tail, brown body, pale head, red wattle, running legs. */
  function drawTurkey(player, time) {
    const ducking = player.ducking;
    const h = ducking ? TURKEY.duckHeight : TURKEY.height;
    const cx = TURKEY.x + TURKEY.width / 2;
    const base = player.y + h;
    const legSwing = player.grounded ? Math.sin(player.runCycle) * 10 : 6;
    // Legs.
    context.strokeStyle = '#f2a541';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx - 8, base - 6);
    context.lineTo(cx - 8 + legSwing, base + 8);
    context.moveTo(cx + 8, base - 6);
    context.lineTo(cx + 8 - legSwing, base + 8);
    context.stroke();
    // Tail fan.
    for (let i = 0; i < 3; i += 1) {
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.arc(cx - 16, base - h * 0.45, TURKEY.width * (0.6 - i * 0.11), Math.PI * 0.9, Math.PI * 2.05);
      context.fill();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx + 4, base - h * 0.42, TURKEY.width * 0.34, h * 0.42, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBelly;
    context.beginPath();
    context.ellipse(cx + 10, base - h * 0.32, TURKEY.width * 0.2, h * 0.26, 0, 0, Math.PI * 2);
    context.fill();
    if (!ducking) {
      // Head and neck.
      context.fillStyle = PALETTE.turkeyHead;
      context.fillRect(cx + 18, base - h - 12, 15, 20);
      context.beginPath();
      context.arc(cx + 25, base - h - 12, 9, 0, Math.PI * 2);
      context.fill();
      // Beak + wattle + eye.
      context.fillStyle = PALETTE.beak;
      context.beginPath();
      context.moveTo(cx + 33, base - h - 14);
      context.lineTo(cx + 44, base - h - 10);
      context.lineTo(cx + 33, base - h - 6);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.wattle;
      context.beginPath();
      context.ellipse(cx + 30, base - h + 2, 4, 7, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#1c1210';
      context.beginPath();
      context.arc(cx + 27, base - h - 14, 2.4, 0, Math.PI * 2);
      context.fill();
    } else {
      // Ducked: head tucked low, beak forward.
      context.fillStyle = PALETTE.turkeyHead;
      context.beginPath();
      context.arc(cx + 26, base - h - 2, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.beak;
      context.beginPath();
      context.moveTo(cx + 33, base - h - 4);
      context.lineTo(cx + 43, base - h);
      context.lineTo(cx + 33, base - h + 4);
      context.closePath();
      context.fill();
    }
    // Flapping wings when airborne.
    if (!player.grounded) {
      const flap = Math.sin(time * 28) * 10;
      context.fillStyle = '#6e3f22';
      context.beginPath();
      context.ellipse(cx - 2, base - h * 0.5 - flap, 22, 9, -0.5, 0, Math.PI * 2);
      context.fill();
    }
    void time;
  }

  /** The farmer chasing from the left edge: the closer the gap bar, the closer he is. */
  function drawFarmer(gap, time) {
    // gap 100 -> off-screen left; gap 0 -> his hands reach the turkey.
    const reach = (100 - gap) / 100;
    const x = -70 + reach * (TURKEY.x - 40);
    const y = GROUND_Y;
    const bob = Math.sin(time * 14) * 4;
    // Legs mid-stride.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 26, y - 52);
    context.lineTo(x + 14, y);
    context.moveTo(x + 34, y - 52);
    context.lineTo(x + 48, y - 2);
    context.stroke();
    // Overalls + shirt.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x + 12, y - 96, 36, 48);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x + 8, y - 118, 44, 30);
    // Reaching arms.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x + 44, y - 108);
    context.lineTo(x + 66, y - 92 + bob);
    context.stroke();
    // Head + straw hat.
    context.fillStyle = '#e8b98a';
    context.beginPath();
    context.arc(x + 30, y - 132, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(x + 30, y - 142, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(x + 18, y - 158, 24, 16);
    // Beard.
    context.fillStyle = '#d9d9d9';
    context.beginPath();
    context.ellipse(x + 30, y - 120, 10, 7, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** A brick oven with a fire mouth: a floor hazard you must jump. */
  function drawOven(e) {
    context.fillStyle = PALETTE.ovenBrick;
    roundRect(e.x, e.y, e.width, e.height, 8);
    context.fill();
    context.fillStyle = PALETTE.ovenBrickDark;
    context.fillRect(e.x, e.y, e.width, 10);
    // Brick lines.
    context.strokeStyle = 'rgba(0,0,0,0.3)';
    context.lineWidth = 2;
    for (let row = 1; row < 3; row += 1) {
      context.beginPath();
      context.moveTo(e.x + 4, e.y + row * 22);
      context.lineTo(e.x + e.width - 4, e.y + row * 22);
      context.stroke();
    }
    // Fire mouth.
    const flick = Math.sin(e.bob * 2) * 3;
    context.fillStyle = '#1c0d06';
    context.beginPath();
    context.arc(e.x + e.width / 2, e.y + e.height - 18, 22, Math.PI, 0);
    context.fill();
    for (let i = 0; i < 3; i += 1) {
      context.fillStyle = PALETTE.ovenFire[i];
      context.beginPath();
      context.moveTo(e.x + e.width / 2 - 14 + i * 4, e.y + e.height - 16);
      context.quadraticCurveTo(
        e.x + e.width / 2 + (i - 1) * 6, e.y + e.height - 34 - flick - i * 3,
        e.x + e.width / 2 + 14 - i * 4, e.y + e.height - 16,
      );
      context.closePath();
      context.fill();
    }
    // Chimney with a wisp of smoke.
    context.fillStyle = PALETTE.ovenBrickDark;
    context.fillRect(e.x + e.width - 26, e.y - 20, 18, 22);
    context.fillStyle = 'rgba(240, 230, 220, 0.5)';
    context.beginPath();
    context.arc(e.x + e.width - 17 + Math.sin(e.bob) * 4, e.y - 30, 7, 0, Math.PI * 2);
    context.fill();
  }

  /** A carving knife flying point-first. Low ones skim the ground, high ones fly at head height. */
  function drawKnife(e) {
    const tipX = e.x;
    const tailX = e.x + e.width;
    const midY = e.y + e.height / 2;
    // Handle.
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(tailX - 20, e.y + 2, 20, e.height - 4);
    // Blade.
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(tailX - 20, e.y);
    context.lineTo(tipX + 8, midY);
    context.lineTo(tailX - 20, e.y + e.height);
    context.closePath();
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.7)';
    context.beginPath();
    context.moveTo(tailX - 24, e.y + 3);
    context.lineTo(tipX + 12, midY);
    context.lineTo(tailX - 24, e.y + 5);
    context.closePath();
    context.fill();
  }

  /** A corn cob, bobbing, with green husk leaves. */
  function drawCorn(e) {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2 + Math.sin(e.bob) * 3;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 12, cy + 8);
    context.lineTo(cx - 18, cy + 18);
    context.lineTo(cx - 6, cy + 12);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(cx + 12, cy + 8);
    context.lineTo(cx + 18, cy + 18);
    context.lineTo(cx + 6, cy + 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 11, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a83c';
    for (let row = -1; row <= 1; row += 1) {
      context.beginPath();
      context.ellipse(cx, cy + row * 7, 9, 2.5, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGate(meters) {
    // The forest gate at 1000 m: two posts and a leafy arch, sliding in as you near it.
    const remaining = Math.max(0, GOAL_METERS - meters);
    const x = VIEW.width + 120 - remaining * PX_PER_METER * 0.35;
    if (x > VIEW.width + 160 || x < -200) return;
    context.fillStyle = '#5d4023';
    context.fillRect(x, GROUND_Y - 190, 18, 190);
    context.fillRect(x + 150, GROUND_Y - 190, 18, 190);
    context.fillStyle = PALETTE.gate;
    context.beginPath();
    context.arc(x + 84, GROUND_Y - 196, 96, Math.PI, 0);
    context.fill();
    context.fillStyle = '#8fbf6a';
    for (let i = 0; i < 7; i += 1) {
      context.beginPath();
      context.arc(x + 14 + i * 24, GROUND_Y - 196 - Math.sin((i / 6) * Math.PI) * 46, 18, 0, Math.PI * 2);
      context.fill();
    }
    text('FOREST', x + 84, GROUND_Y - 210, 22, '#e8f5d0', 'center', 'bold ');
  }

  // ---------------- HUD and panels ----------------

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.beginPath();
    context.moveTo(x, y + 7);
    context.bezierCurveTo(x - 10, y - 4, x - 4, y - 12, x, y - 5);
    context.bezierCurveTo(x + 4, y - 12, x + 10, y - 4, x, y + 7);
    context.closePath();
    context.fill();
  }

  function drawHud(state) {
    const meters = Math.floor(state.distancePx / PX_PER_METER);
    context.textBaseline = 'top';
    // Score, top left.
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left', 'bold ');
    text('CORN ' + state.corn, 24, 54, 22, PALETTE.corn, 'left', 'bold ');
    // Distance progress, top centre.
    const barX = 470;
    const barW = 340;
    const barY = 22;
    text(`${meters} m`, VIEW.width / 2, 52, 20, PALETTE.muted, 'center', 'bold ');
    context.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(barX, barY, barW, 16, 8);
    context.fill();
    context.fillStyle = '#7da05a';
    roundRect(barX, barY, barW * Math.min(1, meters / GOAL_METERS), 16, 8);
    context.fill();
    text('FOREST GATE', barX + barW + 10, barY - 2, 15, PALETTE.muted, 'left', 'bold ');
    // Lives, top right.
    for (let i = 0; i < LIVES; i += 1) {
      drawHeart(VIEW.width - 36 - i * 30, 26, i < state.lives);
    }
    // Farmer threat meter, under the hearts: how close he is.
    const threatW = 150;
    const threatX = VIEW.width - 24 - threatW;
    const threatY = 58;
    text('FARMER', threatX - 8, threatY - 3, 14, '#ffb0a0', 'right', 'bold ');
    context.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(threatX, threatY, threatW, 12, 6);
    context.fill();
    const danger = 1 - state.gap / 100;
    context.fillStyle = danger > 0.66 ? '#ff5a3c' : danger > 0.33 ? '#ff9a2e' : '#ffd98a';
    roundRect(threatX, threatY, threatW * danger, 12, 6);
    context.fill();
    if (state.gap < 35) {
      text('HE IS RIGHT BEHIND YOU!', VIEW.width / 2, 96, 22, '#ff8a70', 'center', 'bold ');
    }
  }

  function drawButton(button, label) {
    context.fillStyle = '#e8762a';
    roundRect(button.x, button.y, button.width, button.height, 12);
    context.fill();
    context.strokeStyle = '#fff3dd';
    context.lineWidth = 3;
    roundRect(button.x, button.y, button.width, button.height, 12);
    context.stroke();
    context.textBaseline = 'middle';
    text(label, button.x + button.width / 2, button.y + button.height / 2 + 1, 26, '#fff3dd', 'center', 'bold ');
    context.textBaseline = 'alphabetic';
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 190 + lines.length * 36;
    const x = (VIEW.width - width) / 2;
    const y = 120;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, VIEW.width / 2, y + 72, 52, PALETTE.text, 'center', 'bold ');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 128 + i * 36, 22, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, VIEW.width / 2, y + height - 34, 20, PALETTE.corn, 'center');
  }

  function drawField(state, screen) {
    const stage = STAGES[state.stageIndex];
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
    context.save();
    context.translate(shakeX, shakeY);
    drawSky(stage, state.scroll);
    drawDistantFarm(stage, state.scroll);
    drawMidground(stage, state.scroll, state.stageIndex);
    drawGround(stage, state.scroll);
    drawGate(state.distancePx / PX_PER_METER);
    // Entities behind the turkey first, then the turkey, then the farmer.
    for (const e of state.entities) {
      if (!e.active) continue;
      if (e.kind === KIND_CORN) drawCorn(e);
      else if (e.kind === KIND_OVEN) drawOven(e);
      else drawKnife(e);
    }
    const player = state.player;
    // Blink while invulnerable after a hit, but never vanish: draw at low
    // alpha on the off phase so the player can always see the turkey.
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state.time);
    } else {
      context.save();
      context.globalAlpha = 0.35;
      drawTurkey(player, state.time);
      context.restore();
    }
    if (screen !== SCREEN_TITLE) drawFarmer(state.gap, state.time);
    context.restore();
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#1c1210';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, screen);
    const meters = Math.floor(state.distancePx / PX_PER_METER);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'TURKEY RUN',
        [
          'Thanksgiving Escape — the farmer is coming for dinner.',
          'Outrun him 1000 m to the forest gate. Dodge the oven,',
          'duck the high knives, jump the low ones, grab the corn.',
          '',
          'SPACE / W / ↑  jump — twice to flap    S / ↓  duck',
          'M  mute',
        ],
        '',
      );
      text('BEST  ' + best, VIEW.width / 2, 470, 22, PALETTE.muted, 'center', 'bold ');
      drawButton(BUTTONS.title, BUTTONS.title.label);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits. The oven stays hot.'], 'Press P or click to keep running');
    } else if (screen === SCREEN_CAUGHT) {
      drawPanel(
        'CAUGHT!',
        [
          `The farmer got you at ${meters} m.`,
          finalScoreLabel(state.score) + '   •   ' + finalDistanceLabel(meters) + ' m   •   ' + bestLabel(best),
          'Thanksgiving dinner is served. Better luck next run.',
        ],
        '',
      );
      drawButton(BUTTONS.end, BUTTONS.end.label);
    } else if (screen === SCREEN_ESCAPED) {
      drawPanel(
        'ESCAPED!',
        [
          'You reached the forest gate — Thanksgiving is saved!',
          finalScoreLabel(state.score) + '   •   ' + finalDistanceLabel(meters) + ' m   •   ' + bestLabel(best),
          'The farmer is still looking for you. Run it again?',
        ],
        '',
      );
      drawButton(BUTTONS.end, BUTTONS.end.label);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
