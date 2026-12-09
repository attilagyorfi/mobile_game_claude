// Procedural drawing of the hero: a four-armed, big-headed caricature in a
// hooded tunic with a tattered, physically trailing cape. The upper and the
// lower pair of arms are animated separately (idle / walk / spell poses).
// Everything here is cosmetic: the renderer keeps its own little animation
// state (cape chain, afterimages, hurt squash) and never writes to the hero.
import { TAU } from '../engine/utils.js';
import { drawGlow } from '../engine/particles.js';
import { SPELLS } from '../spells/spells.js';
import { Q } from '../engine/quality.js';

const SKIN = '#c9a583';
const SKIN_DARK = '#8a6a50';
const TUNIC = '#3a2740';
const TUNIC_DARK = '#1f1524';
const CAPE = '#2a1a30';
const CAPE_LIGHT = '#4a2f52';
const INK = '#120c14';

const GLOW_KIND = { flame: 'fire', lightning: 'spark', frost: 'frost', hellfire: 'ember', vortex: 'dark', ascend: 'gold' };
const PALM_AURA = ['fire', 'frost', 'spark', 'dark']; // one element per palm when all four hands are raised
// glow of the equipped wand's rarity around the hands
const RARITY_GLOW = { magic: ['mana', 0.3], rare: ['gold', 0.34], legendary: ['fire', 0.42], ancient: ['ember', 0.5] };

// ---------- renderer-side animation state ----------
const cape = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]; // offsets of the 3 cape segments (lag behind the body)
const anim = { lx: 0, ly: 0, lt: -1, vx: 0, vy: 0, hp: -1, hurt: 0, sx: 1, sy: 1 };
const ghosts = [];

function stepAnim(p, time) {
  const dt = anim.lt < 0 || time < anim.lt ? 0 : Math.min(0.05, time - anim.lt);
  if (anim.lt < 0 || Math.hypot(p.x - anim.lx, p.y - anim.ly) > 200) { // first frame or teleport
    for (const c of cape) { c.x = 0; c.y = 0; }
    anim.vx = 0; anim.vy = 0; anim.hp = p.hp;
  } else if (dt > 0) {
    const vx = (p.x - anim.lx) / dt, vy = (p.y - anim.ly) / dt;
    anim.vx += (vx - anim.vx) * Math.min(1, dt * 12);
    anim.vy += (vy - anim.vy) * Math.min(1, dt * 12);
    // each segment is dragged against the movement and springs back, the tip lags the most
    for (let i = 0; i < cape.length; i++) {
      const c = cape[i], lag = 0.018 + i * 0.016;
      const tx = -anim.vx * lag + Math.sin(time * (3.2 + i) + i * 1.7) * (1.2 + i * 0.9);
      const ty = -anim.vy * lag * 0.6 - Math.abs(anim.vx) * lag * 0.22;
      const k = Math.min(1, dt * (11 - i * 2.5));
      c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
    }
  }
  // hit reaction: flash + squash & stretch whenever the hero loses health
  if (anim.hp >= 0 && p.hp < anim.hp - 0.5 && !p.dead) anim.hurt = 0.24;
  anim.hp = p.hp;
  if (anim.hurt > 0) anim.hurt = Math.max(0, anim.hurt - dt);
  const h = anim.hurt / 0.24;
  anim.sx = 1 + Math.sin(h * Math.PI) * 0.16; anim.sy = 1 - Math.sin(h * Math.PI) * 0.13;
  anim.lx = p.x; anim.ly = p.y; anim.lt = time;
}

/**
 * Compute the 4 hand targets (relative to the feet).
 * Arm index: 0 upper-left, 1 upper-right, 2 lower-left, 3 lower-right.
 */
function armPose(p, time, bob) {
  const ax = Math.cos(p.aim), ay = Math.sin(p.aim);
  const sw = p.moving ? Math.sin(p.walk) : 0;
  const breath = Math.sin(time * 2.2);
  const arms = [];
  const cast = p.cast ? p.cast.id : null;
  const raised = cast === 'hellfire' || cast === 'ascend';
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    const upper = i < 2;
    const sx = side * 9, sy = (upper ? -35 : -28) - bob;
    // rest pose: the upper pair is held ready, the lower pair hangs and sways; diagonal pairs swing together when walking
    const phase = sw * (upper ? side : -side);
    let hx = side * (upper ? 19 : 15) + phase * 3;
    let hy = (upper ? -22 : -9) - bob - Math.abs(phase) * 3 + phase * 5 + (upper ? breath * 1.1 : -breath * 0.8);
    let glow = null;
    if (raised) {
      // all four arms thrown to the sky, trembling with power
      hx = side * (upper ? 9 : 21) + Math.sin(time * 40 + i * 2) * 1.2; hy = (upper ? -76 : -63) - bob + Math.cos(time * 37 + i) * 1.2;
      glow = cast;
    } else if (cast === 'flame') {
      if (upper) { hx = ax * 23 - ay * side * 5; hy = -27 - bob + ay * 13 + Math.sin(time * 30 + i) * 0.8; glow = 'flame'; }
      else { hx = ax * 13 - ay * side * 9; hy = -17 - bob + ay * 9; } // lower pair braces the upper forearms
    } else if (cast === 'lightning' || cast === 'frost') {
      // four arms spread wide
      hx = side * (upper ? 27 : 24) + (cast === 'lightning' ? ax * 5 : 0); hy = (upper ? -43 : -13) - bob + (cast === 'lightning' ? ay * 4 : 0);
      glow = cast;
    } else if (cast === 'vortex') {
      if (upper) { hx = ax * 22 - ay * side * 7; hy = -30 - bob + ay * 12; glow = 'vortex'; }
      else { hx = side * 20 - ax * 6; hy = -15 - bob; }
    }
    arms.push({ sx, sy, hx, hy, side, upper, glow, i });
  }
  return arms;
}

function drawArm(ctx, a) {
  // two-bone arm: the elbow bends outwards and slightly down
  const mx = (a.sx + a.hx) / 2 + a.side * 4, my = (a.sy + a.hy) / 2 + 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(mx, my); ctx.lineTo(a.hx, a.hy); ctx.stroke();
  ctx.strokeStyle = TUNIC;
  ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(mx, my); ctx.stroke();
  // ragged sleeve end
  ctx.strokeStyle = TUNIC_DARK; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(mx - 0.5, my); ctx.lineTo(mx + 0.5, my); ctx.stroke();
  ctx.strokeStyle = SKIN_DARK;
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(a.hx, a.hy); ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(a.hx, a.hy, 3.6, 0, TAU); ctx.fill(); ctx.stroke();
}

/** Simplified body outline, reused for the dash afterimages. */
function silhouette(ctx, f) {
  ctx.beginPath();
  ctx.moveTo(-10, -38); ctx.lineTo(10, -38); ctx.lineTo(15, -6); ctx.lineTo(-15, -6); ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(f * 2, -52, 13, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(f * 2 - 11, -54); ctx.lineTo(f * 2 - 21, -61); ctx.lineTo(f * 2 - 11, -47); ctx.moveTo(f * 2 + 11, -54); ctx.lineTo(f * 2 + 21, -61); ctx.lineTo(f * 2 + 11, -47); ctx.fill();
  ctx.fillRect(-23, -40, 46, 4);
  ctx.fillRect(-19, -24, 38, 4);
}

function drawGhosts(ctx, p, time, f) {
  if (p.dashT > 0 && (!ghosts.length || time - ghosts[ghosts.length - 1].t > 0.045)) ghosts.push({ x: p.x, y: p.y, t: time, f });
  while (ghosts.length && (time - ghosts[0].t > 0.34 || time < ghosts[0].t)) ghosts.shift();
  while (ghosts.length > 4) ghosts.shift();
  for (const g of ghosts) {
    const k = 1 - (time - g.t) / 0.34;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.fillStyle = `rgba(130,195,255,${0.34 * k})`;
    silhouette(ctx, g.f);
    ctx.restore();
  }
}

function drawCape(ctx, bob, sw, f) {
  // shoulders -> three lagging segments -> torn hem
  const topY = -39 - bob;
  const [c0, c1, c2] = cape;
  const back = -f * 2; // the cape hangs slightly behind the facing direction
  const xs = [back + c0.x * 0.5, back + c0.x, back + c1.x * 1.25, back + c2.x * 1.6];
  const ys = [topY, -27 - bob * 0.6 + c0.y, -15 + c1.y, -3 + c2.y];
  const half = [11, 15, 18, 20];
  ctx.fillStyle = CAPE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(xs[0] - half[0], ys[0]);
  for (let i = 1; i < 4; i++) ctx.lineTo(xs[i] - half[i], ys[i]);
  // tattered hem between the two bottom corners
  const bx = xs[3], by = ys[3], flap = sw * 1.5;
  ctx.lineTo(bx - 14, by - 6 + flap); ctx.lineTo(bx - 9, by + 2); ctx.lineTo(bx - 4, by - 5 - flap); ctx.lineTo(bx + 1, by + 3);
  ctx.lineTo(bx + 6, by - 4 + flap); ctx.lineTo(bx + 12, by + 1); ctx.lineTo(bx + half[3], by - 3);
  for (let i = 2; i >= 0; i--) ctx.lineTo(xs[i] + half[i], ys[i]);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // a lighter fold that follows the chain, so the cloth reads as moving
  ctx.strokeStyle = CAPE_LIGHT; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(xs[0] + 5, ys[0] + 4);
  ctx.quadraticCurveTo(xs[1] + 8, ys[1], xs[3] + 9, ys[3] - 6);
  ctx.moveTo(xs[0] - 5, ys[0] + 4);
  ctx.quadraticCurveTo(xs[1] - 8, ys[1], xs[3] - 8, ys[3] - 7);
  ctx.stroke();
}

/** Rune circle under the feet while a spread-arm spell or the ultimate is cast. */
function drawCastCircle(ctx, time, color, r, spin) {
  ctx.save();
  ctx.scale(1, 0.42);
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.globalAlpha *= 0.85;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, TAU); ctx.stroke();
  ctx.rotate(time * spin);
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
    ctx.beginPath(); ctx.moveTo(c * r * 0.78, s * r * 0.78); ctx.lineTo(c * r * 0.96, s * r * 0.96); ctx.stroke();
    if (i % 2 === 0) { ctx.beginPath(); ctx.moveTo(c * r * 0.3, s * r * 0.3); ctx.lineTo(Math.cos(a + 2.2) * r * 0.7, Math.sin(a + 2.2) * r * 0.7); ctx.stroke(); }
  }
  ctx.restore();
}

export function drawPlayer(ctx, p, time) {
  if (p.dead) return;
  const ax = Math.cos(p.aim), ay = Math.sin(p.aim);
  const f = ax >= 0 ? 1 : -1;
  stepAnim(p, time);
  if (Q().trails) drawGhosts(ctx, p, time, f);
  const sw = p.moving ? Math.sin(p.walk) : 0;
  // body bob: two bounces per stride when walking, slow breathing when idle
  const bob = p.moving ? Math.abs(Math.sin(p.walk)) * 2.4 : Math.sin(time * 2.2) * 0.9 + 0.9;
  const sway = p.moving ? Math.sin(p.walk) * 0.035 : 0;
  const cast = p.cast ? p.cast.id : null;
  const raised = cast === 'hellfire' || cast === 'ascend';
  const ascended = p.ascendT > 0;

  ctx.save();
  ctx.translate(p.x, p.y);
  // soft oval ground shadow
  ctx.save(); ctx.scale(1.15, 0.4); drawGlow(ctx, 'shadow', 2, 0, 24, 0.95); ctx.restore();
  // rune circle under the feet for the spread-arm spells and the ultimate
  if (cast === 'lightning' || cast === 'frost' || raised || ascended) {
    const col = ascended || cast === 'ascend' ? '#ffd84a' : SPELLS[cast].color;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ascended ? Math.min(1, p.ascendT) * 0.9 : Math.min(1, p.cast.t * 5);
    drawCastCircle(ctx, time, col, ascended ? 46 : 36, ascended ? 1.6 : 3);
    ctx.restore();
  }
  if (p.dashT > 0) ctx.globalAlpha = 0.55;
  else if (p.iframes > 0.4) ctx.globalAlpha = 0.6 + Math.sin(time * 30) * 0.25;
  // squash & stretch on hit, gentle body sway while walking
  ctx.scale(anim.sx, anim.sy);
  ctx.rotate(sway);

  // legs
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#141014';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-4, -12); ctx.lineTo(-4 + sw * 5, -1 - Math.max(0, sw) * 3);
  ctx.moveTo(4, -12); ctx.lineTo(4 - sw * 5, -1 - Math.max(0, -sw) * 3);
  ctx.stroke();
  // boots
  ctx.fillStyle = '#0c090c';
  ctx.beginPath(); ctx.ellipse(-4 + sw * 5 + f, -1 - Math.max(0, sw) * 3, 3.6, 2.2, 0, 0, TAU); ctx.ellipse(4 - sw * 5 + f, -1 - Math.max(0, -sw) * 3, 3.6, 2.2, 0, 0, TAU); ctx.fill();

  drawCape(ctx, bob, sw, f);

  const arms = armPose(p, time, bob);
  // arms on the far side go behind the body
  for (const a of arms) if (a.side !== f && !raised) drawArm(ctx, a);

  // tunic with a torn hem
  const hem = sw * 2;
  ctx.fillStyle = TUNIC;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, -38 - bob);
  ctx.lineTo(10, -38 - bob);
  ctx.lineTo(14 + hem, -9);
  ctx.lineTo(10 + hem, -4); ctx.lineTo(7 + hem, -10); ctx.lineTo(3, -3); ctx.lineTo(-2, -9);
  ctx.lineTo(-6 + hem, -4); ctx.lineTo(-10 + hem, -10); ctx.lineTo(-14 + hem, -6);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // inner fold, belt with buckle, stitched patch
  ctx.fillStyle = TUNIC_DARK;
  ctx.beginPath(); ctx.moveTo(-2, -36 - bob); ctx.lineTo(4, -36 - bob); ctx.lineTo(6 + hem, -10); ctx.lineTo(-1, -9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b5532';
  ctx.fillRect(-11, -24 - bob * 0.6, 22, 3);
  ctx.fillStyle = '#c9a54a';
  ctx.fillRect(-2 + f * 3, -25 - bob * 0.6, 4, 5);
  ctx.strokeStyle = 'rgba(160,130,170,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(-5, -14); ctx.moveTo(-8, -14); ctx.lineTo(-5, -18); ctx.stroke();
  // cape clasp on the collar
  ctx.fillStyle = '#9e7b42';
  ctx.beginPath(); ctx.arc(f * 1.5, -37 - bob, 2.4, 0, TAU); ctx.fill();

  // oversized head inside a hood
  const hx = f * 2 + ax * 1.5, hy = -51 - bob + ay * 1.2;
  // hood back (behind the face)
  ctx.fillStyle = '#1b131f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(hx - 15, hy + 9);
  ctx.bezierCurveTo(hx - 19, hy - 22, hx + 19, hy - 22, hx + 15, hy + 9);
  ctx.quadraticCurveTo(hx, hy + 16, hx - 15, hy + 9);
  ctx.fill(); ctx.stroke();
  // drooping hood tip
  ctx.beginPath(); ctx.moveTo(hx - f * 3, hy - 19); ctx.quadraticCurveTo(hx - f * 14, hy - 27, hx - f * 17 + cape[1].x * 0.3, hy - 15 + cape[1].y * 0.3); ctx.quadraticCurveTo(hx - f * 9, hy - 17, hx - f * 7, hy - 13); ctx.fill(); ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = '#1a1210';
  // big pointed ears poking through the hood
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(hx + s * 10, hy - 3); ctx.lineTo(hx + s * 21, hy - 10 + Math.sin(time * 2.2 + s) * 0.8); ctx.lineTo(hx + s * 11, hy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // face with pointed chin
  ctx.beginPath();
  ctx.moveTo(hx - 12, hy - 2);
  ctx.bezierCurveTo(hx - 12.5, hy - 15, hx + 12.5, hy - 15, hx + 12, hy - 2);
  ctx.bezierCurveTo(hx + 11.5, hy + 8, hx + 5 + f * 2, hy + 14, hx + f * 3, hy + 15.5);
  ctx.bezierCurveTo(hx - 5 + f * 2, hy + 14, hx - 11.5, hy + 8, hx - 12, hy - 2);
  ctx.fill(); ctx.stroke();
  // hood rim casting a jagged shadow over the brow
  ctx.fillStyle = '#1b131f';
  ctx.beginPath();
  ctx.moveTo(hx - 13.5, hy - 1);
  ctx.bezierCurveTo(hx - 15, hy - 21, hx + 15, hy - 21, hx + 13.5, hy - 1);
  ctx.lineTo(hx + 9, hy - 8); ctx.lineTo(hx + 5, hy - 5.5); ctx.lineTo(hx + 1, hy - 9.5); ctx.lineTo(hx - 4, hy - 6); ctx.lineTo(hx - 8, hy - 9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(20,10,24,0.28)';
  ctx.beginPath(); ctx.ellipse(hx, hy - 3, 11, 5, 0, 0, Math.PI); ctx.fill();

  // glowing eyes: big, mismatched, pupils track the aim; the colour follows the element in use
  const ex = hx + f * 2.5, ey = hy;
  const eyeCol = ascended ? '#ffd84a' : cast ? SPELLS[cast].color : '#f3ecd8';
  const lowHp = p.hp < p.d.maxHp * 0.3;
  const eyeA = lowHp ? 0.5 + Math.sin(time * 13) * 0.2 + Math.sin(time * 31) * 0.12 : 1;
  ctx.strokeStyle = '#1a1210'; ctx.lineWidth = 1.2;
  for (const s of [-1, 1]) {
    const rx = s === f ? 4.2 : 3.4, ry = s === f ? 4.8 : 4;
    ctx.fillStyle = '#17100f';
    ctx.beginPath(); ctx.ellipse(ex + s * 5.2, ey, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha *= eyeA;
    ctx.fillStyle = eyeCol;
    ctx.beginPath(); ctx.ellipse(ex + s * 5.2, ey, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha /= eyeA;
    ctx.stroke();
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

  // --- additive glows: eyes, hands, equipment, hit flash ---
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  const eyeKind = ascended ? 'gold' : cast ? GLOW_KIND[cast] : 'white';
  for (const s of [-1, 1]) drawGlow(ctx, eyeKind, ex + s * 5.2, ey, cast || ascended ? 9 : 6, (cast || ascended ? 0.75 : 0.28) * eyeA);
  const wand = p.equip.wand;
  const rg = wand ? RARITY_GLOW[wand.ancient ? 'ancient' : wand.rarity] : null;
  for (const a of arms) {
    if (a.glow) {
      // raised hands hold a different element in every palm
      const kind = raised ? PALM_AURA[a.i] : GLOW_KIND[a.glow];
      drawGlow(ctx, kind, a.hx, a.hy, (raised ? 14 : 11) + Math.sin(time * 25 + a.hx) * 2, 0.95);
      drawGlow(ctx, 'white', a.hx, a.hy, 4, 0.8);
    } else {
      if (rg) drawGlow(ctx, rg[0], a.hx, a.hy, 8 + Math.sin(time * 3 + a.i) * 1.2, rg[1]);
      if (!a.upper && !p.moving) {
        // idle: tiny motes of magic drift around the lower hands
        const t = time * 1.6 + a.i * 2.1;
        drawGlow(ctx, a.i === 2 ? 'frost' : 'fire', a.hx + Math.cos(t) * 5, a.hy - 2 + Math.sin(t * 1.3) * 4, 2.6, 0.55 + Math.sin(t * 2) * 0.25);
      }
    }
  }
  if (anim.hurt > 0) {
    const k = anim.hurt / 0.24;
    drawGlow(ctx, 'white', 0, -30, 30, k * 0.75);
    drawGlow(ctx, 'heal', 0, -30, 40, k * 0.6);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

/** Big motionless portrait of the hero for the animated main menu (no state, any context). */
export function drawHeroSilhouette(ctx, x, y, scale, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const breath = Math.sin(time * 1.4) * 0.8;
  ctx.fillStyle = '#07050a';
  // cape
  ctx.beginPath();
  ctx.moveTo(-12, -40 - breath); ctx.lineTo(12, -40 - breath);
  ctx.quadraticCurveTo(26 + Math.sin(time * 0.9) * 3, -18, 22 + Math.sin(time * 1.3) * 4, 0);
  ctx.lineTo(14, -5); ctx.lineTo(8, 1); ctx.lineTo(1, -5); ctx.lineTo(-6, 1); ctx.lineTo(-12, -4);
  ctx.lineTo(-20 + Math.sin(time * 1.1) * 3, 0);
  ctx.quadraticCurveTo(-24, -18, -12, -40 - breath);
  ctx.fill();
  // four arms: upper pair raised, lower pair spread
  ctx.strokeStyle = '#07050a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const hands = [[-27, -62 - breath * 2], [27, -62 - breath * 2], [-30, -20 + breath], [30, -20 + breath]];
  hands.forEach(([hx, hy], i) => {
    const s = i % 2 ? 1 : -1, sy = (i < 2 ? -36 : -29) - breath;
    ctx.beginPath(); ctx.moveTo(s * 9, sy); ctx.lineTo(s * 20, (sy + hy) / 2 + 5); ctx.lineTo(hx, hy); ctx.stroke();
  });
  // hooded head with ears
  ctx.beginPath(); ctx.arc(0, -53 - breath, 15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-11, -55 - breath); ctx.lineTo(-23, -63 - breath); ctx.lineTo(-11, -47 - breath); ctx.moveTo(11, -55 - breath); ctx.lineTo(23, -63 - breath); ctx.lineTo(11, -47 - breath); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-4, -66 - breath); ctx.quadraticCurveTo(-14, -80 - breath, -19, -66 - breath); ctx.lineTo(-8, -62 - breath); ctx.fill();
  // glowing eyes and the elements in the four palms
  ctx.globalCompositeOperation = 'lighter';
  const fl = 0.75 + Math.sin(time * 5.3) * 0.12 + Math.sin(time * 13) * 0.08;
  for (const s of [-1, 1]) { drawGlow(ctx, 'fire', s * 5.5, -53 - breath, 5.5, fl); drawGlow(ctx, 'white', s * 5.5, -53 - breath, 1.8, fl); }
  hands.forEach(([hx, hy], i) => { drawGlow(ctx, PALM_AURA[i], hx, hy, 12 + Math.sin(time * 4 + i * 1.7) * 2.5, 0.85); drawGlow(ctx, 'white', hx, hy, 3, 0.7); });
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
