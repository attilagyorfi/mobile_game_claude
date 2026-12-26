// Procedural drawing of the hero: a four-armed, big-headed caricature whose
// costume follows the chosen guild (hooded fire mage, moon elf, masked shade,
// stone-armoured brawler, druid). The upper and the lower pair of arms are
// animated separately (idle / walk / spell poses) and all four hands hold the
// guild's power. Everything here is cosmetic: the renderer keeps its own little
// animation state (cape chain, afterimages, hurt squash) and never writes to the hero.
import { TAU } from '../engine/utils.js';
import { drawGlow } from '../engine/particles.js';
import { Q } from '../engine/quality.js';
import { GUILDS, guildId } from '../guild/guilds.js';
import { RARITY } from '../loot/items.js';

const INK = '#120c14';

const GLOW_KIND = { flame: 'fire', lightning: 'spark', frost: 'frost', hellfire: 'ember', vortex: 'dark', ascend: 'gold' };
// glow of the equipped wand's rarity around the hands
const RARITY_GLOW = { magic: ['mana', 0.3], rare: ['gold', 0.34], legendary: ['fire', 0.42], ancient: ['ember', 0.5] };

// worn gear is painted on the hero in the colour of its rarity
const gearCol = (p, slot) => { const it = p.equip[slot]; return it ? (RARITY[it.rarity] || RARITY.common).color : null; };
const GEAR_GLOW = { common: 'white', magic: 'mana', rare: 'gold', legendary: 'fire', unique: 'frost', set: 'heal' };
const gearGlow = (p, slot) => (p.equip[slot] ? GEAR_GLOW[p.equip[slot].rarity] || 'white' : null);
const LEATHER = '#7a4d2c', STEEL = '#8f8c99', WOOD = '#5b3a1e';
function gem(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(x - r * 0.3, y - r * 0.5, r * 0.35, r * 0.35);
}
/** Tip of the staff held in the given hand. */
const staffTip = (a, f) => [a.hx + f * 3.5, a.hy - 21];

// ---------- renderer-side animation state ----------
const cape = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]; // offsets of the 3 cape segments (lag behind the body)
const STILL = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]; // cape of the motionless portraits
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

function drawArm(ctx, a, L, time, gear) {
  // two-bone arm: the elbow bends outwards and slightly down
  const mx = (a.sx + a.hx) / 2 + a.side * 4, my = (a.sy + a.hy) / 2 + 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = L.armor ? 7.6 : 6.5;
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(mx, my); ctx.lineTo(a.hx, a.hy); ctx.stroke();
  ctx.strokeStyle = L.tunic;
  ctx.lineWidth = L.armor ? 5.6 : 4.6;
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(mx, my); ctx.stroke();
  // ragged sleeve end (or the elbow joint of the armour)
  ctx.strokeStyle = L.tunicDark; ctx.lineWidth = L.armor ? 6.6 : 5.4;
  ctx.beginPath(); ctx.moveTo(mx - 0.5, my); ctx.lineTo(mx + 0.5, my); ctx.stroke();
  ctx.strokeStyle = L.skinDark;
  ctx.lineWidth = L.armor ? 4.8 : 3.4;
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(a.hx, a.hy); ctx.stroke();
  if (L.armor) {
    // lava seam running down the gauntlet
    ctx.strokeStyle = L.rune; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(mx + (a.hx - mx) * 0.2, my + (a.hy - my) * 0.2); ctx.lineTo(mx + (a.hx - mx) * 0.8, my + (a.hy - my) * 0.8); ctx.stroke();
  } else if (L.leaves) {
    // a vine winding around the forearm
    ctx.strokeStyle = L.rune; ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let q = 0; q <= 6; q++) {
      const k = q / 6, x = mx + (a.hx - mx) * k + Math.sin(k * 9 + a.i) * 2.2, y = my + (a.hy - my) * k;
      if (q) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = L.skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  const near = a.side === gear.f;
  if (gear.wand && a.upper && near && !L.daggers) {
    // the staff stands in the leading upper hand, its head set with a gem
    const [tx, ty] = staffTip(a, gear.f), bx = a.hx - gear.f * 2, by = a.hy + 11;
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty + 3); ctx.stroke();
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty + 3); ctx.stroke();
    ctx.strokeStyle = gear.wand; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(tx - 3.4, ty + 5); ctx.lineTo(tx - 1.5, ty + 1.5); ctx.moveTo(tx + 3.4, ty + 5); ctx.lineTo(tx + 1.5, ty + 1.5); ctx.stroke();
    gem(ctx, tx, ty, 3.6, gear.wand);
  }
  if (gear.gloves) {
    // leather glove with a cuff in the colour of its rarity
    const kx = mx + (a.hx - mx) * 0.62, ky = my + (a.hy - my) * 0.62, lx = mx + (a.hx - mx) * 0.8, ly = my + (a.hy - my) * 0.8;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = INK; ctx.lineWidth = (L.armor ? 4.8 : 3.4) + 3; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.strokeStyle = gear.gloves; ctx.lineWidth = (L.armor ? 4.8 : 3.4) + 1.4; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.lineCap = 'round';
    ctx.fillStyle = LEATHER; ctx.strokeStyle = INK; ctx.lineWidth = 1;
  }
  ctx.beginPath(); ctx.arc(a.hx, a.hy, L.armor ? 4.8 : 3.6, 0, TAU); ctx.fill(); ctx.stroke();
  if (gear.ring && !a.upper && near) {
    ctx.strokeStyle = gear.ring; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(a.hx, a.hy, L.armor ? 3.4 : 2.4, 0.4, 2.7); ctx.stroke();
  }
  if (L.armor) {
    ctx.strokeStyle = L.rune; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(a.hx - 2.4, a.hy - 0.5); ctx.lineTo(a.hx + 2.4, a.hy - 0.5); ctx.stroke();
  } else if (L.daggers) {
    // curved dagger: the upper pair points up, the lower pair is held in a reverse grip
    const dir = a.upper ? -1 : 1, lean = a.side * (a.upper ? 3 : 5);
    const tx = a.hx + lean * 1.6, ty = a.hy + dir * 15;
    ctx.fillStyle = '#d8d0e8'; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(a.hx - 1.6, a.hy + dir * 2);
    ctx.quadraticCurveTo(a.hx + lean * 2.2, a.hy + dir * 8, tx, ty);
    ctx.quadraticCurveTo(a.hx + lean * 0.6, a.hy + dir * 9, a.hx + 1.6, a.hy + dir * 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = gear.wand || L.rune; ctx.lineWidth = gear.wand ? 1.8 : 1;
    ctx.beginPath(); ctx.moveTo(a.hx - 3, a.hy + dir * 2); ctx.lineTo(a.hx + 3, a.hy + dir * 2); ctx.stroke();
  } else if (L.leaves) {
    ctx.fillStyle = L.rune;
    const w = Math.sin(time * 3 + a.i) * 0.3;
    ctx.beginPath(); ctx.ellipse(a.hx + a.side * 3.5, a.hy - 4, 3.4, 1.6, a.side * 0.8 + w, 0, TAU); ctx.fill();
  }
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

function drawGhosts(ctx, p, time, f, rgb) {
  if (p.dashT > 0 && (!ghosts.length || time - ghosts[ghosts.length - 1].t > 0.045)) ghosts.push({ x: p.x, y: p.y, t: time, f });
  while (ghosts.length && (time - ghosts[0].t > 0.34 || time < ghosts[0].t)) ghosts.shift();
  while (ghosts.length > 4) ghosts.shift();
  for (const g of ghosts) {
    const k = 1 - (time - g.t) / 0.34;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.fillStyle = `rgba(${rgb},${0.34 * k})`;
    silhouette(ctx, g.f);
    ctx.restore();
  }
}

function drawCape(ctx, L, chain, bob, sw, f, trim) {
  // shoulders -> three lagging segments -> torn hem
  const topY = -39 - bob;
  const [c0, c1, c2] = chain;
  const back = -f * 2; // the cape hangs slightly behind the facing direction
  const xs = [back + c0.x * 0.5, back + c0.x, back + c1.x * 1.25, back + c2.x * 1.6];
  const ys = [topY, -27 - bob * 0.6 + c0.y, -15 + c1.y, -3 + c2.y];
  const half = [11, 15, 18, 20];
  ctx.fillStyle = L.cloak;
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
  ctx.strokeStyle = L.cloakLight; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(xs[0] + 5, ys[0] + 4);
  ctx.quadraticCurveTo(xs[1] + 8, ys[1], xs[3] + 9, ys[3] - 6);
  ctx.moveTo(xs[0] - 5, ys[0] + 4);
  ctx.quadraticCurveTo(xs[1] - 8, ys[1], xs[3] - 8, ys[3] - 7);
  ctx.stroke();
  if (trim) {
    // a worn cloak gets a border in the colour of its rarity
    ctx.strokeStyle = trim; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = xs[i] + s * (half[i] - 1.6), y = ys[i] - (i === 3 ? 4 : 0); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
  }
  // rune embroidery along both edges of the cloak: chevron, bar and cross glyphs
  ctx.strokeStyle = L.rune; ctx.lineWidth = 1; ctx.globalAlpha *= 0.85;
  ctx.beginPath();
  for (const s of [-1, 1]) for (let i = 1; i < 4; i++) {
    const x = xs[i] + s * (half[i] - 3.5), y = ys[i] - 5;
    if (i === 1) { ctx.moveTo(x - 1.6, y - 2); ctx.lineTo(x + 1.6, y); ctx.lineTo(x - 1.6, y + 2); }
    else if (i === 2) { ctx.moveTo(x, y - 2.4); ctx.lineTo(x, y + 2.4); ctx.moveTo(x - 1.6, y - 0.6); ctx.lineTo(x + 1.6, y + 0.6); }
    else { ctx.moveTo(x - 1.8, y - 1.8); ctx.lineTo(x + 1.8, y + 1.8); ctx.moveTo(x + 1.8, y - 1.8); ctx.lineTo(x - 1.8, y + 1.8); }
  }
  ctx.stroke();
  ctx.globalAlpha /= 0.85;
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

/**
 * Rune vortex spinning above the head while a spell is cast (additive pass).
 * Two counter-rotating glyph rings, rising motes of the guild's element and the guild's emblem in the eye.
 */
function drawRuneVortex(ctx, id, g, time, y, k) {
  const [main, pale] = g.rgb;
  ctx.save();
  ctx.translate(0, y);
  for (let r = 0; r < 2; r++) {
    const R = r ? 12 : 20;
    ctx.save();
    ctx.scale(1, 0.4);
    ctx.rotate(time * (r ? -3.1 : 3.6));
    ctx.strokeStyle = `rgba(${r ? pale : main},${0.85 * k})`; ctx.lineWidth = r ? 1.4 : 2;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, R, (i / 4) * TAU + 0.18, ((i + 1) / 4) * TAU - 0.18); ctx.stroke(); }
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
      ctx.moveTo(c * R * 0.72, s * R * 0.72); ctx.lineTo(c * R * 0.94, s * R * 0.94);
      if (i % 2) { ctx.moveTo(c * R * 0.8 - s * 2.4, s * R * 0.8 + c * 2.4); ctx.lineTo(c * R * 0.8 + s * 2.4, s * R * 0.8 - c * 2.4); }
    }
    ctx.stroke();
    ctx.restore();
  }
  // motes spiralling upwards through the rings
  for (let i = 0; i < 6; i++) {
    const ph = (time * 0.9 + i / 6) % 1, a = time * 5 + i * 2.1, R = 17 * (1 - ph * 0.75);
    drawGlow(ctx, i % 2 ? g.kinds.alt : g.kinds.main, Math.cos(a) * R, Math.sin(a) * R * 0.4 - ph * 16, 5.5 - ph * 2.5, k * (1 - ph) * 0.9);
  }
  // the guild's emblem in the eye of the vortex
  ctx.strokeStyle = `rgba(${pale},${0.95 * k})`; ctx.fillStyle = `rgba(${pale},${0.8 * k})`; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  const bobY = -9 + Math.sin(time * 4) * 1.2;
  if (id === 'moon') {
    ctx.beginPath(); ctx.arc(0, bobY, 6, 0.9, 5.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(2.4, bobY, 4.6, 1.25, 4.85); ctx.stroke();
  } else if (id === 'shade') {
    for (let i = 0; i < 3; i++) {
      const a = time * 2.4 + (i / 3) * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 2, bobY + Math.sin(a) * 2); ctx.lineTo(Math.cos(a + 0.35) * 9, bobY + Math.sin(a + 0.35) * 9); ctx.lineTo(Math.cos(a + 0.9) * 3, bobY + Math.sin(a + 0.9) * 3); ctx.closePath(); ctx.fill();
    }
  } else if (id === 'stone') {
    for (let i = 0; i < 4; i++) {
      const a = time * 1.7 + (i / 4) * TAU, x = Math.cos(a) * 9, yy = bobY + Math.sin(a) * 4;
      ctx.beginPath(); ctx.moveTo(x - 2.6, yy + 1.4); ctx.lineTo(x - 1, yy - 2.4); ctx.lineTo(x + 2.4, yy - 1.2); ctx.lineTo(x + 1.6, yy + 2.2); ctx.closePath(); ctx.fill();
    }
    drawGlow(ctx, 'fire', 0, bobY, 7 + Math.sin(time * 11), k * 0.9);
  } else if (id === 'life') {
    for (let i = 0; i < 5; i++) {
      const a = time * 1.5 + (i / 5) * TAU;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 7, bobY + Math.sin(a) * 4, 3.6, 1.5, a + 0.8, 0, TAU); ctx.fill();
    }
  } else {
    // a tongue of flame licking upwards
    ctx.beginPath(); ctx.moveTo(-4, bobY + 4); ctx.quadraticCurveTo(-6, bobY - 3, Math.sin(time * 9) * 2, bobY - 11);
    ctx.quadraticCurveTo(6, bobY - 3, 4, bobY + 4); ctx.closePath(); ctx.fill();
    drawGlow(ctx, 'fire', 0, bobY - 2, 9 + Math.sin(time * 13) * 1.5, k * 0.9);
  }
  drawGlow(ctx, g.kinds.main, 0, -4, 26, k * 0.35);
  ctx.restore();
}

/** Head with the guild's headgear. Returns the eye anchor for the additive pass. */
function drawHead(ctx, L, chain, hx, hy, f, ax, ay, time, eyeCol, eyeA) {
  const dark = L.tunicDark;
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  if (L.hood) {
    // hood back (behind the face) and its drooping tip
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(hx - 15, hy + 9);
    ctx.bezierCurveTo(hx - 19, hy - 22, hx + 19, hy - 22, hx + 15, hy + 9);
    ctx.quadraticCurveTo(hx, hy + 16, hx - 15, hy + 9);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - f * 3, hy - 19); ctx.quadraticCurveTo(hx - f * 14, hy - 27, hx - f * 17 + chain[1].x * 0.3, hy - 15 + chain[1].y * 0.3); ctx.quadraticCurveTo(hx - f * 9, hy - 17, hx - f * 7, hy - 13); ctx.fill(); ctx.stroke();
  } else if (L.hair) {
    // long hair falling behind the shoulders, the ends trail with the cape
    ctx.fillStyle = L.hair;
    ctx.beginPath();
    ctx.moveTo(hx - 13, hy - 6);
    ctx.bezierCurveTo(hx - 15, hy - 20, hx + 15, hy - 20, hx + 13, hy - 6);
    ctx.quadraticCurveTo(hx + 17 + chain[1].x * 0.3, hy + 12, hx + 12 + chain[2].x * 0.4, hy + 24 + chain[2].y * 0.3);
    ctx.lineTo(hx + 6, hy + 14); ctx.lineTo(hx - 6, hy + 14);
    ctx.lineTo(hx - 12 + chain[2].x * 0.4, hy + 24 + chain[2].y * 0.3);
    ctx.quadraticCurveTo(hx - 17 + chain[1].x * 0.3, hy + 12, hx - 13, hy - 6);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = L.skin;
  ctx.strokeStyle = '#1a1210';
  if (L.ears) {
    // big pointed ears
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(hx + s * 10, hy - 3); ctx.lineTo(hx + s * 21, hy - 10 + Math.sin(time * 2.2 + s) * 0.8); ctx.lineTo(hx + s * 11, hy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // face with pointed chin
  ctx.beginPath();
  ctx.moveTo(hx - 12, hy - 2);
  ctx.bezierCurveTo(hx - 12.5, hy - 15, hx + 12.5, hy - 15, hx + 12, hy - 2);
  ctx.bezierCurveTo(hx + 11.5, hy + 8, hx + 5 + f * 2, hy + 14, hx + f * 3, hy + 15.5);
  ctx.bezierCurveTo(hx - 5 + f * 2, hy + 14, hx - 11.5, hy + 8, hx - 12, hy - 2);
  ctx.fill(); ctx.stroke();
  if (L.hood) {
    // hood rim casting a jagged shadow over the brow
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(hx - 13.5, hy - 1);
    ctx.bezierCurveTo(hx - 15, hy - 21, hx + 15, hy - 21, hx + 13.5, hy - 1);
    ctx.lineTo(hx + 9, hy - 8); ctx.lineTo(hx + 5, hy - 5.5); ctx.lineTo(hx + 1, hy - 9.5); ctx.lineTo(hx - 4, hy - 6); ctx.lineTo(hx - 8, hy - 9);
    ctx.closePath(); ctx.fill();
    // embroidered rune band on the hood
    ctx.strokeStyle = L.rune; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(hx - 11, hy - 12); ctx.quadraticCurveTo(hx, hy - 19.5, hx + 11, hy - 12); ctx.stroke();
    ctx.fillStyle = 'rgba(20,10,24,0.28)';
    ctx.beginPath(); ctx.ellipse(hx, hy - 3, 11, 5, 0, 0, Math.PI); ctx.fill();
  } else if (L.hair) {
    // fringe
    ctx.fillStyle = L.hair; ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx - 12.5, hy - 2);
    ctx.bezierCurveTo(hx - 14, hy - 19, hx + 14, hy - 19, hx + 12.5, hy - 2);
    ctx.lineTo(hx + 9.5, hy - 8); ctx.quadraticCurveTo(hx + f * 3, hy - 12, hx - f * 2, hy - 7.5); ctx.quadraticCurveTo(hx - f * 7, hy - 10, hx - 9.5 * f, hy - 6);
    ctx.lineTo(hx - 12.5, hy - 2);
    ctx.closePath(); ctx.fill();
    if (L.circlet) {
      // silver circlet with a crescent on the brow
      ctx.strokeStyle = L.rune; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(hx - 11.5, hy - 9.5); ctx.quadraticCurveTo(hx, hy - 13.5, hx + 11.5, hy - 9.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx + f * 1.5, hy - 14.5, 3, 0.5, 2.7); ctx.stroke();
    }
    if (L.leaves) {
      // wreath of leaves
      ctx.fillStyle = L.rune;
      for (let i = 0; i < 5; i++) {
        const k = i / 4, x = hx - 10 + k * 20, y = hy - 11 - Math.sin(k * Math.PI) * 4.5;
        ctx.beginPath(); ctx.ellipse(x, y, 3.6, 1.6, (k - 0.5) * 1.6 + (i % 2 ? 0.6 : -0.6), 0, TAU); ctx.fill();
      }
    }
  }

  const ex = hx + f * 2.5, ey = hy;
  if (L.helmet) {
    // full stone helm: dome, brow ridge, cheek plates and a T-shaped visor with the eyes burning inside
    ctx.fillStyle = L.tunic; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(hx - 13.5, hy + 9);
    ctx.bezierCurveTo(hx - 16, hy - 21, hx + 16, hy - 21, hx + 13.5, hy + 9);
    ctx.lineTo(hx + 6 + f * 2, hy + 15); ctx.lineTo(hx - 6 + f * 2, hy + 15); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.tunicDark;
    ctx.beginPath(); ctx.moveTo(hx - 14.5, hy - 5); ctx.lineTo(hx + 14.5, hy - 5); ctx.lineTo(hx + 13, hy - 9); ctx.lineTo(hx - 13, hy - 9); ctx.closePath(); ctx.fill();
    // crest and horns of rough stone
    ctx.beginPath(); ctx.moveTo(hx - 2.5, hy - 16); ctx.lineTo(hx, hy - 23); ctx.lineTo(hx + 2.5, hy - 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + s * 12, hy - 8); ctx.lineTo(hx + s * 19, hy - 15); ctx.lineTo(hx + s * 14, hy - 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#0c0806';
    ctx.fillRect(ex - 9, ey - 3, 18, 5.4);
    ctx.fillRect(ex - 1.6, ey + 1, 3.2, 11);
    // lava cracks
    ctx.strokeStyle = L.rune; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(hx - 9, hy - 14); ctx.lineTo(hx - 6, hy - 10); ctx.lineTo(hx - 8, hy - 7); ctx.moveTo(hx + 8, hy + 5); ctx.lineTo(hx + 10, hy + 9); ctx.stroke();
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * eyeA;
    ctx.fillStyle = eyeCol;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(ex + s * 4.8 + ax * 0.8, ey - 0.3 + ay * 0.5, 2.6, 1.7, 0, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = a0;
    return [ex, ey, 4.8];
  }

  // glowing eyes: big, mismatched, pupils track the aim; the colour follows the element in use
  ctx.strokeStyle = '#1a1210'; ctx.lineWidth = 1.2;
  for (const s of [-1, 1]) {
    const rx = s === f ? 4.2 : 3.4, ry = s === f ? 4.8 : 4;
    ctx.fillStyle = '#17100f';
    ctx.beginPath(); ctx.ellipse(ex + s * 5.2, ey, rx, ry, 0, 0, TAU); ctx.fill();
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * eyeA;
    ctx.fillStyle = eyeCol;
    ctx.beginPath(); ctx.ellipse(ex + s * 5.2, ey, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = a0;
    ctx.stroke();
    ctx.fillStyle = '#15100c';
    ctx.beginPath(); ctx.arc(ex + s * 5.2 + ax * 1.7, ey + ay * 1.7, 1.7, 0, TAU); ctx.fill();
  }
  // heavy brow
  ctx.strokeStyle = L.hood ? dark : '#2a1c14';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(ex - 9.5, ey - 6.5); ctx.lineTo(ex - 2, ey - 4);
  ctx.moveTo(ex + 9.5, ey - 6.5); ctx.lineTo(ex + 2, ey - 4);
  ctx.stroke();
  if (L.mask) {
    // cloth mask over nose and mouth, knotted at the side
    ctx.fillStyle = L.cloakLight; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(hx - 12, hy + 3.5);
    ctx.quadraticCurveTo(hx + f * 2, hy + 0.5, hx + 12, hy + 3.5);
    ctx.bezierCurveTo(hx + 11, hy + 9, hx + 5 + f * 2, hy + 14.5, hx + f * 3, hy + 16);
    ctx.bezierCurveTo(hx - 5 + f * 2, hy + 14.5, hx - 11, hy + 9, hx - 12, hy + 3.5);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = L.rune; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(ex - 6, ey + 8); ctx.quadraticCurveTo(ex + f * 2, ey + 6, ex + 7, ey + 8.5); ctx.moveTo(ex - 4, ey + 11.5); ctx.quadraticCurveTo(ex + f, ey + 10, ex + 5, ey + 12); ctx.stroke();
    return [ex, ey, 5.2];
  }
  // long nose and crooked grin
  ctx.fillStyle = L.skinDark;
  ctx.beginPath(); ctx.moveTo(ex - f * 1, ey + 1); ctx.lineTo(ex + f * 7, ey + 7); ctx.lineTo(ex - f * 1, ey + 7.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a1410';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(ex - 6, ey + 9.5); ctx.quadraticCurveTo(ex, ey + 13, ex + 6, ey + 9); ctx.stroke();
  ctx.fillStyle = '#f3ecd8';
  ctx.fillRect(ex - 3 + f, ey + 10, 2, 2.2);
  if (L.beard) {
    // three braids of a grey beard, each closed with a golden bead; they swing with the stride
    const swing = chain[0].x * 0.25;
    for (let i = -1; i <= 1; i++) {
      const bx = hx + f * 3 + i * 4.2, by = hy + 13.5 - Math.abs(i) * 1.6, len = 11 - Math.abs(i) * 3;
      ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + swing * 0.5, by + len * 0.5, bx + swing, by + len); ctx.stroke();
      ctx.strokeStyle = '#8a8078'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + swing * 0.5, by + len * 0.5, bx + swing, by + len); ctx.stroke();
      ctx.fillStyle = L.rune; ctx.strokeStyle = INK; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.arc(bx + swing, by + len, 1.9, 0, TAU); ctx.fill(); ctx.stroke();
    }
  }
  return [ex, ey, 5.2];
}

/**
 * Draw the hero of a guild at the origin of `ctx`.
 * `chain` is the cape chain (live or motionless), `still` disables the hit squash.
 */
function drawHero(ctx, p, time, id, chain, still) {
  const g = GUILDS[id], L = g.look;
  const ax = Math.cos(p.aim), ay = Math.sin(p.aim);
  const f = ax >= 0 ? 1 : -1;
  const sw = p.moving ? Math.sin(p.walk) : 0;
  // body bob: two bounces per stride when walking, slow breathing when idle
  const bob = p.moving ? Math.abs(Math.sin(p.walk)) * 2.4 : Math.sin(time * 2.2) * 0.9 + 0.9;
  const sway = p.moving ? Math.sin(p.walk) * 0.035 : 0;
  const cast = p.cast ? p.cast.id : null;
  const raised = cast === 'hellfire' || cast === 'ascend';
  const ascended = p.ascendT > 0;

  // soft oval ground shadow
  ctx.save(); ctx.scale(1.15, 0.4); drawGlow(ctx, 'shadow', 2, 0, 24, 0.95); ctx.restore();
  // rune circle under the feet for the spread-arm spells and the ultimate
  if (cast === 'lightning' || cast === 'frost' || raised || ascended) {
    const col = ascended || cast === 'ascend' ? '#ffd84a' : g.spells[cast].color;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ascended ? Math.min(1, p.ascendT) * 0.9 : Math.min(1, p.cast.t * 5);
    drawCastCircle(ctx, time, col, ascended ? 46 : 36, ascended ? 1.6 : 3);
    ctx.restore();
  }
  if (p.dashT > 0) ctx.globalAlpha = 0.55;
  else if (p.iframes > 0.4) ctx.globalAlpha = 0.6 + Math.sin(time * 30) * 0.25;
  // squash & stretch on hit, gentle body sway while walking
  if (!still) ctx.scale(anim.sx, anim.sy);
  ctx.rotate(sway);

  // legs
  ctx.lineCap = 'round';
  ctx.strokeStyle = L.armor ? L.tunicDark : '#141014';
  ctx.lineWidth = L.armor ? 6 : 5;
  ctx.beginPath();
  ctx.moveTo(-4, -12); ctx.lineTo(-4 + sw * 5, -1 - Math.max(0, sw) * 3);
  ctx.moveTo(4, -12); ctx.lineTo(4 - sw * 5, -1 - Math.max(0, -sw) * 3);
  ctx.stroke();
  // boots
  const gear = { f, wand: gearCol(p, 'wand'), gloves: gearCol(p, 'gloves'), ring: gearCol(p, 'ring') };
  const bootC = gearCol(p, 'boots');
  const feet = [[-4 + sw * 5 + f, -1 - Math.max(0, sw) * 3], [4 - sw * 5 + f, -1 - Math.max(0, -sw) * 3]];
  ctx.fillStyle = bootC ? LEATHER : '#0c090c';
  ctx.beginPath(); for (const [x, y] of feet) ctx.ellipse(x, y, bootC ? 4.2 : 3.6, bootC ? 2.6 : 2.2, 0, 0, TAU); ctx.fill();
  if (bootC) {
    // boot shafts with a turned-down cuff
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.beginPath(); for (const [x, y] of feet) { ctx.moveTo(x + 4.2, y); ctx.ellipse(x, y, 4.2, 2.6, 0, 0, TAU); } ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = LEATHER; ctx.lineWidth = 6.4; ctx.beginPath(); for (const [x, y] of feet) { ctx.moveTo(x - f, y - 1); ctx.lineTo(x - f, y - 5.5); } ctx.stroke();
    ctx.strokeStyle = bootC; ctx.lineWidth = 7.2; ctx.beginPath(); for (const [x, y] of feet) { ctx.moveTo(x - f, y - 5); ctx.lineTo(x - f, y - 6.8); } ctx.stroke();
    ctx.lineCap = 'round';
  }

  drawCape(ctx, L, chain, bob, sw, f, gearCol(p, 'cloak'));

  const arms = armPose(p, time, bob);
  // arms on the far side go behind the body
  for (const a of arms) if (a.side !== f && !raised) drawArm(ctx, a, L, time, gear);

  // tunic with a torn hem
  const hem = sw * 2;
  ctx.fillStyle = L.tunic;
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
  // inner fold
  ctx.fillStyle = L.tunicDark;
  ctx.beginPath(); ctx.moveTo(-2, -36 - bob); ctx.lineTo(4, -36 - bob); ctx.lineTo(6 + hem, -10); ctx.lineTo(-1, -9); ctx.closePath(); ctx.fill();
  if (L.armor) {
    // stone breastplate and pauldrons seamed with lava
    ctx.fillStyle = L.tunic; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-11, -38 - bob); ctx.lineTo(11, -38 - bob); ctx.lineTo(9, -25 - bob * 0.6); ctx.lineTo(0, -21 - bob * 0.6); ctx.lineTo(-9, -25 - bob * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 11.5, -37 - bob, 5.6, 4, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.strokeStyle = L.rune; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -36 - bob); ctx.lineTo(-2, -31 - bob); ctx.lineTo(1.5, -28 - bob); ctx.lineTo(0, -22 - bob * 0.6);
    ctx.moveTo(-2, -31 - bob); ctx.lineTo(-7, -29 - bob); ctx.moveTo(1.5, -28 - bob); ctx.lineTo(6.5, -30 - bob);
    ctx.stroke();
  } else {
    // embroidered rune trim down the front of the robe
    ctx.strokeStyle = L.rune; ctx.lineWidth = 1; ctx.globalAlpha *= 0.8;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { const y = -33 - bob + i * 3.4; ctx.moveTo(-0.5, y); ctx.lineTo(1.4, y + 1.5); ctx.lineTo(3.2, y); }
    ctx.stroke();
    ctx.globalAlpha /= 0.8;
  }
  const armorC = gearCol(p, 'armor'), beltC = gearCol(p, 'belt'), amuC = gearCol(p, 'amulet');
  if (armorC) {
    // worn robe armour: steel shoulder guards and a collar yoke edged in the rarity colour
    ctx.fillStyle = STEEL; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    if (!L.armor) for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 11, -37 - bob, 5, 3.5, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.strokeStyle = armorC; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const s of [-1, 1]) { ctx.moveTo(s * 15, -36 - bob); ctx.quadraticCurveTo(s * 11, -32.5 - bob, s * 7, -35 - bob); }
    ctx.moveTo(-8, -37.5 - bob); ctx.lineTo(0, -33.5 - bob); ctx.lineTo(8, -37.5 - bob);
    ctx.stroke();
  }
  // belt with buckle, stitched patch
  ctx.fillStyle = beltC ? '#3f2c1a' : '#6b5532';
  ctx.fillRect(-11, -24 - bob * 0.6 - (beltC ? 0.6 : 0), 22, beltC ? 4.2 : 3);
  if (beltC) {
    ctx.fillStyle = beltC;
    for (const x of [-8.5, -5, 5, 8.5]) ctx.fillRect(x - 0.7, -23.2 - bob * 0.6, 1.4, 1.6);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
    ctx.fillRect(-3 + f * 3, -26 - bob * 0.6, 6, 7); ctx.strokeRect(-3 + f * 3, -26 - bob * 0.6, 6, 7);
    ctx.fillStyle = '#1a1210'; ctx.fillRect(-1.2 + f * 3, -24 - bob * 0.6, 2.4, 3);
  } else {
    ctx.fillStyle = L.rune;
    ctx.fillRect(-2 + f * 3, -25 - bob * 0.6, 4, 5);
  }
  ctx.strokeStyle = 'rgba(200,180,190,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(-5, -14); ctx.moveTo(-8, -14); ctx.lineTo(-5, -18); ctx.stroke();
  // cape clasp on the collar
  ctx.fillStyle = L.rune;
  ctx.beginPath(); ctx.arc(f * 1.5, -37 - bob, 2.4, 0, TAU); ctx.fill();
  if (amuC) {
    // amulet on a thin chain
    ctx.strokeStyle = '#d9b65a'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(f * 1.5 - 5, -37 - bob); ctx.lineTo(f * 1.5, -30.5 - bob); ctx.lineTo(f * 1.5 + 5, -37 - bob); ctx.stroke();
    gem(ctx, f * 1.5, -29.5 - bob, 2.8, amuC);
  }

  // oversized head
  const hx = f * 2 + ax * 1.5, hy = -51 - bob + ay * 1.2;
  const eyeCol = ascended ? '#ffd84a' : cast ? g.spells[cast].color : L.eye;
  const lowHp = p.hp < p.d.maxHp * 0.3;
  const eyeA = lowHp ? 0.5 + Math.sin(time * 13) * 0.2 + Math.sin(time * 31) * 0.12 : 1;
  const [ex, ey, eyeGap] = drawHead(ctx, L, chain, hx, hy, f, ax, ay, time, eyeCol, eyeA);
  const helmC = gearCol(p, 'helm'), orbC = gearCol(p, 'orb');
  if (helmC) {
    // circlet across the brow with a gem over the leading eye
    ctx.lineCap = 'butt';
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.ellipse(hx, hy - 3, 14, 9.5, 0, Math.PI * 1.13, Math.PI * 1.87); ctx.stroke();
    ctx.strokeStyle = helmC; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(hx, hy - 3, 14, 9.5, 0, Math.PI * 1.14, Math.PI * 1.86); ctx.stroke();
    ctx.lineCap = 'round';
    gem(ctx, hx + f * 3, hy - 13, 3.2, helmC);
  }
  // the orb hovers behind the trailing shoulder
  const orbX = -f * 23, orbY = -60 - bob + Math.sin(time * 2.4) * 2.5;
  if (orbC) {
    ctx.fillStyle = orbC; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(orbX, orbY, 4.6, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(8,6,12,0.35)'; ctx.beginPath(); ctx.arc(orbX + 1, orbY + 1.2, 3.2, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(orbX - 1.5, orbY - 1.6, 1.3, 0, TAU); ctx.fill();
  }

  // near-side arms (or all four when raised to the sky)
  for (const a of arms) if (a.side === f || raised) drawArm(ctx, a, L, time, gear);

  // --- additive glows: eyes, hands, rune vortex, equipment, hit flash ---
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  const K = g.kinds;
  const eyeKind = ascended ? 'gold' : K.main;
  for (const s of [-1, 1]) drawGlow(ctx, eyeKind, ex + s * eyeGap, ey, cast || ascended ? 9 : 6.5, (cast || ascended ? 0.8 : 0.5) * eyeA);
  const wand = p.equip.wand;
  const rg = wand ? RARITY_GLOW[wand.ancient ? 'ancient' : wand.rarity] : null;
  for (const a of arms) {
    // the guild's power burns in all four hands; the casting hands flare up
    const hy2 = L.daggers ? a.hy + (a.upper ? -9 : 9) : a.hy;
    if (a.glow) {
      const kind = raised ? (a.i % 3 ? K.alt : K.main) : K.map[GLOW_KIND[a.glow]] || GLOW_KIND[a.glow];
      drawGlow(ctx, kind, a.hx, hy2, (raised ? 14 : 11) + Math.sin(time * 25 + a.hx) * 2, 0.95);
      drawGlow(ctx, 'white', a.hx, hy2, 4, 0.8);
    } else {
      const fl = Math.sin(time * 9 + a.i * 2.3) * 0.5 + Math.sin(time * 17 + a.i) * 0.3;
      drawGlow(ctx, a.upper ? K.main : K.alt, a.hx, hy2 - 2, 7.5 + fl * 1.6, 0.62 + fl * 0.14);
      drawGlow(ctx, K.main, a.hx, hy2 - 6 - fl, 3.6, 0.5);
      if (rg) drawGlow(ctx, rg[0], a.hx, a.hy, 8 + Math.sin(time * 3 + a.i) * 1.2, rg[1]);
    }
  }
  if (orbC) drawGlow(ctx, gearGlow(p, 'orb'), orbX, orbY, 10 + Math.sin(time * 4) * 1.5, 0.6);
  if (gear.wand && !L.daggers && !raised) {
    const lead = arms.find((a) => a.upper && a.side === f), [tx, ty] = staffTip(lead, f);
    drawGlow(ctx, gearGlow(p, 'wand'), tx, ty, 8 + Math.sin(time * 5) * 1.2, 0.6);
  }
  if (L.armor) {
    // the lava seams of the armour breathe
    const pulse = 0.3 + Math.sin(time * 3) * 0.12;
    drawGlow(ctx, 'fire', 0, -30 - bob, 12, pulse);
  }
  if (cast || ascended) drawRuneVortex(ctx, id, g, time, -84 - bob, ascended ? Math.min(1, p.ascendT) : Math.min(1, p.cast.t * 6 + 0.35));
  if (!still && anim.hurt > 0) {
    const k = anim.hurt / 0.24;
    drawGlow(ctx, 'white', 0, -30, 30, k * 0.75);
    drawGlow(ctx, 'heal', 0, -30, 40, k * 0.6);
  }
  ctx.globalCompositeOperation = 'source-over';
}

export function drawPlayer(ctx, p, time) {
  if (p.dead) return;
  const id = guildId();
  stepAnim(p, time);
  if (Q().trails) drawGhosts(ctx, p, time, Math.cos(p.aim) >= 0 ? 1 : -1, GUILDS[id].rgb[0]);
  ctx.save();
  ctx.translate(p.x, p.y);
  drawHero(ctx, p, time, id, cape, false);
  ctx.restore();
}

const NO_GEAR = {};
const POSE = { aim: 0.35, moving: false, walk: 0, cast: null, dashT: 0, iframes: 0, hp: 1, d: { maxHp: 1 }, equip: {}, ascendT: 0 };

/** Full-colour portrait of a guild's hero (guild chooser, character panel); `casting` shows the rune vortex, `equip` paints the worn gear. */
export function drawHeroPortrait(ctx, id, x, y, scale, time, casting = false, equip = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  POSE.cast = casting ? { id: 'frost', t: 1 } : null;
  POSE.equip = equip || NO_GEAR;
  drawHero(ctx, POSE, time, GUILDS[id] ? id : 'ember', STILL, true);
  ctx.restore();
}

/** Big motionless silhouette of the hero for the animated main menu (no state, any context). */
export function drawHeroSilhouette(ctx, x, y, scale, time) {
  const K = GUILDS[guildId()].kinds;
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
  // glowing eyes and the guild's power in the four palms
  ctx.globalCompositeOperation = 'lighter';
  const fl = 0.75 + Math.sin(time * 5.3) * 0.12 + Math.sin(time * 13) * 0.08;
  for (const s of [-1, 1]) { drawGlow(ctx, K.main, s * 5.5, -53 - breath, 5.5, fl); drawGlow(ctx, 'white', s * 5.5, -53 - breath, 1.8, fl); }
  hands.forEach(([hx, hy], i) => { drawGlow(ctx, i % 3 ? K.alt : K.main, hx, hy, 12 + Math.sin(time * 4 + i * 1.7) * 2.5, 0.85); drawGlow(ctx, 'white', hx, hy, 3, 0.7); });
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
