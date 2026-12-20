// hud.js — the lit instruments: compass tape, altitude and speed tapes, and
// the panel of round gauges along the bottom of the screen.

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(8,20,34,0.84)'; ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,240,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function label(ctx, text, x, y, size = 13, colour = '#bfe0f2', align = 'center', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia,serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawCompass(ctx, state, W) {
  const cx = W / 2, y = 30, half = 230;
  panel(ctx, cx - half - 14, 10, half * 2 + 28, 42, 10);
  ctx.save(); ctx.beginPath(); ctx.rect(cx - half, 12, half * 2, 38); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const heading = ((Math.round(state.heading / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (d - (state.heading % 5)) * 3.1;
    const major = heading % 45 === 0;
    ctx.strokeStyle = major ? '#ffd76a' : 'rgba(200,230,250,0.7)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, major ? 26 : 33); ctx.stroke();
    if (major) label(ctx, names[heading], x, 19, 14, '#ffe9ad', 'center', true);
    else if (heading % 30 === 0) label(ctx, String(heading / 10).padStart(2, '0'), x, 19, 11, '#9fc6de');
  }
  ctx.restore();
  ctx.fillStyle = '#ffc63f';
  ctx.beginPath(); ctx.moveTo(cx - 7, 52); ctx.lineTo(cx + 7, 52); ctx.lineTo(cx, 62); ctx.closePath(); ctx.fill();
  label(ctx, `HDG ${String(Math.round(state.heading) % 360).padStart(3, '0')}°`, cx, 74, 15, '#ffffff', 'center', true);
}

function tape(ctx, x, y, h, value, step, title, unit, colour) {
  panel(ctx, x, y, 86, h, 10);
  label(ctx, title, x + 43, y + 16, 12, '#9fc6de', 'center', true);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 28, 80, h - 62); ctx.clip();
  const centre = y + h / 2 + 8;
  const base = Math.round(value / step) * step;
  for (let i = -6; i <= 6; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const ty = centre - (v - value) * (46 / step);
    ctx.strokeStyle = 'rgba(200,230,250,0.65)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x + 8, ty); ctx.lineTo(x + 24, ty); ctx.stroke();
    label(ctx, String(v), x + 56, ty, 13, '#dceef8');
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(x + 84, centre - 8); ctx.lineTo(x + 96, centre); ctx.lineTo(x + 84, centre + 8); ctx.closePath(); ctx.fill();
  panel(ctx, x + 8, y + h - 36, 70, 28, 7);
  label(ctx, `${Math.round(value)} ${unit}`, x + 43, y + h - 21, 15, '#ffffff', 'center', true);
}

export function drawTapes(ctx, state, W, H) {
  tape(ctx, 18, 150, 330, state.alt, 50, 'ALTITUDE', 'm', '#57e389');
  tape(ctx, W - 104, 150, 330, state.speed * 3.6, 20, 'AIRSPEED', 'km/h', '#ffc63f');
}

function gauge(ctx, cx, cy, r, title, frac, colour, text) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.fillStyle = '#10233a'; ctx.fill();
  ctx.strokeStyle = 'rgba(190,225,250,0.8)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, 7);
  ctx.strokeStyle = 'rgba(120,170,205,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
    ctx.strokeStyle = i % 5 === 0 ? '#ffe9ad' : 'rgba(200,230,250,0.7)';
    ctx.lineWidth = i % 5 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16));
    ctx.stroke();
  }
  const needle = Math.PI * 0.78 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.44;
  ctx.strokeStyle = colour; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 13), cy + Math.sin(needle) * (r - 13)); ctx.stroke();
  ctx.fillStyle = '#e8f4ff'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, 7); ctx.fill();
  label(ctx, title, cx, cy + r * 0.52, 10.5, '#9fc6de', 'center', true);
  if (text) label(ctx, text, cx, cy + r * 0.78, 12, '#ffffff', 'center', true);
}

function horizonGauge(ctx, cx, cy, r, state) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-state.roll * 0.9);
  const off = state.pitch * 90;
  ctx.fillStyle = '#3d8fd1'; ctx.fillRect(-r - 6, -r - 6 + off, r * 2 + 12, r + 6);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-r - 6, off, r * 2 + 12, r + 6);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r, off - 1.4, r * 2, 2.8);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.strokeStyle = 'rgba(190,225,250,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffc63f'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx - r * 0.2, cy + 7);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.2, cy + 7);
  ctx.stroke();
  ctx.fillStyle = '#ffc63f'; ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, 7); ctx.fill();
  label(ctx, 'ATTITUDE', cx, cy + r + 13, 10.5, '#9fc6de', 'center', true);
}

export function drawPanel(ctx, state, W, H) {
  const y = H - 118;
  panel(ctx, W / 2 - 330, y, 660, 106, 16);
  gauge(ctx, W / 2 - 262, y + 50, 40, 'SPEED', (state.speed * 3.6) / 320, '#ffc63f', `${Math.round(state.speed * 3.6)}`);
  gauge(ctx, W / 2 - 168, y + 50, 40, 'ALT m', state.alt / 900, '#57e389', `${Math.round(state.alt)}`);
  horizonGauge(ctx, W / 2 - 62, y + 46, 38, state);
  gauge(ctx, W / 2 + 46, y + 50, 40, 'FUEL', state.fuel / 100, state.fuel < 22 ? '#ff6a55' : '#6fd3ff', `${Math.round(state.fuel)}%`);
  gauge(ctx, W / 2 + 140, y + 50, 40, 'THROTTLE', state.throttle, '#ff9e4a', `${Math.round(state.throttle * 100)}%`);
  gauge(ctx, W / 2 + 234, y + 50, 40, 'HULL', state.hull / 100, state.hull < 40 ? '#ff6a55' : '#c9a7ff', `${Math.round(state.hull)}%`);
}

export function drawMission(ctx, state, W) {
  panel(ctx, 18, 16, 300, 104, 12);
  label(ctx, state.missionTitle, 34, 38, 16, '#ffe9ad', 'left', true);
  label(ctx, state.missionText, 34, 62, 13.5, '#dceef8', 'left');
  label(ctx, `SCORE ${state.score}`, 34, 88, 16, '#ffffff', 'left', true);
  label(ctx, `RINGS ${state.ringsHit}/${state.gates.length}`, 168, 88, 14, '#9fe8bb', 'left', true);
  panel(ctx, W - 252, 16, 234, 76, 12);
  label(ctx, 'NEXT GATE', W - 236, 36, 12, '#9fc6de', 'left', true);
  label(ctx, state.nextText, W - 236, 60, 17, '#ffffff', 'left', true);
}

export function drawBanner(ctx, state, W, H) {
  if (!state.banner) return;
  const w = Math.min(760, 120 + state.banner.length * 13);
  panel(ctx, W / 2 - w / 2, 104, w, 52, 14);
  label(ctx, state.banner, W / 2, 130, 24, '#ffe9ad', 'center', true);
}

export function drawHud(ctx, state, W, H) {
  drawCompass(ctx, state, W);
  drawTapes(ctx, state, W, H);
  drawMission(ctx, state, W);
  drawPanel(ctx, state, W, H);
  drawBanner(ctx, state, W, H);
}
