// Elite monsters: 1-2 random affixes, name plates, and delayed ground
// hazards (telegraphed explosions the hero can dash out of).
import { G, addText, shake } from '../engine/state.js';
import { TAU, rand } from '../engine/utils.js';
import { emit, burst, drawGlow } from '../engine/particles.js';
import { spawnEnemy } from '../enemies/enemies.js';
import { damagePlayer } from '../player/player.js';
import { damagePet } from '../pet/pet.js';
import { damageComp } from '../guild/companion.js';
import { sfx } from '../audio/audio.js';

export const ELITE_HP = 2.5;
export const AFFIXES = {
  fast: { name: 'Gyors', color: '#ffe08a' },
  vamp: { name: 'Vámpír', color: '#ff6a7a' },
  fire: { name: 'Tűzgyűrűs', color: '#ff9a3c' },
  shield: { name: 'Rúnapajzsos', color: '#8fd8ff' },
  split: { name: 'Osztódó', color: '#c8a0ff' },
};
const KEYS = Object.keys(AFFIXES);
const hazards = []; // { x, y, r, t, life, dmg }

/** Give a freshly spawned elite its affixes. */
export function applyElite(e, forced) {
  const n = forced ? forced.length : Math.random() < 0.45 ? 2 : 1;
  const aff = forced ? forced.slice() : [];
  while (aff.length < n) { const k = KEYS[Math.floor(Math.random() * KEYS.length)]; if (!aff.includes(k)) aff.push(k); }
  e.aff = aff;
  e.gold = n === 2; // two affixes: golden aura, one: blue
  if (aff.includes('fast')) { e.speed *= 1.35; e.haste = 1.35; }
  if (aff.includes('shield')) { e.shieldCd = rand(2, 5); e.shield = 0; e.shieldT = 0; }
}

export const hasAffix = (e, k) => !!e.aff && e.aff.includes(k);

/** Per-frame elite logic; called for active elites. */
export function updateElite(e, dt) {
  if (hasAffix(e, 'shield') && e.mode === 'aggro') {
    if (e.shieldT > 0) { e.shieldT -= dt; if (e.shieldT <= 0) e.shield = 0; }
    else {
      e.shieldCd -= dt;
      if (e.shieldCd <= 0) { e.shieldCd = 9; e.shieldT = 4; e.shield = e.maxHp * 0.22; burst('frost', e.x, e.y - e.h * 0.5, 14, 160, 0.5, 7); }
    }
  }
  if (hasAffix(e, 'split') && !e.didSplit && e.hp < e.maxHp * 0.5) {
    e.didSplit = true;
    for (const s of [-1, 1]) {
      const c = spawnEnemy(e.type, e.x + s * 34, e.y + rand(-14, 14), e.L, { name: 'Kópia', hpMul: 0.4, summoned: true });
      c.speed *= 1.3; c.r *= 0.82; c.h *= 0.82; c.small = true; c.xp = Math.round(c.xp * 0.3); c.mode = 'aggro'; c.spawnT = 0.3;
    }
    burst('dark', e.x, e.y - e.h * 0.5, 24, 240, 0.6, 10);
    addText(e.x, e.y - e.h - 20, 'Osztódik!', AFFIXES.split.color, 14, true);
  }
}

/** Shield absorbs damage first; returns the damage that gets through. */
export function absorb(e, dmg) {
  if (!(e.shield > 0)) return dmg;
  const a = Math.min(e.shield, dmg);
  e.shield -= a;
  if (e.shield <= 0) { e.shieldT = 0; burst('frost', e.x, e.y - e.h * 0.5, 16, 220, 0.4, 6); }
  return dmg - a;
}

/** Vampiric elites heal for part of the damage they deal. */
export function onEliteHit(e, dmg) {
  if (!hasAffix(e, 'vamp') || e.dead) return;
  const heal = dmg * 0.6;
  e.hp = Math.min(e.maxHp, e.hp + heal);
  addText(e.x, e.y - e.h - 8, `+${Math.round(heal)}`, '#ff6a7a', 12);
  emit('heal', e.x, e.y - e.h * 0.5, 0, -40, 0.5, 10);
}

export function onEliteDeath(e) {
  if (hasAffix(e, 'fire')) addHazard(e.x, e.y, 125, 1.0, e.dmg * 1.6);
}

// ---------- ground hazards ----------

export function addHazard(x, y, r, delay, dmg, color = 'fire') {
  hazards.push({ x, y, r, t: 0, life: delay, dmg, color });
}
export function clearHazards() { hazards.length = 0; }

export function updateHazards(dt) {
  const p = G.player, pet = G.petEnt;
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.t += dt;
    if (h.t < h.life) continue;
    if (Math.hypot(p.x - h.x, p.y - h.y) < h.r + p.r * 0.5) damagePlayer(h.dmg, h.x, h.y);
    if (pet && pet.hp > 0 && Math.hypot(pet.x - h.x, pet.y - h.y) < h.r) damagePet(h.dmg * 0.5);
    const comp = G.compEnt;
    if (comp && comp.hp > 0 && Math.hypot(comp.x - h.x, comp.y - h.y) < h.r) damageComp(h.dmg * 0.5);
    burst(h.color, h.x, h.y - 8, 30, 340, 0.6, 14, 18, 2.5);
    burst('ember', h.x, h.y - 8, 14, 260, 0.9, 6, 0, 2, 200);
    emit('white', h.x, h.y - 8, 0, 0, 0.2, h.r * 0.7, 0);
    shake(7); sfx('boom');
    hazards.splice(i, 1);
  }
}

/** Pulsing warning circles with a filling inner disc. */
export function drawHazards(ctx) {
  for (const h of hazards) {
    const k = Math.min(1, h.t / h.life), pulse = 0.5 + Math.sin(G.time * 16) * 0.2;
    ctx.fillStyle = `rgba(255,60,30,${0.1 + k * 0.1})`;
    ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * 0.92, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,90,40,${0.5 + pulse * 0.5})`; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = `rgba(255,120,40,${0.22 + k * 0.25})`;
    ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r * k, h.r * 0.92 * k, 0, 0, TAU); ctx.fill();
  }
}

/** Aura under an elite (enemy-local space, additive). */
export function drawEliteAura(ctx, e, time) {
  ctx.save(); ctx.scale(1, 0.45); ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, e.gold ? 'gold' : 'mana', 0, 0, e.r * 2.6 + Math.sin(time * 5) * 3, 0.6);
  drawGlow(ctx, 'dark', 0, 0, e.r * 3, 0.35);
  ctx.restore();
}

/** Name plate with affixes + shield bubble (enemy-local space). */
export function drawElitePlate(ctx, e) {
  if (e.shield > 0) {
    ctx.strokeStyle = 'rgba(150,225,255,0.85)'; ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(120,200,255,0.14)';
    ctx.beginPath(); ctx.ellipse(0, -e.h * 0.5, e.r + 12, e.h * 0.62, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  if (!e.aff || e.mode === 'idle') return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = '700 10.5px Georgia, serif';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  const y = -e.h - 14;
  const txt = e.aff.map((k) => AFFIXES[k].name).join(' · ');
  ctx.strokeText(txt, 0, y); ctx.fillStyle = e.gold ? '#ffd84a' : '#8fb8ff'; ctx.fillText(txt, 0, y);
}
