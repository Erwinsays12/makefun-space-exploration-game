// Astral Tide — everything the eye sees: the sector, the ship, the HUD, the log,
// the minimap and the title / pause / end screens. One canvas, drawn every frame;
// the screenshots are frames of this same renderer, nothing staged elsewhere.

import { SURVEY_TARGET, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { mulberry32, range } from './random.js';

// Pre-render the nebulae once: nine soft glows on a world-sized offscreen canvas.
function paintNebulaLayer(sector) {
  const off = document.createElement('canvas');
  off.width = WORLD_W;
  off.height = WORLD_H;
  const g = off.getContext('2d');
  for (const n of sector.nebulae) {
    const grad = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    grad.addColorStop(0, n.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.5;
    g.fillStyle = grad;
    g.beginPath();
    g.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  return off;
}

// Deterministic surface detail per site, computed once and cached on the site.
function siteDetail(site) {
  if (site._detail) return site._detail;
  const rng = mulberry32(site.detailSeed);
  const spots = [];
  const count = site.kind === 'gas' ? 0 : 14;
  for (let i = 0; i < count; i++) {
    spots.push({
      a: rng() * Math.PI * 2,
      d: Math.sqrt(rng()) * 0.8,
      r: range(rng, 0.04, 0.13),
    });
  }
  const bands = [];
  if (site.kind === 'gas') {
    for (let i = 0; i < 7; i++) bands.push({ y: -0.8 + i * 0.27, h: range(rng, 0.08, 0.16), shade: rng() });
  }
  site._detail = { spots, bands };
  return site._detail;
}

// Deterministic jagged outline for an asteroid, cached on the rock.
function rockOutline(rock) {
  if (rock._outline) return rock._outline;
  const rng = mulberry32(rock.jagged);
  const pts = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = rock.r * range(rng, 0.72, 1.08);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  rock._outline = pts;
  return pts;
}

export function createRenderer(canvas, sector) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const nebulaLayer = paintNebulaLayer(sector);

  function circle(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function text(str, x, y, font, color, align = 'left') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  // ---- world ----

  function drawBackground(cam, time) {
    ctx.fillStyle = '#04060e';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.drawImage(nebulaLayer, -cam.x, -cam.y);
    for (const s of sector.stars) {
      const par = s.layer === 0 ? 0.45 : 0.7;
      const x = s.x - cam.x * par;
      const y = s.y - cam.y * par;
      if (x < -4 || x > VIEW_W + 4 || y < -4 || y > VIEW_H + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfe9ff';
      ctx.fillRect(x, y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(cam, time) {
    const st = sector.star;
    const x = st.x - cam.x;
    const y = st.y - cam.y;
    if (x < -320 || x > VIEW_W + 320 || y < -320 || y > VIEW_H + 320) return;
    const pulse = 1 + 0.03 * Math.sin(time * 2.2);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, st.radius * 2.6);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)');
    glow.addColorStop(0.4, 'rgba(255,150,60,0.28)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, st.radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 20, y - 20, 0, x, y, st.radius * pulse);
    body.addColorStop(0, '#fff7d6');
    body.addColorStop(0.55, '#ffd76a');
    body.addColorStop(1, '#ff8c2e');
    circle(x, y, st.radius * pulse, body);
    // Heat warning ring: the range that cooks the hull.
    ctx.strokeStyle = 'rgba(255,90,40,0.35)';
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 320, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    text('SOLARA — heat hazard', x, y + st.radius + 12, '600 12px system-ui, sans-serif', '#ffb08a', 'center');
  }

  function drawSite(site, cam, time, overlay) {
    const x = site.x - cam.x;
    const y = site.y - cam.y;
    if (x < -site.radius - 160 || x > VIEW_W + site.radius + 160) return;
    if (y < -site.radius - 160 || y > VIEW_H + site.radius + 160) return;
    const d = siteDetail(site);

    if (site.kind === 'station') {
      // Port Meridian: a ring station with a spinning dock arm and blinking lights.
      ctx.strokeStyle = '#9fd8ff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, site.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#3f7fb8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, site.radius - 12, 0, Math.PI * 2);
      ctx.stroke();
      const arm = time * 0.5;
      ctx.strokeStyle = '#cfe9ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(arm) * site.radius, y + Math.sin(arm) * site.radius);
      ctx.stroke();
      circle(x, y, 10, '#dfeeff');
      const blink = Math.sin(time * 4) > 0 ? '#ff5a5a' : '#7a2a2a';
      circle(x + Math.cos(arm + 2.4) * site.radius, y + Math.sin(arm + 2.4) * site.radius, 3, blink);
    } else if (site.kind === 'derelict') {
      // Hollow Ark: a broken hull, dark panels, one stubborn red beacon.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.5);
      ctx.fillStyle = '#5d6a74';
      ctx.fillRect(-34, -12, 68, 24);
      ctx.fillStyle = '#39434c';
      ctx.fillRect(-8, -20, 16, 40);
      ctx.fillStyle = '#7d8b96';
      for (let i = 0; i < 4; i++) ctx.fillRect(-30 + i * 16, -8, 10, 16);
      const blink = Math.sin(time * 3) > 0 ? '#ff4444' : '#5a1616';
      circle(30, -14, 3.5, blink);
      ctx.restore();
      ctx.strokeStyle = 'rgba(185,196,204,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, site.radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (site.kind === 'anomaly') {
      // The Choir: concentric singing rings and orbiting glyphs.
      for (let i = 0; i < 3; i++) {
        const rr = site.radius * (0.55 + 0.35 * i) * (1 + 0.08 * Math.sin(time * 2 + i));
        ctx.strokeStyle = `rgba(199,139,255,${0.75 - i * 0.2})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      circle(x, y, 9, '#e9d2ff');
      for (let i = 0; i < 5; i++) {
        const a = time * 0.8 + (i / 5) * Math.PI * 2;
        circle(x + Math.cos(a) * (site.radius + 14), y + Math.sin(a) * (site.radius + 14), 3, '#c78bff');
      }
    } else {
      // Planets: a lit sphere, kind-specific bands or spots, a dark limb.
      const grad = ctx.createRadialGradient(x - site.radius * 0.35, y - site.radius * 0.35, site.radius * 0.1, x, y, site.radius);
      grad.addColorStop(0, lighten(site.color));
      grad.addColorStop(0.6, site.color);
      grad.addColorStop(1, site.glow);
      circle(x, y, site.radius, grad);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, site.radius, 0, Math.PI * 2);
      ctx.clip();
      if (site.kind === 'gas') {
        for (const b of d.bands) {
          ctx.fillStyle = b.shade > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(90,50,10,0.25)';
          ctx.fillRect(x - site.radius, y + b.y * site.radius, site.radius * 2, b.h * site.radius);
        }
        ctx.fillStyle = 'rgba(255,120,80,0.5)';
        ctx.beginPath();
        ctx.ellipse(x + site.radius * 0.3, y + site.radius * 0.3, 22, 11, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (const s of d.spots) {
          const sx = x + Math.cos(s.a) * s.d * site.radius;
          const sy = y + Math.sin(s.a) * s.d * site.radius;
          ctx.fillStyle = site.kind === 'ocean' ? 'rgba(255,255,255,0.35)'
            : site.kind === 'ice' ? 'rgba(255,255,255,0.5)'
            : 'rgba(20,8,4,0.35)';
          ctx.beginPath();
          ctx.arc(sx, sy, s.r * site.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        if (site.kind === 'ocean') {
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.ellipse(x, y - site.radius * 0.82, site.radius * 0.55, site.radius * 0.16, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (site.kind === 'volcanic') {
          ctx.fillStyle = 'rgba(255,190,60,0.8)';
          ctx.beginPath();
          ctx.arc(x - site.radius * 0.3, y + site.radius * 0.2, 5, 0, Math.PI * 2);
          ctx.arc(x + site.radius * 0.25, y - site.radius * 0.35, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Night limb: the far side falls into shadow.
      const shade = ctx.createRadialGradient(x + site.radius * 0.5, y + site.radius * 0.5, site.radius * 0.2, x, y, site.radius * 1.25);
      shade.addColorStop(0, 'rgba(0,0,10,0)');
      shade.addColorStop(1, 'rgba(0,0,10,0.55)');
      ctx.fillStyle = shade;
      ctx.fillRect(x - site.radius, y - site.radius, site.radius * 2, site.radius * 2);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, site.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Name and status, always readable above the body — except under a full-screen
    // overlay (title / end), where the overlay's own text owns the centre.
    if (!overlay) {
      const status = site.surveyed ? '✓ SURVEYED' : site.scanned ? '◉ SCANNED' : site.kind === 'station' ? 'HOME' : '○ UNSURVEYED';
      const statusColor = site.surveyed ? '#7dffa8' : site.scanned ? '#ffd76a' : '#c8d6e8';
      text(site.name.toUpperCase(), x, y - site.radius - 30, '700 13px system-ui, sans-serif', '#f2f6ff', 'center');
      text(status, x, y - site.radius - 13, '600 11px system-ui, sans-serif', statusColor, 'center');
    }
    // Interaction ring while the ship is close enough to survey or dock.
    if (site.nearShip) {
      ctx.strokeStyle = 'rgba(125,255,168,0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(x, y, site.radius + 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawAsteroids(cam) {
    ctx.fillStyle = '#6d7683';
    ctx.strokeStyle = '#3c434d';
    ctx.lineWidth = 1.5;
    for (const a of sector.asteroids) {
      const x = a.x - cam.x;
      const y = a.y - cam.y;
      if (x < -40 || x > VIEW_W + 40 || y < -40 || y > VIEW_H + 40) continue;
      const pts = rockOutline(a);
      ctx.beginPath();
      ctx.moveTo(x + pts[0][0], y + pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(x + pts[i][0], y + pts[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawShip(ship, cam, time, overlay) {
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    // Exhaust trail.
    for (const p of ship.trail) {
      ctx.globalAlpha = Math.max(0, p.life / 0.45) * 0.8;
      ctx.fillStyle = ship.boosting ? '#ffd76a' : '#7dc4ff';
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    // Thruster flame.
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 40) * 4 + (ship.boosting ? 10 : 0);
      ctx.fillStyle = ship.boosting ? '#ffb13c' : '#6db7ff';
      ctx.beginPath();
      ctx.moveTo(-6, 10);
      ctx.lineTo(0, 10 + flick);
      ctx.lineTo(6, 10);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a swept survey skiff, nose up.
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, 10);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a7ea6';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#2f6fb2';
    ctx.beginPath();
    ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(-9, 2, 3, 4);
    ctx.fillRect(6, 2, 3, 4);
    ctx.restore();
    // Ship label — hidden under a full-screen overlay, like the site labels.
    if (!overlay) text('SS KESTREL', x, y + 26, '600 11px system-ui, sans-serif', '#c8d6e8', 'center');
  }

  function drawScanPulse(pulse, cam) {
    if (!pulse || !pulse.active) return;
    const x = pulse.x - cam.x;
    const y = pulse.y - cam.y;
    ctx.strokeStyle = `rgba(125,255,168,${Math.max(0, 1 - pulse.r / pulse.maxR)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, pulse.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125,255,168,0.25)';
    ctx.beginPath();
    ctx.arc(x, y, pulse.r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawWaypoint(waypoint, cam) {
    if (!waypoint) return;
    const x = waypoint.x - cam.x;
    const y = waypoint.y - cam.y;
    ctx.strokeStyle = 'rgba(255,215,106,0.55)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- HUD ----

  function bar(x, y, w, h, frac, fill, label, valueText) {
    ctx.fillStyle = 'rgba(6,12,24,0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    text(label, x + 8, y + 5, '700 11px system-ui, sans-serif', '#eef3fb');
    text(valueText, x + w - 8, y + 5, '700 11px system-ui, sans-serif', '#eef3fb', 'right');
  }

  function drawHud(state) {
    const { ship, data, surveyed, time, scanCooldown, objective, muted } = state;
    // Top bar.
    ctx.fillStyle = 'rgba(4,8,18,0.66)';
    ctx.fillRect(0, 0, VIEW_W, 52);
    bar(14, 12, 210, 22, ship.fuel / 100, ship.fuel < 25 ? '#ff6a4d' : '#4dc3ff', 'FUEL', `${Math.ceil(ship.fuel)}`);
    bar(238, 12, 210, 22, ship.hull / 100, ship.hull < 30 ? '#ff6a4d' : '#7dffa8', 'HULL', `${Math.ceil(ship.hull)}`);
    text(`DATA  ${data}`, 470, 15, '700 15px system-ui, sans-serif', '#ffd76a');
    text(`SURVEYED  ${surveyed}/${SURVEY_TARGET}`, 600, 15, '700 15px system-ui, sans-serif', '#eef3fb');
    const mm = String(Math.floor(time / 60)).padStart(2, '0');
    const ss = String(Math.floor(time % 60)).padStart(2, '0');
    text(`T+${mm}:${ss}`, 780, 15, '700 15px system-ui, sans-serif', '#c8d6e8');
    text(muted ? 'MUTED (M)' : 'SOUND ON (M)', 1180, 15, '600 12px system-ui, sans-serif', '#8fa3bd', 'right');
    // Objective line under the bar.
    text(objective, 14, 60, '600 13px system-ui, sans-serif', '#ffd76a');
    if (scanCooldown > 0) {
      text(`SCAN RECHARGING ${scanCooldown.toFixed(1)}s`, 1180, 60, '600 12px system-ui, sans-serif', '#8fa3bd', 'right');
    }
  }

  function drawLog(logEntries) {
    const panelX = VIEW_W - 316;
    const panelY = 92;
    const panelW = 302;
    const wrapped = [];
    for (const e of logEntries.slice(-6)) wrapped.push(...wrapText(`${e.time}  ${e.text}`, 40));
    const panelH = 30 + wrapped.length * 19;
    ctx.fillStyle = 'rgba(4,8,18,0.66)';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.strokeRect(panelX + 0.5, panelY + 0.5, panelW, panelH);
    text('DISCOVERY LOG', panelX + 12, panelY + 8, '700 12px system-ui, sans-serif', '#ffd76a');
    wrapped.forEach((line, i) => {
      text(line, panelX + 12, panelY + 28 + i * 19, '12px system-ui, sans-serif', '#d7e2f2');
    });
  }

  // Wrap a log line at word boundaries so it never runs past the panel's edge.
  function wrapText(str, max) {
    const words = str.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; }
      else cur = cur ? `${cur} ${w}` : w;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawMinimap(state) {
    const { ship, cam } = state;
    const mapW = 200;
    const mapH = 146;
    const mx = 14;
    const my = VIEW_H - mapH - 14;
    const sx = mapW / WORLD_W;
    const sy = mapH / WORLD_H;
    ctx.fillStyle = 'rgba(4,8,18,0.66)';
    ctx.fillRect(mx, my, mapW, mapH);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.strokeRect(mx + 0.5, my + 0.5, mapW, mapH);
    // Star.
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(mx + sector.star.x * sx, my + sector.star.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const s of sector.sites) {
      ctx.fillStyle = s.surveyed ? '#7dffa8' : s.color;
      ctx.beginPath();
      ctx.arc(mx + s.x * sx, my + s.y * sy, s.kind === 'station' ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const a of sector.asteroids) {
      ctx.fillStyle = 'rgba(160,170,185,0.7)';
      ctx.fillRect(mx + a.x * sx - 1, my + a.y * sy - 1, 2, 2);
    }
    // Viewport rectangle.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx + cam.x * sx, my + cam.y * sy, VIEW_W * sx, VIEW_H * sy);
    // The ship.
    const sxp = mx + ship.x * sx;
    const syp = my + ship.y * sy;
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(sxp, syp);
    ctx.rotate(ship.angle);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text('VEYRA SECTOR', mx, my - 16, '600 11px system-ui, sans-serif', '#8fa3bd');
  }

  function drawSurveyBar(state) {
    if (!state.survey || state.survey.progress <= 0) return;
    const { ship } = state;
    const x = ship.x - state.cam.x;
    const y = ship.y - state.cam.y;
    const w = 170;
    const bx = x - w / 2;
    const by = y - shipRadiusForBar(state) - 34;
    ctx.fillStyle = 'rgba(4,8,18,0.8)';
    ctx.fillRect(bx - 4, by - 18, w + 8, 42);
    text(`SURVEYING ${state.survey.site.name.toUpperCase()}…`, bx, by - 14, '700 11px system-ui, sans-serif', '#7dffa8', 'left');
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(bx, by + 4, w, 8);
    ctx.fillStyle = '#7dffa8';
    ctx.fillRect(bx, by + 4, w * state.survey.progress, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.strokeRect(bx + 0.5, by + 4.5, w, 8);
  }

  function shipRadiusForBar() {
    return 40;
  }

  function drawToasts(toasts, time) {
    toasts.forEach((t, i) => {
      const remain = t.until - time;
      if (remain <= 0) return;
      ctx.globalAlpha = Math.min(1, remain / 0.6);
      const y = 96 + i * 26;
      text(t.text, VIEW_W / 2, y, '700 15px system-ui, sans-serif', t.color, 'center');
      ctx.globalAlpha = 1;
    });
  }

  function drawHints(state) {
    const hints = state.hint ? [state.hint] : [];
    const base = 'WASD / arrows thrust · SHIFT boost · CLICK set course · E scan · F survey / dock · P pause';
    text(base, VIEW_W / 2, VIEW_H - 24, '600 12px system-ui, sans-serif', '#8fa3bd', 'center');
    if (hints.length > 0) {
      text(hints[0], VIEW_W / 2, VIEW_H - 46, '700 14px system-ui, sans-serif', '#7dffa8', 'center');
    }
  }

  function veil(alpha) {
    ctx.fillStyle = `rgba(3,5,12,${alpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function drawTitle(state) {
    veil(0.45);
    text('ASTRAL TIDE', VIEW_W / 2, 130, '800 64px system-ui, sans-serif', '#f2f6ff', 'center');
    text('a survey voyage in the Veyra Sector', VIEW_W / 2, 208, '600 20px system-ui, sans-serif', '#9fc4e8', 'center');
    text('Pilot the survey skiff SS Kestrel. Scan six worlds, a derelict ark and a singing', VIEW_W / 2, 268, '16px system-ui, sans-serif', '#d7e2f2', 'center');
    text('anomaly — then bring the charts home to Port Meridian before the tanks run dry.', VIEW_W / 2, 292, '16px system-ui, sans-serif', '#d7e2f2', 'center');
    text('Fuel is the decision. Every burn buys distance; every survey buys data.', VIEW_W / 2, 330, 'italic 15px system-ui, sans-serif', '#ffd76a', 'center');
    text('WASD / ARROWS thrust      SHIFT boost      CLICK set course', VIEW_W / 2, 396, '600 14px system-ui, sans-serif', '#c8d6e8', 'center');
    text('E scan      F survey / dock      P pause      M mute', VIEW_W / 2, 422, '600 14px system-ui, sans-serif', '#c8d6e8', 'center');
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.globalAlpha = pulse;
    text('PRESS ENTER OR CLICK TO LAUNCH', VIEW_W / 2, 500, '700 18px system-ui, sans-serif', '#7dffa8', 'center');
    ctx.globalAlpha = 1;
  }

  function drawPaused() {
    veil(0.55);
    text('PAUSED', VIEW_W / 2, 300, '800 48px system-ui, sans-serif', '#f2f6ff', 'center');
    text('Press P to resume the voyage', VIEW_W / 2, 366, '16px system-ui, sans-serif', '#c8d6e8', 'center');
  }

  function drawEnd(state) {
    veil(0.6);
    const won = state.phase === 'won';
    text(won ? 'MISSION COMPLETE' : 'VOYAGE LOST', VIEW_W / 2, 150, '800 52px system-ui, sans-serif', won ? '#7dffa8' : '#ff6a4d', 'center');
    text(won ? 'Every site surveyed. The charts are home.' : state.loseReason, VIEW_W / 2, 216, '600 18px system-ui, sans-serif', '#d7e2f2', 'center');
    const mm = String(Math.floor(state.time / 60)).padStart(2, '0');
    const ss = String(Math.floor(state.time % 60)).padStart(2, '0');
    text(`DATA COLLECTED   ${state.data}`, VIEW_W / 2, 290, '700 18px system-ui, sans-serif', '#ffd76a', 'center');
    text(`SITES SURVEYED   ${state.surveyed} / ${SURVEY_TARGET}`, VIEW_W / 2, 322, '700 18px system-ui, sans-serif', '#eef3fb', 'center');
    text(`MISSION TIME   T+${mm}:${ss}`, VIEW_W / 2, 354, '700 18px system-ui, sans-serif', '#eef3fb', 'center');
    text(`HULL ${Math.ceil(state.ship.hull)}%   ·   FUEL ${Math.ceil(state.ship.fuel)}%`, VIEW_W / 2, 386, '600 15px system-ui, sans-serif', '#c8d6e8', 'center');
    text('Press R to fly again', VIEW_W / 2, 452, '700 16px system-ui, sans-serif', '#7dffa8', 'center');
  }

  // ---- frame ----

  function render(state) {
    const cam = state.cam;
    const overlay = state.phase === 'title' || state.phase === 'won' || state.phase === 'lost';
    drawBackground(cam, state.time);
    drawStar(cam, state.time);
    for (const site of sector.sites) drawSite(site, cam, state.time, overlay);
    drawAsteroids(cam);
    drawWaypoint(state.waypoint, cam);
    drawScanPulse(state.scanPulse, cam);
    drawShip(state.ship, cam, state.time, overlay);
    drawSurveyBar(state);
    if (state.phase === 'playing' || state.phase === 'paused') {
      drawHud(state);
      drawLog(state.logEntries);
      drawMinimap(state);
      drawToasts(state.toasts, state.time);
      drawHints(state);
    }
    if (state.phase === 'title') drawTitle(state);
    if (state.phase === 'paused') drawPaused();
    if (state.phase === 'won' || state.phase === 'lost') drawEnd(state);
  }

  return { render };
}

// A brighter tint of a hex colour, for the lit side of a planet.
function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 70);
  const g = Math.min(255, ((n >> 8) & 255) + 70);
  const b = Math.min(255, (n & 255) + 70);
  return `rgb(${r},${g},${b})`;
}
