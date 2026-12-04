// Veyl Reach — surveyShots: deterministic staged scenes for screenshots.
// ?shot=cover|title|scan|complete&seed=7 stages the game through its own
// public state (startMission, then placed ship / discoveries), so every
// screenshot is a real render of the game's code with the same seed.
// Each scene sets window.__shotReady and window.__shotInfo when staged.

import { SURVEY_CONFIG } from './config.js';
import { SURVEY_SCREENS } from './world.js';

function placeShipNear(world, site, angleDeg, dist, vx, vy) {
  const angle = (angleDeg * Math.PI) / 180;
  const ship = world.state.ship;
  // Clamp into the world so the ship is always on screen next to its site.
  ship.x = Math.max(60, Math.min(SURVEY_CONFIG.worldWidth - 60, site.x + Math.cos(angle) * dist));
  ship.y = Math.max(60, Math.min(SURVEY_CONFIG.worldHeight - 60, site.y + Math.sin(angle) * dist));
  ship.vx = vx;
  ship.vy = vy;
  ship.angle = Math.atan2(-vy, -vx);
  ship.thrusting = true;
}

function discoverSite(world, siteId, logText) {
  const site = world.state.sites.find((s) => s.id === siteId);
  if (!site || site.surveyed) return;
  site.surveyed = true;
  world.state.surveyedCount += 1;
  const reward = SURVEY_CONFIG.rewardByKind[site.kind];
  world.state.credits += reward.credits;
  world.state.science += reward.science;
  if (site.kind === 'fuelCache') world.state.fuel = Math.min(100, world.state.fuel + SURVEY_CONFIG.fuelCacheBonus);
  if (site.kind === 'iceMoon') world.state.fuel = Math.min(100, world.state.fuel + SURVEY_CONFIG.iceMoonFuelBonus);
  world.state.log.unshift({ time: 'T+00:41', text: logText });
}

function shotInfo(world, name) {
  const st = world.state;
  return {
    shot: name,
    seed: st.seed,
    screen: st.screen,
    fuel: Math.round(st.fuel),
    hull: Math.round(st.hull),
    credits: st.credits,
    science: st.science,
    surveyed: st.surveyedCount,
    surveyPct: Math.round(world.surveyProgress() * 100),
    clockLeft: Math.round(st.clockLeft),
    logLines: st.log.length,
  };
}

export function stageSurveyShot(world, name) {
  const st = world.state;
  const whisper = world.state.sites.find((s) => s.id === 'whisper');
  const vault = world.state.sites.find((s) => s.id === 'vault');

  if (name === 'title') {
    st.screen = SURVEY_SCREENS.TITLE;
    st.bestSurvey = 0.62;
  } else if (name === 'cover') {
    world.startMission();
    st.time = 96;
    st.clockLeft = 204;
    st.fuel = 61;
    st.hull = 88;
    discoverSite(world, 'tarn', 'TARN — +40 CR · +60 SCI');
    discoverSite(world, 'cinder', 'CINDER MOON — +30 CR · +40 SCI · +35 FUEL');
    discoverSite(world, 'marrow', 'MARROW DERELICT — +80 CR · +20 SCI');
    st.log = [
      { time: 'T+01:36', text: 'MARROW DERELICT — +80 CR · +20 SCI' },
      { time: 'T+01:12', text: 'CINDER MOON — +30 CR · +40 SCI · +35 FUEL' },
      { time: 'T+00:41', text: 'TARN — +40 CR · +60 SCI' },
      { time: 'T+00:05', text: 'Launch from Veyl Station — survey all eight sites.' },
    ];
    // Halcyon sits well inside the world, so the ship parked up-right of
    // it frames the ice moon low in the shot with the scan ring on it.
    const halcyon = world.state.sites.find((s) => s.id === 'halcyon');
    placeShipNear(world, halcyon, 300, 150, 150, -60);
    st.scanTarget = halcyon;
    st.scanProgress = 0.55;
    st.banner = { title: 'SCANNING HALCYON', subtitle: 'Ice moon, water and fuel ice — hold the scan steady' };
    st.bannerTimer = 3.0;
  } else if (name === 'scan') {
    world.startMission();
    st.time = 172;
    st.clockLeft = 128;
    st.fuel = 44;
    st.hull = 100;
    discoverSite(world, 'tarn', 'TARN — +40 CR · +60 SCI');
    discoverSite(world, 'cinder', 'CINDER MOON — +30 CR · +40 SCI · +35 FUEL');
    discoverSite(world, 'marrow', 'MARROW DERELICT — +80 CR · +20 SCI');
    discoverSite(world, 'brumal', 'BRUMAL — +20 CR · +60 SCI');
    discoverSite(world, 'halcyon', 'HALCYON — +30 CR · +40 SCI · +25 FUEL');
    // The artifact discovery itself, just landed.
    whisper.surveyed = true;
    st.surveyedCount += 1;
    st.credits += 60;
    st.science += 150;
    if (vault) vault.revealed = true;
    st.log = [
      { time: 'T+02:52', text: 'THE WHISPER — +60 CR · +150 SCI · HIDDEN SITE REVEALED' },
      { time: 'T+02:20', text: 'HALCYON — +30 CR · +40 SCI · +25 FUEL' },
      { time: 'T+01:48', text: 'BRUMAL — +20 CR · +60 SCI' },
      { time: 'T+01:36', text: 'MARROW DERELICT — +80 CR · +20 SCI' },
      { time: 'T+01:12', text: 'CINDER MOON — +30 CR · +40 SCI · +35 FUEL' },
      { time: 'T+00:41', text: 'TARN — +40 CR · +60 SCI' },
    ];
    st.banner = { title: 'DISCOVERY — THE WHISPER', subtitle: 'Anomaly singing in the dark · +60 CR · +150 SCI — HIDDEN SITE REVEALED' };
    st.bannerTimer = 3.0;
    placeShipNear(world, whisper, 200, 130, 40, -20);
    st.scanTarget = null;
    st.scanProgress = 0;
  } else if (name === 'complete') {
    world.startMission();
    st.time = 262;
    st.clockLeft = 38;
    st.fuel = 18;
    st.hull = 76;
    for (const site of world.state.sites) {
      if (site.id === 'vault') site.revealed = true;
      site.surveyed = true;
    }
    st.surveyedCount = 8;
    st.credits = 560;
    st.science = 540;
    st.stats = { scans: 8, fuelFound: 60, hits: 2, flaresSurvived: 3 };
    st.log = [
      { time: 'T+04:22', text: 'VAULT OF ECHOES — +300 CR · +100 SCI' },
      { time: 'T+03:58', text: 'LONGTAIL COMET — +30 CR · +50 SCI' },
      { time: 'T+02:52', text: 'THE WHISPER — +60 CR · +150 SCI · HIDDEN SITE REVEALED' },
      { time: 'T+02:20', text: 'HALCYON — +30 CR · +40 SCI · +25 FUEL' },
      { time: 'T+00:41', text: 'TARN — +40 CR · +60 SCI' },
      { time: 'T+00:02', text: 'SURVEY COMPLETE — all eight sites charted.' },
    ];
    st.screen = SURVEY_SCREENS.COMPLETE;
    st.ship.x = SURVEY_CONFIG.starX - 60;
    st.ship.y = SURVEY_CONFIG.starY - 560;
  } else {
    return false;
  }

  window.__shotReady = true;
  window.__shotInfo = shotInfo(world, name);
  return true;
}
