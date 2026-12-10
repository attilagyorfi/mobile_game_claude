// Elemental statuses and four-armed elemental reactions (combos).
// A spell hit marks the enemy with its element for 3 seconds; hitting a
// marked enemy with a different element detonates a combo.
import { G, addText, shake } from '../engine/state.js';
import { TAU, rand } from '../engine/utils.js';
import { emit as emitRaw, burst as burstRaw, drawGlow as glowRaw } from '../engine/particles.js';
import { addRing, addLight, addDecal } from '../fx/fx.js';
import { damageEnemy } from '../enemies/enemies.js';
import { hasLeg } from '../legendaries/legendaries.js';
import { sfx } from '../audio/audio.js';
import { guild, gk, COMBO_MULT } from '../guild/guilds.js';

// particles and strokes follow the guild's palette, like the spells themselves
const emit = (k, x, y, vx, vy, life, size, grow, drag, grav, alpha) => emitRaw(gk(k), x, y, vx, vy, life, size, grow, drag, grav, alpha);
const burst = (k, x, y, n, speed, life, size, grow, drag, grav) => burstRaw(gk(k), x, y, n, speed, life, size, grow, drag, grav);
const drawGlow = (ctx, k, x, y, size, alpha) => glowRaw(ctx, gk(k), x, y, size, alpha);
const rgb = (i) => guild().rgb[i];

export const ELEMENT = { flame: 'fire', hellfire: 'fire', frost: 'frost', lightning: 'shock' };
export const MARK_TIME = 3;
export const SHOCK_BONUS = 0.2; // shocked enemies take +20% damage
export const VULN_BONUS = 0.25; // plasma: lowered defence
const GLOW = { fire: 'fire', frost: 'frost', shock: 'spark' };

// The three reactions are the same in every guild (blast / shatter / sunder);
// the guild only names and colours them. Damage: base x COMBO_MULT of the slot.
const COMBOS = { 'fire+frost': steam, 'frost+shock': shards, 'fire+shock': plasma };

const comboBase = () => {
  const p = G.player;
  return (38 + 9 * p.level) * p.d.spellMult * (hasLeg('four') ? 1.45 : 1);
};

function steam(e, base) {
  for (const o of G.enemies) {
    if (o.dead) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y);
    if (d > 150 + o.r) continue;
    damageEnemy(o, base * COMBO_MULT['fire+frost'], { raw: true, knock: 280, angle: o === e ? rand(0, TAU) : Math.atan2(o.y - e.y, o.x - e.x) });
  }
  burst('white', e.x, e.y - 20, 26, 300, 0.7, 16, 30, 2.5, -60);
  burst('fire', e.x, e.y - 20, 18, 260, 0.5, 12, 14, 3);
  burst('dust', e.x, e.y - 14, 14, 150, 1.1, 20, 34, 1.5, -40);
  emit('white', e.x, e.y - 20, 0, 0, 0.22, 110, 0);
  // scalding cloud: a white shock front, a slower steam ring and billowing vapour
  addRing(e.x, e.y, 20, 175, 0.4, rgb(1), 10);
  addRing(e.x, e.y - 20, 10, 120, 0.6, rgb(0), 5, false);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; emit('white', e.x + Math.cos(a) * 40, e.y - 16 + Math.sin(a) * 34, Math.cos(a) * 130, Math.sin(a) * 110 - 70, 0.9, 16, 44, 2, 0, 0.35); }
  addDecal('scorch', e.x, e.y, 70, 3);
  addLight(e.x, e.y - 20, 360, 0.5, 0.95);
}

function shards(e, base) {
  e.freezeT = 0;
  for (const o of G.enemies) {
    if (o.dead) continue;
    const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy);
    if (d > 215 + o.r) continue;
    // guaranteed critical hit
    damageEnemy(o, base * COMBO_MULT['frost+shock'], { raw: true, crit: true, knock: 90, angle: Math.atan2(dy, dx) });
    if (o !== e) for (let i = 1; i <= 5; i++) emit('frost', e.x + (dx * i) / 5, e.y - 20 + (dy * i) / 5, 0, 0, 0.3, 7, -12);
  }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; emit('frost', e.x, e.y - 20, Math.cos(a) * 420, Math.sin(a) * 420, 0.35, 8, 0, 2); }
  burst('spark', e.x, e.y - 20, 14, 220, 0.4, 7);
  // shattering ice: long shards flung outwards, a frozen scar and a cold flash
  for (let i = 0; i < 10; i++) { const a = rand(0, TAU), sp = rand(300, 560); emit('white', e.x, e.y - 20, Math.cos(a) * sp, Math.sin(a) * sp, 0.3, rand(3, 5), 0, 2.5); }
  addRing(e.x, e.y, 16, 225, 0.38, rgb(0), 7);
  addRing(e.x, e.y - 20, 8, 90, 0.3, '255,255,255', 3, false);
  addDecal('frost', e.x, e.y, 120, 2.6, guild().rgb);
  addLight(e.x, e.y - 20, 340, 0.4, 0.9);
}

function plasma(e, base) {
  const p = G.player;
  for (const o of G.enemies) {
    if (o.dead) continue;
    if (Math.hypot(o.x - e.x, o.y - e.y) > 135 + o.r) continue;
    o.vulnUntil = G.time + 5;
    damageEnemy(o, base * COMBO_MULT['fire+shock'], { raw: true, knock: 60, angle: Math.atan2(o.y - e.y, o.x - e.x) });
  }
  const mana = Math.round(p.d.maxMana * 0.08);
  p.mana = Math.min(p.d.maxMana, p.mana + mana);
  addText(p.x, p.y - 74, `+${mana} mana`, '#8ab4ff', 13);
  burst('dark', e.x, e.y - 20, 22, 280, 0.6, 12, 8, 2.5);
  burst('gold', e.x, e.y - 20, 16, 240, 0.5, 8, 0, 2.5);
  emit('dark', e.x, e.y - 20, 0, 0, 0.25, 100, 0);
  // plasma discharge: a collapsing violet ring, a golden burst and arcs crawling outwards
  addRing(e.x, e.y - 20, 150, 12, 0.32, rgb(0), 6, false);
  addRing(e.x, e.y, 14, 150, 0.45, '255,215,130', 7);
  for (let i = 0; i < 7; i++) {
    let a = (i / 7) * TAU + rand(-0.3, 0.3), x = e.x, y = e.y - 20;
    for (let k = 0; k < 6; k++) { a += rand(-0.7, 0.7); x += Math.cos(a) * 20; y += Math.sin(a) * 18; emit(k % 2 ? 'spark' : 'dark', x, y, 0, 0, 0.22 + k * 0.03, 7 - k * 0.6, -8); }
  }
  addLight(e.x, e.y - 20, 330, 0.45, 0.9);
}

/** Called for every spell hit that left the enemy alive. */
export function elementHit(e, spell) {
  const el = ELEMENT[spell];
  if (!el) return;
  const now = G.time, p = G.player;
  const mk = e.mk || (e.mk = { fire: 0, frost: 0, shock: 0 });
  if (el === 'shock') e.shockUntil = now + 4;
  if (spell === 'hellfire') { e.burnT = Math.max(e.burnT, 2.5); e.burnDps = Math.max(e.burnDps, 8 + 3 * p.level); }
  let other = null;
  for (const k in mk) if (k !== el && mk[k] > now) other = k;
  if (other && (e.comboCd || 0) <= now) {
    const key = [el, other].sort().join('+');
    const C = guild().combos[key];
    mk.fire = mk.frost = mk.shock = 0;
    e.comboCd = now + 1.2;
    addText(e.x, e.y - e.h - 26, C.name, C.color, 17, true);
    p.comboFx = { t: 0.55, a: GLOW[el], b: GLOW[other] };
    G.hitStop = 0.035;
    G.flash = Math.max(G.flash, 0.16);
    shake(8);
    sfx('combo');
    COMBOS[key](e, comboBase());
    if (G.hooks.haptic) G.hooks.haptic('combo');
    if (G.hooks.onCombo) G.hooks.onCombo(key);
    return;
  }
  mk[el] = now + MARK_TIME;
}

/** Incoming damage multiplier from statuses. */
export function statusDamageMult(e) {
  let m = 1;
  if (e.shockUntil > G.time) m += SHOCK_BONUS;
  if (e.vulnUntil > G.time) m += VULN_BONUS;
  return m;
}

/** Small status pips above the enemy (drawn in enemy-local space). */
export function drawStatus(ctx, e) {
  const now = G.time, list = [];
  if (e.burnT > 0) list.push('#ff8a2a');
  if (e.freezeT > 0 || e.slowT > 0) list.push('#9fe6ff');
  if (e.shockUntil > now) list.push('#b9a0ff');
  if (e.vulnUntil > now) list.push('#ff5ad0');
  if (!list.length) return;
  const y = -e.h - (e.elite ? 30 : 16), x0 = -(list.length - 1) * 4.5;
  for (let i = 0; i < list.length; i++) {
    ctx.fillStyle = '#0a0807'; ctx.beginPath(); ctx.arc(x0 + i * 9, y, 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = list[i]; ctx.beginPath(); ctx.arc(x0 + i * 9, y, 3, 0, TAU); ctx.fill();
  }
}

/** All four hands flare in the two elements of the last combo (additive pass). */
export function drawComboFx(ctx, dt) {
  const p = G.player, f = p.comboFx;
  if (!f) return;
  f.t -= dt;
  if (f.t <= 0) { p.comboFx = null; return; }
  const k = f.t / 0.55;
  const hands = [[-22, -40], [22, -40], [-18, -18], [18, -18]];
  hands.forEach(([hx, hy], i) => drawGlow(ctx, i % 2 ? f.a : f.b, p.x + hx, p.y + hy, 26 + (1 - k) * 22, k));
}
