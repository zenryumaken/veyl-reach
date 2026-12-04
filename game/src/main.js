// Veyl Reach — surveyMain: boot, fixed-step loop, screen flow.
// Reads ?seed= and ?shot= from the URL. In shot mode the scene is staged
// once and rendered without advancing the simulation, so screenshots are
// byte-stable for a seed. Best survey % is kept in localStorage only.

import { SURVEY_CONFIG } from './config.js';
import { createSurveyInput } from './input.js';
import { createSurveyAudio } from './audio.js';
import { createSurveyWorld, SURVEY_SCREENS } from './world.js';
import { renderSurveyGame, scanButtonRect, titleStartRect } from './render.js';
import { stageSurveyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isSafeInteger(seedParam) ? seedParam : SURVEY_CONFIG.defaultSeed;
const shotName = params.get('shot');

const input = createSurveyInput(canvas);
const audio = createSurveyAudio();
const world = createSurveyWorld(seed);

let viewTime = 0;
let lastTimestamp = 0;
let accumulator = 0;
const STEP = 1 / 60;

function loadBestSurvey() {
  try {
    const raw = window.localStorage.getItem('veyl-reach-best-survey');
    const value = raw === null ? 0 : Number.parseFloat(raw);
    return Number.isFinite(value) ? value : 0;
  } catch (err) {
    return 0;
  }
}

function saveBestSurvey(value) {
  try {
    window.localStorage.setItem('veyl-reach-best-survey', String(value));
  } catch (err) {
    // Storage is a nicety, never a failure.
  }
}

world.state.bestSurvey = loadBestSurvey();

// Read-only debug hook for automated play-testing: the current screen,
// ship, resources and survey state. Nothing here writes game state.
window.__veylDebug = {
  getState() {
    const st = world.state;
    return {
      screen: st.screen,
      seed: st.seed,
      ship: { x: Math.round(st.ship.x), y: Math.round(st.ship.y), vx: Math.round(st.ship.vx), vy: Math.round(st.ship.vy) },
      fuel: Math.round(st.fuel * 10) / 10,
      hull: Math.round(st.hull),
      credits: st.credits,
      science: st.science,
      surveyed: st.surveyedCount,
      surveyPct: Math.round(world.surveyProgress() * 100),
      clockLeft: Math.round(st.clockLeft),
      scanProgress: Math.round(st.scanProgress * 100) / 100,
      scanTarget: st.scanTarget ? st.scanTarget.id : null,
      logLines: st.log.length,
      sites: st.sites.map((s) => ({ id: s.id, x: Math.round(s.x), y: Math.round(s.y), revealed: s.revealed, surveyed: s.surveyed })),
    };
  },
};

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function handleCanvasClick() {
  const st = world.state;
  const { mouseX, mouseY } = input.state;
  audio.unlock();
  if (st.screen === SURVEY_SCREENS.TITLE) {
    if (pointInRect(mouseX, mouseY, titleStartRect())) {
      audio.playClick();
      world.startMission();
    }
  } else if (st.screen === SURVEY_SCREENS.PAUSED) {
    st.screen = SURVEY_SCREENS.PLAYING;
    audio.playClick();
  } else if (st.screen === SURVEY_SCREENS.COMPLETE || st.screen === SURVEY_SCREENS.FAILED) {
    audio.playClick();
    world.startMission();
  } else if (st.screen === SURVEY_SCREENS.PLAYING) {
    const btn = scanButtonRect();
    if (pointInRect(mouseX, mouseY, btn)) {
      // The SCAN button is hold-to-scan; a click alone does nothing.
      return;
    }
    // Clicking empty space sets a nav marker: a route decision, drawn
    // by the renderer as a line from the ship to the marker.
    const camX = Math.max(0, Math.min(SURVEY_CONFIG.worldWidth - SURVEY_CONFIG.viewWidth, st.ship.x - SURVEY_CONFIG.viewWidth / 2));
    const camY = Math.max(0, Math.min(SURVEY_CONFIG.worldHeight - SURVEY_CONFIG.viewHeight, st.ship.y - SURVEY_CONFIG.viewHeight / 2));
    st.navTarget = { x: mouseX + camX, y: mouseY + camY };
  }
}

canvas.addEventListener('click', handleCanvasClick);
canvas.addEventListener('mousedown', (event) => {
  const st = world.state;
  if (st.screen !== SURVEY_SCREENS.PLAYING) return;
  const btn = scanButtonRect();
  if (pointInRect(event.offsetX, event.offsetY, btn)) {
    input.setScanButtonHeld(true);
  } else {
    input.state.mouseThrust = true;
  }
});
window.addEventListener('mouseup', () => {
  input.setScanButtonHeld(false);
  input.state.mouseThrust = false;
});

function updateMouseAim() {
  // Convert the mouse's screen position to a world-space aim point so
  // mouse steering burns toward the cursor.
  const st = world.state;
  const camX = Math.max(0, Math.min(SURVEY_CONFIG.worldWidth - SURVEY_CONFIG.viewWidth, st.ship.x - SURVEY_CONFIG.viewWidth / 2));
  const camY = Math.max(0, Math.min(SURVEY_CONFIG.worldHeight - SURVEY_CONFIG.viewHeight, st.ship.y - SURVEY_CONFIG.viewHeight / 2));
  input.state.aimWorldX = input.state.mouseX + camX;
  input.state.aimWorldY = input.state.mouseY + camY;
}

function handleKeys() {
  const st = world.state;
  if (input.wasPressed('Enter') || input.wasPressed('Space')) {
    audio.unlock();
    if (st.screen === SURVEY_SCREENS.TITLE) {
      audio.playClick();
      world.startMission();
    } else if (st.screen === SURVEY_SCREENS.COMPLETE || st.screen === SURVEY_SCREENS.FAILED) {
      audio.playClick();
      world.startMission();
    }
  }
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
    if (st.screen === SURVEY_SCREENS.PLAYING) {
      st.screen = SURVEY_SCREENS.PAUSED;
      audio.setThrust(false);
    } else if (st.screen === SURVEY_SCREENS.PAUSED) {
      st.screen = SURVEY_SCREENS.PLAYING;
    }
  }
  if (input.wasPressed('KeyM')) {
    audio.unlock();
    audio.toggleMute();
  }
  if (input.wasPressed('KeyR')) {
    if (st.screen === SURVEY_SCREENS.COMPLETE || st.screen === SURVEY_SCREENS.FAILED || st.screen === SURVEY_SCREENS.PLAYING) {
      audio.unlock();
      world.startMission();
    }
  }
  if (input.wasPressed('KeyE')) {
    audio.unlock();
  }
  input.drainPressed();
}

function stepWorld(dt) {
  const before = world.state.screen;
  updateMouseAim();
  world.update(dt, input, audio);
  const st = world.state;
  if (before === SURVEY_SCREENS.PLAYING && (st.screen === SURVEY_SCREENS.COMPLETE || st.screen === SURVEY_SCREENS.FAILED)) {
    const progress = world.surveyProgress();
    if (progress > st.bestSurvey) {
      st.bestSurvey = progress;
      saveBestSurvey(progress);
    }
  }
}

function frame(timestamp) {
  const dtMs = lastTimestamp === 0 ? 16 : Math.min(100, timestamp - lastTimestamp);
  lastTimestamp = timestamp;
  viewTime += dtMs / 1000;
  handleKeys();
  accumulator += dtMs / 1000;
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    stepWorld(STEP);
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;
  renderSurveyGame(ctx, world, input, viewTime);
  window.requestAnimationFrame(frame);
}

if (shotName) {
  // Staged screenshot mode: stage once, render one frozen frame, and
  // never advance the simulation — the same seed stages the same pixels.
  stageSurveyShot(world, shotName);
  renderSurveyGame(ctx, world, input, 12.5);
  window.__shotReady = true;
} else {
  window.__shotReady = false;
  window.requestAnimationFrame(frame);
}
