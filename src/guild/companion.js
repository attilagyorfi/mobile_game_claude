// Guild companions: the beast that joins the hero in the prologue and stays
// for the whole game (also next to a second companion bought from Míra).
// It shares the hero's level, has three upgradable stats, a permanent aura
// and an active ability, follows into caves and returns 15 s after falling.
import { G, addText, shake, toast } from '../engine/state.js';
import { TAU, rand } from '../engine/utils.js';
import { emit, burst, drawGlow } from '../engine/particles.js';
import { addRing, addLight } from '../fx/fx.js';
import { Q } from '../engine/quality.js';
import { resolveColliders, inCamp } from '../world/world.js';
import { damageEnemy } from '../enemies/enemies.js';
import { sfx } from '../audio/audio.js';
import { hasLeg } from '../legendaries/legendaries.js';
import { guild, guildBonus, hasGuild } from './guilds.js';

export const COMP_MAX_UP = 10;
export const COMP_REVIVE = 15;

export const COMPS = {
  fox: {
    name: 'Parázs', title: 'a Tűzróka', role: 'Támadó', hp: 120, atk: 10, spd: 250, rate: 0.75, color: '#ff8a3c', kind: 'fire', ranged: false, top: -40,
    desc: 'Izzó bundájú róka, a prológus éjszakáján szegődött melléd. Mar, mint a parázs, és legalább olyan makacs.',
    aura: ['Tűzaura', '+10% sebzés a csóvádnak és a negyedik varázslatodnak; a közelében állók lassan égnek.'],
    act: ['Lángcsóva', 'Lángnyelvet fúj a célpontra: 260% tűzsebzés kúpban, és Égés.', 10],
  },
  luna: {
    name: 'Luna', title: 'a Holdbagoly', role: 'Mágikus', hp: 90, atk: 10, spd: 265, rate: 1.05, color: '#8fc4ff', kind: 'moon', ranged: true, top: -78,
    desc: 'Kéken derengő bagoly. Nem huhog fölöslegesen; ha megszólal, valaki már halott.',
    aura: ['Holdaura', '+2 mana-regeneráció másodpercenként.'],
    act: ['Holdsugár', 'Öt holdlövedéket zúdít a közeli ellenfelekre, egyenként 130% sebzéssel.', 11],
  },
  panther: {
    name: 'Éjfél', title: 'az Árnyékpárduc', role: 'Orgyilkos', hp: 105, atk: 12, spd: 270, rate: 0.7, color: '#b46cff', kind: 'dark', ranged: false, top: -42,
    desc: 'Fekete párduc lila szemmel. Csak akkor látod jönni, ha ő is úgy akarja.',
    aura: ['Árnyékaura', '+4% kritikus esély.'],
    act: ['Árnyugrás', 'A célpont hátába veti magát: 320% sebzés.', 9],
  },
  turtle: {
    name: 'Bazalt', title: 'a Rúnateknős', role: 'Védelmező', hp: 300, atk: 9, spd: 170, rate: 1.15, color: '#ff9a4a', kind: 'amber', ranged: false, top: -44,
    desc: 'Rúnákkal vésett, lángoló páncélú teknős. Lassú, de még senki nem lökte arrébb.',
    aura: ['Kőaura', '5%-kal kevesebb sebzést szenvedsz el.'],
    act: ['Rengés', 'Megrázza a földet: 180% sebzés maga körül és 1,2 mp bénítás.', 13],
  },
  deer: {
    name: 'Harmat', title: 'a Fényzarvas', role: 'Gyógyító', hp: 130, atk: 9, spd: 255, rate: 1.1, color: '#7fe07a', kind: 'poison', ranged: true, top: -70,
    desc: 'Világító szarvas, agancsán levelek nőnek. Ahol megáll, ott kizöldül a hamu.',
    aura: ['Életaura', '+2 HP-regeneráció másodpercenként.'],
    act: ['Gyógyító fény', 'Visszaadja életerőd 15%-át, és 150% sebzéssel sújt a közelben állókra.', 14],
  },
};

const newData = () => ({ up: { atk: 0, hp: 0, spd: 0 }, auto: true });

/** Persistent part (saved under pet.comp): upgrade counts only, the level follows the hero. */
export function compData() {
  if (!G.pet.comp) G.pet.comp = newData();
  return G.pet.comp;
}
export const compId = () => guild().comp;
export const compInfo = () => COMPS[compId()];
export const compLevel = () => (G.player ? G.player.level : 1);
/** One upgrade point per hero level; spent points are the sum of the three stats. */
export const compPoints = () => { const u = compData().up; return Math.max(0, compLevel() - (u.atk + u.hp + u.spd)); };

export function compStats() {
  const C = compInfo(), u = compData().up;
  // the Awakening (chapter 2) strengthens every companion, this one included
  const lv = (1 + 0.08 * (compLevel() - 1)) * (G.flags.petEvo ? 1.35 : 1);
  return {
    maxHp: Math.round(C.hp * lv * (1 + 0.12 * u.hp) * guildBonus().compHp),
    atk: C.atk * lv * (1 + 0.1 * u.atk),
    spd: C.spd * (1 + 0.05 * u.spd),
    rate: C.rate / (1 + 0.05 * u.spd),
  };
}

/** Aura bonuses for the hero's derived stats. */
export function compAura() {
  const out = { fire: 0, manaRegen: 0, dr: 0, crit: 0, hpRegen: 0 };
  if (!hasGuild()) return out;
  const id = compId();
  if (id === 'fox') out.fire = 10;
  else if (id === 'luna') out.manaRegen = 2;
  else if (id === 'panther') out.crit = 0.04;
  else if (id === 'turtle') out.dr = 0.05;
  else out.hpRegen = 2;
  return out;
}

export function spawnComp() {
  const p = G.player;
  if (!hasGuild() || !p) { G.compEnt = null; return; }
  const st = compStats();
  G.compEnt = { id: compId(), x: p.x + 30, y: p.y + 14, r: 12, hp: st.maxHp, maxHp: st.maxHp, atkT: 0, cd: 2, cdMax: compCd(), target: null, deadT: 0, ph: 0, face: 1, moving: false, flash: 0, bite: 0, shots: [], auraT: 0 };
}

export function compToPlayer() {
  const e = G.compEnt, p = G.player;
  if (!e) return;
  e.x = p.x + 30; e.y = p.y + 14; e.target = null; e.shots.length = 0;
}

export function upgradeComp(k) {
  const d = compData();
  if (d.up[k] >= COMP_MAX_UP || compPoints() <= 0) return false;
  d.up[k]++;
  const e = G.compEnt;
  if (e) { const m = compStats().maxHp; if (e.hp > 0) e.hp += m - e.maxHp; e.maxHp = m; }
  return true;
}

export function damageComp(amount) {
  const e = G.compEnt;
  if (!e || e.hp <= 0) return;
  const dmg = Math.max(1, Math.round(amount * (e.id === 'turtle' ? 0.6 : 1)));
  e.hp -= dmg;
  e.flash = 0.12;
  addText(e.x, e.y - 40, `-${dmg}`, '#ff9a8a', 12);
  if (e.hp <= 0) {
    e.hp = 0; e.deadT = COMP_REVIVE; e.target = null; e.shots.length = 0;
    burst('smoke', e.x, e.y - 14, 14, 90, 0.8, 12, 14, 2);
    toast(`${compInfo().name} elesett – ${COMP_REVIVE} mp múlva visszatér`, 3);
  }
}

const hostile = (o, p, range) => !o.dead && o.mode === 'aggro' && Math.hypot(o.x - p.x, o.y - p.y) < range;
export const compCd = () => compInfo().act[2] * (G.flags.petEvo ? 0.75 : 1);

/** All companion hits go through here, so the pact ring and the soul bond work for both companions. */
function strike(o, dmg, extra) {
  const pact = hasLeg('pact');
  const d = dmg * (pact ? 1.25 : 1);
  const syn = G.flags.petSyn && G.player.lastSpell;
  damageEnemy(o, d * (syn ? 1.15 : 1), syn ? { raw: true, ...extra, spell: syn } : { raw: true, ...extra });
  if (pact) { const p = G.player; if (!p.dead) p.hp = Math.min(p.d.maxHp, p.hp + d * 0.1); }
}

/** Fire the companion's active ability. Returns true when it was used. */
export function useCompActive(manual = false) {
  const e = G.compEnt, p = G.player;
  if (!e || e.hp <= 0) return false;
  if (e.cd > 0) return false;
  const st = compStats(), C = compInfo(), K = C.kind;
  const none = () => { if (manual) toast('Nincs célpont a közelben'); return false; };
  if (e.id === 'fox') {
    const tg = e.target;
    if (!tg || Math.hypot(tg.x - e.x, tg.y - e.y) > 230) return none();
    const a = Math.atan2(tg.y - e.y, tg.x - e.x);
    e.face = tg.x > e.x ? 1 : -1;
    for (let i = 0; i < 30; i++) { const b = a + rand(-0.45, 0.45), sp = rand(260, 520); emit(i % 3 ? 'fire' : 'ember', e.x + Math.cos(a) * 14, e.y - 16, Math.cos(b) * sp, Math.sin(b) * sp, rand(0.3, 0.5), rand(6, 11), 30, 1.6, -30); }
    for (const o of G.enemies) {
      if (o.dead) continue;
      const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy);
      if (d > 220 + o.r) continue;
      let da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (d > 30 && Math.abs(da) > 0.55) continue;
      strike(o, st.atk * 2.6, { knock: 80, angle: a });
      if (!o.dead) { o.burnT = 3; o.burnDps = Math.max(o.burnDps, st.atk * 0.5); }
    }
    addLight(e.x + Math.cos(a) * 90, e.y - 16 + Math.sin(a) * 90, 240, 0.4, 0.8);
    sfx('boom');
  } else if (e.id === 'luna') {
    const list = G.enemies.filter((o) => hostile(o, e, 470));
    if (!list.length) return none();
    for (let i = 0; i < 5; i++) e.shots.push({ x: e.x, y: e.y - 56, tg: list[i % list.length], dmg: st.atk * 1.3, delay: i * 0.08 });
    burst(K, e.x, e.y - 56, 18, 200, 0.5, 8);
    sfx('frost');
  } else if (e.id === 'panther') {
    const tg = e.target;
    if (!tg) return none();
    for (let i = 0; i <= 8; i++) burst('dark', e.x + ((tg.x - e.x) * i) / 8, e.y - 14 + ((tg.y - e.y) * i) / 8, 3, 50, 0.4, 8, 6, 2);
    const back = tg.face || 1;
    e.x = tg.x - back * (tg.r + 12); e.y = tg.y + 4; e.face = back; e.bite = 0.25;
    strike(tg, st.atk * 3.2, { crit: true, knock: 60, angle: Math.atan2(tg.y - e.y, tg.x - e.x) });
    addRing(tg.x, tg.y, 6, 60, 0.3, '200,130,255', 4);
    shake(4); sfx('crit');
  } else if (e.id === 'turtle') {
    const R = 165;
    const list = G.enemies.filter((o) => !o.dead && o.mode === 'aggro' && Math.hypot(o.x - e.x, o.y - e.y) < R + o.r);
    if (!list.length) return none();
    for (const o of list) {
      strike(o, st.atk * 1.8, { knock: 140, angle: Math.atan2(o.y - e.y, o.x - e.x) });
      if (!o.dead) o.freezeT = Math.max(o.freezeT || 0, 1.2 * (o.boss ? 0.35 : 1));
    }
    for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; emit(i % 2 ? 'dust' : 'amber', e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 22, Math.cos(a) * R * 1.6, Math.sin(a) * R * 1.5, 0.55, 12, 16, 2.5); }
    addRing(e.x, e.y, 20, R, 0.42, '255,170,80', 8);
    shake(7); sfx('slam');
  } else {
    // the deer answers wounds; with a healthy hero it waits for enemies to scorch
    const list = G.enemies.filter((o) => hostile(o, e, 170));
    const hurt = p.hp < p.d.maxHp * 0.7;
    if (!manual && !hurt) return false;
    if (manual && !hurt && !list.length) { toast('Nincs kit gyógyítani'); return false; }
    const heal = Math.round(p.d.maxHp * 0.15);
    if (!p.dead) { p.hp = Math.min(p.d.maxHp, p.hp + heal); addText(p.x, p.y - 66, `+${heal}`, '#9ff07a', 16); }
    const pet = G.petEnt;
    if (pet && pet.hp > 0) pet.hp = Math.min(pet.maxHp, pet.hp + pet.maxHp * 0.15);
    for (const o of list) strike(o, st.atk * 1.5, { knock: 40, angle: Math.atan2(o.y - e.y, o.x - e.x) });
    burst('poison', p.x, p.y - 30, 22, 160, 0.8, 8, 0, 2, -80);
    addRing(e.x, e.y, 14, 170, 0.5, '150,240,120', 6);
    addLight(e.x, e.y - 30, 260, 0.5, 0.7);
    sfx('potion');
  }
  e.cd = e.cdMax = compCd();
  return true;
}

export function updateComp(dt) {
  const e = G.compEnt;
  if (!e) return;
  const p = G.player, st = compStats(), C = compInfo(), K = C.kind;
  e.maxHp = st.maxHp;
  if (e.hp <= 0) {
    e.deadT -= dt;
    if (e.deadT <= 0) {
      e.hp = e.maxHp; e.x = p.x + 28; e.y = p.y + 14;
      burst('gold', e.x, e.y - 14, 18, 150, 0.7, 7, 0, 2, -60);
      sfx('potion');
    }
    return;
  }
  e.ph += dt * 6;
  if (e.cd > 0) e.cd -= dt;
  if (e.flash > 0) e.flash -= dt;
  if (e.bite > 0) e.bite -= dt;
  e.atkT -= dt;
  const safe = inCamp(p.x, p.y);

  // cosmetic trail in the guild's element
  if (Q().trails && Math.random() < dt * (e.moving ? 14 : 5) * Q().ambient) {
    emit(K, e.x - e.face * rand(2, 12), e.y + C.top * rand(0.2, 0.7), -e.face * rand(6, 30), -rand(10, 40), rand(0.4, 0.7), rand(2, 3.6), 0, 1, 0, 0.8);
  }

  // target: the closest enemy fighting near the hero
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

  // the fox's aura slowly burns whatever stands next to it
  if (e.id === 'fox') {
    e.auraT -= dt;
    if (e.auraT <= 0) {
      e.auraT = 0.5;
      for (const o of G.enemies) if (hostile(o, e, 120 + o.r)) damageEnemy(o, st.atk * 0.2, { raw: true, tick: true });
    }
  }

  let gx, gy, speed = st.spd;
  e.moving = false;
  if (C.ranged) {
    // hover / stand on the far side of the hero from the other companion and shoot
    const t = G.time * 0.9 + 3;
    gx = p.x + Math.cos(t) * (e.id === 'luna' ? 58 : 0) + (e.id === 'deer' ? 46 : 0);
    gy = p.y + 16 + Math.sin(t) * (e.id === 'luna' ? 24 : 0) + (e.id === 'deer' ? 10 : 0);
    if (e.id === 'deer' && Math.hypot(gx - e.x, gy - e.y) < 40) { gx = e.x; gy = e.y; }
    if (tg && e.atkT <= 0 && Math.hypot(tg.x - e.x, tg.y - e.y) < 420) {
      e.atkT = st.rate; e.bite = 0.2;
      e.shots.push({ x: e.x, y: e.y + C.top * 0.75, tg, dmg: st.atk, delay: 0 });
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
        strike(tg, st.atk, { knock: e.id === 'turtle' ? 80 : 30, angle: a });
        if (e.id === 'fox' && !tg.dead) { tg.burnT = 2; tg.burnDps = Math.max(tg.burnDps, st.atk * 0.4); }
        burst(K, tg.x, tg.y - tg.h * 0.4, 4, 90, 0.3, 5);
        sfx('petHit');
      }
    }
  } else {
    // heel on the hero's other side (the pet from Míra keeps the left)
    gx = p.x - Math.cos(p.aim) * 40 + Math.sin(p.aim) * 26; gy = p.y - Math.sin(p.aim) * 28 + 20;
    if (Math.hypot(gx - e.x, gy - e.y) < 46) { gx = e.x; gy = e.y; }
  }
  const dx = gx - e.x, dy = gy - e.y, d = Math.hypot(dx, dy);
  const far = Math.hypot(p.x - e.x, p.y - e.y);
  if (far > 820) compToPlayer();
  else if (d > 3) {
    if (far > 280) speed *= 1.7;
    const step = Math.min(d, speed * dt);
    e.x += (dx / d) * step; e.y += (dy / d) * step;
    if (Math.abs(dx) > 4) e.face = dx > 0 ? 1 : -1;
    e.moving = d > 6;
  }
  if (e.id !== 'luna') resolveColliders(e, 8);

  if (compData().auto && (tg || e.id === 'deer')) useCompActive(false);

  // homing bolts of the ranged companions
  for (let i = e.shots.length - 1; i >= 0; i--) {
    const s = e.shots[i];
    if (s.delay > 0) { s.delay -= dt; s.x = e.x; s.y = e.y + C.top * 0.75; continue; }
    if (!s.tg || s.tg.dead) { e.shots.splice(i, 1); continue; }
    const tx = s.tg.x, ty = s.tg.y - s.tg.h * 0.5;
    const sx = tx - s.x, sy = ty - s.y, sd = Math.hypot(sx, sy);
    if (sd < 16) {
      strike(s.tg, s.dmg, { knock: 25, angle: Math.atan2(sy, sx) });
      burst(K, tx, ty, 6, 100, 0.3, 5);
      sfx('petHit');
      e.shots.splice(i, 1);
      continue;
    }
    s.x += (sx / sd) * 520 * dt; s.y += (sy / sd) * 520 * dt;
    emit(K, s.x, s.y, 0, 0, 0.25, 6, -10);
  }
}

// ---------- drawing ----------

const INK = '#120c14';

function legs(ctx, xs, run, len, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath();
  xs.forEach((x, i) => { const s = (i % 2 ? -1 : 1) * run; ctx.moveTo(x, -len); ctx.lineTo(x + s * len * 0.55, 0); });
  ctx.stroke();
}

function drawFox(ctx, e, time) {
  const run = e.moving ? Math.sin(e.ph * 1.8) : 0, lunge = e.bite > 0 ? 4 : 0;
  legs(ctx, [-8, -4, 7, 11], run, 9, 3, '#3a1408');
  // big flaming tail
  const tw = Math.sin(time * 5) * 3;
  ctx.fillStyle = '#e0601c'; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-11, -13); ctx.quadraticCurveTo(-26, -12 + tw, -27, -27 + tw); ctx.quadraticCurveTo(-17, -24, -10, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(-25.5, -24 + tw, 3.2, 0, TAU); ctx.fill();
  // body, chest, head with long snout and tall ears
  ctx.fillStyle = '#d2551a';
  ctx.beginPath(); ctx.ellipse(lunge * 0.5, -13, 13, 6.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f3e2c4'; ctx.beginPath(); ctx.ellipse(8 + lunge * 0.5, -10.5, 5, 3.4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e0601c';
  ctx.beginPath(); ctx.arc(14 + lunge, -19, 6.2, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(17 + lunge, -21); ctx.lineTo(27 + lunge, -16.5); ctx.lineTo(17 + lunge, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a1408';
  for (const s of [0, 5]) { ctx.beginPath(); ctx.moveTo(9 + s + lunge, -23); ctx.lineTo(11 + s + lunge, -33); ctx.lineTo(14.5 + s + lunge, -24); ctx.closePath(); ctx.fill(); }
  ctx.beginPath(); ctx.arc(27 + lunge, -16.5, 1.4, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'fire', 16 + lunge, -20, 3.2, 1);
  drawGlow(ctx, 'fire', -25, -24 + tw, 9 + Math.sin(time * 9) * 2, 0.8);
  ctx.globalCompositeOperation = 'source-over';
}

function drawLuna(ctx, e, time) {
  const flap = Math.sin(time * 7) * (e.moving ? 9 : 5), hov = Math.sin(time * 2.4) * 3;
  ctx.translate(0, -44 + hov);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  // wings
  ctx.fillStyle = '#3c5c9c';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 6, -6); ctx.quadraticCurveTo(s * 22, -16 - flap, s * 27, -2 - flap * 0.6);
    ctx.lineTo(s * 21, 0); ctx.lineTo(s * 22, 5 - flap * 0.3); ctx.lineTo(s * 15, 3); ctx.lineTo(s * 14, 8); ctx.lineTo(s * 7, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // body with pale chest and crescent mark
  ctx.fillStyle = '#5a80c8';
  ctx.beginPath(); ctx.ellipse(0, 0, 9, 12, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#dbe8ff'; ctx.beginPath(); ctx.ellipse(0, 3, 5.5, 7.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5a80c8';
  ctx.beginPath(); ctx.arc(0, -11, 8.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-7, -16); ctx.lineTo(-10, -24); ctx.lineTo(-3, -18); ctx.moveTo(7, -16); ctx.lineTo(10, -24); ctx.lineTo(3, -18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f0f6ff';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 3.6, -11, 3.4, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#0c1430';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 3.6 + e.face * 0.8, -11, 1.5, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#e8c070'; ctx.beginPath(); ctx.moveTo(-1.6, -8.5); ctx.lineTo(1.6, -8.5); ctx.lineTo(0, -5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f0f6ff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0.8, 3, 3.2, 1.2, 4.6); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'moon', 0, -4, 24 + Math.sin(time * 3) * 2, 0.4);
  for (const s of [-1, 1]) drawGlow(ctx, 'moon', s * 3.6, -11, 3.6, 0.9);
  ctx.globalCompositeOperation = 'source-over';
}

function drawPanther(ctx, e, time) {
  const run = e.moving ? Math.sin(e.ph * 1.9) : 0, lunge = e.bite > 0 ? 6 : 0;
  legs(ctx, [-10, -6, 8, 12], run, 11, 3.4, '#08060c');
  ctx.fillStyle = '#15101c'; ctx.strokeStyle = '#050308'; ctx.lineWidth = 1.3;
  // long tail
  ctx.lineWidth = 3; ctx.strokeStyle = '#15101c';
  ctx.beginPath(); ctx.moveTo(-14, -15); ctx.quadraticCurveTo(-28, -16, -27, -28 + Math.sin(time * 3) * 3); ctx.stroke();
  ctx.lineWidth = 1.3; ctx.strokeStyle = '#050308';
  ctx.beginPath(); ctx.ellipse(lunge * 0.5, -15, 16, 6.8, -0.05, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(17 + lunge, -20, 6.6, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(22 + lunge, -18, 4.2, 3.2, 0, 0, TAU); ctx.fill();
  for (const s of [0, 6]) { ctx.beginPath(); ctx.moveTo(12 + s + lunge, -24); ctx.lineTo(13.5 + s + lunge, -30); ctx.lineTo(16.5 + s + lunge, -25); ctx.closePath(); ctx.fill(); }
  // violet sheen along the back
  ctx.strokeStyle = 'rgba(180,108,255,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-12, -20); ctx.quadraticCurveTo(0, -23.5, 12 + lunge, -22); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'violet', 19 + lunge, -21, 3.4, 1);
  drawGlow(ctx, 'dark', 0, -15, 20, 0.25);
  ctx.globalCompositeOperation = 'source-over';
}

function drawTurtle(ctx, e, time) {
  const run = e.moving ? Math.sin(e.ph * 0.9) : 0;
  legs(ctx, [-11, -5, 6, 12], run, 6, 5, '#3a342c');
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  // head
  ctx.fillStyle = '#6a6052';
  ctx.beginPath(); ctx.ellipse(18, -11 + Math.sin(time * 2) * 0.6, 6.5, 5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(21, -12, 1.2, 0, TAU); ctx.fill();
  // domed rune shell with lava seams
  ctx.fillStyle = '#4a4238';
  ctx.beginPath(); ctx.moveTo(-17, -7); ctx.bezierCurveTo(-18, -32, 15, -32, 14, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#35302a'; ctx.fillRect(-17, -9, 31, 3);
  const pulse = 0.6 + Math.sin(time * 3) * 0.3;
  ctx.strokeStyle = `rgba(255,140,40,${pulse})`; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -9); ctx.lineTo(-7, -19); ctx.lineTo(-1.5, -26); ctx.lineTo(4, -19); ctx.lineTo(8, -9);
  ctx.moveTo(-7, -19); ctx.lineTo(4, -19); ctx.moveTo(-1.5, -26); ctx.lineTo(-1.5, -19);
  ctx.moveTo(-3.5, -15); ctx.lineTo(0.5, -11.5); ctx.moveTo(0.5, -15); ctx.lineTo(-3.5, -11.5);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'amber', -1.5, -20, 18, 0.35 * pulse);
  drawGlow(ctx, 'fire', -1.5, -29 + Math.sin(time * 9), 5, 0.8);
  drawGlow(ctx, 'fire', -9, -25 + Math.cos(time * 8), 3.6, 0.7);
  drawGlow(ctx, 'fire', 7, -25 + Math.sin(time * 7), 3.6, 0.7);
  ctx.globalCompositeOperation = 'source-over';
}

function drawDeer(ctx, e, time) {
  const run = e.moving ? Math.sin(e.ph * 1.6) : 0, nod = e.bite > 0 ? 3 : Math.sin(time * 1.6) * 0.8;
  legs(ctx, [-9, -5, 7, 11], run, 19, 2.6, '#5a4a30');
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  ctx.fillStyle = '#c8b684';
  ctx.beginPath(); ctx.ellipse(0, -25, 14, 7.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f0ead0'; ctx.beginPath(); ctx.ellipse(-12.5, -27, 3, 4, 0, 0, TAU); ctx.fill();
  // neck and head
  ctx.fillStyle = '#c8b684';
  ctx.beginPath(); ctx.moveTo(8, -30); ctx.lineTo(14, -46 + nod); ctx.lineTo(19, -44 + nod); ctx.lineTo(14, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(18, -48 + nod, 6.2, 4.4, 0.25, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(19.5, -49 + nod, 1.1, 0, TAU); ctx.arc(24, -46.5 + nod, 1, 0, TAU); ctx.fill();
  // leaf-patterned antlers
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  const tips = [];
  for (const s of [-1, 1]) {
    const bx = 15 + s * 2, by = -52 + nod;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + s * 5, by - 9, bx + s * 2, by - 18);
    ctx.moveTo(bx + s * 3.4, by - 7); ctx.lineTo(bx + s * 9, by - 11);
    ctx.moveTo(bx + s * 3.6, by - 12); ctx.lineTo(bx + s * 8.5, by - 18);
    ctx.stroke();
    tips.push([bx + s * 2, by - 18], [bx + s * 9, by - 11], [bx + s * 8.5, by - 18]);
  }
  ctx.fillStyle = '#7fe07a';
  for (const [x, y] of tips) { ctx.beginPath(); ctx.ellipse(x, y, 2.6, 1.4, 0.7, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'poison', 2, -28, 26 + Math.sin(time * 2.6) * 3, 0.32);
  for (const [x, y] of tips) drawGlow(ctx, 'poison', x, y, 4, 0.8);
  ctx.globalCompositeOperation = 'source-over';
}

const DRAW = { fox: drawFox, luna: drawLuna, panther: drawPanther, turtle: drawTurtle, deer: drawDeer };

/** Draw a companion species at the origin (also used for the guild cards). */
export function drawCompSprite(ctx, id, e, time) {
  ctx.save();
  ctx.scale(e.face, 1);
  DRAW[id](ctx, e, time);
  ctx.restore();
}

export function drawComp(ctx, time) {
  const e = G.compEnt;
  if (!e || e.hp <= 0) return;
  const C = COMPS[e.id];
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.save(); ctx.scale(1, 0.4); drawGlow(ctx, 'shadow', 0, 0, e.id === 'turtle' ? 24 : 17, 0.9); ctx.restore();
  // aura ring on the ground
  ctx.strokeStyle = C.color; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.35 + Math.sin(time * 3) * 0.15;
  ctx.beginPath(); ctx.ellipse(0, 0, 22, 8.5, 0, time * 1.5, time * 1.5 + 4.4); ctx.stroke();
  ctx.globalAlpha = 1;
  drawCompSprite(ctx, e.id, e, time);
  if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, 'white', 0, C.top * 0.5, 22, Math.min(1, e.flash * 7)); ctx.globalCompositeOperation = 'source-over'; }
  if (e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-14, C.top - 6, 28, 4);
    ctx.fillStyle = '#5ad06a'; ctx.fillRect(-13, C.top - 5, 26 * Math.max(0, e.hp / e.maxHp), 2);
  }
  ctx.restore();
}

/** Bolts of the ranged companions, drawn additively after the darkness pass. */
export function drawCompGlow(ctx) {
  const e = G.compEnt;
  if (!e || e.hp <= 0) return;
  const K = COMPS[e.id].kind;
  for (const s of e.shots) if (s.delay <= 0) { drawGlow(ctx, K, s.x, s.y, 12, 1); drawGlow(ctx, 'white', s.x, s.y, 4, 1); }
}
