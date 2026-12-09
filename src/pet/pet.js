// Magical companions (from hero level 10): Ember Wolf, Rune Owl, Stone Golem.
// One pet is active at a time. It follows the hero, fights on its own,
// levels up, and returns 15 seconds after being defeated.
import { G, addText, shake, toast, banner } from '../engine/state.js';
import { TAU, rand } from '../engine/utils.js';
import { emit, burst, drawGlow } from '../engine/particles.js';
import { Q } from '../engine/quality.js';
import { resolveColliders, inCamp } from '../world/world.js';
import { damageEnemy } from '../enemies/enemies.js';
import { recalc } from '../player/stats.js';
import { saveGame } from '../save/save.js';
import { sfx } from '../audio/audio.js';
import { hasLeg } from '../legendaries/legendaries.js';

export const PET_IDS = ['wolf', 'owl', 'golem'];
export const PET_MIN_LEVEL = 10;
export const MAX_UP = 10;
export const MAX_PSKILL = 5;
export const REVIVE_TIME = 15;

export const PETS = {
  wolf: {
    name: 'Parázsfarkas', role: 'Támadó', price: 400, hp: 150, atk: 13, spd: 240, rate: 0.75, color: '#ff8a3c',
    desc: 'Gyors, lángoló farkas. Közelharcban tép, harapása égési sebzést okoz.',
    basic: 'Lángoló harapás: közelharci sebzés + Égés.',
    aura: { name: 'Parázsaura', req: 3, desc: (l) => `A hős Tűzcsóvája és Pokoltüze +${6 * l}% sebzést okoz.` },
    act: { name: 'Parázsroham', req: 6, cd: 10, desc: (l) => `Lángcsíkot húzva a célpontra veti magát: ${250 + 50 * l}% területi tűzsebzés.` },
  },
  owl: {
    name: 'Rúnabagoly', role: 'Mágikus / Támogató', price: 450, hp: 95, atk: 11, spd: 260, rate: 1.1, color: '#8fd0ff',
    desc: 'A hős körül lebegő misztikus bagoly. Távolról lő rúnalövedékeket.',
    basic: 'Rúnalövedék: célkövető távolsági támadás.',
    aura: { name: 'Bölcsesség', req: 3, desc: (l) => `A hős mana-regenerációja +${(1.5 * l).toFixed(1)} / mp.` },
    act: { name: 'Rúnavihar', req: 6, cd: 12, desc: (l) => `${6 + 2 * l} rúnalövedéket zúdít a közeli ellenfelekre.` },
  },
  golem: {
    name: 'Kőgólem', role: 'Védelmező / Tank', price: 500, hp: 330, atk: 16, spd: 165, rate: 1.2, color: '#9fe6d0',
    desc: 'Robusztus rúnakő lény. Magára vonja a közeli ellenfelek figyelmét.',
    basic: 'Kőököl: lassú, erős ütés. A közeli ellenfelek őt támadják.',
    aura: { name: 'Kőbőr', req: 3, desc: (l) => `A hős ${3 * l}%-kal kevesebb sebzést szenved el.` },
    act: { name: 'Földrengés', req: 6, cd: 14, desc: (l) => `Megrázza a földet: sebzés és ${(1 + 0.2 * l).toFixed(1)} mp bénítás maga körül.` },
  },
};

export const petXpFor = (l) => Math.floor(50 * Math.pow(l, 1.5));
export const petData = (id = G.pet.active) => (id ? G.pet.owned[id] : null);
export const statCost = (d) => 80 + 40 * (d.up.atk + d.up.hp + d.up.spd);

/** Awakened companions (side quest of chapter 2) are stronger and look different. */
export const petEvolved = () => !!G.flags.petEvo;
export const petName = (id) => (petEvolved() ? 'Ébredt ' : '') + PETS[id].name;
export const petCd = (id) => PETS[id].act.cd * (petEvolved() ? 0.75 : 1);

export function petStats(id) {
  const P = PETS[id], d = G.pet.owned[id];
  const lv = (1 + 0.12 * (d.lvl - 1)) * (petEvolved() ? 1.35 : 1);
  return {
    maxHp: Math.round(P.hp * lv * (1 + 0.12 * d.up.hp)),
    atk: P.atk * lv * (1 + 0.1 * d.up.atk),
    spd: P.spd * (1 + 0.05 * d.up.spd),
    rate: P.rate / (1 + 0.05 * d.up.spd),
  };
}

/** Passive aura bonuses of the active pet (applied in player stats). */
export function petAura() {
  const out = { fire: 0, manaRegen: 0, dr: 0 };
  const d = petData();
  if (!d || !d.aura) return out;
  if (G.pet.active === 'wolf') out.fire = 6 * d.aura;
  else if (G.pet.active === 'owl') out.manaRegen = 1.5 * d.aura;
  else out.dr = 0.03 * d.aura;
  return out;
}

export function spawnPet() {
  const id = G.pet.active, p = G.player;
  if (!id || !G.pet.owned[id]) { G.petEnt = null; return; }
  const st = petStats(id);
  G.petEnt = { id, x: p.x - 30, y: p.y + 12, r: 12, hp: st.maxHp, maxHp: st.maxHp, atkT: 0, cd: 0, cdMax: petCd(id), target: null, deadT: 0, ph: 0, face: 1, moving: false, flash: 0, shots: [], dashdoff: 0 };
  recalc(p);
}

/** Bring the pet next to the hero (area change, respawn). */
export function petToPlayer() {
  const e = G.petEnt, p = G.player;
  if (!e) return;
  e.x = p.x - 30; e.y = p.y + 12; e.target = null; e.shots.length = 0;
}

export function buyPet(id) {
  const p = G.player, P = PETS[id];
  if (G.pet.owned[id] || p.level < PET_MIN_LEVEL || p.gold < P.price) return false;
  p.gold -= P.price;
  G.pet.owned[id] = { lvl: 1, xp: 0, pts: G.flags.petPointBank || 0, sp: 0, up: { atk: 0, hp: 0, spd: 0 }, aura: 0, act: 0 };
  G.flags.petPointBank = 0;
  G.pet.active = id;
  spawnPet();
  banner(P.name, 'Új társ csatlakozott hozzád', 3, P.color);
  sfx('level');
  saveGame();
  return true;
}

export function setActivePet(id) {
  if (!G.pet.owned[id]) return;
  G.pet.active = id;
  spawnPet();
  saveGame();
}

export function petGainXp(n) {
  const d = petData();
  if (!d) return;
  d.xp += n;
  let up = false;
  while (d.xp >= petXpFor(d.lvl)) {
    d.xp -= petXpFor(d.lvl);
    d.lvl++; d.pts++;
    if (d.lvl % 3 === 0) d.sp++;
    up = true;
  }
  if (up) {
    const e = G.petEnt;
    if (e) { e.maxHp = petStats(e.id).maxHp; if (e.hp > 0) e.hp = e.maxHp; burst('gold', e.x, e.y - 14, 16, 140, 0.7, 6, 0, 2, -60); }
    toast(`${petName(G.pet.active)} szintet lépett: ${d.lvl}. szint`, 2.6);
  }
}

/** Spend a level-up point if there is one, otherwise gold. */
export function upgradeStat(k) {
  const d = petData(), p = G.player;
  if (!d || d.up[k] >= MAX_UP) return false;
  if (d.pts > 0) d.pts--;
  else if (p.gold >= statCost(d)) p.gold -= statCost(d);
  else return false;
  d.up[k]++;
  const e = G.petEnt;
  if (e) { const m = petStats(e.id).maxHp; if (e.hp > 0) e.hp += m - e.maxHp; e.maxHp = m; }
  return true;
}

export function upgradeSkill(k) {
  const d = petData();
  if (!d || d.sp <= 0 || d[k] >= MAX_PSKILL || d.lvl < PETS[G.pet.active][k].req) return false;
  d.sp--; d[k]++;
  recalc(G.player);
  return true;
}

export function damagePet(amount) {
  const e = G.petEnt;
  if (!e || e.hp <= 0) return;
  const dmg = Math.max(1, Math.round(amount * (e.id === 'golem' ? 0.7 : 1)));
  e.hp -= dmg;
  e.flash = 0.12;
  addText(e.x, e.y - 40, `-${dmg}`, '#ff9a8a', 12);
  if (e.hp <= 0) {
    e.hp = 0; e.deadT = REVIVE_TIME; e.target = null; e.shots.length = 0;
    burst('smoke', e.x, e.y - 14, 14, 90, 0.8, 12, 14, 2);
    toast(`${petName(e.id)} visszahúzódott – ${REVIVE_TIME} mp múlva újraéled`, 3);
  }
}

/** All companion damage goes through here (Beast Blood Pact legendary). */
function petHit(e, dmg, o) {
  const pact = hasLeg('pact');
  const d = dmg * (pact ? 1.25 : 1);
  // soul bond (chapter 3): the companion strikes with the element of the hero's last spell
  const syn = G.flags.petSyn && G.player.lastSpell;
  damageEnemy(e, d * (syn ? 1.15 : 1), syn ? { ...o, spell: syn } : o);
  if (pact) { const p = G.player; if (!p.dead) p.hp = Math.min(p.d.maxHp, p.hp + d * 0.1); }
}

const hostile = (o, p, range) => !o.dead && o.mode === 'aggro' && Math.hypot(o.x - p.x, o.y - p.y) < range;

/** Fire the pet's active ability. Returns true when it was used. */
export function usePetActive(manual = false) {
  const e = G.petEnt, d = petData(), p = G.player;
  if (!e || !d || e.hp <= 0 || d.act <= 0) { if (manual && d && d.act <= 0) toast('Az aktív képesség a társ 6. szintjén tanulható meg'); return false; }
  if (e.cd > 0) return false;
  const st = petStats(e.id), l = d.act;
  if (e.id === 'wolf') {
    const tg = e.target;
    if (!tg) { if (manual) toast('Nincs célpont'); return false; }
    const steps = 10, ox = e.x, oy = e.y;
    for (let i = 0; i <= steps; i++) burst('fire', ox + ((tg.x - ox) * i) / steps, oy - 12 + ((tg.y - oy) * i) / steps, 4, 60, 0.5, 9, 10, 2);
    e.x = tg.x - 16; e.y = tg.y + 6;
    for (const o of G.enemies) {
      if (o.dead || Math.hypot(o.x - tg.x, o.y - tg.y) > 115 + o.r) continue;
      petHit(o, st.atk * (2.5 + 0.5 * l), { raw: true, knock: 120, angle: Math.atan2(o.y - tg.y, o.x - tg.x) });
      if (!o.dead) { o.burnT = 3; o.burnDps = Math.max(o.burnDps, st.atk * 0.5); }
    }
    burst('fire', tg.x, tg.y - 10, 24, 280, 0.6, 13, 18, 3);
    shake(5); sfx('boom');
  } else if (e.id === 'owl') {
    const list = G.enemies.filter((o) => hostile(o, e, 470));
    if (!list.length) { if (manual) toast('Nincs célpont'); return false; }
    const n = 6 + 2 * l;
    for (let i = 0; i < n; i++) e.shots.push({ x: e.x, y: e.y - 52, tg: list[i % list.length], dmg: st.atk * 1.2, delay: i * 0.07, a: Math.random() * TAU });
    burst('frost', e.x, e.y - 52, 20, 200, 0.5, 8);
    sfx('frost');
  } else {
    const R = 170 + 12 * l;
    const list = G.enemies.filter((o) => !o.dead && o.mode === 'aggro' && Math.hypot(o.x - e.x, o.y - e.y) < R + o.r);
    if (!list.length || (!manual && list.length < 2 && !list[0].boss)) { if (manual && !list.length) toast('Nincs ellenfél a közelben'); return false; }
    for (const o of list) {
      petHit(o, st.atk * (1.5 + 0.4 * l), { raw: true, knock: 150, angle: Math.atan2(o.y - e.y, o.x - e.x) });
      if (!o.dead) o.freezeT = (1 + 0.2 * l) * (o.boss ? 0.35 : 1);
    }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; emit('dust', e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30, Math.cos(a) * R * 1.6, Math.sin(a) * R * 1.6, 0.6, 14, 18, 2.5); }
    shake(8); sfx('slam');
  }
  e.cd = e.cdMax = petCd(e.id);
  return true;
}

export function updatePet(dt) {
  const e = G.petEnt;
  if (!e) return;
  const p = G.player, st = petStats(e.id);
  e.maxHp = st.maxHp;
  if (e.hp <= 0) {
    e.deadT -= dt;
    if (e.deadT <= 0) {
      e.hp = e.maxHp; e.x = p.x - 28; e.y = p.y + 12;
      burst('gold', e.x, e.y - 14, 18, 150, 0.7, 7, 0, 2, -60);
      sfx('potion');
    }
    return;
  }
  e.ph += dt * 6;
  // cosmetic trail: embers behind the wolf, rune sparkles under the owl, dust from the golem's steps
  if (Q().trails) {
    const rate = (e.moving ? 16 : 5) * (petEvolved() ? 1.5 : 1) * Q().ambient;
    if (Math.random() < dt * rate) {
      if (e.id === 'wolf') emit('ember', e.x - e.face * rand(4, 14), e.y - rand(4, 20), -e.face * rand(10, 40), -rand(20, 60), rand(0.4, 0.7), rand(2, 4), 0, 1);
      else if (e.id === 'owl') emit(Math.random() < 0.5 ? 'frost' : 'white', e.x + rand(-10, 10), e.y - rand(40, 62), rand(-10, 10), rand(10, 34), rand(0.5, 0.9), rand(1.6, 3), 0, 0.5, 0, 0.8);
      else if (e.moving) emit('dust', e.x + rand(-10, 10), e.y - 2, rand(-16, 16), -rand(6, 18), 0.6, rand(5, 8), 12, 1.5, 0, 0.5);
      else emit('spark', e.x + rand(-9, 9), e.y - rand(20, 44), 0, -rand(10, 30), 0.4, rand(1.6, 2.6), 0, 0.5, 0, 0.6);
    }
  }
  if (e.cd > 0) e.cd -= dt;
  if (e.flash > 0) e.flash -= dt;
  e.atkT -= dt;
  const safe = inCamp(p.x, p.y);

  // pick a target: the closest enemy that is actively fighting near the hero
  let tg = e.target;
  if (tg && (tg.dead || tg.mode !== 'aggro' || Math.hypot(tg.x - p.x, tg.y - p.y) > 540)) tg = null;
  if (!tg && !safe && !p.dead) {
    let bd = Infinity;
    for (const o of G.enemies) {
      if (!hostile(o, p, 450)) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y);
      if (d < bd) { bd = d; tg = o; }
    }
  }
  e.target = tg;
  if (!tg) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (safe ? 0.25 : 0.03) * dt);

  const owl = e.id === 'owl';
  let gx, gy, speed = st.spd;
  e.moving = false;
  if (owl) {
    // hover in a slow orbit around the hero
    gx = p.x + Math.cos(G.time * 1.1) * 52; gy = p.y + 14 + Math.sin(G.time * 1.1) * 26;
    if (tg && e.atkT <= 0 && Math.hypot(tg.x - e.x, tg.y - e.y) < 420) {
      e.atkT = st.rate;
      e.shots.push({ x: e.x, y: e.y - 52, tg, dmg: st.atk, delay: 0, a: Math.atan2(tg.y - e.y, tg.x - e.x) });
      e.face = tg.x > e.x ? 1 : -1;
    }
  } else if (tg) {
    gx = tg.x; gy = tg.y;
    const d = Math.hypot(gx - e.x, gy - e.y), reach = e.r + tg.r + 12;
    if (d <= reach) {
      gx = e.x; gy = e.y;
      e.face = tg.x > e.x ? 1 : -1;
      if (e.atkT <= 0) {
        e.atkT = st.rate; e.bite = 0.2;
        const a = Math.atan2(tg.y - e.y, tg.x - e.x);
        petHit(tg, st.atk, { raw: true, knock: e.id === 'golem' ? 90 : 30, angle: a });
        if (e.id === 'wolf' && !tg.dead) { tg.burnT = 2; tg.burnDps = Math.max(tg.burnDps, st.atk * 0.4); }
        if (e.id === 'golem') burst('dust', tg.x, tg.y - 6, 6, 80, 0.4, 9, 10, 2);
        sfx('petHit');
      }
    }
  } else {
    // heel: a spot just behind the hero
    gx = p.x - Math.cos(p.aim) * 44 - Math.sin(p.aim) * 22; gy = p.y - Math.sin(p.aim) * 30 + 18;
    if (Math.hypot(gx - e.x, gy - e.y) < 46) { gx = e.x; gy = e.y; }
  }
  if (e.bite > 0) e.bite -= dt;
  const dx = gx - e.x, dy = gy - e.y, d = Math.hypot(dx, dy);
  const far = Math.hypot(p.x - e.x, p.y - e.y);
  if (far > 820) petToPlayer();
  else if (d > 3) {
    if (far > 280) speed *= 1.7;
    const step = Math.min(d, speed * dt);
    e.x += (dx / d) * step; e.y += (dy / d) * step;
    if (Math.abs(dx) > 4) e.face = dx > 0 ? 1 : -1;
    e.moving = d > 6;
  }
  if (!owl) resolveColliders(e, 8);
  if (e.id === 'wolf' && Math.random() < dt * 16) emit('fire', e.x - e.face * 6 + rand(-8, 8), e.y - 22, 0, -30, 0.35, 5, 3);

  if (G.pet.auto && tg) usePetActive(false);

  // homing rune bolts
  for (let i = e.shots.length - 1; i >= 0; i--) {
    const s = e.shots[i];
    if (s.delay > 0) { s.delay -= dt; s.x = e.x; s.y = e.y - 52; continue; }
    if (!s.tg || s.tg.dead) { e.shots.splice(i, 1); continue; }
    const tx = s.tg.x, ty = s.tg.y - s.tg.h * 0.5;
    const sx = tx - s.x, sy = ty - s.y, sd = Math.hypot(sx, sy);
    if (sd < 16) {
      petHit(s.tg, s.dmg, { raw: true, knock: 25, angle: Math.atan2(sy, sx) });
      burst('frost', tx, ty, 6, 100, 0.3, 5);
      sfx('petHit');
      e.shots.splice(i, 1);
      continue;
    }
    s.x += (sx / sd) * 540 * dt; s.y += (sy / sd) * 540 * dt;
    emit('frost', s.x, s.y, 0, 0, 0.25, 6, -10);
  }
}

// ---------- drawing ----------

function drawWolf(ctx, e, time) {
  const run = e.moving ? Math.sin(e.ph * 1.8) : 0;
  const lunge = e.bite > 0 ? 5 : 0;
  ctx.scale(e.face, 1);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2a0f06'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-9, -10); ctx.lineTo(-11 - run * 6, 0); ctx.moveTo(-5, -10); ctx.lineTo(-4 + run * 6, 0);
  ctx.moveTo(8, -10); ctx.lineTo(7 - run * 6, 0); ctx.moveTo(12, -10); ctx.lineTo(13 + run * 6, 0);
  ctx.stroke();
  ctx.fillStyle = '#7a2e12'; ctx.strokeStyle = '#1c0a04'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(lunge * 0.5, -14, 15, 7.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-14, -15); ctx.quadraticCurveTo(-24, -22, -22, -30 + run * 2); ctx.lineTo(-17, -20); ctx.fill();
  ctx.fillStyle = '#9a3c16';
  ctx.beginPath(); ctx.arc(16 + lunge, -19, 7, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(19 + lunge, -22); ctx.lineTo(29 + lunge, -17); ctx.lineTo(19 + lunge, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11 + lunge, -24); ctx.lineTo(10 + lunge, -32); ctx.lineTo(16 + lunge, -25); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = -2; i <= 2; i++) drawGlow(ctx, 'fire', i * 5.5, -22 - Math.abs(Math.sin(time * 9 + i)) * 4, 7, 0.8);
  drawGlow(ctx, 'gold', 18 + lunge, -21, 3.6, 1);
  ctx.globalCompositeOperation = 'source-over';
}

function drawOwl(ctx, e, time) {
  const flap = Math.sin(time * 9) * 9;
  ctx.translate(0, -50 + Math.sin(time * 2.4) * 4);
  ctx.scale(e.face, 1);
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#3a3668'; ctx.strokeStyle = '#0e0c1c'; ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 7, -4); ctx.quadraticCurveTo(s * 24, -14 - flap, s * 26, 2 - flap * 0.4); ctx.quadraticCurveTo(s * 16, 4, s * 7, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#4a4684';
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 13, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-10, -17); ctx.lineTo(-3, -12); ctx.moveTo(8, -9); ctx.lineTo(10, -17); ctx.lineTo(3, -12); ctx.fill();
  ctx.fillStyle = '#f2ecd6';
  ctx.beginPath(); ctx.arc(-4, -4, 4, 0, TAU); ctx.arc(4, -4, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0e0c1c';
  ctx.beginPath(); ctx.arc(-3.4, -4, 1.7, 0, TAU); ctx.arc(4.6, -4, 1.7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d9a43a'; ctx.beginPath(); ctx.moveTo(-1.5, -1); ctx.lineTo(1.5, -1); ctx.lineTo(0, 3); ctx.fill();
  ctx.strokeStyle = '#8fd8ff'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-3, 8); ctx.lineTo(3, 8); ctx.closePath(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'frost', 0, 6, 12, 0.6 + Math.sin(time * 4) * 0.2);
  ctx.globalCompositeOperation = 'source-over';
}

function drawGolem(ctx, e, time) {
  const sw = e.moving ? Math.sin(e.ph * 0.9) : 0;
  const punch = e.bite > 0 ? 8 : 0;
  ctx.scale(e.face, 1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const stone = '#5d5a55', dark = '#12100e';
  ctx.strokeStyle = dark; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(-9 + sw * 5, -2); ctx.moveTo(8, -18); ctx.lineTo(9 - sw * 5, -2); ctx.stroke();
  ctx.strokeStyle = stone; ctx.lineWidth = 9; ctx.stroke();
  ctx.fillStyle = stone; ctx.strokeStyle = dark; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-16, -18); ctx.lineTo(-20, -40); ctx.lineTo(-10, -52); ctx.lineTo(12, -52); ctx.lineTo(20, -40); ctx.lineTo(16, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
  // arms with big fists
  ctx.strokeStyle = dark; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(-18, -44); ctx.lineTo(-25, -26 - sw * 3); ctx.moveTo(18, -44); ctx.lineTo(25 + punch, -28 + sw * 3); ctx.stroke();
  ctx.strokeStyle = '#6f6b64'; ctx.lineWidth = 8; ctx.stroke();
  ctx.fillStyle = '#7a756d'; ctx.strokeStyle = dark; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-26, -22 - sw * 3, 7.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(27 + punch, -24 + sw * 3, 7.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(-7, -62, 15, 12); ctx.fill(); ctx.stroke();
  const pulse = 0.7 + Math.sin(time * 3) * 0.3;
  ctx.strokeStyle = `rgba(140,240,210,${pulse})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-6, -44); ctx.lineTo(0, -36); ctx.lineTo(7, -44); ctx.moveTo(0, -36); ctx.lineTo(0, -24); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'frost', -1.5, -56, 3.4, 1); drawGlow(ctx, 'frost', 4.5, -56, 3.4, 1);
  ctx.globalCompositeOperation = 'source-over';
}

export function drawPet(ctx, time) {
  const e = G.petEnt;
  if (!e || e.hp <= 0) return;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.save(); ctx.scale(1, 0.4); drawGlow(ctx, 'shadow', 0, 0, e.id === 'golem' ? 26 : 17, 0.9); ctx.restore();
  ctx.save();
  if (petEvolved()) {
    // awakened form: larger body wrapped in a pulsing rune halo
    ctx.globalCompositeOperation = 'lighter';
    const kind = e.id === 'wolf' ? 'fire' : e.id === 'owl' ? 'frost' : 'spark', cy = e.id === 'owl' ? -52 : -20;
    const beat = 0.5 + Math.sin(time * 3.2) * 0.5;
    drawGlow(ctx, kind, 0, cy, 34 + beat * 10, 0.3 + beat * 0.2);
    drawGlow(ctx, 'white', 0, cy, 10 + beat * 3, 0.16);
    // three motes orbiting the awakened body
    for (let i = 0; i < 3; i++) { const a = time * 2.4 + (i / 3) * TAU; drawGlow(ctx, kind, Math.cos(a) * 26, cy + Math.sin(a) * 11, 5, 0.9); }
    ctx.globalCompositeOperation = 'source-over';
    // double rune ring on the ground, pulsing with the aura
    ctx.strokeStyle = PETS[e.id].color; ctx.lineWidth = 1.8;
    ctx.globalAlpha = 0.5 + beat * 0.35;
    ctx.beginPath(); ctx.ellipse(0, 0, 25 + beat * 2, 9.5 + beat, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.7; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = time * 1.5 + (i / 8) * TAU; ctx.moveTo(Math.cos(a) * 19, Math.sin(a) * 7.2); ctx.lineTo(Math.cos(a + 0.2) * 24, Math.sin(a + 0.2) * 9.1); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.scale(1.2, 1.2);
  }
  if (e.id === 'wolf') drawWolf(ctx, e, time); else if (e.id === 'owl') drawOwl(ctx, e, time); else drawGolem(ctx, e, time);
  ctx.restore();
  const top = e.id === 'golem' ? -72 : e.id === 'owl' ? -76 : -42;
  if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, 'white', 0, top * 0.5, 22, Math.min(1, e.flash * 7)); ctx.globalCompositeOperation = 'source-over'; }
  if (e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-14, top, 28, 4);
    ctx.fillStyle = '#5ad06a'; ctx.fillRect(-13, top + 1, 26 * Math.max(0, e.hp / e.maxHp), 2);
  }
  ctx.restore();
}

/** Rune bolts, drawn additively after the darkness pass. */
export function drawPetGlow(ctx) {
  const e = G.petEnt;
  if (!e || e.hp <= 0) return;
  for (const s of e.shots) if (s.delay <= 0) { drawGlow(ctx, 'frost', s.x, s.y, 12, 1); drawGlow(ctx, 'white', s.x, s.y, 4, 1); }
}
