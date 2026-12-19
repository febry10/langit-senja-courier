// The renderer: a chase view over the archipelago at dusk, drawn in plain
// Canvas 2D. The camera sits behind the plane and looks along its heading;
// the sea, islands, rings and clouds are projected with a simple perspective
// divide, then the whole world is rolled with the plane's bank.
import { PALETTE } from './config.js';
import { createRandom } from './random.js';
import { nextRing } from './world.js';
import { SCREEN_DONE } from './game.js';
import { drawHud } from './hud.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const glitterRandom = createRandom(20261219);
  // Sun glitter: fixed sparkles on the sea along the sun's azimuth line.
  const glitter = [];
  for (let i = 0; i < 140; i += 1) {
    const z = 60 + glitterRandom() * 3200;
    glitter.push({
      x: Math.tan(0.18) * z + (glitterRandom() - 0.5) * (30 + z * 0.16),
      z,
      w: 2 + glitterRandom() * 14,
      a: 0.12 + glitterRandom() * 0.5,
    });
  }

  function project(cam, fwd, right, focal, horizonY, p) {
    const dx = p.x - cam.x;
    const dy = p.y - cam.y;
    const dz = p.z - cam.z;
    const cz = dx * fwd.x + dz * fwd.z;
    if (cz < 3) return null;
    const cx = dx * right.x + dz * right.z;
    const scale = focal / cz;
    return {
      x: canvas.width / 2 + cx * scale,
      y: horizonY - dy * scale,
      scale,
      depth: cz,
    };
  }

  function haze(depth) {
    return Math.max(0.25, Math.min(1, 1.35 - depth / 3800));
  }

  function drawSky(w, h, horizonY) {
    const g = ctx.createLinearGradient(0, 0, 0, horizonY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(-w, -h, w * 3, horizonY + h);
    // The sun's glow band hugs the horizon.
    const glow = ctx.createLinearGradient(0, horizonY - 90, 0, horizonY);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0.55)');
    ctx.fillStyle = glow;
    ctx.fillRect(-w, horizonY - 90, w * 3, 90);
  }

  function drawSun(w, h, horizonY) {
    const x = w * 0.68;
    const y = horizonY - h * 0.17;
    const r = Math.max(26, h * 0.075);
    const halo = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 4.2);
    halo.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    halo.addColorStop(0.4, 'rgba(255, 140, 70, 0.22)');
    halo.addColorStop(1, 'rgba(255, 140, 70, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sunDisc;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawCloud(cam, fwd, right, focal, horizonY, world, clock) {
    const w = canvas.width;
    const list = world.clouds
      .map((c) => ({ c, p: project(cam, fwd, right, focal, horizonY, { x: c.x, y: c.y, z: c.z }) }))
      .filter((item) => item.p && item.p.x > -300 && item.p.x < w + 300);
    list.sort((a, b) => b.p.depth - a.p.depth);
    for (const { c, p } of list) {
      const s = c.size * p.scale;
      if (s < 3) continue;
      ctx.globalAlpha = 0.85 * haze(p.depth);
      for (let i = 0; i < c.puffs; i += 1) {
        const px = p.x + (i - c.puffs / 2) * s * 0.55 + Math.sin(c.seed * 40 + i * 2.4) * s * 0.2;
        const py = p.y + Math.sin(c.seed * 90 + i * 1.7) * s * 0.22;
        const pr = s * (0.42 + 0.14 * Math.sin(c.seed * 30 + i));
        const grad = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
        grad.addColorStop(0, PALETTE.cloudLit);
        grad.addColorStop(1, PALETTE.cloudShade);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(px, py, pr, pr * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSea(w, h, horizonY) {
    const g = ctx.createLinearGradient(0, horizonY, 0, h);
    g.addColorStop(0, PALETTE.seaDeep);
    g.addColorStop(1, PALETTE.seaNear);
    ctx.fillStyle = g;
    ctx.fillRect(-w, horizonY, w * 3, h - horizonY + w);
    // Slow swell lines, darker toward the viewer.
    ctx.strokeStyle = 'rgba(10, 30, 60, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i += 1) {
      const y = horizonY + (h - horizonY) * (0.14 + i * 0.12);
      ctx.beginPath();
      ctx.moveTo(-w, y);
      ctx.bezierCurveTo(w * 0.3, y - 3, w * 0.6, y + 3, w * 2, y);
      ctx.stroke();
    }
  }

  function drawGlitter(cam, fwd, right, focal, horizonY) {
    ctx.fillStyle = PALETTE.seaGlitter;
    for (const spot of glitter) {
      const p = project(cam, fwd, right, focal, horizonY, { x: spot.x, y: 0.5, z: spot.z });
      if (!p || p.y < horizonY || p.y > canvas.height) continue;
      ctx.globalAlpha = spot.a * haze(p.depth);
      const len = Math.max(1.5, spot.w * p.scale);
      ctx.fillRect(p.x - len / 2, p.y, len, 1.6);
    }
    ctx.globalAlpha = 1;
  }

  function drawIsland(cam, fwd, right, focal, horizonY, island) {
    const base = project(cam, fwd, right, focal, horizonY, { x: island.x, y: 0, z: island.z });
    if (!base || base.x < -500 || base.x > canvas.width + 500) return;
    const top = project(cam, fwd, right, focal, horizonY, { x: island.x, y: island.height, z: island.z });
    if (!top) return;
    const rx = island.radius * base.scale;
    if (rx < 2) return;
    const alpha = haze(base.depth);
    ctx.globalAlpha = alpha;
    // Sand ring at the waterline.
    ctx.fillStyle = PALETTE.islandSand;
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, rx, rx * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    // The green mound, lit warm on the sun side, drawn taller than the true
    // hill so it reads as land rather than a flat sandbar from the air.
    const moundH = Math.max(4, (base.y - top.y) * 1.5);
    const grad = ctx.createLinearGradient(base.x - rx, 0, base.x + rx, 0);
    grad.addColorStop(0, PALETTE.islandGrass);
    grad.addColorStop(0.62, PALETTE.islandGrassLit);
    grad.addColorStop(1, PALETTE.islandGrass);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(base.x - rx * 0.94, base.y);
    ctx.quadraticCurveTo(base.x - rx * 0.55, base.y - moundH * 1.25, base.x, base.y - moundH);
    ctx.quadraticCurveTo(base.x + rx * 0.55, base.y - moundH * 1.25, base.x + rx * 0.94, base.y);
    ctx.closePath();
    ctx.fill();
    // A rocky crown on the taller hills.
    if (island.height > 34) {
      ctx.fillStyle = PALETTE.islandRock;
      ctx.beginPath();
      ctx.moveTo(base.x - rx * 0.22, base.y - moundH * 0.82);
      ctx.quadraticCurveTo(base.x, base.y - moundH * 1.08, base.x + rx * 0.22, base.y - moundH * 0.82);
      ctx.quadraticCurveTo(base.x, base.y - moundH * 0.68, base.x - rx * 0.22, base.y - moundH * 0.82);
      ctx.fill();
    }
    // Palm trees on the nearer isles, kept small so a big island close up
    // does not grow a forest of giants.
    if (rx > 26 && rx < 260) {
      for (let i = 0; i < island.palms; i += 1) {
        const t = (i + 0.5) / Math.max(1, island.palms);
        const px = base.x + (t - 0.5) * rx * 1.5;
        const py = base.y - moundH * (0.25 + 0.55 * Math.sin(island.seed * 20 + i * 2.7));
        const s = Math.max(2, Math.min(rx * 0.14, 13));
        ctx.strokeStyle = PALETTE.palmTrunk;
        ctx.lineWidth = Math.max(1, s * 0.14);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + s * 0.2, py - s * 0.7, px + s * 0.35, py - s);
        ctx.stroke();
        ctx.strokeStyle = PALETTE.palmLeaf;
        ctx.lineWidth = Math.max(1, s * 0.12);
        for (let leaf = 0; leaf < 5; leaf += 1) {
          const a = -Math.PI * (0.15 + leaf * 0.18);
          ctx.beginPath();
          ctx.moveTo(px + s * 0.35, py - s);
          ctx.quadraticCurveTo(
            px + s * 0.35 + Math.cos(a) * s * 0.7,
            py - s + Math.sin(a) * s * 0.55,
            px + s * 0.35 + Math.cos(a) * s * 1.05,
            py - s + Math.sin(a) * s * 0.85,
          );
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRunway(cam, fwd, right, focal, horizonY, runway, clock) {
    const hw = runway.width / 2;
    const z0 = runway.z - runway.length / 2;
    const z1 = runway.z + runway.length / 2;
    const corners = [
      project(cam, fwd, right, focal, horizonY, { x: runway.x - hw, y: 1, z: z0 }),
      project(cam, fwd, right, focal, horizonY, { x: runway.x + hw, y: 1, z: z0 }),
      project(cam, fwd, right, focal, horizonY, { x: runway.x + hw, y: 1, z: z1 }),
      project(cam, fwd, right, focal, horizonY, { x: runway.x - hw, y: 1, z: z1 }),
    ];
    if (corners.some((c) => !c)) return;
    ctx.globalAlpha = haze(corners[0].depth);
    ctx.fillStyle = '#2c2c3e';
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.fill();
    // Centre dashes.
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = Math.max(1, corners[0].scale * 1.2);
    for (let z = z0 + 20; z < z1 - 10; z += 40) {
      const a = project(cam, fwd, right, focal, horizonY, { x: runway.x, y: 1.2, z });
      const b = project(cam, fwd, right, focal, horizonY, { x: runway.x, y: 1.2, z: z + 18 });
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Edge lights, blinking warm.
    const blink = 0.55 + 0.45 * Math.sin(clock * 3);
    ctx.fillStyle = `rgba(255, 194, 61, ${blink})`;
    for (let z = z0; z <= z1; z += 42) {
      for (const side of [-1, 1]) {
        const p = project(cam, fwd, right, focal, horizonY, { x: runway.x + side * hw, y: 1.5, z });
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.5, p.scale * 1.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRing(cam, fwd, right, focal, horizonY, ring, isNext, clock) {
    const p = project(cam, fwd, right, focal, horizonY, { x: ring.x, y: ring.y, z: ring.z });
    if (!p) return;
    const rx = ring.radius * p.scale;
    if (rx < 1.5) return;
    const ry = rx * 0.94;
    const colour = ring.passed
      ? PALETTE.ringPassed
      : ring.delivery
        ? PALETTE.ringDelivery
        : PALETTE.ringNext;
    ctx.globalAlpha = ring.passed ? 0.35 * haze(p.depth) : haze(p.depth);
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(2, rx * (isNext ? 0.11 : 0.08));
    if (isNext) {
      const pulse = 1 + 0.08 * Math.sin(clock * 4);
      ctx.shadowColor = colour;
      ctx.shadowBlur = rx * 0.35 * pulse;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.14 * pulse, ry * 1.14 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Distance to the next ring, under it.
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `600 ${Math.max(11, rx * 0.28)}px ${'Trebuchet MS, sans-serif'}`;
      ctx.textAlign = 'center';
      const dist = Math.round(p.depth);
      ctx.fillText(`${dist} m`, p.x, p.y + ry + Math.max(14, rx * 0.3));
    }
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Inner glow ring for the target.
    ctx.globalAlpha *= 0.6;
    ctx.lineWidth = Math.max(1, rx * 0.03);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    return p;
  }

  function drawNextRingArrow(w, h, p, clock) {
    if (!p) return;
    const margin = 46;
    const cx = Math.max(margin, Math.min(w - margin, p.x));
    const cy = Math.max(90, Math.min(h - 90, p.y));
    const onScreen = p.x >= 0 && p.x <= w && p.y >= 40 && p.y <= h - 20;
    if (onScreen) return;
    const bounce = Math.sin(clock * 5) * 5;
    ctx.save();
    ctx.translate(cx, cy + bounce);
    ctx.rotate(Math.atan2(p.y - cy, p.x - cx));
    ctx.fillStyle = PALETTE.ringNext;
    ctx.shadowColor = PALETTE.ringNext;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPlane(w, h, plane, clock) {
    const cx = w / 2;
    const cy = h * 0.68 + Math.sin(clock * 2.1) * 2;
    const s = Math.min(w, h) / 480;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plane.roll * 0.85);
    ctx.scale(s, s);
    // Sun rim light on the right edge.
    const body = PALETTE.planeBody;
    const stripe = PALETTE.planeStripe;
    // Wings: long, slightly swept, seen from behind and above.
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(-118, 6);
    ctx.quadraticCurveTo(-70, -6, -16, -2);
    ctx.lineTo(16, -2);
    ctx.quadraticCurveTo(70, -6, 118, 6);
    ctx.quadraticCurveTo(70, 12, 16, 12);
    ctx.lineTo(-16, 12);
    ctx.quadraticCurveTo(-70, 12, -118, 6);
    ctx.closePath();
    ctx.fill();
    // Wing sunset stripe.
    ctx.fillStyle = stripe;
    ctx.fillRect(-118, 2, 236, 3);
    // Fuselage: tapering toward the nose (up-screen, away from the viewer).
    const fus = ctx.createLinearGradient(-14, 26, 14, -58);
    fus.addColorStop(0, '#d8cbb2');
    fus.addColorStop(0.6, body);
    fus.addColorStop(1, '#fff8e6');
    ctx.fillStyle = fus;
    ctx.beginPath();
    ctx.moveTo(-15, 28);
    ctx.quadraticCurveTo(-17, -8, -9, -52);
    ctx.quadraticCurveTo(0, -60, 9, -52);
    ctx.quadraticCurveTo(17, -8, 15, 28);
    ctx.quadraticCurveTo(0, 36, -15, 28);
    ctx.closePath();
    ctx.fill();
    // Cockpit hump and windscreen glint.
    ctx.fillStyle = '#274b63';
    ctx.beginPath();
    ctx.ellipse(0, -34, 7, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 220, 150, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-2, -38, 2.6, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Sunset stripe down the fuselage.
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(-15, 20);
    ctx.quadraticCurveTo(-16, -6, -9, -44);
    ctx.lineTo(-5, -44);
    ctx.quadraticCurveTo(-11, -6, -10, 20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(15, 20);
    ctx.quadraticCurveTo(16, -6, 9, -44);
    ctx.lineTo(5, -44);
    ctx.quadraticCurveTo(11, -6, 10, 20);
    ctx.closePath();
    ctx.fill();
    // Tailplane and fin, closest to the viewer.
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(-34, 30);
    ctx.lineTo(34, 30);
    ctx.lineTo(26, 38);
    ctx.lineTo(-26, 38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(-7, 26);
    ctx.lineTo(0, 52);
    ctx.lineTo(7, 26);
    ctx.closePath();
    ctx.fill();
    // Spinning prop, a faint disc at the nose.
    ctx.fillStyle = 'rgba(255, 244, 214, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, -56, 3.2, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Navigation lights: red port, green starboard, white strobe.
    const strobe = 0.4 + 0.6 * (Math.sin(clock * 6) > 0 ? 1 : 0.2);
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(-118, 6, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4dff88';
    ctx.beginPath();
    ctx.arc(118, 6, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${strobe})`;
    ctx.beginPath();
    ctx.arc(0, 52, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawVignette(w, h) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(20, 8, 40, 0)');
    g.addColorStop(1, 'rgba(20, 8, 40, 0.38)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function draw(game, screen) {
    const w = canvas.width;
    const h = canvas.height;
    const plane = game.plane;
    const world = game.world;
    const focal = h * 1.15;
    const horizonY = h * 0.55 + Math.tan(plane.pitch) * focal * 0.8;
    const fwd = { x: Math.sin(plane.heading), z: Math.cos(plane.heading) };
    const right = { x: Math.cos(plane.heading), z: -Math.sin(plane.heading) };
    // After landing, lift the camera for a victory view over the island
    // instead of staring at the sand from wheel height.
    const camY = screen === SCREEN_DONE ? plane.y + 58 : plane.y + 4.4;
    const cam = {
      x: plane.x - fwd.x * 15 + right.x * 2.5,
      y: camY,
      z: plane.z - fwd.z * 15 + right.z * 2.5,
    };

    ctx.save();
    ctx.translate(w / 2, horizonY);
    ctx.rotate(-plane.roll * 0.9);
    ctx.translate(-w / 2, -horizonY);
    drawSky(w, h, horizonY);
    drawSun(w, h, horizonY);
    drawSea(w, h, horizonY);
    drawGlitter(cam, fwd, right, focal, horizonY);
    drawCloud(cam, fwd, right, focal, horizonY, world, game.clock);

    const farFirst = [...world.islands].sort((a, b) => b.z - a.z);
    for (const island of farFirst) drawIsland(cam, fwd, right, focal, horizonY, island);
    drawRunway(cam, fwd, right, focal, horizonY, world.runway, game.clock);

    const ring = nextRing(world);
    const ringsFar = [...world.rings].sort((a, b) => b.z - a.z);
    let nextPos = null;
    for (const r of ringsFar) {
      const p = drawRing(cam, fwd, right, focal, horizonY, r, r === ring, game.clock);
      if (r === ring) nextPos = p;
    }
    ctx.restore();

    drawPlane(w, h, plane, game.clock);
    drawNextRingArrow(w, h, nextPos, game.clock);
    drawVignette(w, h);
    drawHud(ctx, game, screen, w, h);
  }

  return { draw };
}
