// The HUD and the screens: altitude, speed and heading up top, the ring count
// and objective in the middle, throttle and attitude low down, and the title,
// pause, crash and landing screens over the world.
import { FONT, MISSION, PALETTE } from './config.js';
import { headingDegrees, speedKmh, SCREEN_DONE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE } from './game.js';
import { nextRing } from './world.js';

function panel(ctx, x, y, w, h, radius = 10) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 194, 61, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 11, colour = PALETTE.hudDim) {
  ctx.fillStyle = colour;
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size = 22, colour = PALETTE.hudText) {
  ctx.fillStyle = colour;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function compassPoint(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(deg / 45) % 8];
}

function drawTopBar(ctx, game, w) {
  const plane = game.plane;
  const hdg = headingDegrees(plane);
  panel(ctx, 12, 10, 218, 58);
  label(ctx, 'ALTITUDE', 24, 28);
  value(ctx, `${Math.max(0, Math.round(plane.y))} m`, 24, 54);
  label(ctx, 'SPEED', 118, 28);
  value(ctx, `${speedKmh(plane)}`, 118, 54);
  label(ctx, 'km/h', 168, 54, 11);

  panel(ctx, 238, 10, 132, 58);
  label(ctx, 'HEADING', 250, 28);
  value(ctx, `${String(Math.round(hdg)).padStart(3, '0')}° ${compassPoint(hdg)}`, 250, 54, 19);

  const ring = nextRing(game.world);
  const objective = game.screen === SCREEN_DONE
    ? 'MISSION COMPLETE'
    : ring
      ? (ring.delivery ? `DELIVER TO ${ring.name.toUpperCase()}` : `RING ${game.ringsPassed + 1}/${game.world.totalRings}`)
      : 'LAND ON THE RUNWAY';
  const ow = Math.max(360, ctx.measureText(objective).width + 90);
  panel(ctx, (w - ow) / 2, 10, ow, 58);
  label(ctx, 'OBJECTIVE', (w - ow) / 2 + 14, 28);
  value(ctx, objective, (w - ow) / 2 + 14, 54, 17);
  // Ring pips, tucked at the right of the objective line.
  const pipX = (w + ow) / 2 - 16;
  for (let i = 0; i < game.world.totalRings; i += 1) {
    ctx.fillStyle = i < game.ringsPassed ? PALETTE.ringPassed : 'rgba(255, 247, 232, 0.35)';
    ctx.beginPath();
    ctx.arc(pipX - (game.world.totalRings - 1 - i) * 11, 22, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  panel(ctx, w - 230, 10, 218, 58);
  label(ctx, 'TIME', w - 218, 28);
  const t = Math.max(0, MISSION.timeLimit - game.time);
  value(ctx, `${String(Math.floor(t / 60))}:${String(Math.floor(t % 60)).padStart(2, '0')}`, w - 218, 54, 19, t < 30 ? PALETTE.danger : PALETTE.hudText);
  label(ctx, 'SCORE', w - 128, 28);
  value(ctx, String(game.score), w - 128, 54, 19, PALETTE.hudAccent);
  // Fuel bar under the score panel.
  const fuelW = 218;
  const fuelY = 76;
  ctx.fillStyle = 'rgba(24, 12, 48, 0.55)';
  ctx.beginPath();
  ctx.roundRect(w - 230, fuelY, fuelW, 9, 4);
  ctx.fill();
  ctx.fillStyle = game.plane.fuel < 20 ? PALETTE.danger : PALETTE.hudAccent;
  ctx.beginPath();
  ctx.roundRect(w - 230, fuelY, fuelW * (game.plane.fuel / 100), 9, 4);
  ctx.fill();
  label(ctx, `FUEL ${Math.round(game.plane.fuel)}%`, w - 230, fuelY + 24, 10);
}

function drawThrottle(ctx, game, w, h) {
  const x = 22;
  const y0 = h - 118;
  const barH = 96;
  panel(ctx, x - 8, y0 - 22, 52, barH + 34);
  label(ctx, 'THR', x, y0 - 8, 10);
  ctx.fillStyle = 'rgba(255, 247, 232, 0.2)';
  ctx.fillRect(x + 8, y0, 12, barH);
  const fillH = barH * game.plane.throttle;
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillRect(x + 8, y0 + barH - fillH, 12, fillH);
  label(ctx, `${Math.round(game.plane.throttle * 100)}%`, x - 2, y0 + barH + 14, 10);
}

function drawAttitude(ctx, game, w, h) {
  const cx = w - 62;
  const cy = h - 66;
  const r = 34;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-game.plane.roll);
  ctx.translate(0, game.plane.pitch * r * 2.2);
  ctx.fillStyle = '#3a2a6e';
  ctx.fillRect(-r, -r * 2, r * 2, r * 2);
  ctx.fillStyle = '#c96a3a';
  ctx.fillRect(-r, 0, r * 2, r * 2);
  ctx.fillStyle = 'rgba(255, 247, 232, 0.9)';
  ctx.fillRect(-r, -1, r * 2, 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 194, 61, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker.
  ctx.strokeStyle = PALETTE.hudText;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy);
  ctx.lineTo(cx - 4, cy);
  ctx.moveTo(cx + 4, cy);
  ctx.lineTo(cx + 14, cy);
  ctx.stroke();
  label(ctx, 'ATTITUDE', cx - 26, cy + r + 16, 10);
}

function drawCompassStrip(ctx, game, w, h) {
  const cx = w / 2;
  const cy = h - 26;
  const hdg = headingDegrees(game.plane);
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(cx - 150, cy - 14, 300, 24);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 150, cy - 14, 300, 24);
  ctx.clip();
  for (let d = -60; d <= 60; d += 15) {
    const deg = Math.round((hdg + d) / 15) * 15;
    const shown = ((deg % 360) + 360) % 360;
    const x = cx + (deg - hdg) * 2.2;
    ctx.fillStyle = shown % 90 === 0 ? PALETTE.hudAccent : PALETTE.hudDim;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(shown % 90 === 0 ? compassPoint(shown) : String(shown), x, cy + 4);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ringNext;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16);
  ctx.lineTo(cx - 5, cy - 24);
  ctx.lineTo(cx + 5, cy - 24);
  ctx.closePath();
  ctx.fill();
}

function drawPopups(ctx, game, w, h) {
  ctx.textAlign = 'center';
  let i = 0;
  for (const popup of game.popups) {
    if (game.clock > popup.until) continue;
    const age = 1 - (popup.until - game.clock) / 1.6;
    ctx.globalAlpha = Math.max(0, 1 - age);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(popup.text, w / 2, h * 0.42 - i * 30 - age * 24);
    i += 1;
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, game, w, h) {
  if (!game.banner || game.clock > game.banner.until) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `800 24px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText(game.banner.text, w / 2, h * 0.3);
  ctx.shadowBlur = 0;
}

function centreText(ctx, text, y, size, colour, weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, ctx.canvas.width / 2, y);
}

function drawTitle(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(24, 10, 48, 0.42)';
  ctx.fillRect(0, 0, w, h);
  centreText(ctx, 'LANGIT SENJA', h * 0.26, 54, PALETTE.hudAccent);
  centreText(ctx, 'ISLAND COURIER', h * 0.26 + 44, 26, PALETTE.hudText, 700);
  centreText(ctx, 'Fly the dusk route. Thread every glowing ring, deliver the parcels,', h * 0.44, 17, PALETTE.hudText, 600);
  centreText(ctx, 'and bring her home to the runway before the light — and the fuel — runs out.', h * 0.44 + 24, 17, PALETTE.hudText, 600);
  centreText(ctx, '◀ ▶ / A D  bank      ▲ ▼  climb · dive      W / S  throttle      P  pause      R  restart', h * 0.58, 15, PALETTE.hudDim, 600);
  centreText(ctx, 'Mouse steers too — hold the left button to boost the throttle.', h * 0.58 + 22, 15, PALETTE.hudDim, 600);
  const pulse = 0.65 + 0.35 * Math.sin(game.clock * 3);
  ctx.globalAlpha = pulse;
  centreText(ctx, 'PRESS ENTER OR CLICK TO FLY', h * 0.72, 22, PALETTE.hudText);
  ctx.globalAlpha = 1;
  if (game.best > 0) centreText(ctx, `Best score: ${game.best}`, h * 0.80, 15, PALETTE.hudDim, 600);
}

function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(24, 10, 48, 0.55)';
  ctx.fillRect(0, 0, w, h);
  centreText(ctx, 'PAUSED', h * 0.42, 44, PALETTE.hudText);
  centreText(ctx, 'P or Enter to keep flying — R to start over', h * 0.42 + 36, 16, PALETTE.hudDim, 600);
}

function drawOver(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(24, 10, 48, 0.62)';
  ctx.fillRect(0, 0, w, h);
  centreText(ctx, 'DOWN IN THE SEA', h * 0.34, 44, PALETTE.danger);
  centreText(ctx, game.crashReason, h * 0.34 + 36, 18, PALETTE.hudText, 600);
  centreText(ctx, `Score ${game.score}   ·   Rings ${game.ringsPassed}/${game.world.totalRings}   ·   Best ${Math.max(game.best, game.score)}`, h * 0.48, 17, PALETTE.hudDim, 600);
  centreText(ctx, 'PRESS R TO FLY AGAIN', h * 0.60, 20, PALETTE.hudText);
}

function drawDone(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(24, 10, 48, 0.5)';
  ctx.fillRect(0, 0, w, h);
  centreText(ctx, 'MISSION COMPLETE', h * 0.30, 46, PALETTE.hudAccent);
  centreText(ctx, 'Every parcel delivered. Wheels down on Pulau Rumah as the sun sets.', h * 0.30 + 38, 17, PALETTE.hudText, 600);
  const mins = Math.floor(game.time / 60);
  const secs = Math.floor(game.time % 60);
  centreText(ctx, `Time ${mins}:${String(secs).padStart(2, '0')}   ·   Rings ${game.ringsPassed}/${game.world.totalRings}   ·   Near misses ${game.nearMisses}`, h * 0.46, 17, PALETTE.hudDim, 600);
  centreText(ctx, `FINAL SCORE  ${game.score}`, h * 0.56, 26, PALETTE.hudText);
  centreText(ctx, 'PRESS R TO FLY IT AGAIN', h * 0.68, 18, PALETTE.hudText);
}

export function drawHud(ctx, game, screen, w, h) {
  ctx.textBaseline = 'alphabetic';
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, game, w, h);
    return;
  }
  drawTopBar(ctx, game, w);
  drawThrottle(ctx, game, w, h);
  drawAttitude(ctx, game, w, h);
  drawCompassStrip(ctx, game, w, h);
  drawPopups(ctx, game, w, h);
  // The crash and landing screens carry their own titles; the banner would
  // print over them.
  if (screen !== SCREEN_DONE && screen !== SCREEN_OVER) drawBanner(ctx, game, w, h);
  if (screen === SCREEN_PAUSED) drawPaused(ctx, w, h);
  else if (screen === SCREEN_OVER) drawOver(ctx, game, w, h);
  else if (screen === SCREEN_DONE) drawDone(ctx, game, w, h);
}
