// render.js — paints the chase view: dawn sky, layered ridges, the patchwork
// valley floor with its river, ring gates, the home runway, and the aircraft.
import { PEAKS, FIELD_TONES, RUNWAY, hash01, riverCentreX } from './world.js';

const FOCAL = 520;
const PALETTES = {
  dawn: { top: '#2b4a7a', mid: '#e88a5a', low: '#ffd9a0', sun: '#fff3c4', ridgeFar: '#6b7fae', ridgeNear: '#3d4f73', fog: 'rgba(255,205,160,' },
  day:  { top: '#2e6fd8', mid: '#7ec3ee', low: '#dff3ff', sun: '#ffffff', ridgeFar: '#87a8cc', ridgeNear: '#4f6d96', fog: 'rgba(210,235,255,' },
  dusk: { top: '#2a2456', mid: '#b84a6e', low: '#ff9e64', sun: '#ffd9a8', ridgeFar: '#5f518c', ridgeNear: '#35305e', fog: 'rgba(255,170,140,' },
};

export function project(state, wx, walt, wz, W, H) {
  const dz = wz - state.z;
  const scale = FOCAL / Math.max(30, dz + 120);
  const horizon = H * 0.42 + state.pitch * 260;
  return {
    dz, scale,
    x: W / 2 + (wx - state.x) * scale * 1.55 - state.roll * 60,
    y: horizon - (walt - state.alt) * scale * 1.55,
    horizon,
  };
}

function drawSky(ctx, state, W, H, pal) {
  const horizon = H * 0.42 + state.pitch * 260;
  const g = ctx.createLinearGradient(0, 0, 0, horizon + 90);
  g.addColorStop(0, pal.top); g.addColorStop(0.62, pal.mid); g.addColorStop(1, pal.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 92);
  // Sun low over the valley, with a soft halo.
  const sx = W * 0.70 - state.x * 0.04, sy = horizon - 118;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
  halo.addColorStop(0, 'rgba(255,244,200,0.95)'); halo.addColorStop(0.18, 'rgba(255,214,150,0.55)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = halo; ctx.fillRect(sx - 200, sy - 200, 400, 400);
  ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
  // Clouds drift slowly past; seeded so they hold their places.
  for (let i = 0; i < 16; i++) {
    const cz = ((i * 1730 - state.z * 0.55) % 9000 + 9000) % 9000;
    const sc = FOCAL / (cz + 500);
    const cx = W / 2 + (hash01(i * 7) - 0.5) * 2600 * sc - state.x * sc;
    const cy = horizon - 130 - hash01(i * 13) * 230 + cz * 0.004;
    if (cy < 24 || cx < -260 || cx > W + 260) continue;
    ctx.fillStyle = 'rgba(255,250,242,0.82)';
    for (const [ox, oy, r] of [[0, 0, 46], [-44, 8, 32], [46, 9, 36], [8, -16, 34]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * sc * 2.2, cy + oy * sc * 2.2, r * sc * 2.4, r * 0.42 * sc * 2.4, 0, 0, 7); ctx.fill();
    }
  }
}

function drawRidges(ctx, state, W, H, pal) {
  const horizon = H * 0.42 + state.pitch * 260;
  // Ridges flank the valley only — the middle stays open sky over the course.
  for (const [tone, lift, drift] of [[pal.ridgeFar, 0.66, 0.08], [pal.ridgeNear, 0.92, 0.18]]) {
    for (const peak of PEAKS) {
      const frac = peak.at % 0.5; // 0..0.5 along its own side of the valley
      const baseX = peak.side < 0 ? W * (frac * 0.72) - 30 : W - W * (frac * 0.72) + 30;
      const px = baseX - state.x * drift;
      const pw = W * peak.w * 0.72, ph = peak.h * lift * 0.62;
      const base = horizon + 14;
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.moveTo(px - pw / 2, base);
      ctx.lineTo(px - pw * 0.16, base - ph * 0.60);
      ctx.lineTo(px, base - ph);
      ctx.lineTo(px + pw * 0.20, base - ph * 0.52);
      ctx.lineTo(px + pw / 2, base);
      ctx.closePath(); ctx.fill();
      // A small snow cap catching the first light.
      ctx.fillStyle = 'rgba(255,246,230,0.95)';
      ctx.beginPath();
      ctx.moveTo(px - pw * 0.045, base - ph * 0.86);
      ctx.lineTo(px, base - ph);
      ctx.lineTo(px + pw * 0.05, base - ph * 0.84);
      ctx.lineTo(px + pw * 0.015, base - ph * 0.79);
      ctx.lineTo(px - pw * 0.018, base - ph * 0.81);
      ctx.closePath(); ctx.fill();
    }
  }
}

function groundPoint(state, wx, wz, W, H) {
  const p = project(state, wx, 0, wz, W, H);
  return [p.x, p.y];
}

function quad(ctx, a, b, c, d, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
  ctx.closePath(); ctx.fill();
}

function drawGround(ctx, state, W, H, pal) {
  const horizon = H * 0.42 + state.pitch * 260;
  ctx.fillStyle = '#4e7d38'; ctx.fillRect(0, horizon + 20, W, H - horizon);
  const band = 150, first = Math.floor(state.z / band) * band;
  // Far bands first so near ground paints over them.
  for (let i = 34; i >= -1; i--) {
    const z0 = first + i * band, z1 = z0 + band;
    for (let col = -4; col < 4; col++) {
      const x0 = col * 300, x1 = x0 + 300;
      const tone = FIELD_TONES[Math.abs((i * 3 + col * 7 + Math.floor(first / band))) % FIELD_TONES.length];
      quad(ctx, groundPoint(state, x0, z1, W, H), groundPoint(state, x1, z1, W, H),
        groundPoint(state, x1, z0, W, H), groundPoint(state, x0, z0, W, H), tone);
    }
    // The river ribbon.
    const r0 = riverCentreX(z0), r1 = riverCentreX(z1), rw = 46;
    quad(ctx, groundPoint(state, r0 - rw, z0, W, H), groundPoint(state, r0 + rw, z0, W, H),
      groundPoint(state, r1 + rw, z1, W, H), groundPoint(state, r1 - rw, z1, W, H), '#3f8fb8');
    quad(ctx, groundPoint(state, r0 - 12, z0, W, H), groundPoint(state, r0 + 6, z0, W, H),
      groundPoint(state, r1 + 6, z1, W, H), groundPoint(state, r1 - 12, z1, W, H), 'rgba(190,235,255,0.75)');
    // Hedgerow trees along field edges.
    for (let t = 0; t < 5; t++) {
      const seed = Math.floor(z0 / band) * 17 + t * 31;
      const tx = (hash01(seed) - 0.5) * 1900, tz = z0 + hash01(seed + 3) * band;
      const p = project(state, tx, 0, tz, W, H);
      if (p.dz < 40 || p.x < -30 || p.x > W + 30) continue;
      const s = Math.min(46, p.scale * 30);
      ctx.fillStyle = '#2e5c26';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x - s * 0.42, p.y); ctx.lineTo(p.x + s * 0.42, p.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3f7a32';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.25); ctx.lineTo(p.x - s * 0.3, p.y - s * 0.35); ctx.lineTo(p.x + s * 0.3, p.y - s * 0.35); ctx.closePath(); ctx.fill();
    }
  }
  drawRunway(ctx, state, W, H);
  // Valley haze where ground meets sky.
  const haze = ctx.createLinearGradient(0, horizon - 30, 0, horizon + 130);
  haze.addColorStop(0, pal.fog + '0)'); haze.addColorStop(0.45, pal.fog + '0.38)'); haze.addColorStop(1, pal.fog + '0)');
  ctx.fillStyle = haze; ctx.fillRect(0, horizon - 30, W, 160);
}

function drawRunway(ctx, state, W, H) {
  const { z, length, width } = RUNWAY, hw = width / 2;
  if (z + length < state.z - 100) return;
  quad(ctx, groundPoint(state, -hw - 26, z - 60, W, H), groundPoint(state, hw + 26, z - 60, W, H),
    groundPoint(state, hw + 26, z + length, W, H), groundPoint(state, -hw - 26, z + length, W, H), '#8a8f7a');
  quad(ctx, groundPoint(state, -hw, z, W, H), groundPoint(state, hw, z, W, H),
    groundPoint(state, hw, z + length, W, H), groundPoint(state, -hw, z + length, W, H), '#3c4148');
  // Threshold piano keys and centreline dashes.
  for (let k = -3; k <= 3; k++) {
    if (!k) continue;
    quad(ctx, groundPoint(state, k * 11 - 3.4, z + 14, W, H), groundPoint(state, k * 11 + 3.4, z + 14, W, H),
      groundPoint(state, k * 11 + 3.4, z + 110, W, H), groundPoint(state, k * 11 - 3.4, z + 110, W, H), '#f4f6f2');
  }
  for (let d = 180; d < length - 60; d += 170) {
    quad(ctx, groundPoint(state, -2.6, z + d, W, H), groundPoint(state, 2.6, z + d, W, H),
      groundPoint(state, 2.6, z + d + 84, W, H), groundPoint(state, -2.6, z + d + 84, W, H), '#f4f6f2');
  }
  // Edge lights guiding the approach.
  for (let d = -320; d <= length; d += 160) {
    for (const side of [-1, 1]) {
      const p = project(state, side * (hw + 8), 2, z + d, W, H);
      if (p.dz < 30) continue;
      const r = Math.max(1.6, Math.min(7, p.scale * 5));
      ctx.fillStyle = d < 0 ? '#7dffb0' : '#ffd76a';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,150,0.35)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7); ctx.fill();
    }
  }
  // The little control tower beside the strip.
  const tp = project(state, 150, 0, z + 420, W, H);
  if (tp.dz > 60) {
    const s = tp.scale;
    ctx.fillStyle = '#e8e2d4'; ctx.fillRect(tp.x - 9 * s, tp.y - 74 * s, 18 * s, 74 * s);
    ctx.fillStyle = '#274b63'; ctx.fillRect(tp.x - 15 * s, tp.y - 92 * s, 30 * s, 20 * s);
    ctx.fillStyle = '#bfe8ff'; ctx.fillRect(tp.x - 13 * s, tp.y - 89 * s, 26 * s, 11 * s);
    ctx.fillStyle = '#c33d2e'; ctx.fillRect(tp.x - 16 * s, tp.y - 97 * s, 32 * s, 6 * s);
  }
}

function drawGates(ctx, state, W, H) {
  const sorted = [...state.gates].sort((a, b) => b.z - a.z);
  for (const gate of sorted) {
    const p = project(state, gate.x, gate.alt, gate.z, W, H);
    if (p.dz < 26 || p.dz > 4200) continue;
    const r = gate.r * p.scale * 1.55;
    const isNext = gate === state.nextGate;
    const pulse = isNext ? 1 + Math.sin(state.time * 5) * 0.035 : 1;
    ctx.save();
    ctx.globalAlpha = gate.done ? 0.35 : gate.missed ? 0.3 : 1;
    if (isNext) {
      const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.7);
      glow.addColorStop(0, 'rgba(255,200,70,0)'); glow.addColorStop(0.75, 'rgba(255,200,70,0.35)'); glow.addColorStop(1, 'rgba(255,200,70,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.7, 0, 7); ctx.fill();
    }
    ctx.lineWidth = Math.max(3, r * 0.13);
    ctx.strokeStyle = gate.done ? '#57e389' : gate.missed ? '#e0574a' : isNext ? '#ffc63f' : '#e8f4ff';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
    ctx.lineWidth = Math.max(1.5, r * 0.045);
    ctx.strokeStyle = gate.done ? '#baffd2' : isNext ? '#fff0bc' : 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86 * pulse, 0, 7); ctx.stroke();
    // Chevron studs around the rim, lit on the next gate.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + state.time * (isNext ? 0.7 : 0.12);
      const cx = p.x + Math.cos(a) * r * pulse, cy = p.y + Math.sin(a) * r * pulse;
      ctx.fillStyle = isNext && i % 2 ? '#fff6d8' : (gate.done ? '#57e389' : '#ffb02e');
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, r * 0.07), 0, 7); ctx.fill();
    }
    if (r > 26) {
      ctx.fillStyle = 'rgba(10,24,40,0.72)';
      ctx.beginPath(); ctx.arc(p.x, p.y - r - 16, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe9ad'; ctx.font = 'bold 15px Georgia,serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(state.gates.indexOf(gate) + 1), p.x, p.y - r - 15);
    }
    ctx.restore();
  }
}

// The aircraft from behind and slightly above: cream fuselage, scarlet wings,
// glass canopy, lit navigation lamps, a blurred propeller disc up front.
export function drawAircraft(ctx, state, W, H) {
  const cx = W / 2 + state.roll * 40;
  const cy = H * 0.665 - state.pitch * 54 + Math.sin(state.time * 2.1) * 3;
  const s = 0.92;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.roll * 0.82); ctx.scale(s, s);
  // Soft shadow of the wings on the air below.
  ctx.fillStyle = 'rgba(20,40,60,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 58, 215, 26, 0, 0, 7); ctx.fill();
  // Main wing, swept slightly, scarlet over cream.
  const wing = (dir) => {
    ctx.beginPath();
    ctx.moveTo(dir * 18, -6); ctx.lineTo(dir * 238, 26); ctx.lineTo(dir * 246, 44);
    ctx.lineTo(dir * 30, 30); ctx.closePath();
    const g = ctx.createLinearGradient(0, -8, 0, 46);
    g.addColorStop(0, '#d84a35'); g.addColorStop(1, '#9e2a1e');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(90,18,10,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f6ecd8';
    ctx.beginPath(); ctx.moveTo(dir * 196, 18); ctx.lineTo(dir * 238, 26); ctx.lineTo(dir * 246, 44); ctx.lineTo(dir * 202, 38); ctx.closePath(); ctx.fill();
    // Aileron hinge line.
    ctx.strokeStyle = 'rgba(70,14,8,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(dir * 90, 12); ctx.lineTo(dir * 226, 36); ctx.stroke();
  };
  wing(-1); wing(1);
  // Fuselage tapering to the tail.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#c9b892'); body.addColorStop(0.42, '#fbf3df');
  body.addColorStop(0.62, '#f3e6c8'); body.addColorStop(1, '#b7a37e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(30, -104, 36, -52, 30, 6);
  ctx.bezierCurveTo(25, 52, 14, 92, 7, 118);
  ctx.lineTo(-7, 118);
  ctx.bezierCurveTo(-14, 92, -25, 52, -30, 6);
  ctx.bezierCurveTo(-36, -52, -30, -104, 0, -118);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,88,52,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Scarlet cheatline along the spine.
  ctx.fillStyle = '#c93a28';
  ctx.beginPath(); ctx.moveTo(-5, -112); ctx.lineTo(5, -112); ctx.lineTo(3, 104); ctx.lineTo(-3, 104); ctx.closePath(); ctx.fill();
  // Glass canopy with a dawn reflection and the pilot's helmet inside.
  const glass = ctx.createLinearGradient(-20, -96, 22, -30);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(0.45, '#3d7ea6'); glass.addColorStop(1, '#173d57');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -62, 21, 38, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7a5c33'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(0, -52, 10, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-8, -80, 5, 17, 0.35, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,55,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-20, -62); ctx.lineTo(20, -62); ctx.stroke();
  // Propeller disc, a translucent blur ahead of the nose.
  ctx.fillStyle = 'rgba(240,248,255,0.16)';
  ctx.beginPath(); ctx.ellipse(0, -122, 74, 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -122, 74, 13, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#333a42'; ctx.beginPath(); ctx.ellipse(0, -120, 9, 7, 0, 0, 7); ctx.fill();
  // Tailplane and fin.
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 6, 96); ctx.lineTo(dir * 92, 118); ctx.lineTo(dir * 96, 132); ctx.lineTo(dir * 8, 122);
    ctx.closePath(); ctx.fillStyle = '#c93a28'; ctx.fill();
    ctx.strokeStyle = 'rgba(90,18,10,0.5)'; ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 58); ctx.lineTo(4, 124); ctx.lineTo(-4, 124); ctx.closePath();
  ctx.fillStyle = '#a52e20'; ctx.fill();
  ctx.fillStyle = '#f6ecd8'; ctx.font = 'bold 17px Georgia,serif';
  ctx.textAlign = 'center'; ctx.fillText('7', 0, 108);
  // Navigation lamps: port red, starboard green, tail white strobe.
  const lamp = (x, y, colour, r) => {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = colour.replace(')', ',0.28)').replace('rgb', 'rgba');
    ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 7); ctx.fill();
  };
  lamp(-244, 36, 'rgb(255,64,48)', 5);
  lamp(244, 36, 'rgb(64,255,140)', 5);
  if (Math.sin(state.time * 6) > 0.55) lamp(0, 126, 'rgb(255,255,255)', 4);
  // Exhaust shimmer scaled by throttle.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse((i - 1) * 9, 128 + i * 13 + state.throttle * 8, 7 + i * 5, 4 + i * 3, 0, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

export function drawScene(ctx, state, W, H) {
  const pal = PALETTES[state.palette] || PALETTES.dawn;
  drawSky(ctx, state, W, H, pal);
  drawRidges(ctx, state, W, H, pal);
  drawGround(ctx, state, W, H, pal);
  drawGates(ctx, state, W, H);
  drawAircraft(ctx, state, W, H);
}
