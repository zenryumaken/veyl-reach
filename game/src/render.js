// Veyl Reach — surveyRender: everything the player sees.
// Canvas 2D, one fixed 1280x720 view. The camera follows the ship across
// the seeded star system; the HUD never leaves the frame: fuel, hull,
// credits, science, mission clock, survey progress and the discovery log.

import { SURVEY_CONFIG } from './config.js';
import { SURVEY_SCREENS } from './world.js';

const VIEW_W = SURVEY_CONFIG.viewWidth;
const VIEW_H = SURVEY_CONFIG.viewHeight;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawPanel(ctx, x, y, w, h, alpha = 0.82) {
  const pal = SURVEY_CONFIG.palette;
  ctx.fillStyle = `rgba(6, 18, 34, ${alpha})`;
  ctx.strokeStyle = pal.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function drawBar(ctx, x, y, w, h, fraction, fill, label, valueText) {
  const pal = SURVEY_CONFIG.palette;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(4, w * clamp(fraction, 0, 1)), h, 4);
  ctx.fill();
  ctx.fillStyle = pal.hudText;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 8, y + h / 2 + 0.5);
}

function drawStarfield(ctx, world, camX, camY, time) {
  const pal = SURVEY_CONFIG.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, pal.spaceTop);
  grad.addColorStop(1, pal.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const star of world.state.stars) {
    const parallax = star.layer === 0 ? 0.35 : 0.6;
    const sx = star.x * parallax - camX * parallax;
    const sy = star.y * parallax - camY * parallax;
    const wrapX = ((sx % VIEW_W) + VIEW_W) % VIEW_W;
    const wrapY = ((sy % VIEW_H) + VIEW_H) % VIEW_H;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.layer === 0 ? '#cfe8ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(wrapX, wrapY, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, world, camX, camY, time) {
  const cfg = SURVEY_CONFIG;
  const sx = cfg.starX - camX;
  const sy = cfg.starY - camY;
  const pulse = 1 + 0.04 * Math.sin(time * 1.3);
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 300 * pulse);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 179, 71, 0.28)');
  glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 300 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SURVEY_CONFIG.palette.starCore;
  ctx.beginPath();
  ctx.arc(sx, sy, cfg.starRadius * 0.62 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SURVEY_CONFIG.palette.starGlow;
  ctx.beginPath();
  ctx.arc(sx, sy, cfg.starRadius * 0.78 * pulse, 0, Math.PI * 2);
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Flare warning ring.
  if (world.state.flarePhase === 'warn') {
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(sx, sy, cfg.flareRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (world.state.flarePhase === 'flare') {
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy, cfg.flareRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VEYL', sx, sy + cfg.starRadius + 24);
}

function drawAsteroid(ctx, rock, camX, camY, time) {
  const cfg = SURVEY_CONFIG;
  const rx = cfg.starX + Math.cos(rock.angle) * rock.dist - camX;
  const ry = cfg.starY + Math.sin(rock.angle) * rock.dist - camY;
  if (rx < -60 || rx > VIEW_W + 60 || ry < -60 || ry > VIEW_H + 60) return;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(rock.seed + time * rock.spin);
  ctx.fillStyle = '#5d5a6e';
  ctx.strokeStyle = '#8d89a3';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = rock.radius * (0.78 + 0.22 * Math.sin(rock.seed * 7 + i * 2.3));
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSite(ctx, site, camX, camY, time, nearest, showLabels = true) {
  const x = site.x - camX;
  const y = site.y - camY;
  if (x < -160 || x > VIEW_W + 160 || y < -160 || y > VIEW_H + 160) return;
  const r = site.radius;
  ctx.save();
  ctx.translate(x, y);
  if (site.kind === 'rockyWorld') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#e08a5f');
    g.addColorStop(0.7, '#b45a3a');
    g.addColorStop(1, '#6e2f1d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (const [cx, cy, cr] of [[-18, 8, 9], [14, -14, 7], [20, 18, 11], [-6, -26, 6]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'fuelCache') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#c9c4bb');
    g.addColorStop(1, '#6f6a60');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9d2e';
    for (const [cx, cy] of [[-12, -6], [10, 10], [2, -18]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
    ctx.stroke();
  } else if (site.kind === 'wreck') {
    ctx.rotate(-0.5 + 0.05 * Math.sin(time * 0.4));
    ctx.fillStyle = '#3a4152';
    ctx.strokeStyle = '#8fa3c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, -10);
    ctx.lineTo(r * 0.6, -14);
    ctx.lineTo(r, 0);
    ctx.lineTo(r * 0.5, 14);
    ctx.lineTo(-r * 0.7, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = Math.sin(time * 3) > 0 ? '#ff6b6b' : '#5a2020';
    ctx.beginPath();
    ctx.arc(r * 0.3, -6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-r * 0.6, -4, 14, 8);
  } else if (site.kind === 'gasGiant') {
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#7fd4c1');
    g.addColorStop(0.3, '#e8d9a0');
    g.addColorStop(0.55, '#c98a5f');
    g.addColorStop(0.8, '#7fb3d4');
    g.addColorStop(1, '#4a7a96');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-r, -r * 0.35, r * 2, 6);
    ctx.fillRect(-r, r * 0.15, r * 2, 5);
    ctx.fillStyle = '#d4573b';
    ctx.beginPath();
    ctx.ellipse(r * 0.3, r * 0.45, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 10, r * 0.32, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (site.kind === 'iceMoon') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#eaf7ff');
    g.addColorStop(0.7, '#9fd4ef');
    g.addColorStop(1, '#4f8fb5');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.2);
    ctx.lineTo(0, r * 0.1);
    ctx.lineTo(r * 0.55, -r * 0.35);
    ctx.stroke();
  } else if (site.kind === 'anomaly') {
    const pulse = 1 + 0.12 * Math.sin(time * 2.2);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.4 * pulse);
    g.addColorStop(0, '#f2e6ff');
    g.addColorStop(0.4, 'rgba(199, 146, 255, 0.7)');
    g.addColorStop(1, 'rgba(120, 60, 220, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.4 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e6ccff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.45 + i * 0.28), time * (0.6 + i * 0.3), time * (0.6 + i * 0.3) + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'comet') {
    const tailAngle = Math.atan2(-Math.sin(site.baseAngle), -Math.cos(site.baseAngle));
    const tg = ctx.createLinearGradient(0, 0, Math.cos(tailAngle) * 130, Math.sin(tailAngle) * 130);
    tg.addColorStop(0, 'rgba(190, 230, 255, 0.8)');
    tg.addColorStop(1, 'rgba(190, 230, 255, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(tailAngle + 0.25) * 130, Math.sin(tailAngle + 0.25) * 130);
    ctx.lineTo(Math.cos(tailAngle - 0.25) * 130, Math.sin(tailAngle - 0.25) * 130);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dff3ff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8fb8cc';
    ctx.beginPath();
    ctx.arc(-4, -3, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'vault') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.rotate(time * 0.5);
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#2a2118';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
  }
  ctx.restore();

  // Survey ring and label (labels stay off the title screen, where they
  // would collide with the HUD panels).
  if (!showLabels) return;
  ctx.save();
  ctx.translate(x, y);
  if (site.surveyed) {
    ctx.strokeStyle = 'rgba(125, 255, 168, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (nearest === site) {
    ctx.strokeStyle = '#7ee7ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = site.surveyed ? '#7dffa8' : '#d9f6ff';
  ctx.fillText(site.surveyed ? `✓ ${site.name}` : site.name, x, y - r - 12);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8fb8cc';
  ctx.fillText(site.surveyed ? 'SURVEYED' : site.subtitle, x, y + r + 22);
}

function drawShip(ctx, world, camX, camY, time) {
  const ship = world.state.ship;
  const x = ship.x - camX;
  const y = ship.y - camY;
  // Engine trail.
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < world.state.trail.length; i++) {
    const t = world.state.trail[i];
    ctx.fillStyle = i % 2 === 0 ? '#7ee7ff' : '#ffd166';
    ctx.globalAlpha = (t.life / 0.5) * 0.5;
    ctx.beginPath();
    ctx.arc(t.x - camX, t.y - camY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Thrust particles.
  for (const p of world.state.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camX, p.y - camY, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The ship itself: a long survey dart with side pods and a lit cockpit.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flame = 16 + 8 * Math.sin(time * 34);
    const fg = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    fg.addColorStop(0, 'rgba(255, 209, 102, 0.95)');
    fg.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flame, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe9f5';
  ctx.strokeStyle = '#7ee7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#12324a';
  ctx.beginPath();
  ctx.arc(8, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7ee7ff';
  ctx.beginPath();
  ctx.arc(8, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8fa3c8';
  ctx.fillRect(-12, -13, 8, 4);
  ctx.fillRect(-12, 9, 8, 4);
  ctx.restore();
}

function drawOffscreenMarkers(ctx, world, camX, camY) {
  const pal = SURVEY_CONFIG.palette;
  for (const site of world.state.sites) {
    if (!site.revealed || site.surveyed) continue;
    const sx = site.x - camX;
    const sy = site.y - camY;
    if (sx > 0 && sx < VIEW_W && sy > 0 && sy < VIEW_H) continue;
    const cx = clamp(sx, 150, VIEW_W - 150);
    const cy = clamp(sy, 110, VIEW_H - 90);
    const angle = Math.atan2(sy - cy, sx - cx);
    const d = Math.round(Math.hypot(site.x - world.state.ship.x, site.y - world.state.ship.y));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(126, 231, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Label on a dark pill so it stays readable over HUD panels.
    const label = `${site.name} · ${d}m`;
    ctx.font = '700 12px system-ui, sans-serif';
    const labelW = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(6, 18, 34, 0.85)';
    ctx.beginPath();
    ctx.roundRect(cx - labelW / 2, cy + 14, labelW, 20, 5);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.hudText;
    ctx.fillText(label, cx, cy + 28);
  }
}

function drawScanRing(ctx, world, camX, camY, time) {
  const target = world.state.scanTarget;
  if (!target) return;
  const x = target.x - camX;
  const y = target.y - camY;
  const r = target.radius + 26;
  ctx.save();
  ctx.strokeStyle = 'rgba(126, 231, 255, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#7ee7ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + world.state.scanProgress * Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 8]);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 10, time * 1.2, time * 1.2 + Math.PI * 1.2);
  ctx.stroke();
  ctx.restore();
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ee7ff';
  ctx.fillText(`SCANNING ${target.name}… ${Math.round(world.state.scanProgress * 100)}%`, x, y - r - 34);
}

export function scanButtonRect() {
  return { x: VIEW_W - 218, y: VIEW_H - 64, w: 190, h: 44 };
}

export function titleStartRect() {
  return { x: VIEW_W / 2 - 170, y: 512, w: 340, h: 56 };
}

function drawHud(ctx, world) {
  const pal = SURVEY_CONFIG.palette;
  const st = world.state;
  // Top-left: fuel + hull.
  drawPanel(ctx, 16, 14, 300, 74);
  drawBar(ctx, 28, 24, 276, 20, st.fuel / 100, st.fuel < 25 ? '#ff6b6b' : '#ffb347', 'FUEL', `${Math.round(st.fuel)}`);
  drawBar(ctx, 28, 54, 276, 20, st.hull / 100, st.hull < 30 ? '#ff6b6b' : '#7dffa8', 'HULL', `${Math.round(st.hull)}`);
  // Top-centre: credits + science, big and legible.
  drawPanel(ctx, VIEW_W / 2 - 170, 14, 340, 74);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.hudDim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('CREDITS', VIEW_W / 2 - 85, 34);
  ctx.fillText('SCIENCE', VIEW_W / 2 + 85, 34);
  ctx.fillStyle = pal.hudGold;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`${st.credits}`, VIEW_W / 2 - 85, 68);
  ctx.fillStyle = pal.hudAccent;
  ctx.fillText(`${st.science}`, VIEW_W / 2 + 85, 68);
  // Top-right: mission clock + survey progress.
  drawPanel(ctx, VIEW_W - 316, 14, 300, 74);
  ctx.fillStyle = st.clockLeft < 60 ? pal.hudRed : pal.hudText;
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.formatClock(st.clockLeft), VIEW_W - 300, 46);
  ctx.fillStyle = pal.hudDim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('MISSION CLOCK', VIEW_W - 300, 72);
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.hudGreen;
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText(`${Math.round(world.surveyProgress() * 100)}%`, VIEW_W - 32, 46);
  ctx.fillStyle = pal.hudDim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`SURVEY ${st.surveyedCount}/8`, VIEW_W - 32, 72);
  // Survey progress bar under the clock panel.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW_W - 300, 92, 268, 6);
  ctx.fillStyle = pal.hudGreen;
  ctx.fillRect(VIEW_W - 300, 92, 268 * world.surveyProgress(), 6);

  // Right: the discovery log — the record of what was found. Hidden on
  // the end screens, where the results overlay covers this corner anyway.
  if (st.screen !== SURVEY_SCREENS.COMPLETE && st.screen !== SURVEY_SCREENS.FAILED) {
    const logX = VIEW_W - 316;
    const logY = 112;
    const logW = 300;
    const logH = 250;
    drawPanel(ctx, logX, logY, logW, logH);
    ctx.fillStyle = pal.hudAccent;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▸ DISCOVERY LOG', logX + 14, logY + 22);
    ctx.font = '12px system-ui, sans-serif';
    let ly = logY + 46;
    if (st.log.length === 0) {
      ctx.fillStyle = pal.hudDim;
      ctx.fillText('No discoveries yet. Fly to a', logX + 14, ly);
      ctx.fillText('labelled site and hold E.', logX + 14, ly + 16);
    }
    for (const entry of st.log.slice(0, 5)) {
      const lines = wrapText(ctx, entry.text, logW - 28).slice(0, 2);
      ctx.fillStyle = pal.hudDim;
      ctx.fillText(entry.time, logX + 14, ly);
      ctx.fillStyle = pal.logLine;
      for (const line of lines) {
        ctx.fillText(line, logX + 14, ly + 13);
        ly += 13;
      }
      ly += 9;
      if (ly > logY + logH - 8) break;
    }
  }

  // Bottom-left: controls.
  ctx.fillStyle = 'rgba(6, 18, 34, 0.7)';
  ctx.fillRect(16, VIEW_H - 40, 430, 26);
  ctx.fillStyle = pal.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows thrust · hold mouse to steer · E scan · P pause · M mute', 24, VIEW_H - 23);

  // Bottom-right: SCAN button when a site is in range.
  const btn = scanButtonRect();
  const target = world.state.scanTarget || world.nearestScannableSite();
  if (target && st.screen === SURVEY_SCREENS.PLAYING) {
    ctx.fillStyle = '#0e4a63';
    ctx.strokeStyle = '#7ee7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.scanProgress > 0 ? `SCANNING ${Math.round(st.scanProgress * 100)}%` : `SCAN ${target.name} [E]`, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }

  // Discovery banner.
  if (st.banner && st.bannerTimer > 0) {
    const alpha = clamp(st.bannerTimer / 0.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    drawPanel(ctx, VIEW_W / 2 - 320, 104, 640, 64, 0.9);
    ctx.fillStyle = SURVEY_CONFIG.palette.banner;
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st.banner.title, VIEW_W / 2, 130);
    ctx.fillStyle = pal.hudText;
    ctx.font = '13px system-ui, sans-serif';
    const subLines = wrapText(ctx, st.banner.subtitle, 600);
    ctx.fillText(subLines[0] || '', VIEW_W / 2, 154);
    ctx.restore();
  }

  // Low fuel / flare warnings.
  if (st.fuel < 25 && st.screen === SURVEY_SCREENS.PLAYING) {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ LOW FUEL — find a fuel cache', VIEW_W / 2, VIEW_H - 84);
  }
  if (st.flarePhase === 'warn') {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(SURVEY_CONFIG.flareWarnSeconds - st.flareTimer)}s — CLEAR THE STAR`, VIEW_W / 2, VIEW_H - 108);
  }
  // Red flash on damage.
  if (st.flash > 0) {
    ctx.fillStyle = `rgba(255, 60, 60, ${st.flash * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawCenteredOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPanel(ctx, VIEW_W / 2 - 360, 150, 720, 420, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, 222);
  ctx.fillStyle = SURVEY_CONFIG.palette.hudText;
  ctx.font = '16px system-ui, sans-serif';
  let y = 268;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 28;
  }
  return y;
}

function drawTitleScreen(ctx, world) {
  const st = world.state;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ee7ff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('A DEEP-SPACE SURVEY EXPEDITION', VIEW_W / 2, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText('VEYL REACH', VIEW_W / 2, 216);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Eight sites. One ship. Five minutes of fuel and time.', VIEW_W / 2, 256);
  ctx.fillStyle = SURVEY_CONFIG.palette.hudText;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Pilot the survey ship SSV Kestrel across a seeded star system.', VIEW_W / 2, 300);
  ctx.fillText('Scan every site — worlds, wrecks, a comet, an anomaly — and log what you find.', VIEW_W / 2, 328);
  ctx.fillText('Fuel caches extend your range. The artifact at The Whisper reveals a hidden vault.', VIEW_W / 2, 356);
  ctx.fillText('Mind the asteroid belt and the solar flares. Finish the survey before the clock dies.', VIEW_W / 2, 384);
  ctx.fillStyle = '#8fb8cc';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — thrust    ·    hold mouse — steer toward cursor', VIEW_W / 2, 432);
  ctx.fillText('Hold E or the SCAN button — scan a site    ·    P — pause    ·    M — mute', VIEW_W / 2, 458);
  const btn = titleStartRect();
  ctx.fillStyle = '#0e4a63';
  ctx.strokeStyle = '#7ee7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶  LAUNCH SURVEY  [ENTER]', VIEW_W / 2, btn.y + btn.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  if (st.bestSurvey > 0) {
    ctx.fillStyle = '#7dffa8';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`Best survey so far: ${Math.round(st.bestSurvey * 100)}%`, VIEW_W / 2, 606);
  }
  ctx.fillStyle = '#8fb8cc';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Seed 7 · deterministic system · original game, art and sounds by the maker', VIEW_W / 2, 640);
}

function drawStatsGrid(ctx, world, y0) {
  const st = world.state;
  const rows = [
    ['CREDITS EARNED', `${st.credits}`],
    ['SCIENCE LOGGED', `${st.science}`],
    ['SITES SURVEYED', `${st.surveyedCount} / 8  (${Math.round(world.surveyProgress() * 100)}%)`],
    ['MISSION TIME', world.formatElapsed(st.time)],
    ['FUEL REMAINING', `${Math.round(st.fuel)}`],
    ['HULL REMAINING', `${Math.round(st.hull)}`],
    ['FUEL RECOVERED', `${st.stats.fuelFound}`],
    ['ASTEROID HITS', `${st.stats.hits}`],
  ];
  ctx.font = '15px system-ui, sans-serif';
  let y = y0;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#8fb8cc';
    ctx.textAlign = 'right';
    ctx.fillText(label, VIEW_W / 2 - 12, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(value, VIEW_W / 2 + 12, y);
    y += 26;
  }
  return y;
}

function drawCompleteScreen(ctx, world) {
  const y = drawCenteredOverlay(ctx, 'SURVEY COMPLETE', [
    'All eight sites charted. Veyl Reach is mapped — every world,',
    'wreck, comet and the hidden Vault of Echoes is in the log.',
  ], '#7dffa8');
  const endY = drawStatsGrid(ctx, world, y + 16);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('Press R or click to fly the survey again', VIEW_W / 2, Math.min(endY + 18, 548));
}

function drawFailedScreen(ctx, world) {
  const y = drawCenteredOverlay(ctx, 'MISSION FAILED', [
    world.state.failReason || 'The survey ended early.',
    'The Kestrel is lost — but the log keeps what was found.',
  ], '#ff6b6b');
  const endY = drawStatsGrid(ctx, world, y + 16);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('Press R or click to try the survey again', VIEW_W / 2, Math.min(endY + 18, 548));
}

function drawPausedScreen(ctx) {
  drawCenteredOverlay(ctx, 'PAUSED', [
    'The survey waits. Fuel and clock are frozen.',
    'Press P or click to resume.',
  ], '#7ee7ff');
}

export function renderSurveyGame(ctx, world, input, viewTime) {
  const st = world.state;
  const cfg = SURVEY_CONFIG;
  // Camera follows the ship; on the title screen it rests on the star.
  let focusX = st.ship.x;
  let focusY = st.ship.y;
  if (st.screen === SURVEY_SCREENS.TITLE) {
    focusX = cfg.starX;
    focusY = cfg.starY;
  }
  let camX = clamp(focusX - VIEW_W / 2, 0, cfg.worldWidth - VIEW_W);
  let camY = clamp(focusY - VIEW_H / 2, 0, cfg.worldHeight - VIEW_H);
  if (st.shake > 0) {
    const mag = st.shake * 10;
    camX += Math.sin(viewTime * 61) * mag;
    camY += Math.cos(viewTime * 53) * mag;
  }
  ctx.save();
  drawStarfield(ctx, world, camX, camY, viewTime);
  drawStar(ctx, world, camX, camY, viewTime);
  for (const rock of st.asteroids) drawAsteroid(ctx, rock, camX, camY, viewTime);
  const nearest = st.screen === SURVEY_SCREENS.PLAYING ? world.nearestScannableSite() : null;
  const showLabels = st.screen !== SURVEY_SCREENS.TITLE;
  for (const site of st.sites) {
    if (site.hidden && !site.revealed) continue;
    drawSite(ctx, site, camX, camY, viewTime, nearest, showLabels);
  }
  drawShip(ctx, world, camX, camY, viewTime);
  drawOffscreenMarkers(ctx, world, camX, camY);
  if (st.screen === SURVEY_SCREENS.PLAYING) drawScanRing(ctx, world, camX, camY, viewTime);
  drawHud(ctx, world);
  if (st.screen === SURVEY_SCREENS.TITLE) drawTitleScreen(ctx, world);
  else if (st.screen === SURVEY_SCREENS.PAUSED) drawPausedScreen(ctx);
  else if (st.screen === SURVEY_SCREENS.COMPLETE) drawCompleteScreen(ctx, world);
  else if (st.screen === SURVEY_SCREENS.FAILED) drawFailedScreen(ctx, world);
  ctx.restore();
}
