// Veyl Reach — surveyWorld: the whole simulation in one place.
// A survey ship flies a seeded star system, scans its sites, and logs
// what it finds. Fuel and the mission clock make every route a decision;
// discoveries change the next move (fuel caches extend range, the artifact
// reveals a hidden vault). Fixed 60 Hz steps, fully deterministic.

import { SURVEY_CONFIG, SURVEY_SITE_DEFS, SURVEY_TOTAL_SITES } from './config.js';
import { makeSeededRandom, randomRange } from './random.js';

export const SURVEY_SCREENS = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  COMPLETE: 'complete',
  FAILED: 'failed',
};

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `T-${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatElapsed(totalSeconds) {
  const s = Math.floor(totalSeconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `T+${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function createSurveyWorld(seed) {
  const cfg = SURVEY_CONFIG;
  const rng = makeSeededRandom(seed);

  // Starfield: two parallax layers of seeded stars across the whole map.
  const stars = [];
  for (let layer = 0; layer < 2; layer++) {
    const count = layer === 0 ? 260 : 140;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * cfg.worldWidth,
        y: rng() * cfg.worldHeight,
        r: randomRange(rng, 0.6, layer === 0 ? 1.6 : 2.6),
        twinkle: randomRange(rng, 0, Math.PI * 2),
        layer,
      });
    }
  }

  // Sites: fixed layout from the defs, with seeded angle jitter so each
  // seed's map is its own. Every site stays fully inside the world, so a
  // ship parked beside it is always on screen too. The vault starts hidden.
  const sites = SURVEY_SITE_DEFS.map((def) => {
    const angle = ((def.angleDeg + randomRange(rng, -9, 9)) * Math.PI) / 180;
    const dist = def.distance + randomRange(rng, -40, 40);
    const x = clamp(cfg.starX + Math.cos(angle) * dist, def.radius + 40, cfg.worldWidth - def.radius - 40);
    const y = clamp(cfg.starY + Math.sin(angle) * dist, def.radius + 40, cfg.worldHeight - def.radius - 40);
    return {
      id: def.id,
      name: def.name,
      kind: def.kind,
      subtitle: def.subtitle,
      radius: def.radius,
      baseAngle: angle,
      baseDistance: dist,
      orbitSpeed: def.orbitSpeed || 0,
      hidden: Boolean(def.hidden),
      revealed: !def.hidden,
      surveyed: false,
      x,
      y,
    };
  });

  // Asteroid belt: seeded rocks on a ring, drifting slowly on the ring.
  const asteroids = [];
  for (let i = 0; i < cfg.asteroidCount; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = randomRange(rng, cfg.asteroidBeltInner, cfg.asteroidBeltOuter);
    asteroids.push({
      angle,
      dist,
      radius: randomRange(rng, 9, 26),
      spin: randomRange(rng, -0.4, 0.4),
      drift: randomRange(rng, -0.012, 0.012),
      seed: rng() * Math.PI * 2,
    });
  }

  const state = {
    seed,
    screen: SURVEY_SCREENS.TITLE,
    failReason: '',
    time: 0,
    clockLeft: cfg.missionSeconds,
    fuel: cfg.startFuel,
    hull: cfg.startHull,
    credits: 0,
    science: 0,
    surveyedCount: 0,
    scanProgress: 0,
    scanTarget: null,
    scanTickMark: 0,
    flareTimer: 0,
    flarePhase: 'calm',
    flareWarned: false,
    banner: null,
    bannerTimer: 0,
    shake: 0,
    flash: 0,
    ship: { x: cfg.starX - 60, y: cfg.starY - 560, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    sites,
    asteroids,
    stars,
    log: [],
    particles: [],
    trail: [],
    navTarget: null,
    bestSurvey: 0,
    stats: { scans: 0, fuelFound: 0, hits: 0, flaresSurvived: 0 },
  };

  function addLogLine(text) {
    state.log.unshift({ time: formatElapsed(state.time), text });
    if (state.log.length > 7) state.log.length = 7;
  }

  function showBanner(title, subtitle) {
    state.banner = { title, subtitle };
    state.bannerTimer = 3.2;
  }

  function surveyProgress() {
    return state.surveyedCount / SURVEY_TOTAL_SITES;
  }

  function nearestScannableSite() {
    let best = null;
    let bestDist = Infinity;
    for (const site of state.sites) {
      if (!site.revealed || site.surveyed) continue;
      const d = distance(state.ship.x, state.ship.y, site.x, site.y);
      if (d < cfg.scanRange + site.radius && d < bestDist) {
        best = site;
        bestDist = d;
      }
    }
    return best;
  }

  function applyDiscovery(site) {
    const reward = cfg.rewardByKind[site.kind];
    state.credits += reward.credits;
    state.science += reward.science;
    state.surveyedCount += 1;
    state.stats.scans += 1;
    site.surveyed = true;
    let effect = `+${reward.credits} CR · +${reward.science} SCI`;
    if (site.kind === 'fuelCache') {
      state.fuel = clamp(state.fuel + cfg.fuelCacheBonus, 0, cfg.maxFuel);
      state.stats.fuelFound += cfg.fuelCacheBonus;
      effect += ` · +${cfg.fuelCacheBonus} FUEL`;
    }
    if (site.kind === 'iceMoon') {
      state.fuel = clamp(state.fuel + cfg.iceMoonFuelBonus, 0, cfg.maxFuel);
      state.stats.fuelFound += cfg.iceMoonFuelBonus;
      effect += ` · +${cfg.iceMoonFuelBonus} FUEL`;
    }
    if (site.kind === 'anomaly') {
      const vault = state.sites.find((s) => s.id === 'vault');
      if (vault) {
        vault.revealed = true;
        effect += ' · HIDDEN SITE REVEALED';
      }
    }
    // Log lines stay short: name + rewards, so the log panel never crowds.
    addLogLine(`${site.name} — ${effect}`);
    showBanner(`DISCOVERY — ${site.name}`, `${site.subtitle} · ${effect}`);
    if (state.surveyedCount >= SURVEY_TOTAL_SITES) {
      completeMission();
    }
    return site.kind === 'anomaly' ? 'artifact' : 'discovery';
  }

  function completeMission() {
    state.screen = SURVEY_SCREENS.COMPLETE;
    state.scanTarget = null;
    state.scanProgress = 0;
    addLogLine('SURVEY COMPLETE — all eight sites charted. Veyl Reach is mapped.');
  }

  function failMission(reason) {
    if (state.screen !== SURVEY_SCREENS.PLAYING) return;
    state.screen = SURVEY_SCREENS.FAILED;
    state.failReason = reason;
    state.scanTarget = null;
    state.scanProgress = 0;
    addLogLine(`MISSION FAILED — ${reason}`);
  }

  function startMission() {
    // Reset only the run state; the seeded system stays the same map.
    state.screen = SURVEY_SCREENS.PLAYING;
    state.failReason = '';
    state.time = 0;
    state.clockLeft = cfg.missionSeconds;
    state.fuel = cfg.startFuel;
    state.hull = cfg.startHull;
    state.credits = 0;
    state.science = 0;
    state.surveyedCount = 0;
    state.scanProgress = 0;
    state.scanTarget = null;
    state.flareTimer = 0;
    state.flarePhase = 'calm';
    state.banner = null;
    state.bannerTimer = 0;
    state.ship = { x: cfg.starX - 60, y: cfg.starY - 560, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false };
    state.log = [];
    state.particles = [];
    state.trail = [];
    state.navTarget = null;
    state.stats = { scans: 0, fuelFound: 0, hits: 0, flaresSurvived: 0 };
    for (const site of state.sites) {
      site.surveyed = false;
      site.revealed = !site.hidden;
    }
    addLogLine('Launch from Veyl Station — survey all eight sites.');
    addLogLine('Fly close to a site and hold E to scan it.');
  }

  function spawnThrustParticles(dt) {
    const ship = state.ship;
    const backX = ship.x - Math.cos(ship.angle) * 18;
    const backY = ship.y - Math.sin(ship.angle) * 18;
    for (let i = 0; i < 2; i++) {
      state.particles.push({
        x: backX + randomRange(rng, -3, 3),
        y: backY + randomRange(rng, -3, 3),
        vx: -Math.cos(ship.angle) * 120 + randomRange(rng, -30, 30),
        vy: -Math.sin(ship.angle) * 120 + randomRange(rng, -30, 30),
        life: randomRange(rng, 0.25, 0.5),
        maxLife: 0.5,
        size: randomRange(rng, 2, 4.5),
        color: i === 0 ? '#ffd166' : '#7ee7ff',
      });
    }
    state.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
    if (state.trail.length > 60) state.trail.shift();
  }

  function updateFlare(dt, audio) {
    state.flareTimer += dt;
    if (state.flarePhase === 'calm' && state.flareTimer >= cfg.flareCycleSeconds) {
      state.flarePhase = 'warn';
      state.flareTimer = 0;
      state.flareWarned = true;
      showBanner('SOLAR FLARE WARNING', 'Veyl is flaring — keep clear of the star');
      if (audio) audio.playAlarm();
    } else if (state.flarePhase === 'warn' && state.flareTimer >= cfg.flareWarnSeconds) {
      state.flarePhase = 'flare';
      state.flareTimer = 0;
    } else if (state.flarePhase === 'flare') {
      const d = distance(state.ship.x, state.ship.y, cfg.starX, cfg.starY);
      if (d < cfg.flareRadius) {
        state.hull -= cfg.flareHullPerSecond * dt;
        state.flash = Math.max(state.flash, 0.25);
        if (state.hull <= 0) {
          state.hull = 0;
          failMission('HULL LOST TO A SOLAR FLARE');
          if (audio) audio.playLose();
          return;
        }
      }
      if (state.flareTimer >= cfg.flareSeconds) {
        state.flarePhase = 'calm';
        state.flareTimer = 0;
        state.stats.flaresSurvived += 1;
        addLogLine('Solar flare passed. Hull holding.');
      }
    }
  }

  function updateShip(dt, input, audio) {
    const ship = state.ship;
    const ix = input.state.thrustX;
    const iy = input.state.thrustY;
    let ax = 0;
    let ay = 0;
    let thrusting = false;
    if ((ix !== 0 || iy !== 0) && state.fuel > 0) {
      const len = Math.hypot(ix, iy) || 1;
      ax = (ix / len) * cfg.thrustAccel;
      ay = (iy / len) * cfg.thrustAccel;
      ship.angle = Math.atan2(iy, ix);
      thrusting = true;
    } else if (input.state.mouseDown && input.state.mouseThrust && state.fuel > 0) {
      // Mouse steering: hold to burn toward the cursor (screen space is
      // converted by main.js into a world-space aim point first).
      const dx = input.state.aimWorldX - ship.x;
      const dy = input.state.aimWorldY - ship.y;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        ax = (dx / len) * cfg.mouseThrustAccel;
        ay = (dy / len) * cfg.mouseThrustAccel;
        ship.angle = Math.atan2(dy, dx);
        thrusting = true;
      }
    }
    if (thrusting) {
      state.fuel = Math.max(0, state.fuel - cfg.thrustFuelPerSecond * dt);
      spawnThrustParticles(dt);
      if (state.fuel <= 0) {
        addLogLine('FUEL EMPTY — drifting on momentum. Find a fuel cache or the mission ends.');
      }
    }
    // The star's gravity well pulls the ship inside its radius.
    const dxStar = cfg.starX - ship.x;
    const dyStar = cfg.starY - ship.y;
    const dStar = Math.hypot(dxStar, dyStar);
    if (dStar < cfg.gravityRadius && dStar > cfg.starRadius + 40) {
      const pull = cfg.gravityAccel * (1 - dStar / cfg.gravityRadius) + 18;
      ax += (dxStar / dStar) * pull;
      ay += (dyStar / dStar) * pull;
    }
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    ship.vx *= Math.pow(cfg.velocityDamping, dt * 60);
    ship.vy *= Math.pow(cfg.velocityDamping, dt * 60);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > cfg.maxSpeed) {
      ship.vx = (ship.vx / speed) * cfg.maxSpeed;
      ship.vy = (ship.vy / speed) * cfg.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // World edge: bounce softly back in.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > cfg.worldWidth - 40) { ship.x = cfg.worldWidth - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > cfg.worldHeight - 40) { ship.y = cfg.worldHeight - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
    ship.thrusting = thrusting;
    if (audio) audio.setThrust(thrusting);
    // Burning into the star itself ends the mission.
    if (dStar < cfg.starRadius + 16) {
      state.hull = 0;
      failMission('SHIP LOST IN THE STAR');
      if (audio) audio.playLose();
    }
  }

  function updateAsteroids(dt) {
    const ship = state.ship;
    for (const rock of state.asteroids) {
      rock.angle += rock.drift * dt;
      const rx = cfg.starX + Math.cos(rock.angle) * rock.dist;
      const ry = cfg.starY + Math.sin(rock.angle) * rock.dist;
      const d = distance(ship.x, ship.y, rx, ry);
      if (d < rock.radius + cfg.shipRadius && state.screen === SURVEY_SCREENS.PLAYING) {
        state.hull -= cfg.asteroidHitHull;
        state.stats.hits += 1;
        state.shake = 0.5;
        state.flash = 0.35;
        // Bounce the ship off the rock.
        const nx = (ship.x - rx) / (d || 1);
        const ny = (ship.y - ry) / (d || 1);
        ship.x = rx + nx * (rock.radius + cfg.shipRadius + 2);
        ship.y = ry + ny * (rock.radius + cfg.shipRadius + 2);
        ship.vx = nx * Math.abs(ship.vx) * cfg.asteroidBounce + nx * 120;
        ship.vy = ny * Math.abs(ship.vy) * cfg.asteroidBounce + ny * 120;
        addLogLine(`Asteroid strike — hull -${cfg.asteroidHitHull}. Belt is no place to rush.`);
        if (state.hull <= 0) {
          state.hull = 0;
          failMission('HULL LOST IN THE ASTEROID BELT');
          return;
        }
      }
    }
  }

  function updateScan(dt, input, audio) {
    const target = nearestScannableSite();
    if (target && input.state.scanHeld) {
      // Scanning works even on empty tanks: a fuel cache found this way
      // can rescue a drifting ship, so the mission never soft-locks.
      if (state.scanTarget !== target) {
        state.scanTarget = target;
        state.scanProgress = 0;
        state.scanTickMark = 0;
      }
      state.scanProgress += dt / cfg.scanSeconds;
      const mark = Math.floor(state.scanProgress * 5);
      if (mark > state.scanTickMark) {
        state.scanTickMark = mark;
        if (audio) audio.playScanTick(state.scanProgress);
      }
      if (state.scanProgress >= 1) {
        state.fuel = Math.max(0, state.fuel - cfg.scanFuelCost);
        const kind = applyDiscovery(target);
        state.scanTarget = null;
        state.scanProgress = 0;
        if (audio) {
          if (kind === 'artifact') audio.playArtifact();
          else audio.playDiscovery();
        }
        if (state.surveyedCount >= SURVEY_TOTAL_SITES) {
          if (audio) audio.playWin();
        }
      }
    } else {
      state.scanTarget = target;
      state.scanProgress = 0;
      state.scanTickMark = 0;
    }
  }

  function updateParticles(dt) {
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const t of state.trail) t.life -= dt * 0.8;
    state.trail = state.trail.filter((t) => t.life > 0);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) state.banner = null;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.4);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.8);
  }

  function updateComet(dt) {
    const comet = state.sites.find((s) => s.id === 'longtail');
    if (!comet) return;
    comet.baseAngle += comet.orbitSpeed * dt * 0.05;
    comet.x = cfg.starX + Math.cos(comet.baseAngle) * comet.baseDistance;
    comet.y = cfg.starY + Math.sin(comet.baseAngle) * comet.baseDistance;
  }

  return {
    state,
    cfg,
    startMission,
    surveyProgress,
    formatClock,
    formatElapsed,
    nearestScannableSite,
    update(dt, input, audio) {
      if (state.screen !== SURVEY_SCREENS.PLAYING) {
        updateParticles(dt);
        return;
      }
      state.time += dt;
      state.clockLeft -= dt;
      if (state.clockLeft <= 0) {
        state.clockLeft = 0;
        failMission('MISSION CLOCK EXPIRED — the survey window closed');
        if (audio) audio.playLose();
        return;
      }
      updateComet(dt);
      updateShip(dt, input, audio);
      if (state.screen !== SURVEY_SCREENS.PLAYING) return;
      updateAsteroids(dt);
      if (state.screen !== SURVEY_SCREENS.PLAYING) return;
      updateFlare(dt, audio);
      if (state.screen !== SURVEY_SCREENS.PLAYING) return;
      updateScan(dt, input, audio);
      updateParticles(dt);
      if (state.fuel <= 0 && state.screen === SURVEY_SCREENS.PLAYING) {
        const speed = Math.hypot(state.ship.vx, state.ship.vy);
        const nearSite = nearestScannableSite();
        if (speed < 8 && !nearSite) {
          failMission('OUT OF FUEL — adrift, no site in scan range');
          if (audio) audio.playLose();
        }
      }
    },
  };
}
