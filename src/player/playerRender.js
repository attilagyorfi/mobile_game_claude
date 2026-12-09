// Procedural drawing of the hero: a four-armed, big-headed caricature in a
// tattered cloak. Each arm is animated separately (walk swing / spell poses).
import { TAU } from '../engine/utils.js';
import { drawGlow } from '../engine/particles.js';
import { SPELLS } from '../spells/spells.js';

const SKIN = '#c9a583';
const SKIN_DARK = '#8a6a50';
const CLOAK = '#3a2740';
const CLOAK_DARK = '#1f1524';

/**
 * Compute the 4 hand targets (relative to the feet).
 * Arm index: 0 upper-left, 1 upper-right, 2 lower-left, 3 lower-right.
 */
function armPose(p, time, bob) {
  const ax = Math.cos(p.aim), ay = Math.sin(p.aim);
  const sw = p.moving ? Math.sin(p.walk) : 0;
  const idle = Math.sin(time * 2.2);
  const arms = [];
  const cast = p.cast ? p.cast.id : null;
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    const upper = i < 2;
    const sx = side * 9, sy = (upper ? -35 : -28) - bob;
    // rest pose with walk swing: diagonal pairs move together
    const phase = sw * (upper ? side : -side);
    let hx = side * (upper ? 19 : 15) + phase * 2;
    let hy = (upper ? -20 : -9) - bob - Math.abs(phase) * 3 + phase * 4 + (upper ? idle : -idle) * 0.8;
    let glow = null;
    if (cast === 'flame' && upper) {
      hx = ax * 22 - ay * side * 5; hy = -26 - bob + ay * 13 + Math.sin(time * 30 + i) * 0.8;
      glow = 'flame';
    } else if (cast === 'lightning' && (i === 0 || i === 3)) {
      hx = ax * 24 - ay * side * 3; hy = (upper ? -32 : -20) - bob + ay * 13;
      glow = 'lightning';
    } else if (cast === 'frost') {
      hx = side * (upper ? 25 : 23); hy = (upper ? -42 : -14) - bob;
      glow = 'frost';
    } else if (cast === 'hellfire') {
      hx = side * (upper ? 8 : 19) + Math.sin(time * 40 + i * 2) * 1.2; hy = (upper ? -74 : -64) - bob + Math.cos(time * 37 + i) * 1.2;
      glow = 'hellfire';
    }
    arms.push({ sx, sy, hx, hy, side, upper, glow });
  }
  return arms;
}

function drawArm(ctx, a) {
  // simple two-bone arm: elbow bends outwards and slightly down
  const mx = (a.sx + a.hx) / 2 + a.side * 4, my = (a.sy + a.hy) / 2 + 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#120c14';
  ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(mx, my); ctx.lineTo(a.hx, a.hy); ctx.stroke();
  ctx.strokeStyle = CLOAK;
  ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(mx, my); ctx.stroke();
  ctx.strokeStyle = SKIN_DARK;
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(a.hx, a.hy); ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = '#120c14';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(a.hx, a.hy, 3.6, 0, TAU); ctx.fill(); ctx.stroke();
}

const GLOW_KIND = { flame: 'fire', lightning: 'spark', frost: 'frost', hellfire: 'ember' };

// Dash afterimages: fading silhouettes left behind during the i-frames.
const ghosts = [];
function drawGhosts(ctx, p, time) {
  if (p.dashT > 0 && (!ghosts.length || time - ghosts[ghosts.length - 1].t > 0.03)) ghosts.push({ x: p.x, y: p.y, t: time });
  while (ghosts.length && (time - ghosts[0].t > 0.32 || time < ghosts[0].t)) ghosts.shift();
  for (const g of ghosts) {
    const k = 1 - (time - g.t) / 0.32;
    ctx.fillStyle = `rgba(120,190,255,${0.32 * k})`;
    ctx.beginPath(); ctx.ellipse(g.x, g.y - 22, 11, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(g.x, g.y - 47, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(g.x - 20, g.y - 38, 40, 4);
  }
}

export function drawPlayer(ctx, p, time) {
  if (p.dead) return;
  drawGhosts(ctx, p, time);
  const ax = Math.cos(p.aim), ay = Math.sin(p.aim);
  const f = ax >= 0 ? 1 : -1;
  const sw = p.moving ? Math.sin(p.walk) : 0;
  const bob = p.moving ? Math.abs(Math.sin(p.walk)) * 2.2 : Math.sin(time * 2.2) * 0.8 + 0.8;

  ctx.save();
  ctx.translate(p.x, p.y);
  // ground shadow
  ctx.save(); ctx.scale(1, 0.4); drawGlow(ctx, 'shadow', 0, 0, 22, 0.95); ctx.restore();
  if (p.dashT > 0) ctx.globalAlpha = 0.55;
  else if (p.iframes > 0.4) ctx.globalAlpha = 0.6 + Math.sin(time * 30) * 0.25;

  // legs
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#141014';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-4, -12); ctx.lineTo(-4 + sw * 5, -1 - Math.max(0, sw) * 3);
  ctx.moveTo(4, -12); ctx.lineTo(4 - sw * 5, -1 - Math.max(0, -sw) * 3);
  ctx.stroke();

  const arms = armPose(p, time, bob);
  const raised = p.cast && p.cast.id === 'hellfire';
  // arms on the far side go behind the body
  for (const a of arms) if (a.side !== f && !raised) drawArm(ctx, a);

  // tattered cloak
  const hem = sw * 2;
  ctx.fillStyle = CLOAK;
  ctx.strokeStyle = '#120c14';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, -38 - bob);
  ctx.lineTo(10, -38 - bob);
  ctx.lineTo(15 + hem, -8);
  ctx.lineTo(11 + hem, -3); ctx.lineTo(7 + hem, -9); ctx.lineTo(3, -2); ctx.lineTo(-2, -8);
  ctx.lineTo(-6 + hem, -3); ctx.lineTo(-10 + hem, -9); ctx.lineTo(-15 + hem, -5);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // inner fold, belt and patch
  ctx.fillStyle = CLOAK_DARK;
  ctx.beginPath(); ctx.moveTo(-2, -36 - bob); ctx.lineTo(4, -36 - bob); ctx.lineTo(6 + hem, -9); ctx.lineTo(-1, -8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b5532';
  ctx.fillRect(-11, -24 - bob * 0.6, 22, 3);
  ctx.fillStyle = '#c9a54a';
  ctx.fillRect(-2 + f * 3, -25 - bob * 0.6, 4, 5);
  ctx.strokeStyle = 'rgba(160,130,170,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(-5, -14); ctx.moveTo(-8, -14); ctx.lineTo(-5, -18); ctx.stroke();

  // oversized head
  const hx = f * 2 + ax * 1.5, hy = -51 - bob + ay * 1.2;
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = '#1a1210';
  ctx.lineWidth = 1.4;
  // big pointed ears
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(hx + s * 10, hy - 3); ctx.lineTo(hx + s * 20, hy - 9); ctx.lineTo(hx + s * 11, hy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // skull with pointed chin
  ctx.beginPath();
  ctx.moveTo(hx - 12.5, hy - 2);
  ctx.bezierCurveTo(hx - 13, hy - 18, hx + 13, hy - 18, hx + 12.5, hy - 2);
  ctx.bezierCurveTo(hx + 12, hy + 8, hx + 5 + f * 2, hy + 14, hx + f * 3, hy + 15.5);
  ctx.bezierCurveTo(hx - 5 + f * 2, hy + 14, hx - 12, hy + 8, hx - 12.5, hy - 2);
  ctx.fill(); ctx.stroke();
  // hood / wild hair
  ctx.fillStyle = '#1b131f';
  ctx.beginPath();
  ctx.moveTo(hx - 13.5, hy - 2);
  ctx.bezierCurveTo(hx - 15, hy - 22, hx + 15, hy - 22, hx + 13.5, hy - 2);
  ctx.lineTo(hx + 9, hy - 8); ctx.lineTo(hx + 5, hy - 5.5); ctx.lineTo(hx + 1, hy - 9.5); ctx.lineTo(hx - 4, hy - 6); ctx.lineTo(hx - 8, hy - 9);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 4, hy - 15); ctx.lineTo(hx - f * 3, hy - 24); ctx.lineTo(hx + 4, hy - 15); ctx.fill();
  // eyes: big, mismatched, pupils track the aim direction
  const ex = hx + f * 2.5, ey = hy;
  const eyeGlow = p.cast ? SPELLS[p.cast.id].color : null;
  for (const s of [-1, 1]) {
    const rx = s === f ? 4.2 : 3.4, ry = s === f ? 4.8 : 4;
    ctx.fillStyle = eyeGlow || '#f3ecd8';
    ctx.beginPath(); ctx.ellipse(ex + s * 5.2, ey, rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#15100c';
    ctx.beginPath(); ctx.arc(ex + s * 5.2 + ax * 1.7, ey + ay * 1.7, 1.7, 0, TAU); ctx.fill();
  }
  // heavy brow
  ctx.strokeStyle = '#1b131f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(ex - 9.5, ey - 6.5); ctx.lineTo(ex - 2, ey - 4);
  ctx.moveTo(ex + 9.5, ey - 6.5); ctx.lineTo(ex + 2, ey - 4);
  ctx.stroke();
  // long nose and crooked grin
  ctx.fillStyle = SKIN_DARK;
  ctx.beginPath(); ctx.moveTo(ex - f * 1, ey + 1); ctx.lineTo(ex + f * 7, ey + 7); ctx.lineTo(ex - f * 1, ey + 7.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a1410';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(ex - 6, ey + 9.5); ctx.quadraticCurveTo(ex, ey + 13, ex + 6, ey + 9); ctx.stroke();
  ctx.fillStyle = '#f3ecd8';
  ctx.fillRect(ex - 3 + f, ey + 10, 2, 2.2);

  // near-side arms (or all four when raised to the sky)
  for (const a of arms) if (a.side === f || raised) drawArm(ctx, a);

  // glowing hands while casting
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  for (const a of arms) {
    if (!a.glow) continue;
    drawGlow(ctx, GLOW_KIND[a.glow], a.hx, a.hy, 11 + Math.sin(time * 25 + a.hx) * 2, 0.95);
    drawGlow(ctx, 'white', a.hx, a.hy, 4, 0.8);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
