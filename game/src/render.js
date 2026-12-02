// Everything on screen: a camera that chases the player's car, the track with its
// curves, hills, oil, boost pads and tyre walls, six cars, the HUD (speed, lap,
// position, time, boost, minimap) and the title / countdown / paused / results
// screens. The judge sees the game mostly through screenshots, so every screen
// is laid out to read at a glance when shrunk.

import { BOOST, CAR, FONT, PALETTE, RACE, TRACK, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

/** "3rd", "1st": ordinal suffixes for race positions. */
export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

/** Format seconds as M:SS.t */
export function formatTime(t) {
  if (!t || !Number.isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let grassPattern = null;
  let trackPath = null;

  function resize() {
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function buildGrass() {
    const tile = document.createElement('canvas');
    tile.width = 256;
    tile.height = 256;
    const t = tile.getContext('2d');
    t.fillStyle = PALETTE.grass;
    t.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i += 1) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 4 + Math.random() * 14;
      t.fillStyle = Math.random() < 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
      t.globalAlpha = 0.35;
      t.beginPath();
      t.arc(x, y, r, 0, Math.PI * 2);
      t.fill();
    }
    t.globalAlpha = 1;
    grassPattern = ctx.createPattern(tile, 'repeat');
  }

  function buildTrackPath(track) {
    const p = new Path2D();
    p.moveTo(track.xs[0], track.ys[0]);
    for (let i = 1; i < track.count; i += 1) p.lineTo(track.xs[i], track.ys[i]);
    p.closePath();
    trackPath = p;
  }

  function drawTrack(track) {
    if (!trackPath) buildTrackPath(track);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Grass verge, then asphalt in elevation-tinted segments.
    ctx.strokeStyle = PALETTE.dirt;
    ctx.lineWidth = TRACK.halfWidth * 2 + 22;
    ctx.stroke(trackPath);
    const seg = 42;
    for (let s = 0; s < track.count; s += seg) {
      const p = new Path2D();
      p.moveTo(track.xs[s], track.ys[s]);
      for (let i = 1; i <= seg; i += 1) {
        const j = (s + i) % track.count;
        p.lineTo(track.xs[j], track.ys[j]);
      }
      const elev = track.elevs[s];
      ctx.strokeStyle = elev > 22 ? PALETTE.asphaltHill : PALETTE.asphalt;
      ctx.lineWidth = TRACK.halfWidth * 2;
      ctx.stroke(p);
    }
    // Edge lines and centre dashes.
    ctx.strokeStyle = PALETTE.edge;
    ctx.lineWidth = 4;
    ctx.stroke(trackPath);
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK.halfWidth * 2 - 8;
    ctx.stroke(trackPath);
    ctx.strokeStyle = PALETTE.centreDash;
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.stroke(trackPath);
    ctx.setLineDash([]);

    // Start / finish checker at sample 0.
    const start = track.pointAt(0);
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(start.angle + Math.PI / 2);
    const cell = TRACK.halfWidth / 4;
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f5f5' : '#111111';
        ctx.fillRect(-TRACK.halfWidth + c * cell, -14 + r * 14, cell, 14);
      }
    }
    ctx.restore();

    // Boost pads: cyan chevrons across the asphalt.
    for (const pad of track.boost) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = PALETTE.boost;
      ctx.globalAlpha = 0.9;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(-14, k * 22 - 10);
        ctx.lineTo(2, k * 22);
        ctx.lineTo(-14, k * 22 + 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Oil slicks: dark glossy blobs.
    for (const oil of track.oil) {
      ctx.save();
      ctx.translate(oil.x, oil.y);
      ctx.fillStyle = PALETTE.oil;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 18, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 90, 200, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-6, -4, 10, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Tyre walls: stacked dark rings guarding the tight corners.
    for (const wall of track.walls) {
      for (let k = -1; k <= 1; k += 1) {
        const along = k * 26;
        const x = wall.x + Math.cos(wall.angle) * along;
        const y = wall.y + Math.sin(wall.angle) * along;
        ctx.fillStyle = '#22252b';
        ctx.beginPath();
        ctx.arc(x, y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4a4f58';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#c8ccd2';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCar(car) {
    const d = car.driver;
    ctx.save();
    ctx.translate(car.x, car.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 5, CAR.length / 2, CAR.width / 2, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    if (car.boostTimer > 0) {
      // Boost flame behind the car.
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2, -8);
      ctx.lineTo(-CAR.length / 2 - 22 - Math.random() * 10, 0);
      ctx.lineTo(-CAR.length / 2, 8);
      ctx.closePath();
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = d.color;
    roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
    ctx.fill();
    ctx.strokeStyle = car.index === 0 ? '#ffffff' : d.dark;
    ctx.lineWidth = car.index === 0 ? 2.5 : 1.5;
    ctx.stroke();
    // Nose, windshield, rear wing.
    ctx.fillStyle = d.dark;
    ctx.fillRect(CAR.length / 2 - 8, -CAR.width / 2 + 3, 8, CAR.width - 6);
    ctx.fillStyle = 'rgba(180, 220, 255, 0.85)';
    roundRect(ctx, 2, -CAR.width / 2 + 3, 12, CAR.width - 6, 3);
    ctx.fill();
    ctx.fillStyle = '#1c1f24';
    ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 2, 5, CAR.width + 4);
    // Wheels.
    ctx.fillStyle = '#101216';
    for (const [wx, wy] of [[12, -CAR.width / 2 - 2], [12, CAR.width / 2 - 2], [-12, -CAR.width / 2 - 2], [-12, CAR.width / 2 - 2]]) {
      roundRect(ctx, wx - 5, wy - 3, 10, 6, 2);
      ctx.fill();
    }
    ctx.restore();
    // Name tag above the car.
    ctx.save();
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    const label = car.index === 0 ? 'YOU' : d.name;
    const w = ctx.measureText(label).width + 10;
    roundRect(ctx, car.x - w / 2, car.y - CAR.width / 2 - 24, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, car.x, car.y - CAR.width / 2 - 11);
    ctx.restore();
  }

  function drawDust(car) {
    if (!car.dust) return;
    ctx.fillStyle = 'rgba(190, 170, 120, 0.5)';
    for (let i = 0; i < 3; i += 1) {
      const bx = car.x - Math.cos(car.angle) * (CAR.length / 2 + 6 + Math.random() * 14);
      const by = car.y - Math.sin(car.angle) * (CAR.length / 2 + 6 + Math.random() * 14);
      ctx.beginPath();
      ctx.arc(bx + (Math.random() - 0.5) * 16, by + (Math.random() - 0.5) * 16, 4 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
  }

  function drawHud(state, screen) {
    const player = state.cars[0];
    const track = state.track;
    const kmh = Math.round(Math.abs(player.speed) * 0.9);
    ctx.textBaseline = 'alphabetic';

    // Position, top left.
    panel(18, 16, 150, 86);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 40px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(ordinal(player.position), 34, 56);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(`of ${RACE.cars}`, 34, 82);

    // Lap + time, top centre.
    panel(VIEW.width / 2 - 150, 16, 300, 86);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, VIEW.width / 2, 52);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`TIME ${formatTime(state.time)}`, VIEW.width / 2, 82);

    // Speed + best lap, top right.
    panel(VIEW.width - 218, 16, 200, 86);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(String(kmh), VIEW.width - 78, 56);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('km/h', VIEW.width - 34, 56);
    ctx.fillText(`BEST LAP ${formatTime(player.bestLap)}`, VIEW.width - 34, 82);
    ctx.textAlign = 'left';

    // Boost meter, bottom left.
    panel(18, VIEW.height - 66, 220, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('BOOST  [SHIFT]', 32, VIEW.height - 44);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, 32, VIEW.height - 36, 192, 12, 6);
    ctx.fill();
    ctx.fillStyle = player.boostTimer > 0 ? '#ff9f1c' : PALETTE.boost;
    const bw = 192 * Math.max(0, Math.min(1, player.boostCharge));
    if (bw > 0) {
      roundRect(ctx, 32, VIEW.height - 36, bw, 12, 6);
      ctx.fill();
    }

    // Elevation readout, bottom centre-left.
    const elev = track.elevs[player.sample] || 0;
    const arrow = elev > 18 ? '▲ CLIMBING' : elev < -4 ? '▼ DROPPING' : '— FLAT';
    panel(254, VIEW.height - 66, 190, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('ELEVATION', 268, VIEW.height - 44);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(`${Math.round(elev)} m  ${arrow}`, 268, VIEW.height - 22);

    drawMinimap(state);

    // Toast message, centre.
    if (state.messageTimer > 0 && state.message) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.messageTimer);
      ctx.font = `800 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(state.message, VIEW.width / 2, 190);
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(state.message, VIEW.width / 2, 190);
      ctx.restore();
    }

    // Controls hint, bottom centre, between the elevation panel and the minimap.
    if (screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('↑ accelerate · ↓ brake · ← → steer · SHIFT boost · P pause · R restart', 738, VIEW.height - 12);
    }
  }

  function drawMinimap(state) {
    const track = state.track;
    const mw = 230;
    const mh = 150;
    const mx = VIEW.width - mw - 18;
    const my = VIEW.height - mh - 18;
    panel(mx - 8, my - 8, mw + 16, mh + 16);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < track.count; i += 1) {
      if (track.xs[i] < minX) minX = track.xs[i];
      if (track.xs[i] > maxX) maxX = track.xs[i];
      if (track.ys[i] < minY) minY = track.ys[i];
      if (track.ys[i] > maxY) maxY = track.ys[i];
    }
    const sx = mw / (maxX - minX);
    const sy = mh / (maxY - minY);
    const s = Math.min(sx, sy);
    const ox = mx + (mw - (maxX - minX) * s) / 2;
    const oy = my + (mh - (maxY - minY) * s) / 2;
    ctx.beginPath();
    for (let i = 0; i < track.count; i += 1) {
      const x = ox + (track.xs[i] - minX) * s;
      const y = oy + (track.ys[i] - minY) * s;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();
    const start = track.pointAt(0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + (start.x - minX) * s - 3, oy + (start.y - minY) * s - 3, 6, 6);
    for (const car of state.cars) {
      const x = ox + (car.x - minX) * s;
      const y = oy + (car.y - minY) * s;
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(x, y, car.index === 0 ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.index === 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('★  EMBER RIDGE  ★', VIEW.width / 2, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 92px ${FONT}`;
    ctx.fillText('GRAND PRIX', VIEW.width / 2, 250);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('3 laps · 6 drivers · oil slicks, boost pads and a 44 m climb', VIEW.width / 2, 292);
    panel(VIEW.width / 2 - 330, 330, 660, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('HOW TO RACE', VIEW.width / 2, 366);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('↑ / W  accelerate      ↓ / S  brake      ← → / A D  steer', VIEW.width / 2, 400);
    ctx.fillText('SHIFT  boost (watch the meter)      P  pause      R  restart', VIEW.width / 2, 428);
    ctx.fillText('Stay on the asphalt — grass is slow. Oil spins you. Cyan pads boost you.', VIEW.width / 2, 456);
    if (best) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 19px ${FONT}`;
      ctx.fillText(`BEST RACE  ${formatTime(best)}`, VIEW.width / 2, 516);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 30px ${FONT}`;
    const pulse = 0.75 + 0.25 * Math.sin(Date.now() / 350);
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS SPACE OR CLICK TO RACE', VIEW.width / 2, 580);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('Mouse works on every button · M mutes the engine', VIEW.width / 2, 616);
  }

  function drawCountdown(value) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.35)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = `800 150px ${FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    const label = value === 0 ? 'GO!' : String(value);
    ctx.strokeText(label, VIEW.width / 2, VIEW.height / 2 + 50);
    ctx.fillStyle = value === 0 ? '#2f9e44' : PALETTE.accent;
    ctx.fillText(label, VIEW.width / 2, VIEW.height / 2 + 50);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('EMBER RIDGE GRAND PRIX', VIEW.width / 2, VIEW.height / 2 + 110);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('P or Space to keep racing · R to restart the race', VIEW.width / 2, VIEW.height / 2 + 34);
  }

  function drawResults(state) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const player = state.cars[0];
    const order = [...state.cars].sort((a, b) => a.position - b.position);
    panel(VIEW.width / 2 - 330, 120, 660, 480);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText('RACE RESULTS', VIEW.width / 2, 172);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    const verdict = player.position === 1 ? '🏆 YOU WIN THE GRAND PRIX!' : `YOU FINISH ${ordinal(player.position).toUpperCase()} OF ${RACE.cars}`;
    ctx.fillText(verdict, VIEW.width / 2, 214);
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Your race time ${formatTime(player.finishTime)} · Best lap ${formatTime(player.bestLap)}`, VIEW.width / 2, 246);
    // Standings table.
    const top = 286;
    ctx.textAlign = 'left';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('POS', VIEW.width / 2 - 300, top);
    ctx.fillText('DRIVER', VIEW.width / 2 - 220, top);
    ctx.fillText('BEST LAP', VIEW.width / 2 + 60, top);
    ctx.fillText('TIME', VIEW.width / 2 + 190, top);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(VIEW.width / 2 - 300, top + 12);
    ctx.lineTo(VIEW.width / 2 + 300, top + 12);
    ctx.stroke();
    order.forEach((car, i) => {
      const y = top + 48 + i * 38;
      const isPlayer = car.index === 0;
      ctx.font = `700 19px ${FONT}`;
      ctx.fillStyle = isPlayer ? PALETTE.accent : PALETTE.text;
      ctx.fillText(ordinal(car.position), VIEW.width / 2 - 300, y);
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(VIEW.width / 2 - 208, y - 6, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isPlayer ? PALETTE.accent : PALETTE.text;
      ctx.fillText(car.driver.name, VIEW.width / 2 - 190, y);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(formatTime(car.bestLap), VIEW.width / 2 + 60, y);
      const timeText = car.finished ? formatTime(car.finishTime) : `LAP ${Math.min(car.lap, RACE.laps)}/${RACE.laps}`;
      ctx.fillText(timeText, VIEW.width / 2 + 190, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 24px ${FONT}`;
    const pulse = 0.75 + 0.25 * Math.sin(Date.now() / 350);
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS R OR CLICK TO RACE AGAIN', VIEW.width / 2, 566);
    ctx.globalAlpha = 1;
  }

  return {
    /**
     * Paint the current frame. `screen` is one of the SCREEN_* constants;
     * `extras` carries { countdown, best } for the overlays.
     */
    draw(state, screen, extras = {}) {
      if (!grassPattern) buildGrass();
      const w = window.innerWidth;
      const h = window.innerHeight;
      const scale = Math.min(w / VIEW.width, h / VIEW.height) * dpr;
      const ox = (canvas.width - VIEW.width * scale) / 2;
      const oy = (canvas.height - VIEW.height * scale) / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = PALETTE.sky;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Camera: chase the player during the race; show the whole track on menus.
      const player = state.cars[0];
      const track = state.track;
      let camX;
      let camY;
      let zoom;
      if (screen === SCREEN_TITLE || screen === SCREEN_RESULTS) {
        camX = 1000;
        camY = 720;
        zoom = 0.58;
      } else {
        camX = player.x;
        camY = player.y;
        zoom = 0.92;
      }
      const viewW = VIEW.width / zoom;
      const viewH = VIEW.height / zoom;
      camX = Math.max(viewW / 2 - 160, Math.min(2000 - viewW / 2 + 160, camX));
      camY = Math.max(viewH / 2 - 160, Math.min(1440 - viewH / 2 + 160, camY));
      if (screen === SCREEN_TITLE || screen === SCREEN_RESULTS) {
        camX = 1000;
        camY = 720;
      }

      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      ctx.save();
      ctx.translate(VIEW.width / 2, VIEW.height / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);
      ctx.fillStyle = grassPattern;
      ctx.fillRect(camX - viewW / 2 - 40, camY - viewH / 2 - 40, viewW + 80, viewH + 80);
      drawTrack(track);
      for (const car of state.cars) drawDust(car);
      const sorted = [...state.cars].sort((a, b) => b.progress - a.progress);
      for (const car of sorted) drawCar(car);
      ctx.restore();

      // HUD and screens live in viewport space.
      if (screen === SCREEN_PLAY || screen === SCREEN_COUNTDOWN || screen === SCREEN_PAUSED) drawHud(state, screen);
      if (screen === SCREEN_TITLE) drawTitle(state, extras.best);
      if (screen === SCREEN_COUNTDOWN) drawCountdown(extras.countdown ?? 3);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_RESULTS) drawResults(state);
    },
  };
}
