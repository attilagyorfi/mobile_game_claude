// Enemy types, aggro / leash behaviour, AI, combat resolution and procedural drawing.
import { G, addText, shake, banner, toast } from '../engine/state.js';
import { TAU, rand, clamp } from '../engine/utils.js';
import { emit, burst, drawGlow } from '../engine/particles.js';
import { addDeath } from '../fx/fx.js';
import { world, resolveColliders, pointBlocked, inCamp, freeSpot } from '../world/world.js';
import { TYPES2, makeAI, drawType2, deathBurst } from './types2.js';
import { damagePlayer, gainXp } from '../player/player.js';
import { rollDrops } from '../loot/drops.js';
import { questEvent } from '../quests/quests.js';
import { damagePet, petGainXp } from '../pet/pet.js';
import { damageComp } from '../guild/companion.js';
import { sfx } from '../audio/audio.js';
import { elementHit, statusDamageMult, drawStatus } from '../combos/combos.js';
import { RESIST, ELEMENTS, SPELL_ELEMENT, elementMult, resistOf, resistTags, talent } from '../skills/talents.js';
import { TYPES3, makeAI3, drawType3 } from './bosses.js';
import { TYPES4, RESIST4, makeAI4, drawType4 } from './types4.js';
import { makeChampionAI } from './champions.js';
import { hpScale, dmgScale, xpFactor, MINI } from '../engine/balance.js';
import { hasUnique } from '../loot/uniques.js';
import { ELITE_HP, applyElite, updateElite, absorb, onEliteHit, onEliteDeath, drawEliteAura, drawElitePlate } from '../elites/elites.js';

export const ENEMY_TYPES = {
  skeleton: { name: 'Csontváz kóborló', hp: 42, speed: 72, dmg: 9, r: 13, h: 46, xp: 12, mass: 1, ai: 'skeleton' },
  hound: { name: 'Pusztai véreb', hp: 30, speed: 128, dmg: 11, r: 13, h: 28, xp: 14, mass: 0.8, ai: 'hound' },
  wraith: { name: 'Hamulidérc', hp: 28, speed: 78, dmg: 10, r: 13, h: 56, xp: 16, mass: 0.7, ai: 'wraith' },
  scout: { name: 'Démoni felderítő', hp: 34, speed: 106, dmg: 10, r: 12, h: 42, xp: 15, mass: 0.8, ai: 'skeleton' },
  boss: { name: 'A Puszta Őrzője', hp: 620, speed: 76, dmg: 20, r: 34, h: 104, xp: 260, mass: 8, ai: 'boss', boss: true },
  malakor: { name: 'Malakor, a Dimenzió Hírnöke', hp: 1050, speed: 96, dmg: 24, r: 30, h: 126, xp: 900, mass: 10, ai: 'malakor', boss: true },
};

Object.assign(ENEMY_TYPES, TYPES2, TYPES3, TYPES4);
Object.assign(RESIST, RESIST4);
ENEMY_TYPES.wraith.float = true; ENEMY_TYPES.malakor.float = true;
ENEMY_TYPES.skeleton.gore = 'bone'; ENEMY_TYPES.wraith.gore = 'dark';

/** Torment (Kín) raises enemy health and damage in the endgame. */
export const tormentLevel = () => (G.flags && G.flags.torment) || 0;

/**
 * o: { elite, name, tag, variant, hpMul, pack, slot, aggro, patrol, summoned, mini }
 * `mini` is a champion spec (see champions.js): a named mini-boss with its own ability kit.
 * Enemies start idle at their home position and only attack once the hero
 * enters their aggro radius or damages them.
 */
export function spawnEnemy(type, x, y, L, o = {}) {
  const T = ENEMY_TYPES[type];
  const elite = !!o.elite, mini = o.mini || null;
  const tor = tormentLevel();
  const hp = T.hp * (1 + 0.22 * (L - 1)) * hpScale(L) * (elite ? ELITE_HP : 1) * (mini ? MINI.hp : 1) * (o.hpMul || 1) * (1 + 0.6 * tor);
  const e = {
    type, x, y, L, elite, boss: !!T.boss, legend: !!T.legend || !!o.legend, endless: !!o.endless, tag: o.tag || null, variant: o.variant || null,
    name: o.name || (elite ? `Elit ${T.name.toLowerCase()}` : T.name),
    r: T.r * (elite ? 1.2 : mini ? 1.35 : 1), h: T.h * (elite ? 1.25 : mini ? MINI.size : 1), mass: T.mass * (elite ? 2 : mini ? MINI.mass : 1),
    mini: !!mini, miniSpec: mini, kit: mini ? mini.kit : null, elem: mini ? mini.elem || 'dark' : null, minion: mini ? mini.minion || type : null, kcd: 3.2, ki: 0, leap: null,
    maxHp: hp, hp,
    speed: T.speed * rand(0.92, 1.08),
    dmg: T.dmg * (1 + 0.12 * (L - 1)) * dmgScale(L) * (elite ? 1.4 : mini ? MINI.dmg : 1) * (1 + 0.3 * tor),
    xp: Math.round(T.xp * (1 + 0.15 * (L - 1)) * (elite ? 3 : mini ? MINI.xp : 1) * (1 + 0.5 * tor) * (o.summoned ? 0.3 : 1)),
    hx: x, hy: y, mode: 'idle', aggroR: o.aggro || (T.boss || mini ? 340 : 300), leash: T.boss ? 640 : 780,
    pack: o.pack || null, slot: o.slot || null, patrol: o.patrol || null, patrolI: 0,
    wanderT: rand(0, 3), wx: x, wy: y, returnT: 0, target: null, tele: [], teleT: 1, summoned: !!o.summoned,
    state: 'chase', t: 0, cd: rand(0.4, 1.6), cd2: 4.5, cd3: 6, cdm: 0,
    kx: 0, ky: 0, slowT: 0, freezeT: 0, burnT: 0, burnDps: 0, doomT: 0, resT: 0,
    res: RESIST[type] || null,
    flash: 0, acc: 0, accT: 0, accCrit: false,
    ph: rand(0, 6), face: 1, dirx: 0, diry: 0, hitDone: false,
    spawnT: 0.6, strafe: Math.random() < 0.5 ? 1 : -1, dead: false,
  };
  if (elite) applyElite(e, o.aff);
  G.enemies.push(e);
  return e;
}

function aggro(e, alert = true) {
  if (e.mode === 'aggro' || e.dead) return;
  e.mode = 'aggro';
  e.state = 'chase';
  if (e.mini && G.boss !== e && !(G.boss && G.boss.boss && !G.boss.dead)) {
    // champions borrow the boss bar
    G.boss = e;
    banner(e.name, 'Bajnok', 2.6, '#ffb070');
    sfx('wave');
  }
  if (e.boss && G.boss !== e) {
    G.boss = e;
    banner(e.name.toUpperCase(), e.type === 'malakor' ? '„A te világod már az Uramé…”' : ENEMY_TYPES[e.type].quote || 'Felébredt', 3.4, '#d05cff');
    sfx('boss');
  }
  // the rest of the pack joins the fight
  if (alert && e.pack) for (const s of e.pack.slots) if (s.e && !s.e.dead && s.e !== e && Math.hypot(s.e.x - e.x, s.e.y - e.y) < 520) aggro(s.e, false);
}

function startReturn(e) {
  e.mode = 'return';
  e.returnT = 0;
  e.state = 'chase';
  e.tele.length = 0;
  e.burnT = 0;
  e.leap = null;
  if (G.boss === e) G.boss = null;
}

// ---------- damage ----------

export function damageEnemy(e, base, o = {}) {
  if (e.dead) return;
  const d = G.player.d;
  let dmg = base, crit = false;
  if (!o.raw) {
    dmg = base * d.spellMult * (1 + (d.spellBonus[o.spell] || 0) / 100) * elementMult(e, o.spell);
    // tell the player when the element is the wrong (or the right) tool for this monster
    const el = SPELL_ELEMENT[o.spell], r = el ? resistOf(e, el) : 0;
    if (r && e.resT <= 0 && Math.abs(r) >= 0.15) {
      e.resT = 1.6;
      addText(e.x, e.y - e.h - 16, r > 0 ? `Ellenáll (${ELEMENTS[el].name})` : `Gyenge pont (${ELEMENTS[el].name})`, r > 0 ? '#9a9aa2' : ELEMENTS[el].color, 12);
    }
    if (G.player.ascendT > 0) dmg *= 1 + (G.player.ascendBonus || 0);
    crit = Math.random() < d.crit;
    if (crit) dmg *= d.critMult || 1.8;
    if (d.bane && (e.elite || e.mini || e.boss)) dmg *= 1 + d.bane;
    if (e.hp < e.maxHp * 0.3 && hasUnique('headsman')) dmg *= 1.4;
  } else if (o.crit) crit = true; // combo shards: damage already includes the crit
  dmg *= rand(0.92, 1.08) * statusDamageMult(e);
  if (e.mode !== 'aggro') aggro(e);
  dmg = absorb(e, dmg);
  if (dmg <= 0) { e.flash = 0.06; if (!o.tick) addText(e.x, e.y - e.h, 'Elnyelve', '#8fd8ff', 12); return; }
  e.hp -= dmg;
  e.flash = 0.12;
  if (!o.raw && hasUnique('leech')) G.player.hp = Math.min(d.maxHp, G.player.hp + dmg * 0.02);
  if (e.mode !== 'aggro') aggro(e);
  if (o.tick) {
    // channelled damage is summed up and shown a few times per second
    e.acc += dmg;
    if (crit) e.accCrit = true;
  } else {
    addText(e.x, e.y - e.h, Math.round(dmg) + (crit ? '!' : ''), crit ? '#ffe14a' : o.raw ? '#bfe3ff' : '#ffffff', o.raw ? 13 : 15, crit);
    if (crit) { shake(5); sfx('crit'); if (G.hooks.haptic) G.hooks.haptic('crit'); } else sfx('hit');
  }
  if (o.knock && !e.boss) {
    const k = (o.knock * (o.raw ? 1 : d.knockMult)) / e.mass;
    e.kx += Math.cos(o.angle) * k;
    e.ky += Math.sin(o.angle) * k;
  }
  if (e.hp <= 0) killEnemy(e);
  else if (o.spell) elementHit(e, o.spell);
}

function flushAcc(e) {
  if (e.acc <= 0) return;
  addText(e.x, e.y - e.h, Math.round(e.acc) + (e.accCrit ? '!' : ''), e.accCrit ? '#ffe14a' : '#ffb054', 14, e.accCrit);
  if (e.accCrit) { shake(2.5); sfx('crit'); } else sfx('hit');
  e.acc = 0; e.accT = 0; e.accCrit = false;
}

let shatterDepth = 0;
/** Talent "Szilánkrobbanás": a chilled monster bursts into shards that hurt its neighbours. */
function shatter(e) {
  if (shatterDepth >= 3) return;
  shatterDepth++;
  burst('frost', e.x, e.y - e.h * 0.5, 22, 260, 0.5, 6);
  addText(e.x, e.y - e.h - 10, 'Szilánkrobbanás', ELEMENTS.frost.color, 12);
  for (const o of G.enemies.slice()) {
    if (o.dead || o === e || Math.hypot(o.x - e.x, o.y - e.y) > 120 + o.r) continue;
    damageEnemy(o, 20 + 6 * G.player.level, { spell: 'frost', angle: Math.atan2(o.y - e.y, o.x - e.x), knock: 70 });
  }
  shatterDepth--;
}

function killEnemy(e) {
  e.dead = true;
  if ((e.freezeT > 0 || e.slowT > 0) && talent('c5')) shatter(e);
  flushAcc(e);
  addDeath(e);
  if (e.slot) { e.slot.e = null; e.slot.deadAt = G.time; }
  if (e.miniSpec) { e.miniSpec.e = null; e.miniSpec.deadAt = G.time; }
  const cy = e.y - e.h * 0.45;
  if (e.boss) {
    if (G.boss === e) G.boss = null;
    G.run.bossKills++;
    burst('dark', e.x, cy, 60, 420, 1.4, 16, 10, 1.5);
    burst('fire', e.x, cy, 40, 320, 1.0, 14, 10, 2);
    burst('bone', e.x, cy, 30, 300, 1.0, 5, 0, 2, 500);
    shake(14);
    G.flash = 0.6;
    const BT = ENEMY_TYPES[e.type];
    if (e.type === 'malakor' || BT.story) {
      if (BT.fall) banner(BT.fall[0], BT.fall[1], 4, '#ffd84a'); else banner('MALAKOR ELBUKOTT', 'A Hírnök hangja még visszhangzik…', 4, '#ffd84a');
      G.pendingStory = { id: BT.story || 'outro', t: 3.4 };
      for (const o of G.enemies) if (o.summoned && !o.dead) o.hp = 0, o.dead = true;
    } else banner(e.endless ? 'A HASADÉK ŐRE ELBUKOTT' : 'AZ ŐRZŐ ELBUKOTT', e.name, 4, '#ffd84a');
    sfx('boom'); sfx('level');
    G.projectiles.length = 0;
    if (e.tag) G.flags[e.tag] = true;
    if (e.endless) {
      // endless rifts: remember the deepest level and pay out extra gold
      const depth = G.flags.riftDepth || 1;
      G.flags.riftBest = Math.max(G.flags.riftBest || 0, depth);
      G.player.gold += 150 * depth;
      toast(`Hasadék megtisztítva: ${depth}. mélység  ·  +${150 * depth} arany`, 3.5);
    }
  } else {
    const ET = ENEMY_TYPES[e.type], kind = ET.gore || 'blood';
    burst(kind, e.x, cy, 14, 190, 0.6, 5, 0, 2.5, ET.float ? -80 : 420);
    if (ET.deathBurst) deathBurst(e);
    if (e.tag) G.flags[e.tag] = true;
    burst('smoke', e.x, cy, 5, 50, 0.7, 12, 18, 1.5, -30);
    if (e.elite) { burst('gold', e.x, cy, 18, 220, 0.8, 6); G.run.elites++; onEliteDeath(e); }
    if (e.mini) {
      if (G.boss === e) G.boss = null;
      G.run.minis = (G.run.minis || 0) + 1;
      burst('gold', e.x, cy, 30, 300, 1, 7);
      burst(e.elem, e.x, cy, 30, 320, 0.9, 12);
      shake(10); G.flash = 0.35;
      banner('BAJNOK LEGYŐZVE', e.name, 3.2, '#ffb070');
      sfx('level');
      if (G.hooks.haptic) G.hooks.haptic('combo');
    }
    sfx('enemyDie');
  }
  G.run.kills++;
  questEvent('kill', e);
  rollDrops(e);
  const xp = Math.max(1, Math.round(e.xp * xpFactor(e.L)));
  petGainXp(xp);
  gainXp(xp);
}

// ---------- projectiles ----------

/** Fires a bolt and returns it; callers may set kind (colour), turn (homing, rad/s) or life on it. */
function shoot(x, y, angle, speed, dmg, r = 8) {
  const b = { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r, dmg, life: 4.5, kind: 'dark', turn: 0 };
  G.projectiles.push(b);
  return b;
}

export function updateProjectiles(dt) {
  const p = G.player, pet = G.petEnt;
  const arr = G.projectiles;
  for (let i = arr.length - 1; i >= 0; i--) {
    const b = arr[i];
    if (b.turn) {
      // homing bolts steer toward the hero at a limited rate
      const sp = Math.hypot(b.vx, b.vy), cur = Math.atan2(b.vy, b.vx);
      let da = Math.atan2(p.y - b.y, p.x - b.x) - cur;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      const na = cur + clamp(da, -b.turn * dt, b.turn * dt);
      b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (Math.random() < dt * 30) emit(b.kind || 'dark', b.x, b.y - 18, rand(-15, 15), rand(-15, 15), 0.4, b.r, -6);
    let gone = b.life <= 0 || pointBlocked(b.x, b.y, 2) || inCamp(b.x, b.y);
    if (!gone && Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r) {
      // a dash passes through projectiles (i-frames), anything else is a hit
      if (p.dashT > 0) continue;
      damagePlayer(b.dmg, b.x, b.y);
      gone = true;
    }
    if (!gone && pet && pet.hp > 0 && pet.id !== 'owl' && Math.hypot(b.x - pet.x, b.y - pet.y) < b.r + pet.r) { damagePet(b.dmg); gone = true; }
    const comp = G.compEnt;
    if (!gone && comp && comp.hp > 0 && comp.id !== 'luna' && Math.hypot(b.x - comp.x, b.y - comp.y) < b.r + comp.r) { damageComp(b.dmg); gone = true; }
    if (gone) {
      burst(b.kind || 'dark', b.x, b.y - 18, 6, 80, 0.3, 6);
      arr[i] = arr[arr.length - 1];
      arr.pop();
    }
  }
}

const BOLT_CORE = { fire: '#3a1204', ember: '#3a0c04', frost: '#0c2230', poison: '#12260a', gold: '#3a2c08', bone: '#d8d0b8', blood: '#2a0406', dust: '#2a2218' };

export function drawProjectile(ctx, b) {
  ctx.save(); ctx.translate(b.x, b.y); ctx.scale(1, 0.4); drawGlow(ctx, 'shadow', 0, 0, b.r * 1.4, 0.8); ctx.restore();
  ctx.fillStyle = BOLT_CORE[b.kind] || '#14081f';
  ctx.beginPath(); ctx.arc(b.x, b.y - 18, b.r * 0.75, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, b.kind || 'dark', b.x, b.y - 18, b.r * 2.4, 0.9);
  ctx.globalCompositeOperation = 'source-over';
}

// ---------- AI ----------

function move(e, ux, uy, sp, dt) {
  e.x += ux * sp * dt;
  e.y += uy * sp * dt;
  if (Math.abs(ux) > 0.15) e.face = ux > 0 ? 1 : -1;
}

/** Damage whatever the enemy is attacking (the hero or the pet). */
let attacker = null; // enemy whose AI is running (for vampiric elites)
function hit(target, dmg, x, y) {
  let ok = true;
  if (target === G.player) ok = damagePlayer(dmg, x, y);
  else if (target === G.compEnt) damageComp(dmg);
  else damagePet(dmg);
  if (ok && attacker && attacker.aff) onEliteHit(attacker, dmg);
  // the thorn cloak strikes back at whoever hit the hero in melee
  if (ok && target === G.player && attacker && !attacker.dead && hasUnique('thorns')) damageEnemy(attacker, dmg * 0.35, { raw: true });
  return ok;
}

function slamBlast(e, p, mult) {
  for (const c of e.tele) {
    if (Math.hypot(p.x - c.x, p.y - c.y) < c.r + p.r * 0.5) hit(p, e.dmg * mult, c.x, c.y);
    burst('dark', c.x, c.y - 8, 34, 360, 0.8, 14, 14, 2.5);
    burst('ember', c.x, c.y - 8, 16, 280, 0.9, 6, 0, 2, 200);
    emit('white', c.x, c.y - 8, 0, 0, 0.2, c.r * 0.7, 0);
  }
  e.tele.length = 0;
  shake(9); sfx('slam');
}

const AI = {
  // p is the current target (hero or pet); ux,uy the unit vector towards it; d the distance
  skeleton(e, dt, sp, p, ux, uy, d) {
    const reach = e.r + p.r + 12;
    const wind = e.type === 'scout' ? 0.32 : 0.42;
    if (e.state === 'windup') {
      e.t -= dt;
      if (e.t <= 0) {
        if (d < reach + 14) hit(p, e.dmg, e.x, e.y);
        e.state = 'chase'; e.cd = e.type === 'scout' ? 0.7 : 0.9;
      }
      return;
    }
    e.cd -= dt;
    if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = wind; e.face = ux > 0 ? 1 : -1; return; }
    if (d > reach - 6) move(e, ux, uy, sp, dt);
  },

  hound(e, dt, sp, p, ux, uy, d) {
    if (e.state === 'windup') {
      e.t -= dt; e.face = ux > 0 ? 1 : -1;
      if (e.t <= 0) { e.state = 'charge'; e.t = 0.55; e.dirx = ux; e.diry = uy; e.hitDone = false; }
      return;
    }
    if (e.state === 'charge') {
      e.t -= dt;
      move(e, e.dirx, e.diry, 440 * (e.slowT > 0 ? 0.5 : 1), dt);
      if (Math.random() < dt * 40) emit('dust', e.x, e.y - 4, 0, 0, 0.4, 8, 10);
      if (!e.hitDone && d < e.r + p.r + 6) { e.hitDone = hit(p, e.dmg, e.x, e.y) || p.dashT > 0; }
      if (e.t <= 0) { e.state = 'recover'; e.t = 0.5; }
      return;
    }
    if (e.state === 'recover') { e.t -= dt; if (e.t <= 0) { e.state = 'chase'; e.cd = rand(1.4, 2.4); } return; }
    e.cd -= dt;
    if (d < 250 && d > 60 && e.cd <= 0) { e.state = 'windup'; e.t = 0.45; return; }
    if (d > 170) move(e, ux, uy, sp, dt);
    else {
      // circle the target while the charge is on cooldown
      const k = d < 110 ? -0.5 : 0.15;
      const vx = -uy * e.strafe + ux * k, vy = ux * e.strafe + uy * k;
      const l = Math.hypot(vx, vy) || 1;
      move(e, vx / l, vy / l, sp * 0.8, dt);
    }
  },

  wraith(e, dt, sp, p, ux, uy, d) {
    e.face = ux > 0 ? 1 : -1;
    if (e.state === 'cast') {
      e.t -= dt;
      if (e.t <= 0) {
        shoot(e.x + ux * 14, e.y + uy * 14, Math.atan2(uy, ux), 175, e.dmg);
        sfx('shoot');
        e.state = 'chase'; e.cd = rand(2.0, 2.8);
      }
      return;
    }
    e.cd -= dt;
    if (d < 430 && e.cd <= 0) { e.state = 'cast'; e.t = 0.55; return; }
    if (d > 300) move(e, ux, uy, sp, dt);
    else if (d < 190) move(e, -ux, -uy, sp, dt);
    else move(e, -uy * e.strafe, ux * e.strafe, sp * 0.5, dt);
  },

  boss(e, dt, sp, p, ux, uy, d) {
    const reach = e.r + p.r + 22;
    if (e.state === 'windup') {
      e.t -= dt;
      if (e.t <= 0) {
        if (d < reach + 34) hit(p, e.dmg, e.x, e.y);
        burst('dust', e.x + e.face * 46, e.y, 12, 130, 0.5, 12, 14, 2);
        shake(5); sfx('slam');
        e.state = 'chase'; e.cd = 1.0;
      }
      return;
    }
    if (e.state === 'slam') {
      // telegraphed area attack on the target's position
      e.t -= dt;
      if (e.t <= 0) { slamBlast(e, p, 1.7); e.state = 'chase'; e.cd2 = rand(5.5, 7); }
      return;
    }
    e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt;
    if (e.cd2 <= 0 && d < 560) {
      e.state = 'slam'; e.t = e.teleT = 1.2; e.tele = [{ x: p.x, y: p.y, r: 150 }]; e.face = ux > 0 ? 1 : -1;
      sfx('boss');
      return;
    }
    if (e.hp < e.maxHp * 0.5 && e.cd3 <= 0) {
      // enraged: ring of dark bolts
      const n = 14, off = Math.random() * TAU;
      for (let i = 0; i < n; i++) shoot(e.x, e.y, off + (i / n) * TAU, 150, e.dmg * 0.6, 9);
      burst('dark', e.x, e.y - 50, 20, 200, 0.5, 10);
      sfx('shoot');
      e.cd3 = 7.5;
    }
    if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.65; e.face = ux > 0 ? 1 : -1; return; }
    if (d > reach - 8) move(e, ux, uy, sp, dt);
  },

  // Chapter boss: bolt fans, triple slam, blink + nova, demon reinforcements
  malakor(e, dt, sp, p, ux, uy, d) {
    e.face = ux > 0 ? 1 : -1;
    if (e.state === 'cast') {
      e.t -= dt;
      if (e.t <= 0) {
        const base = Math.atan2(uy, ux);
        for (let i = -2; i <= 2; i++) shoot(e.x, e.y, base + i * 0.2, 240, e.dmg * 0.7, 9);
        sfx('shoot');
        e.state = 'chase'; e.cd = rand(1.8, 2.6);
      }
      return;
    }
    if (e.state === 'slam') {
      e.t -= dt;
      if (e.t <= 0) { slamBlast(e, p, 1.6); e.state = 'chase'; e.cd2 = rand(6, 8); }
      return;
    }
    if (e.state === 'blink') {
      e.t -= dt;
      if (e.t <= 0) {
        burst('dark', e.x, e.y - 60, 30, 260, 0.6, 12);
        let nx = e.x, ny = e.y;
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * TAU, r = rand(210, 300);
          nx = p.x + Math.cos(a) * r; ny = p.y + Math.sin(a) * r;
          if (Math.hypot(nx - e.hx, ny - e.hy) < 330 && !pointBlocked(nx, ny, 30)) break;
          nx = e.hx; ny = e.hy;
        }
        e.x = nx; e.y = ny;
        burst('dark', e.x, e.y - 60, 30, 260, 0.6, 12);
        const n = 16, off = Math.random() * TAU;
        for (let i = 0; i < n; i++) shoot(e.x, e.y, off + (i / n) * TAU, 165, e.dmg * 0.55, 9);
        sfx('lightning');
        e.state = 'chase'; e.cd3 = rand(9, 12);
      }
      return;
    }
    if (e.state === 'windup') {
      e.t -= dt;
      if (e.t <= 0) { if (d < e.r + p.r + 50) hit(p, e.dmg, e.x, e.y); shake(4); sfx('slam'); e.state = 'chase'; e.cdm = 1.4; }
      return;
    }
    e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
    const frac = e.hp / e.maxHp;
    if ((!e.s1 && frac < 0.66) || (!e.s2 && frac < 0.33)) {
      if (!e.s1) e.s1 = true; else e.s2 = true;
      for (let i = 0; i < 3; i++) {
        const [sx, sy] = freeSpot(e.x, e.y, 150, 14);
        const s = spawnEnemy('scout', sx, sy, Math.max(1, e.L - 1), { summoned: true });
        s.mode = 'aggro'; s.hx = e.hx; s.hy = e.hy;
        burst('dark', sx, sy - 20, 12, 120, 0.5, 9);
      }
      banner('„Jöjjetek, gyermekeim!”', '', 2, '#d05cff');
      sfx('wave');
    }
    if (e.cd3 <= 0) { e.state = 'blink'; e.t = 0.5; return; }
    if (e.cd2 <= 0 && d < 620) {
      e.state = 'slam'; e.t = e.teleT = 1.25;
      const a0 = Math.random() * TAU;
      e.tele = [{ x: p.x, y: p.y, r: 130 }, { x: p.x + Math.cos(a0) * 200, y: p.y + Math.sin(a0) * 200, r: 120 }, { x: p.x - Math.cos(a0) * 200, y: p.y - Math.sin(a0) * 200, r: 120 }];
      sfx('boss');
      return;
    }
    if (e.cd <= 0 && d < 540) { e.state = 'cast'; e.t = 0.55; return; }
    if (d < e.r + p.r + 26 && e.cdm <= 0) { e.state = 'windup'; e.t = 0.5; return; }
    if (d > 250) move(e, ux, uy, sp, dt);
    else if (d < 140) move(e, -ux, -uy, sp * 0.8, dt);
    else move(e, -uy * e.strafe, ux * e.strafe, sp * 0.45, dt);
  },
};

Object.assign(AI, makeAI({ move, hit, shoot, slamBlast, spawn: spawnEnemy }), makeAI3({ move, hit, shoot, slamBlast, spawn: spawnEnemy }), makeAI4({ move, hit, shoot, slamBlast, spawn: spawnEnemy }));
const updateChampion = makeChampionAI({ shoot, spawn: spawnEnemy });

function idleAI(e, dt, p, dp) {
  // slow wandering around the home spot, or walking a patrol route
  e.wanderT -= dt;
  if (e.wanderT <= 0) {
    e.wanderT = rand(2, 5);
    if (e.patrol) {
      e.patrolI = (e.patrolI + 1) % e.patrol.length;
      e.wx = e.patrol[e.patrolI][0] + (e.hx - e.patrol[0][0]); e.wy = e.patrol[e.patrolI][1] + (e.hy - e.patrol[0][1]);
      e.wanderT = 14;
    } else if (!e.boss) { e.wx = e.hx + rand(-55, 55); e.wy = e.hy + rand(-55, 55); }
  }
  const dx = e.wx - e.x, dy = e.wy - e.y, d = Math.hypot(dx, dy);
  if (d > 8) { move(e, dx / d, dy / d, e.speed * (e.patrol ? 0.5 : 0.3), dt); e.walking = true; } else { e.walking = false; if (e.patrol) e.wanderT = Math.min(e.wanderT, 1.5); }
  if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.1 * dt);
  if (dp < e.aggroR && !p.dead && !inCamp(p.x, p.y)) aggro(e);
}

function returnAI(e, dt, p, dp) {
  const dx = e.hx - e.x, dy = e.hy - e.y, d = Math.hypot(dx, dy);
  e.returnT += dt;
  e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.3 * dt);
  if (d < 16 || e.returnT > 7) {
    if (d >= 16) { e.x = e.hx; e.y = e.hy; }
    e.mode = 'idle'; e.wx = e.hx; e.wy = e.hy; e.s1 = e.s2 = false;
    return;
  }
  move(e, dx / d, dy / d, e.speed * 1.6, dt);
  if (e.returnT > 1.2 && dp < e.aggroR * 0.6 && !p.dead && !inCamp(p.x, p.y) && Math.hypot(p.x - e.hx, p.y - e.hy) < e.leash) aggro(e);
}

const active = [];

export function updateEnemies(dt) {
  const p = G.player, pet = G.petEnt;
  const list = G.enemies;
  const camp = world.camp;
  active.length = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead) continue;
    const dxp = p.x - e.x, dyp = p.y - e.y;
    const dp = Math.hypot(dxp, dyp) || 0.001;
    // far away idle enemies sleep: no AI, no collision work
    if (e.mode === 'idle' && dp > 1500 && e.spawnT <= 0) continue;
    active.push(e);
    e.ph += dt * 6;
    if (e.flash > 0) e.flash -= dt;
    if (e.resT > 0) e.resT -= dt;
    if (e.doomT > 0) e.doomT -= dt;
    if (e.spawnT > 0) e.spawnT -= dt;
    if (e.burnT > 0) {
      e.burnT -= dt;
      const b = e.burnDps * dt;
      e.hp -= b; e.acc += b;
      if (Math.random() < dt * 10) emit('fire', e.x + rand(-8, 8), e.y - rand(6, e.h), 0, -50, 0.4, 6, 4);
      if (e.hp <= 0) { killEnemy(e); continue; }
    }
    if (e.owner && (e.owner.dead || e.owner.mode !== 'aggro')) { e.dead = true; burst('dark', e.x, e.y - 14, 8, 90, 0.4, 7); continue; } // minions fade with their master
    if (e.aff) updateElite(e, dt);
    if (e.acc > 0) { e.accT += dt; if (e.accT >= 0.32) flushAcc(e); }
    e.x += e.kx * dt; e.y += e.ky * dt;
    const decay = Math.exp(-9 * dt);
    e.kx *= decay; e.ky *= decay;

    if (e.freezeT > 0) {
      e.freezeT -= dt;
      if (e.freezeT <= 0) e.stone = false;
    } else if (e.spawnT <= 0.2) {
      if (e.mode === 'idle') idleAI(e, dt, p, dp);
      else if (e.mode === 'return') returnAI(e, dt, p, dp);
      else {
        const dh = Math.hypot(e.x - e.hx, e.y - e.hy);
        if (p.dead || inCamp(p.x, p.y, 10) || dp > 780 || (dh > e.leash && dp > 300)) startReturn(e);
        else {
          // target: the hero, unless the pet is much closer or a golem taunts
          let tg = p, tx = dxp, ty = dyp, td = dp;
          if (pet && pet.hp > 0) {
            const px = pet.x - e.x, py = pet.y - e.y, pd = Math.hypot(px, py) || 0.001;
            if ((pet.id === 'golem' && pd < 270) || pd < dp * 0.55) { tg = pet; tx = px; ty = py; td = pd; }
          }
          // the guild companion draws attention the same way (the owl flies out of reach, the turtle taunts)
          const comp = G.compEnt;
          if (comp && comp.hp > 0 && comp.id !== 'luna') {
            const px = comp.x - e.x, py = comp.y - e.y, pd = Math.hypot(px, py) || 0.001;
            if (pd < td && ((comp.id === 'turtle' && pd < 240) || pd < dp * 0.55)) { tg = comp; tx = px; ty = py; td = pd; }
          }
          let sp = e.speed;
          if (e.slowT > 0) { e.slowT -= dt; sp *= 0.45; }
          attacker = e;
          AI[ENEMY_TYPES[e.type].ai](e, dt * (e.haste || 1), sp / (e.haste || 1), tg, tx / td, ty / td, td);
          if (e.mini && !e.dead) updateChampion(e, dt, tg, tx / td, ty / td, td);
          attacker = null;
        }
      }
    }
    if (ENEMY_TYPES[e.type].float) { e.x = clamp(e.x, 30, world.w - 30); e.y = clamp(e.y, 40, world.h - 30); if (world.grid) resolveColliders(e, e.r * 0.5); }
    else resolveColliders(e, e.r * 0.7);
    // the camp is a sanctuary: nothing hostile may enter
    if (camp) {
      const cx = e.x - camp.x, cy = e.y - camp.y, cd = Math.hypot(cx, cy) || 1;
      if (cd < camp.r + 46) {
        e.x = camp.x + (cx / cd) * (camp.r + 46); e.y = camp.y + (cy / cd) * (camp.r + 46);
        if (e.mode === 'aggro') startReturn(e);
      }
    }
  }
  // soft separation so packs do not stack on one spot
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    if (a.dead) continue;
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      if (b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r;
      if (dx > min || dx < -min || dy > min || dy < -min) continue;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d >= min) continue;
      const push = (min - d) / d;
      const wa = b.mass / (a.mass + b.mass), wb = 1 - wa;
      a.x -= dx * push * wa; a.y -= dy * push * wa;
      b.x += dx * push * wb; b.y += dy * push * wb;
    }
  }
  // compact the array
  let w = 0;
  for (let i = 0; i < list.length; i++) if (!list[i].dead) list[w++] = list[i];
  list.length = w;
}

// ---------- drawing ----------

/** Telegraphed area attacks of bosses, drawn on the ground layer. */
export function drawEnemyGround(ctx) {
  for (const e of G.enemies) {
    if (!e.tele.length || e.state !== 'slam') continue;
    const k = 1 - e.t / e.teleT;
    // high-contrast telegraph: dark base, bright rim and an inner disc that fills up until the blow lands
    const urgent = k > 0.75 ? 0.5 + Math.sin(G.time * 34) * 0.5 : 0;
    for (const c of e.tele) {
      ctx.fillStyle = 'rgba(20,0,26,0.34)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.95, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(${Math.round(215 + urgent * 40)},${Math.round(50 + urgent * 110)},${Math.round(235 - urgent * 60)},${0.3 + k * 0.28})`;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * k, c.r * 0.95 * k, 0, 0, TAU); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,0,14,0.75)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.95, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2.6; ctx.strokeStyle = `rgba(255,${Math.round(150 + urgent * 90)},255,${0.75 + k * 0.25})`;
      ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = `rgba(255,235,255,${0.6 + k * 0.4})`;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * k, c.r * 0.95 * k, 0, 0, TAU); ctx.stroke();
    }
  }
}

function drawScout(ctx, e) {
  const f = e.face, sw = e.state === 'windup' || e.freezeT > 0 || (e.mode === 'idle' && !e.walking) ? 0 : Math.sin(e.ph * 1.5);
  const skin = '#8a2418', dark = '#1a0806';
  ctx.scale(f, 1);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // bat wings
  const flap = Math.sin(e.ph * 2) * 4;
  ctx.fillStyle = '#3a0e0c'; ctx.strokeStyle = dark; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-4, -28); ctx.lineTo(-22, -40 + flap); ctx.lineTo(-18, -28); ctx.lineTo(-24, -22 + flap); ctx.lineTo(-8, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
  // legs
  ctx.strokeStyle = dark; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(-3, -14); ctx.lineTo(-5 + sw * 5, -7); ctx.lineTo(-3 + sw * 5, 0); ctx.moveTo(3, -14); ctx.lineTo(5 - sw * 5, -7); ctx.lineTo(4 - sw * 5, 0); ctx.stroke();
  // hunched body
  ctx.fillStyle = skin; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(1, -22, 8.5, 11, 0.25, 0, TAU); ctx.fill(); ctx.stroke();
  // spear arm
  const thrust = e.state === 'windup' ? (1 - e.t / 0.32) * 12 - 6 : sw * 2;
  ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-8 + thrust, -18); ctx.lineTo(24 + thrust, -27); ctx.stroke();
  ctx.fillStyle = '#b9b2a4';
  ctx.beginPath(); ctx.moveTo(24 + thrust, -30); ctx.lineTo(33 + thrust, -29.5); ctx.lineTo(25 + thrust, -24.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(4, -27); ctx.lineTo(9 + thrust * 0.5, -21); ctx.stroke();
  // horned head
  ctx.fillStyle = skin; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(6, -35, 7, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d8cdb0';
  ctx.beginPath(); ctx.moveTo(1, -40); ctx.lineTo(-2, -49); ctx.lineTo(5, -42); ctx.moveTo(9, -41); ctx.lineTo(14, -49); ctx.lineTo(12, -39); ctx.fill();
  ctx.fillStyle = dark; ctx.fillRect(7, -32, 5, 1.6);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'gold', 8.5, -36.5, 3.6, 1);
  ctx.globalCompositeOperation = 'source-over';
}

function drawMalakor(ctx, e, time) {
  const f = e.face, bobY = -10 + Math.sin(time * 2.4) * 4;
  const casting = e.state === 'cast' || e.state === 'slam' || e.state === 'blink';
  if (e.state === 'blink') ctx.globalAlpha *= clamp(e.t / 0.5, 0.15, 1);
  ctx.translate(0, bobY);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // rotating rift halo behind the head
  ctx.save(); ctx.translate(0, -104); ctx.rotate(time * 0.8);
  ctx.strokeStyle = 'rgba(220,100,255,0.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 30, 0, 0, TAU); ctx.stroke();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); ctx.stroke(); }
  ctx.restore();
  // long robe dissolving into smoke
  const gr = ctx.createLinearGradient(0, -100, 0, 8);
  gr.addColorStop(0, '#2a1438'); gr.addColorStop(0.65, '#140a1c'); gr.addColorStop(1, 'rgba(20,10,28,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.moveTo(-16, -92); ctx.lineTo(16, -92); ctx.bezierCurveTo(22, -50, 26, -30, 30, -6);
  for (let i = 0; i <= 8; i++) ctx.lineTo(30 - i * 7.5, (i % 2 ? -8 : 6) + Math.sin(time * 5 + i) * 3);
  ctx.bezierCurveTo(-26, -30, -22, -50, -16, -92); ctx.fill();
  // armoured shoulders and rune chest
  ctx.fillStyle = '#3d3542'; ctx.strokeStyle = '#0a060d'; ctx.lineWidth = 2;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 8, -94); ctx.lineTo(s * 30, -98); ctx.lineTo(s * 34, -82); ctx.lineTo(s * 14, -78); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  const pulse = 0.7 + Math.sin(time * 5) * 0.3;
  ctx.fillStyle = `rgba(255,70,120,${pulse})`;
  ctx.beginPath(); ctx.ellipse(0, -74, 5, 8, 0, 0, TAU); ctx.fill();
  // clawed arms
  const lift = casting ? -34 : 0;
  ctx.strokeStyle = '#0a060d'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(f * 26, -88); ctx.lineTo(f * 40, -66 + lift * 0.5); ctx.lineTo(f * 46, -52 + lift); ctx.moveTo(-f * 26, -88); ctx.lineTo(-f * 38, -64 + lift * 0.3); ctx.lineTo(-f * 36, -44 + lift * 0.6); ctx.stroke();
  ctx.strokeStyle = '#4a3a55'; ctx.lineWidth = 5; ctx.stroke();
  // masked, crowned head
  ctx.fillStyle = '#cfc5a8'; ctx.strokeStyle = '#0a060d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-10, -112); ctx.lineTo(10, -112); ctx.lineTo(8, -96); ctx.lineTo(0, -88); ctx.lineTo(-8, -96); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1b0f22';
  ctx.beginPath(); ctx.moveTo(-12, -110); ctx.lineTo(-17, -132); ctx.lineTo(-7, -118); ctx.lineTo(0, -136); ctx.lineTo(7, -118); ctx.lineTo(17, -132); ctx.lineTo(12, -110); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0a060d'; ctx.fillRect(-7, -106, 5, 3); ctx.fillRect(2, -106, 5, 3);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'dark', -4.5, -104.5, 6, 1); drawGlow(ctx, 'dark', 4.5, -104.5, 6, 1);
  drawGlow(ctx, 'dark', 0, -74, 22 + pulse * 8, 0.8);
  if (casting) drawGlow(ctx, 'dark', f * 46, -52 + lift, 22, 1);
  ctx.globalCompositeOperation = 'source-over';
}

function drawSkeleton(ctx, e) {
  const f = e.face, sw = e.state === 'windup' || e.freezeT > 0 || (e.mode === 'idle' && !e.walking) ? 0 : Math.sin(e.ph);
  const bone = '#d9d1b8', dark = '#191410';
  ctx.lineCap = 'round';
  ctx.strokeStyle = dark; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-3, -17); ctx.lineTo(-4 + sw * 5, 0); ctx.moveTo(3, -17); ctx.lineTo(4 - sw * 5, 0); ctx.moveTo(0, -17); ctx.lineTo(0, -33); ctx.stroke();
  ctx.strokeStyle = bone; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-3, -17); ctx.lineTo(-4 + sw * 5, 0); ctx.moveTo(3, -17); ctx.lineTo(4 - sw * 5, 0); ctx.moveTo(0, -17); ctx.lineTo(0, -33); ctx.stroke();
  // ribs
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-6.5, -30 + i * 4); ctx.quadraticCurveTo(0, -27 + i * 4, 6.5, -30 + i * 4); ctx.stroke(); }
  ctx.fillStyle = bone; ctx.fillRect(-4, -19, 8, 3);
  // back arm
  ctx.beginPath(); ctx.moveTo(-f * 6, -32); ctx.lineTo(-f * 9, -22 + sw * 3); ctx.stroke();
  // sword arm: raised during the wind-up
  const raise = e.state === 'windup' ? -1.9 + (1 - e.t / 0.42) * 2.4 : 0.5 + sw * 0.3;
  const hx = f * 6 + Math.cos(raise) * 10 * f, hy = -32 + Math.sin(raise) * 10;
  ctx.beginPath(); ctx.moveTo(f * 6, -32); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = '#8a7460'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(raise - 0.5) * 19 * f, hy + Math.sin(raise - 0.5) * 19); ctx.stroke();
  // skull
  ctx.fillStyle = bone; ctx.strokeStyle = dark; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(f * 1.5, -40, 7.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillRect(f * 1.5 - 4, -36, 8, 5); ctx.strokeRect(f * 1.5 - 4, -36, 8, 5);
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.ellipse(f * 1.5 - 2.8, -40.5, 2, 2.4, 0, 0, TAU); ctx.ellipse(f * 1.5 + 3, -40.5, 2, 2.4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff4326';
  ctx.fillRect(f * 1.5 - 3.3 + f * 0.6, -41, 1.2, 1.2); ctx.fillRect(f * 1.5 + 2.5 + f * 0.6, -41, 1.2, 1.2);
}

function drawHound(ctx, e) {
  const f = e.face;
  const run = e.state === 'charge' ? Math.sin(e.ph * 3) : e.state === 'windup' || e.freezeT > 0 || (e.mode === 'idle' && !e.walking) ? 0 : Math.sin(e.ph * 1.6);
  const crouch = e.state === 'windup' ? 3 : 0;
  const stretch = e.state === 'charge' ? 1.2 : 1;
  ctx.scale(f, 1);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1c0f0c'; ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(-10, -9 + crouch); ctx.lineTo(-12 - run * 6, 0);
  ctx.moveTo(-6, -9 + crouch); ctx.lineTo(-5 + run * 6, 0);
  ctx.moveTo(8, -9 + crouch); ctx.lineTo(7 - run * 6, 0);
  ctx.moveTo(12, -9 + crouch); ctx.lineTo(14 + run * 6, 0);
  ctx.stroke();
  // tail
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-15, -13 + crouch); ctx.quadraticCurveTo(-24, -20 + crouch, -22, -26 + crouch + run * 2); ctx.stroke();
  // body
  ctx.fillStyle = '#4a221b'; ctx.strokeStyle = '#150a08'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0, -13 + crouch, 16 * stretch, 8, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // spine spikes
  ctx.fillStyle = '#1c0f0c';
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 5 - 2, -20 + crouch); ctx.lineTo(i * 5 - 1, -26 + crouch); ctx.lineTo(i * 5 + 2, -20 + crouch); ctx.fill(); }
  // head, snout, fangs
  ctx.fillStyle = '#5a2a20';
  ctx.beginPath(); ctx.arc(17 * stretch, -17 + crouch, 7.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20 * stretch, -20 + crouch); ctx.lineTo(30 * stretch, -15 + crouch); ctx.lineTo(20 * stretch, -11 + crouch); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13 * stretch, -22 + crouch); ctx.lineTo(12 * stretch, -30 + crouch); ctx.lineTo(18 * stretch, -23 + crouch); ctx.fill();
  ctx.fillStyle = '#efe6cf';
  ctx.beginPath(); ctx.moveTo(24 * stretch, -13 + crouch); ctx.lineTo(25 * stretch, -9 + crouch); ctx.lineTo(26.5 * stretch, -13.5 + crouch); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'ember', 19 * stretch, -19 + crouch, e.state === 'windup' ? 7 : 4.5, 1);
  ctx.globalCompositeOperation = 'source-over';
}

function drawWraith(ctx, e, time) {
  const f = e.face, bobY = -8 + Math.sin(time * 3 + e.ph) * 3;
  ctx.translate(0, bobY);
  // tattered robe fading out towards the hem
  const gr = ctx.createLinearGradient(0, -52, 0, 4);
  gr.addColorStop(0, '#77706a'); gr.addColorStop(0.6, '#4b4541'); gr.addColorStop(1, 'rgba(60,54,50,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.bezierCurveTo(12, -52, 12, -34, 15, -10);
  for (let i = 0; i <= 6; i++) {
    const x = 15 - i * 5;
    ctx.lineTo(x, (i % 2 ? -10 : 2) + Math.sin(time * 5 + i + e.ph) * 2.5);
  }
  ctx.bezierCurveTo(-12, -34, -12, -52, 0, -54);
  ctx.fill();
  // hood opening and ember eyes
  ctx.fillStyle = '#0c0a0a';
  ctx.beginPath(); ctx.ellipse(f * 2, -41, 7, 8.5, 0, 0, TAU); ctx.fill();
  // wispy arms
  ctx.strokeStyle = '#5d5651'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const reach = e.state === 'cast' ? 16 : 9;
  ctx.beginPath(); ctx.moveTo(f * 8, -32); ctx.quadraticCurveTo(f * 14, -28, f * reach + f * 4, -30 + Math.sin(time * 4) * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-f * 8, -32); ctx.quadraticCurveTo(-f * 13, -24, -f * 11, -18); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'fire', f * 2 - 2.6, -42, 3.4, 1);
  drawGlow(ctx, 'fire', f * 2 + 3, -42, 3.4, 1);
  if (e.state === 'cast') drawGlow(ctx, 'dark', f * (reach + 6), -30, 8 + (1 - e.t / 0.55) * 9, 1);
  ctx.globalCompositeOperation = 'source-over';
}

function drawBoss(ctx, e, time) {
  const f = e.face, sw = e.state === 'chase' && e.freezeT <= 0 && (e.mode !== 'idle' || e.walking) ? Math.sin(e.ph * 0.7) : 0;
  const rift = e.variant === 'rift';
  const stone = rift ? '#33263f' : '#34302c', stoneL = rift ? '#7a5a96' : '#5b544c', dark = '#0d0b0a';
  const slam = e.state === 'slam', wind = e.state === 'windup';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // legs
  ctx.strokeStyle = dark; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(-13, -30); ctx.lineTo(-15 + sw * 7, -3); ctx.moveTo(13, -30); ctx.lineTo(15 - sw * 7, -3); ctx.stroke();
  ctx.strokeStyle = stone; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(-13, -30); ctx.lineTo(-15 + sw * 7, -3); ctx.moveTo(13, -30); ctx.lineTo(15 - sw * 7, -3); ctx.stroke();
  // back arm
  const up = slam ? -1 : 0;
  ctx.strokeStyle = dark; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(-f * 26, -70); ctx.lineTo(-f * 38, -46 + up * 50 - sw * 4); ctx.stroke();
  ctx.strokeStyle = stone; ctx.lineWidth = 12; ctx.stroke();
  // hunched torso of cracked stone plates
  ctx.fillStyle = stone; ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-22, -28); ctx.lineTo(-32, -66); ctx.lineTo(-20, -84); ctx.lineTo(20, -84); ctx.lineTo(32, -66); ctx.lineTo(22, -28);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = stoneL; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-28, -62); ctx.lineTo(-8, -56); ctx.lineTo(-12, -34); ctx.moveTo(28, -62); ctx.lineTo(8, -56); ctx.lineTo(12, -34); ctx.moveTo(-18, -80); ctx.lineTo(18, -80); ctx.stroke();
  // glowing rune heart
  const pulse = 0.7 + Math.sin(time * 4) * 0.3;
  ctx.strokeStyle = `rgba(220,90,255,${pulse})`; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, -72); ctx.lineTo(-7, -60); ctx.lineTo(0, -46); ctx.lineTo(7, -60); ctx.closePath(); ctx.moveTo(0, -72); ctx.lineTo(0, -46); ctx.stroke();
  // club arm
  let ang = 0.9 + sw * 0.15;
  if (wind) ang = -2.2 + (1 - e.t / 0.65) * 3.0;
  if (slam) ang = -1.75 + Math.sin(time * 30) * 0.05;
  const sx = f * 26, sy = -70;
  const hx = sx + Math.cos(ang) * 30 * f, hy = sy + Math.sin(ang) * 30;
  ctx.strokeStyle = dark; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = stone; ctx.lineWidth = 13; ctx.stroke();
  const cx = hx + Math.cos(ang - 0.3) * 44 * f, cy = hy + Math.sin(ang - 0.3) * 44;
  ctx.strokeStyle = dark; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(cx, cy); ctx.stroke();
  ctx.strokeStyle = '#b9ae90'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#cfc5a8'; ctx.strokeStyle = dark; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 11, 0, TAU); ctx.fill(); ctx.stroke();
  // horned skull head
  const hxh = f * 4, hyh = -94;
  ctx.strokeStyle = dark; ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(hxh - 11, hyh - 6); ctx.quadraticCurveTo(hxh - 34, hyh - 12, hxh - 30, hyh - 36);
  ctx.moveTo(hxh + 11, hyh - 6); ctx.quadraticCurveTo(hxh + 34, hyh - 12, hxh + 30, hyh - 36);
  ctx.stroke();
  ctx.strokeStyle = '#a89c80'; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.fillStyle = '#c4b99c'; ctx.strokeStyle = dark; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(hxh, hyh, 14, 15, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(hxh - 8, hyh + 8, 16, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.ellipse(hxh - 5.5 + f, hyh - 1, 4, 5, 0.2, 0, TAU); ctx.ellipse(hxh + 5.5 + f, hyh - 1, 4, 5, -0.2, 0, TAU); ctx.fill();
  for (let i = -2; i <= 2; i++) ctx.fillRect(hxh + i * 3 - 0.5, hyh + 10, 1, 7);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'dark', hxh - 5.5 + f, hyh - 1, 7, 1);
  drawGlow(ctx, 'dark', hxh + 5.5 + f, hyh - 1, 7, 1);
  drawGlow(ctx, 'dark', 0, -60, 20 + pulse * 6, 0.7);
  if (slam) drawGlow(ctx, 'dark', cx, cy, 30, 1);
  ctx.globalCompositeOperation = 'source-over';
}

export function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.save(); ctx.scale(1, 0.4); drawGlow(ctx, 'shadow', 0, 0, e.r * 1.7, 0.95); ctx.restore();
  if (e.elite) drawEliteAura(ctx, e, time);
  else if (e.mini) {
    // crimson ground aura of a champion
    ctx.save(); ctx.scale(1, 0.45); ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'ember', 0, 0, e.r * 2.9 + Math.sin(time * 4) * 4, 0.7);
    drawGlow(ctx, e.elem, 0, 0, e.r * 2.2, 0.4);
    ctx.restore();
  }
  if (e.spawnT > 0) ctx.globalAlpha = clamp(1 - e.spawnT / 0.6, 0.05, 1);
  else if (e.mode === 'return') ctx.globalAlpha = 0.6;
  ctx.save();
  if (e.elite) ctx.scale(1.25, 1.25);
  else if (e.mini) ctx.scale(MINI.size, MINI.size);
  else if (e.small) ctx.scale(0.8, 0.8);
  if (drawType2(ctx, e, time) || drawType3(ctx, e, time) || drawType4(ctx, e, time)) { /* later-chapter enemy or cave guardian */ }
  else if (e.type === 'skeleton') drawSkeleton(ctx, e);
  else if (e.type === 'hound') drawHound(ctx, e);
  else if (e.type === 'wraith') drawWraith(ctx, e, time);
  else if (e.type === 'scout') drawScout(ctx, e);
  else if (e.type === 'malakor') drawMalakor(ctx, e, time);
  else drawBoss(ctx, e, time);
  ctx.restore();
  // status overlays
  const cy = -e.h * 0.5;
  if (e.freezeT > 0) {
    ctx.fillStyle = e.stone ? 'rgba(120,125,135,0.78)' : 'rgba(150,215,255,0.5)'; ctx.strokeStyle = e.stone ? 'rgba(210,215,225,0.9)' : 'rgba(220,245,255,0.9)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-e.r - 4, 2); ctx.lineTo(-e.r, cy - 6); ctx.lineTo(-3, -e.h - 4); ctx.lineTo(e.r, cy - 10); ctx.lineTo(e.r + 5, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (e.slowT > 0) {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'frost', 0, cy, e.r * 1.8, 0.4);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (e.flash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'white', 0, cy, e.h * 0.6, Math.min(1, e.flash * 7));
    ctx.globalCompositeOperation = 'source-over';
  }
  // small health bar once damaged
  if (!e.boss && !e.mini && e.hp < e.maxHp) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-15, -e.h - 9, 30, 4);
    ctx.fillStyle = e.elite ? '#e0b030' : '#c0221e'; ctx.fillRect(-14, -e.h - 8, 28 * clamp(e.hp / e.maxHp, 0, 1), 2);
  }
  // resistances (square) and weaknesses (downward wedge) as small pips beside the health bar
  if (e.res && !e.boss && (e.mini || e.elite || e.hp < e.maxHp)) {
    const tags = resistTags(e), py = e.mini || e.elite ? -e.h - 3 : -e.h - 7;
    let px = e.mini || e.elite ? -(tags.length * 8 - 2) / 2 : 19;
    ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    for (const t of tags) {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      if (t.weak) { ctx.moveTo(px, py - 3); ctx.lineTo(px + 6, py - 3); ctx.lineTo(px + 3, py + 3); ctx.closePath(); }
      else ctx.rect(px, py - 3, 6, 6);
      ctx.fill(); ctx.stroke();
      px += 8;
    }
  }
  ctx.globalAlpha = 1;
  if (e.elite) drawElitePlate(ctx, e);
  else if (e.mini) {
    // name plate with a small crown
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = '700 11.5px Georgia, serif';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    const y = -e.h - 12;
    ctx.strokeText(e.name, 0, y); ctx.fillStyle = '#ffb070'; ctx.fillText(e.name, 0, y);
    ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#1a0f04'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, y - 13); ctx.lineTo(-8, y - 21); ctx.lineTo(-4, y - 17); ctx.lineTo(0, y - 23); ctx.lineTo(4, y - 17); ctx.lineTo(8, y - 21); ctx.lineTo(8, y - 13); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  drawStatus(ctx, e);
  ctx.restore();
}
