// The four-armed hero: state, movement, dash, potions, XP and damage intake.
import { talent, refundTalents } from '../skills/talents.js';
import { G, addText, shake, banner, toast } from '../engine/state.js';
import { angleDiff, rand } from '../engine/utils.js';
import { input, getMove, attackHeld } from '../engine/input.js';
import { emit, burst } from '../engine/particles.js';
import { resolveColliders, areas, inCamp, world, inPool } from '../world/world.js';
import { doInteract } from '../engine/interact.js';
import { usePetActive } from '../pet/pet.js';
import { useCompActive } from '../guild/companion.js';
import { recalc, xpForLevel, STAT_KEYS } from './stats.js';
import { tryCast, updateFlame } from '../spells/spells.js';
import { sfx } from '../audio/audio.js';
import { saveGame } from '../save/save.js';
import { hasUnique } from '../loot/uniques.js';
import { useScroll, updateRecall } from '../world/townPortal.js';

export const MAX_POTIONS = 9;
export const POTION_PRICE = 40;
export const MANA_POTION_PRICE = 40;

export function createPlayer(saved) {
  const p = {
    x: areas.waste.start.x, y: areas.waste.start.y, r: 14,
    level: 1, xp: 0,
    base: { str: 5, int: 5, vit: 5, dex: 5 },
    statPoints: 0, skillPoints: 0,
    skills: { flame: 1, lightning: 0, frost: 0, hellfire: 0, vortex: 0, ascend: 0 },
    talents: {}, // skill tree ranks, see skills/talents.js
    equip: { helm: null, amulet: null, cloak: null, wand: null, armor: null, orb: null, gloves: null, ring: null, belt: null, boots: null },
    bag: [], gold: 0, potions: 3, manaPotions: 1, scrolls: 1,
    mats: { dust: 0, ore: 0 }, runes: {}, // crafting materials and unsocketed rune stones (v3)
    cd: { lightning: 0, frost: 0, hellfire: 0, vortex: 0, ascend: 0, dash: 0, potion: 0, manapotion: 0 },
    cdMax: { lightning: 1, frost: 1, hellfire: 1, vortex: 1, ascend: 1, dash: 1, potion: 1, manapotion: 1 },
    hp: 1, mana: 1,
    aim: -0.4, walk: 0, moving: false,
    dashT: 0, dashDx: 0, dashDy: 0,
    iframes: 0, hurt: 0,
    cast: null, flameOn: false, flameWeak: false,
    dead: false, levelFx: 0,
    d: null, total: null, bonus: null,
  };
  if (saved) {
    p.level = saved.level || 1;
    p.xp = saved.xp || 0;
    Object.assign(p.base, saved.base);
    p.statPoints = saved.statPoints || 0;
    p.skillPoints = saved.skillPoints || 0;
    Object.assign(p.skills, saved.skills);
    Object.assign(p.equip, saved.equip);
    p.bag = Array.isArray(saved.bag) ? saved.bag : [];
    p.gold = saved.gold || 0;
    p.potions = saved.potions === undefined ? 3 : saved.potions;
    p.manaPotions = saved.manaPotions === undefined ? 1 : saved.manaPotions; // new in v2
    p.scrolls = saved.scrolls === undefined ? 1 : saved.scrolls; // new in v8
    p.talents = { ...(saved.talents || {}) }; // new in v9
    if (saved.mats) { p.mats.dust = saved.mats.dust || 0; p.mats.ore = saved.mats.ore || 0; } // new in v3
    if (saved.runes && typeof saved.runes === 'object') p.runes = { ...saved.runes };
    for (const it of [...p.bag, ...Object.values(p.equip)]) if (it) { it.up = it.up || 0; it.rune = it.rune || null; }
  }
  recalc(p);
  p.hp = p.d.maxHp;
  p.mana = p.d.maxMana;
  return p;
}

/** Nearest living enemy within range, or null. */
export function nearestEnemy(x, y, range) {
  let best = null, bd = range * range;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

/**
 * Soft auto-aim: an explicit direction (attack-button drag or mouse) wins,
 * otherwise the nearest enemy in range, otherwise the current facing.
 */
export function aimForCast(range = 420) {
  const p = G.player;
  if (input.manualAim !== null) return input.manualAim;
  if (input.mouse.active) {
    const v = G.view;
    const sx = (p.x - G.cam.x) * v.zoom + v.w / 2;
    const sy = (p.y - 20 - G.cam.y) * v.zoom + v.h / 2;
    return Math.atan2(input.mouse.y - sy, input.mouse.x - sx);
  }
  const e = nearestEnemy(p.x, p.y, range);
  if (e) return Math.atan2(e.y - p.y, e.x - p.x);
  return p.aim;
}

function tryDash(m) {
  const p = G.player;
  if (p.cd.dash > 0 || p.dashT > 0) return;
  let dx = m.x, dy = m.y;
  if (m.m < 0.1) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
  const l = Math.hypot(dx, dy) || 1;
  p.dashDx = dx / l; p.dashDy = dy / l;
  p.dashT = 0.2;
  p.iframes = 0.32;
  p.cd.dash = p.cdMax.dash = 2.2 * (1 - p.d.cdr) * p.d.dashCd * (hasUnique('gale') ? 0.65 : 1);
  sfx('dash');
}

function usePotion() {
  const p = G.player;
  if (p.cd.potion > 0) return;
  if (p.potions <= 0) { toast('Elfogyott az életital'); sfx('deny'); return; }
  if (p.hp >= p.d.maxHp - 1) { toast('Az életerőd teljes'); return; }
  p.potions--;
  p.cd.potion = p.cdMax.potion = 1.2;
  const brew = (hasUnique('alchemist') ? 1.5 : 1) * (1 + 0.12 * talent('o4'));
  const heal = Math.round(p.d.maxHp * 0.45 * brew);
  p.hp = Math.min(p.d.maxHp, p.hp + heal);
  p.mana = Math.min(p.d.maxMana, p.mana + p.d.maxMana * 0.2 * brew);
  addText(p.x, p.y - 66, `+${heal}`, '#ff6a6a', 16);
  burst('heal', p.x, p.y - 24, 18, 90, 0.7, 7, 0, 2, -60);
  sfx('potion');
}

function useManaPotion() {
  const p = G.player;
  if (p.cd.manapotion > 0) return;
  if (p.manaPotions <= 0) { toast('Elfogyott a manaital'); sfx('deny'); return; }
  if (p.mana >= p.d.maxMana - 1) { toast('A manád teljes'); return; }
  p.manaPotions--;
  p.cd.manapotion = p.cdMax.manapotion = 1.2;
  const v = Math.round(p.d.maxMana * 0.6 * (hasUnique('alchemist') ? 1.5 : 1) * (1 + 0.12 * talent('o4')));
  p.mana = Math.min(p.d.maxMana, p.mana + v);
  addText(p.x, p.y - 66, `+${v}`, '#6f9dff', 16);
  burst('mana', p.x, p.y - 24, 18, 90, 0.7, 7, 0, 2, -60);
  sfx('potion');
}

export function updatePlayer(dt) {
  const p = G.player, d = p.d;
  for (const k in p.cd) if (p.cd[k] > 0) p.cd[k] = Math.max(0, p.cd[k] - dt);
  for (const k in input.pressed) if (input.pressed[k] > 0) input.pressed[k] -= dt;
  p.iframes = Math.max(0, p.iframes - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  p.levelFx = Math.max(0, p.levelFx - dt);
  if (p.cast) { p.cast.t -= dt; if (p.cast.t <= 0) p.cast = null; }

  // the camp is a sanctuary: wounds close quickly by the fire
  const rest = inCamp(p.x, p.y) ? 0.12 : 0;
  p.hp = Math.min(d.maxHp, p.hp + (d.hpRegen + d.maxHp * rest) * dt);
  p.mana = Math.min(d.maxMana, p.mana + (d.manaRegen + d.maxMana * rest) * dt);

  const m = getMove();
  while (input.queue.length) {
    const a = input.queue.shift();
    if (a === 'dash') tryDash(m);
    else if (a === 'potion') usePotion();
    else if (a === 'manapotion') useManaPotion();
    else if (a === 'interact') doInteract();
    else if (a === 'pet') usePetActive(true);
    else if (a === 'comp') useCompActive(true);
    else if (a === 'scroll') useScroll();
    else tryCast(a);
  }

  // facing: aim at enemies while attacking, otherwise follow movement
  const held = attackHeld();
  let target = p.aim;
  if (held || input.mouse.active) target = aimForCast();
  else if (m.m > 0.1 && !p.cast) target = Math.atan2(m.y, m.x);
  p.aim += angleDiff(p.aim, target) * Math.min(1, dt * 16);

  let speed = d.speed;
  if (p.flameOn) speed *= 0.82;
  if (p.cast && p.cast.id === 'hellfire') speed *= 0.4;
  if (p.dashT > 0) {
    p.dashT -= dt;
    const ds = d.speed * 4.2;
    p.x += p.dashDx * ds * dt;
    p.y += p.dashDy * ds * dt;
    emit('shadow', p.x + rand(-6, 6), p.y - 24 + rand(-14, 14), 0, 0, 0.35, 16, -20, 0, 0, 0.8);
    emit('dark', p.x, p.y - 24, 0, 0, 0.25, 10, 0, 0, 0, 0.5);
  } else {
    if (world.pools && inPool(p.x, p.y)) { speed *= 0.8; p.wade = 0.25; } // cursed water: 20% slower, a dash skims over it
    p.x += m.x * speed * dt;
    p.y += m.y * speed * dt;
  }
  p.moving = m.m > 0.1 || p.dashT > 0;
  if (p.moving) p.walk += dt * (7 + speed * 0.022) * Math.max(0.5, m.m);
  resolveColliders(p, p.r * 0.7);
  updateRecall(dt, p.moving);

  updateFlame(dt, held);
}

export function damagePlayer(amount, sx, sy) {
  const p = G.player;
  if (p.dead || p.iframes > 0 || G.mode !== 'play') return false;
  const dmg = Math.max(1, Math.round(amount * (1 - p.d.dr) * rand(0.9, 1.1)));
  p.hp -= dmg;
  p.hurt = 0.35;
  p.iframes = 0.18;
  addText(p.x, p.y - 62, `-${dmg}`, '#ff4a4a', 16);
  burst('blood', p.x, p.y - 22, 8, 120, 0.4, 5, 0, 3, 300);
  shake(3 + Math.min(5, dmg * 0.08));
  sfx('hurt');
  if (p.hp <= 0 && hasUnique('phoenix') && G.time - (p.phoenixAt === undefined ? -999 : p.phoenixAt) > 180) {
    // the phoenix cloak burns the killing blow away
    p.phoenixAt = G.time;
    p.hp = Math.round(p.d.maxHp * 0.4);
    p.iframes = 1.6;
    addText(p.x, p.y - 84, 'Főnixtoll!', '#ffb054', 16, true);
    burst('fire', p.x, p.y - 24, 40, 300, 0.9, 10);
    burst('gold', p.x, p.y - 24, 20, 220, 0.9, 6);
    G.flash = 0.4;
    sfx('level');
  }
  if (p.hp <= 0 && talent('o6') && G.time - (p.windAt === undefined ? -999 : p.windAt) > 150) {
    // talent "Második lélegzet"
    p.windAt = G.time;
    p.hp = Math.round(p.d.maxHp * 0.35);
    p.iframes = 1.6;
    addText(p.x, p.y - 84, 'Második lélegzet!', '#ffd84a', 16, true);
    burst('gold', p.x, p.y - 24, 34, 260, 0.9, 8);
    G.flash = 0.35;
    sfx('level');
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    p.flameOn = false;
    G.mode = 'dying';
    G.dyingT = 1.3;
    G.run.deaths++;
    burst('blood', p.x, p.y - 22, 30, 200, 0.9, 7, 0, 2, 300);
    burst('dark', p.x, p.y - 22, 24, 140, 1.1, 10, 0, 2, -40);
    shake(10);
    sfx('death');
  }
  return true;
}

export function gainXp(amount) {
  const p = G.player;
  p.xp += Math.round(amount * (hasUnique('scholar') ? 1.15 : 1));
  let leveled = false;
  while (p.xp >= xpForLevel(p.level)) {
    p.xp -= xpForLevel(p.level);
    p.level++;
    p.statPoints += 3;
    p.skillPoints += 1;
    leveled = true;
  }
  if (leveled) {
    recalc(p);
    p.hp = p.d.maxHp;
    p.mana = p.d.maxMana;
    p.levelFx = 1.6;
    if (G.hooks.haptic) G.hooks.haptic('level');
    G.flash = 0.5;
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(10, 46);
      emit('gold', p.x + Math.cos(a) * r, p.y - rand(0, 20), 0, -rand(60, 220), rand(0.6, 1.3), rand(4, 9), 0, 0.5);
    }
    burst('white', p.x, p.y - 24, 20, 260, 0.6, 8);
    banner('SZINTLÉPÉS!', `${p.level}. szint  ·  +3 tulajdonságpont, +1 képességpont`, 3.2);
    sfx('level');
    saveGame();
  }
}

/** Vaelen's service: refund every spent stat and skill point for gold. */
export const respecCost = () => 150 * G.player.level;
export function respec() {
  const p = G.player, cost = respecCost();
  if (p.gold < cost) return false;
  p.gold -= cost;
  for (const k of STAT_KEYS) { p.statPoints += p.base[k] - 5; p.base[k] = 5; }
  for (const k in p.skills) { const keep = k === 'flame' ? 1 : 0; p.skillPoints += p.skills[k] - keep; p.skills[k] = keep; }
  refundTalents();
  p.cast = null;
  recalc(p);
  p.hp = Math.min(p.hp, p.d.maxHp); p.mana = Math.min(p.mana, p.d.maxMana);
  sfx('level');
  saveGame();
  return true;
}

export function respawnPlayer() {
  const p = G.player;
  p.x = world.start.x; p.y = world.start.y;
  p.dead = false;
  p.hp = p.d.maxHp; p.mana = p.d.maxMana;
  p.cast = null; p.flameOn = false; p.dashT = 0; p.iframes = 1.5; p.hurt = 0; p.recall = null;
  for (const k in p.cd) p.cd[k] = 0;
  if (p.potions < 2) p.potions = 2;
}
