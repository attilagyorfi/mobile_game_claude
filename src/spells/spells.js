// Spell system: definitions, per-level scaling, casting and active effects.
import { G, shake, toast, banner, addText } from '../engine/state.js';
import { TAU, angleDiff, rand } from '../engine/utils.js';
import { emit as emitRaw, burst as burstRaw, drawGlow as glowRaw } from '../engine/particles.js';
import { addDecal, addRing, addLight } from '../fx/fx.js';
import { Q } from '../engine/quality.js';
import { damageEnemy } from '../enemies/enemies.js';
import { talent, applySpellTalents, elementMult } from '../skills/talents.js';
import { aimForCast } from '../player/player.js';
import { sfx, setSpellPitch } from '../audio/audio.js';
import { guild, gk } from '../guild/guilds.js';
import { hasLeg } from '../legendaries/legendaries.js';

// Every elemental particle of the spell code goes through the guild's palette,
// so the same six spells burn as fire, moonlight, shadow, stone or thorns.
const emit = (k, x, y, vx, vy, life, size, grow, drag, grav, alpha) => emitRaw(gk(k), x, y, vx, vy, life, size, grow, drag, grav, alpha);
const burst = (k, x, y, n, speed, life, size, grow, drag, grav) => burstRaw(gk(k), x, y, n, speed, life, size, grow, drag, grav);
const drawGlow = (ctx, k, x, y, size, alpha) => glowRaw(ctx, gk(k), x, y, size, alpha);
const rgb = (i) => guild().rgb[i];

export const MAX_SKILL = 5;
export const SPELL_IDS = ['flame', 'lightning', 'frost', 'hellfire', 'vortex', 'ascend'];

export const SPELLS = {
  flame: {
    name: 'Tűzcsóva', req: 1, color: '#ff9a3c',
    desc: 'Kúpos lángsugár a hős kezeiből. Folyamatos tűzsebzést okoz, és Égés utósebzést hagy az ellenfeleken. Nyomva tartva folyamatosan fogyasztja a manát.',
  },
  lightning: {
    name: 'Villámlánc', req: 3, color: '#8fb8ff',
    desc: 'Gyors villámcsapás, amely a célpontról további közeli ellenfelekre ugrik át.',
  },
  frost: {
    name: 'Fagyhullám', req: 5, color: '#9fe6ff',
    desc: 'A hős körül 360°-ban szétterjedő jéggyűrű: sebez, megfagyaszt, majd lelassít.',
  },
  hellfire: {
    name: 'Négykezű Pokoltűz', req: 7, color: '#ff5a2a',
    desc: 'A hős mind a négy karját az ég felé emeli, és robbanó meteorokat zúdít maga köré.',
  },
  vortex: {
    name: 'Dimenzió-örvény', req: 10, color: '#b04cff', needFlag: 'vortexTaught', lockText: 'Vaelen tanítja meg (A Másik Világ Árnyéka)',
    desc: 'Örvényt nyit a célponton: magához rántja a közeli ellenfeleket, és árnyéksebzést okoz, amíg forog. A főellenségeket nem mozdítja el.',
  },
  ascend: {
    name: 'A Négy Kéz Felemelkedése', req: 14, color: '#ffd84a', needFlag: 'codex', lockText: 'A Négy Kéz Kódexe tanítja meg (A Rend Ősi Levéltára)',
    desc: 'Végső varázslat. Rövid időre mind a négy kéz önállóan varázsol: nő a varázssebzés, a varázslatok nem fogyasztanak manát, és másodpercenként váltakozó elemi lökéshullám indul a hősből – ezek maguktól is kombókat váltanak ki.',
  },
};

/** Rename and recolour the six spell slots after the chosen guild (power stays the same per slot). */
export function applyGuildSpells() {
  const g = guild();
  for (const id of SPELL_IDS) Object.assign(SPELLS[id], g.spells[id]);
  setSpellPitch(g.pitch);
}
applyGuildSpells();

/** Level requirement and story unlock (the last two spells are taught in the later chapters). */
export const spellUnlocked = (id) => G.player.level >= SPELLS[id].req && (!SPELLS[id].needFlag || !!G.flags[SPELLS[id].needFlag]);
export const spellLockText = (id) => (SPELLS[id].needFlag && !G.flags[SPELLS[id].needFlag] ? SPELLS[id].lockText : `Feloldás: ${SPELLS[id].req}. szint`);

/** Raw numbers of a spell at a given skill level (before Intelligence scaling). */
export function spellStats(id, lvl) {
  return applySpellTalents(id, baseStats(id, lvl));
}

function baseStats(id, lvl) {
  const l = Math.max(1, lvl) - 1;
  switch (id) {
    case 'flame': return { dps: 26 + 9 * l, range: 165 + 14 * l, half: 0.4, manaPerSec: 9 - 0.8 * l, burn: 2.5 };
    case 'lightning': return { dmg: 34 + 13 * l, jumps: 2 + Math.floor((l + 1) / 2), range: 400, mana: 16, cd: 3.2 - 0.25 * l };
    case 'frost': return { dmg: 28 + 11 * l, radius: 190 + 18 * l, freeze: 0.8 + 0.2 * l, slow: 3.5, mana: 26, cd: 8 - 0.5 * l };
    case 'hellfire': return { dmg: 60 + 20 * l, meteors: 6 + 2 * l, radius: 88, mana: 50, cd: 18 - 1.5 * l };
    case 'vortex': return { dps: 30 + 11 * l, radius: 170 + 12 * l, dur: 3.5 + 0.25 * l, pull: 190, range: 380, mana: 34, cd: 14 - l };
    case 'ascend': return { dur: 8 + l, bonus: 0.4 + 0.05 * l, nova: 40 + 16 * l, mana: 60, cd: 60 - 4 * l };
    default: return {};
  }
}

/** Human readable (Hungarian) stat lines for the spellbook. */
export function spellLines(id, lvl) {
  const s = spellStats(id, lvl);
  const p = G.player;
  const m = p.d.spellMult * (1 + (p.d.spellBonus[id] || 0) / 100);
  const cdr = 1 - p.d.cdr;
  switch (id) {
    case 'flame': return [`Sebzés: ${Math.round(s.dps * m)} / mp`, `Hatótáv: ${s.range}`, `Mana: ${s.manaPerSec.toFixed(1)} / mp`];
    case 'lightning': return [`Sebzés: ${Math.round(s.dmg * m)}`, `Átugrások: ${s.jumps}`, `Mana: ${s.mana}  ·  Töltés: ${(s.cd * cdr).toFixed(1)} mp`];
    case 'frost': return [`Sebzés: ${Math.round(s.dmg * m)}`, `Sugár: ${s.radius}  ·  Fagyás: ${s.freeze.toFixed(1)} mp`, `Mana: ${s.mana}  ·  Töltés: ${(s.cd * cdr).toFixed(1)} mp`];
    case 'hellfire': return [`Sebzés: ${Math.round(s.dmg * m)} / meteor`, `Meteorok: ${s.meteors}`, `Mana: ${s.mana}  ·  Töltés: ${(s.cd * cdr).toFixed(1)} mp`];
    case 'vortex': return [`Sebzés: ${Math.round(s.dps * m)} / mp`, `Sugár: ${s.radius}  ·  Időtartam: ${s.dur.toFixed(1)} mp`, `Mana: ${s.mana}  ·  Töltés: ${(s.cd * cdr).toFixed(1)} mp`];
    case 'ascend': return [`Varázssebzés: +${Math.round(s.bonus * 100)}%  ·  ${s.dur} mp`, `Elemi lökéshullám: ${Math.round(s.nova * p.d.spellMult)} / mp`, `Mana: ${s.mana}  ·  Töltés: ${(s.cd * cdr).toFixed(0)} mp`];
    default: return [];
  }
}

export const manaCost = (id) => (id === 'flame' || G.player.ascendT > 0 ? 0 : spellStats(id, G.player.skills[id]).mana);

// ---------- active effects ----------
const bolts = []; // { pts:[[x,y]...], t, life }
const rings = []; // frost rings
const meteors = [];
const fires = []; // burning ground left by the Hellfire Crown
const vortexes = []; // { x, y, t, st, tick }
const NOVA_ELEMENTS = [['flame', 'fire'], ['frost', 'frost'], ['lightning', 'spark']];
let flameTick = 0, scorchT = 0;

export function clearSpells() {
  bolts.length = 0;
  rings.length = 0;
  meteors.length = 0;
  fires.length = 0;
  vortexes.length = 0;
  if (G.player) G.player.ascendT = 0;
}

const handOrigin = (p, a) => [p.x + Math.cos(a) * 22, p.y - 26 + Math.sin(a) * 13];

// ---------- 1. Flame Jet (basic, channelled) ----------
export function updateFlame(dt, held) {
  const p = G.player;
  const on = held && !p.dead && p.dashT <= 0 && !(p.cast && p.cast.id !== 'flame');
  p.flameOn = on;
  if (!on) return;
  const st = spellStats('flame', p.skills.flame);
  p.lastSpell = 'flame';
  const cost = p.ascendT > 0 ? 0 : st.manaPerSec * dt;
  // with no mana the flame sputters on as weak embers, so the hero is never helpless
  const weak = p.mana < cost;
  if (!weak) p.mana -= cost;
  p.flameWeak = weak;
  const twin = hasLeg('twin'); // Twin Jet Wand: two wider jets
  const half = st.half * (twin ? 1.6 : 1);
  const range = st.range * (weak ? 0.6 : 1);
  p.cast = { id: 'flame', t: 0.12 };
  const aim = p.aim;
  const [ox, oy] = handOrigin(p, aim);

  // visuals: a cone of fire particles
  const n = weak ? 2 : twin ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const a = twin ? aim + (i % 2 ? 1 : -1) * half * 0.5 + rand(-half, half) * 0.42 : aim + rand(-half, half) * 0.9;
    const sp = (range / 0.4) * rand(0.65, 1.1);
    emit(Math.random() < 0.3 ? 'ember' : 'fire', ox, oy, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.44), rand(4, 7), weak ? 30 : 62, 1.6, -30, weak ? 0.6 : 0.9);
  }
  if (Math.random() < dt * 20) emit('smoke', ox + Math.cos(aim) * range * 0.8, oy + Math.sin(aim) * range * 0.8, rand(-20, 20), -40, 0.8, 12, 26, 1, 0, 0.5);
  if (!weak) {
    // white-hot core at the palms, flying sparks and scorch marks where the jet licks the ground
    emit('white', ox + Math.cos(aim) * 8, oy + Math.sin(aim) * 8, Math.cos(aim) * range * 1.4, Math.sin(aim) * range * 1.4, 0.16, rand(4, 6), 26, 1, 0, 0.7);
    if (Math.random() < dt * 26) { const a = aim + rand(-half, half); emit('spark', ox, oy, Math.cos(a) * rand(260, 420), Math.sin(a) * rand(260, 420) - 40, rand(0.25, 0.45), rand(2, 3.5), 0, 1.2, 260); }
    scorchT -= dt;
    if (scorchT <= 0) { scorchT = 0.22; const d = range * rand(0.45, 0.95), a = aim + rand(-half, half) * 0.7; addDecal('scorch', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, rand(20, 34), rand(2, 3)); }
  }

  // damage ticks
  flameTick += dt;
  while (flameTick >= 0.1) {
    flameTick -= 0.1;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > range + e.r) continue;
      const tol = half + Math.atan2(e.r, Math.max(d, 1));
      if (d > 26 && Math.abs(angleDiff(aim, Math.atan2(dy, dx))) > tol) continue;
      damageEnemy(e, st.dps * 0.1 * (weak ? 0.4 : 1), { spell: 'flame', tick: true, angle: aim, knock: 14 });
      if (!e.dead) {
        e.burnT = st.burn;
        e.burnDps = st.dps * 0.25 * p.d.spellMult * (1 + p.d.spellBonus.flame / 100) * st.burnMult * elementMult(e, 'flame');
      }
    }
  }
}

// ---------- casting of cooldown spells ----------
export function tryCast(id) {
  const p = G.player;
  if (!SPELLS[id] || id === 'flame' || p.dead) return;
  if (p.skills[id] <= 0) { toast(SPELLS[id].needFlag && !G.flags[SPELLS[id].needFlag] ? `${SPELLS[id].name}: ${SPELLS[id].lockText}` : `${SPELLS[id].name}: ${SPELLS[id].req}. szinttől tanulható meg`); sfx('deny'); return; }
  if (p.cd[id] > 0) return;
  if (p.cast && p.cast.id === 'hellfire') return;
  const st = spellStats(id, p.skills[id]);
  const cost = p.ascendT > 0 ? 0 : st.mana;
  if (p.mana < cost) { toast('Nincs elég mana'); sfx('deny'); return; }
  let ok = false;
  if (id === 'lightning') { ok = castLightning(st); if (ok && talent('s5') && Math.random() < 0.3) { castLightning(st); addText(p.x, p.y - 80, 'Kettős kisülés', '#ffe46a', 13); } }
  else if (id === 'frost') ok = castFrost(st);
  else if (id === 'hellfire') ok = castHellfire(st);
  else if (id === 'vortex') ok = castVortex(st);
  else if (id === 'ascend') ok = castAscend(st);
  if (!ok) return;
  if (id === 'lightning' || id === 'frost') p.lastSpell = id; else if (id === 'hellfire') p.lastSpell = 'flame';
  p.mana -= cost;
  p.cd[id] = p.cdMax[id] = st.cd * (1 - p.d.cdr);
}

// ---------- 2. Chain Lightning ----------
function castLightning(st) {
  const p = G.player;
  const aim = aimForCast(st.range);
  // pick the enemy closest to the aim line within range
  let target = null, best = Infinity;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
    if (d > st.range) continue;
    const off = Math.abs(angleDiff(aim, Math.atan2(dy, dx)));
    if (off > 0.7) continue;
    const score = d * (1 + off * 2);
    if (score < best) { best = score; target = e; }
  }
  if (!target) { toast(`Nincs célpont: ${SPELLS.lightning.name}`); sfx('deny'); return false; }
  p.aim = Math.atan2(target.y - p.y, target.x - p.x);
  p.cast = { id: 'lightning', t: 0.3 };
  const pts = [handOrigin(p, p.aim)];
  const hit = new Set();
  const storm = hasLeg('storm'); // Stormbringer Amulet: +2 jumps, mana per jump
  const jumps = st.jumps + (storm ? 2 : 0);
  let cur = target, dmg = st.dmg;
  for (let j = 0; j <= jumps && cur; j++) {
    hit.add(cur);
    if (storm) p.mana = Math.min(p.d.maxMana, p.mana + p.d.maxMana * 0.04);
    pts.push([cur.x, cur.y - cur.h * 0.5]);
    burst('spark', cur.x, cur.y - cur.h * 0.5, 14, 240, 0.35, 5);
    emit('white', cur.x, cur.y - cur.h * 0.5, 0, 0, 0.14, 34, 0);
    addLight(cur.x, cur.y - cur.h * 0.5, 210, 0.32, 0.85);
    addRing(cur.x, cur.y, 8, 46, 0.3, rgb(0), 4);
    const from = cur;
    damageEnemy(cur, dmg, { spell: 'lightning', angle: p.aim, knock: 60 });
    if (talent('s4')) p.mana = Math.min(p.d.maxMana, p.mana + 1.5 * talent('s4'));
    if (talent('s6') && !cur.dead) cur.freezeT = Math.max(cur.freezeT, cur.boss ? 0.15 : cur.mini ? 0.25 : 0.5);
    dmg *= 0.85;
    // next jump: nearest enemy not hit yet
    let next = null, nd = 220 * 220;
    for (const e of G.enemies) {
      if (e.dead || hit.has(e)) continue;
      const dx = e.x - from.x, dy = e.y - from.y, d2 = dx * dx + dy * dy;
      if (d2 < nd) { nd = d2; next = e; }
    }
    cur = next;
  }
  bolts.push({ pts, t: 0, life: 0.34, seed: Math.floor(Math.random() * 1e6) });
  G.flash = Math.max(G.flash, 0.12);
  sfx('lightning');
  return true;
}

// ---------- 3. Frost Nova ----------
function castFrost(st) {
  const p = G.player;
  p.cast = { id: 'frost', t: 0.45 };
  rings.push({ x: p.x, y: p.y, r: 16, maxR: st.radius, st, hit: new Set(), winter: hasLeg('winter'), rot: Math.random() * TAU });
  addDecal('frost', p.x, p.y, st.radius * 0.92, 2.8, guild().rgb);
  addLight(p.x, p.y - 20, st.radius * 1.3, 0.45, 0.7);
  sfx('frost');
  return true;
}

// ---------- 4. Four-Armed Hellfire ----------
function castHellfire(st) {
  const p = G.player;
  p.cast = { id: 'hellfire', t: 0.5 + st.meteors * 0.13 };
  const near = G.enemies.filter((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 380);
  for (let i = 0; i < st.meteors; i++) {
    let tx, ty;
    if (near.length && i < near.length * 2) {
      const e = near[i % near.length];
      tx = e.x + rand(-34, 34); ty = e.y + rand(-34, 34);
    } else {
      const a = Math.random() * TAU, d = rand(90, 300);
      tx = p.x + Math.cos(a) * d; ty = p.y + Math.sin(a) * d;
    }
    meteors.push({ x: tx, y: ty, delay: 0.4 + i * 0.13, t: 0, fall: 0.42, st });
  }
  sfx('hellcast');
  return true;
}

// ---------- 5. Dimension Vortex ----------
function castVortex(st) {
  const p = G.player;
  const aim = aimForCast(st.range);
  let tx = p.x + Math.cos(aim) * st.range * 0.55, ty = p.y + Math.sin(aim) * st.range * 0.55, best = Infinity;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
    if (d > st.range || Math.abs(angleDiff(aim, Math.atan2(dy, dx))) > 0.8) continue;
    if (d < best) { best = d; tx = e.x; ty = e.y; }
  }
  p.aim = Math.atan2(ty - p.y, tx - p.x);
  p.cast = { id: 'vortex', t: 0.4 };
  vortexes.push({ x: tx, y: ty, t: 0, st, tick: 0 });
  burst('dark', tx, ty - 10, 26, 240, 0.6, 10);
  addRing(tx, ty, st.radius * 1.1, 14, 0.45, rgb(0), 5);
  sfx('rift');
  return true;
}

// ---------- 6. Ascension of the Four Hands (ultimate) ----------
function castAscend(st) {
  const p = G.player;
  p.ascendT = st.dur; p.ascendMax = st.dur; p.ascendBonus = st.bonus; p.ascendNova = st.nova; p.novaT = 0.4; p.novaI = 0;
  p.cast = { id: 'ascend', t: 0.6 };
  burst('gold', p.x, p.y - 30, 50, 380, 1, 10);
  burst('white', p.x, p.y - 30, 24, 300, 0.6, 8);
  addRing(p.x, p.y, 20, 260, 0.6, '255,220,120', 10);
  addLight(p.x, p.y - 30, 420, 0.7, 1);
  G.flash = Math.max(G.flash, 0.5); shake(9);
  banner(SPELLS.ascend.name.toUpperCase(), '', 2, '#ffd84a');
  sfx('level'); sfx('hellcast');
  if (G.hooks.haptic) G.hooks.haptic('ultimate');
  return true;
}

function updateVortexes(dt) {
  for (let i = vortexes.length - 1; i >= 0; i--) {
    const v = vortexes[i], st = v.st;
    v.t += dt; v.tick += dt;
    const hitNow = v.tick >= 0.25;
    if (hitNow) v.tick -= 0.25;
    const doom = talent('v5'), drain = talent('v6'), pl = G.player;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d > st.radius + e.r) continue;
      if (!e.boss && d > 14) {
        const pull = st.pull * (e.elite ? 0.5 : 1) / Math.max(1, e.mass * 0.6) * dt;
        e.x += (dx / d) * Math.min(pull, d); e.y += (dy / d) * Math.min(pull, d);
      }
      if (doom) e.doomT = 0.4;
      if (hitNow) {
        damageEnemy(e, st.dps * 0.25, { spell: 'vortex', tick: true });
        if (drain && !pl.dead) pl.hp = Math.min(pl.d.maxHp, pl.hp + pl.d.maxHp * 0.004);
      }
    }
    for (let k = 0; k < 3; k++) {
      const a = Math.random() * TAU, r = st.radius * (0.4 + Math.random() * 0.6);
      emit('dark', v.x + Math.cos(a) * r, v.y - 10 + Math.sin(a) * r * 0.9, -Math.cos(a) * r * 1.6 - Math.sin(a) * 60, -Math.sin(a) * r * 1.6 + Math.cos(a) * 60, 0.5, rand(4, 8), 0, 1);
    }
    if (v.t >= st.dur) { burst('dark', v.x, v.y - 10, 30, 300, 0.6, 10); addRing(v.x, v.y, 10, st.radius, 0.4, rgb(0), 6); addLight(v.x, v.y - 10, st.radius * 1.6, 0.35, 0.7); vortexes.splice(i, 1); }
  }
}

function updateAscension(dt) {
  const p = G.player;
  if (!(p.ascendT > 0)) return;
  p.ascendT -= dt;
  if (Math.random() < dt * 40) emit('gold', p.x + rand(-18, 18), p.y - rand(0, 60), 0, -rand(40, 120), 0.6, rand(3, 6), 0, 0.5);
  p.novaT -= dt;
  if (p.novaT <= 0 && !p.dead) {
    p.novaT = 1;
    const [spell, fx] = NOVA_ELEMENTS[p.novaI++ % 3];
    for (const e of G.enemies) {
      if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > 215 + e.r) continue;
      damageEnemy(e, p.ascendNova, { spell, angle: Math.atan2(e.y - p.y, e.x - p.x), knock: 40 });
    }
    for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; emit(fx, p.x + Math.cos(a) * 30, p.y - 14 + Math.sin(a) * 26, Math.cos(a) * 420, Math.sin(a) * 380, 0.42, 9, 0, 2); }
    addRing(p.x, p.y, 26, 215, 0.42, rgb(spell === 'frost' ? 1 : spell === 'lightning' ? 2 : 0), 7);
    sfx(spell === 'frost' ? 'frost' : spell === 'lightning' ? 'lightning' : 'boom');
  }
  if (p.ascendT <= 0) { p.ascendT = 0; burst('gold', p.x, p.y - 30, 24, 200, 0.6, 7); }
}

export function updateSpells(dt) {
  const p = G.player;
  updateVortexes(dt);
  updateAscension(dt);
  for (let i = bolts.length - 1; i >= 0; i--) {
    bolts[i].t += dt;
    if (bolts[i].t >= bolts[i].life) bolts.splice(i, 1);
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.r += 560 * dt;
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * TAU;
      emit('frost', r.x + Math.cos(a) * r.r, r.y - 8 + Math.sin(a) * r.r, Math.cos(a) * 60, Math.sin(a) * 60 - 20, rand(0.3, 0.6), rand(4, 8), 0, 2);
    }
    for (const e of G.enemies) {
      if (e.dead || r.hit.has(e)) continue;
      if (Math.hypot(e.x - r.x, e.y - r.y) <= r.r + e.r) {
        r.hit.add(e);
        const a = Math.atan2(e.y - r.y, e.x - r.x);
        damageEnemy(e, r.st.dmg, { spell: 'frost', angle: a, knock: 90 });
        // ice shards burst off whatever the ring freezes
        for (let k = 0; k < 5; k++) emit('frost', e.x, e.y - e.h * 0.5, Math.cos(a + rand(-1, 1)) * rand(120, 260), Math.sin(a + rand(-1, 1)) * rand(120, 260) - 60, rand(0.3, 0.5), rand(3, 5), 0, 1.5, 420);
        if (!e.dead) {
          e.freezeT = e.boss ? r.st.freeze * 0.35 : e.mini ? r.st.freeze * 0.6 : r.st.freeze + (r.winter ? 1.5 : 0);
          if (r.winter && !e.boss && !e.mini) e.stone = true;
          e.slowT = r.st.slow + e.freezeT;
          e.burnT = 0;
        }
      }
    }
    if (r.r >= r.maxR) rings.splice(i, 1);
  }

  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.t += dt;
    const ft = m.t - m.delay;
    if (ft < 0) continue;
    if (ft < m.fall) {
      // falling fireball trail
      const k = ft / m.fall;
      const fx = m.x + (1 - k) * 150, fy = m.y - (1 - k) * 460;
      for (let j = 0; j < 3; j++) emit('fire', fx + rand(-5, 5), fy + rand(-5, 5), rand(-30, 30), rand(-30, 30), 0.35, rand(9, 15), -14, 1);
      emit('smoke', fx, fy, 0, 0, 0.5, 9, 16, 0, 0, 0.5);
    } else {
      for (const e of G.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - m.x, e.y - m.y);
        if (d <= m.st.radius + e.r) damageEnemy(e, m.st.dmg * (d < m.st.radius * 0.5 ? 1 : 0.75), { spell: 'hellfire', angle: Math.atan2(e.y - m.y, e.x - m.x), knock: 190 });
      }
      burst('fire', m.x, m.y - 8, 26, 330, 0.55, 14, 22, 3);
      burst('ember', m.x, m.y - 8, 16, 260, 0.9, 5, 0, 1.5, 200);
      burst('smoke', m.x, m.y - 14, 8, 90, 1.1, 18, 30, 1.5, -40);
      emit('white', m.x, m.y - 8, 0, 0, 0.18, 70, 0);
      addRing(m.x, m.y, m.st.radius * 0.25, m.st.radius * 1.5, 0.45, rgb(0), 9);
      addDecal('crater', m.x, m.y, m.st.radius * 0.8, 3.2);
      addLight(m.x, m.y - 10, m.st.radius * 3, 0.5, 0.95);
      shake(6);
      G.flash = Math.max(G.flash, 0.1);
      sfx('boom');
      if (hasLeg('crown') || talent('f5')) fires.push({ x: m.x, y: m.y, r: m.st.radius * 0.85, t: hasLeg('crown') && talent('f5') ? 5 : 3, tick: 0, dmg: m.st.dmg * 0.14 });
      meteors.splice(i, 1);
    }
  }
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i];
    f.t -= dt; f.tick -= dt;
    if (Math.random() < dt * 30) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * f.r; emit('fire', f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * 0.9, 0, -rand(30, 80), 0.5, rand(7, 12), -6, 0.5); }
    if (f.tick <= 0) {
      f.tick = 0.3;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r) damageEnemy(e, f.dmg, { spell: 'hellfire', tick: true });
    }
    if (f.t <= 0) fires.splice(i, 1);
  }
  if (p.cast && p.cast.id === 'hellfire' && Math.random() < dt * 40) {
    emit('ember', p.x + rand(-16, 16), p.y - 70, rand(-30, 30), -rand(80, 200), 0.5, rand(4, 8), 0, 1);
  }
}

/** Two counter-rotating rings with glyph ticks and an inscribed square, flattened onto the ground. */
function runeCircle(ctx, x, y, R, rot, color) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, 0.62);
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, TAU); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 16; i++) { const a = rot + (i / 16) * TAU; ctx.moveTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82); ctx.lineTo(Math.cos(a + 0.09) * R * 0.97, Math.sin(a + 0.09) * R * 0.97); }
  for (let q = 0; q < 2; q++) for (let i = 0; i < 4; i++) {
    const a0 = -rot * 0.7 + q * (TAU / 8) + (i / 4) * TAU, a1 = a0 + TAU / 4;
    ctx.moveTo(Math.cos(a0) * R * 0.78, Math.sin(a0) * R * 0.78); ctx.lineTo(Math.cos(a1) * R * 0.78, Math.sin(a1) * R * 0.78);
  }
  ctx.stroke();
  ctx.restore();
}

/** Ground-level effects (below characters): frost ring, meteor target markers. */
export function drawSpellGround(ctx) {
  for (const v of vortexes) {
    const k = Math.min(1, v.t * 4) * Math.min(1, (v.st.dur - v.t) * 3), R = v.st.radius;
    const gr = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, R);
    gr.addColorStop(0, `rgba(6,2,12,${0.9 * k})`); gr.addColorStop(0.5, `rgba(${rgb(2)},${0.4 * k})`); gr.addColorStop(1, `rgba(${rgb(2)},0)`);
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(v.x, v.y, R, R * 0.9, 0, 0, TAU); ctx.fill();
    // distorted rune ring: a wobbling polygon with glyph ticks, turning against the spiral
    ctx.strokeStyle = `rgba(${rgb(1)},${0.75 * k})`; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let s = 0; s <= 48; s++) {
      const a = (s / 48) * TAU - G.time * 0.9, r = R * (0.96 + Math.sin(a * 5 + G.time * 6) * 0.035 + Math.sin(a * 9 - G.time * 4) * 0.02);
      const x = v.x + Math.cos(a) * r, y = v.y + Math.sin(a) * r * 0.9;
      if (s) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * TAU - G.time * 0.9, r0 = R * 0.84, r1 = R * (s % 2 ? 0.93 : 0.9);
      ctx.moveTo(v.x + Math.cos(a) * r0, v.y + Math.sin(a) * r0 * 0.9); ctx.lineTo(v.x + Math.cos(a + 0.06) * r1, v.y + Math.sin(a + 0.06) * r1 * 0.9);
    }
    ctx.stroke();
    ctx.strokeStyle = `rgba(${rgb(0)},${0.6 * k})`; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      // three spiral arms rotating inwards
      ctx.beginPath();
      for (let s = 0; s <= 14; s++) {
        const f = s / 14, a = G.time * 4 + (i / 3) * TAU + f * 3.2, r = R * (1 - f) * 0.92;
        const x = v.x + Math.cos(a) * r, y = v.y + Math.sin(a) * r * 0.9;
        if (s) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  for (const r of rings) {
    const k = r.r / r.maxR;
    ctx.strokeStyle = `rgba(${rgb(0)},${0.8 * (1 - k * 0.6)})`;
    ctx.lineWidth = 10 * (1 - k * 0.5);
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.94, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(${rgb(0)},${0.12 * (1 - k)})`;
    ctx.fill();
    // crystalline crown: ice spikes riding the front of the ring
    ctx.fillStyle = `rgba(${rgb(1)},${0.85 * (1 - k * 0.7)})`;
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = r.rot + (i / n) * TAU, len = (i % 3 === 0 ? 26 : 15) * (1 - k * 0.4), wd = 0.05;
      const bx = r.x + Math.cos(a) * r.r, by = r.y + Math.sin(a) * r.r * 0.94;
      ctx.beginPath();
      ctx.moveTo(r.x + Math.cos(a - wd) * (r.r - 5), r.y + Math.sin(a - wd) * (r.r - 5) * 0.94);
      ctx.lineTo(bx + Math.cos(a) * len, by + Math.sin(a) * len * 0.94 - len * 0.35);
      ctx.lineTo(r.x + Math.cos(a + wd) * (r.r - 5), r.y + Math.sin(a + wd) * (r.r - 5) * 0.94);
      ctx.closePath(); ctx.fill();
    }
  }
  // Ascension: a rune circle turning under the hero
  const hp = G.player;
  if (hp && hp.ascendT > 0) runeCircle(ctx, hp.x, hp.y, 62, G.time * 1.2, `rgba(255,214,110,${0.75 * Math.min(1, hp.ascendT)})`);
  for (const f of fires) {
    ctx.fillStyle = `rgba(${rgb(0)},${0.22 * Math.min(1, f.t)})`;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.9, 0, 0, TAU); ctx.fill();
  }
  for (const m of meteors) {
    const ft = m.t - m.delay;
    if (ft < -0.25) continue;
    const k = Math.min(1, (ft + 0.25) / (m.fall + 0.25));
    // the shadow of the falling rock grows until impact
    ctx.fillStyle = `rgba(0,0,0,${0.18 + k * 0.4})`;
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.st.radius * 0.7 * k, m.st.radius * 0.6 * k, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(${rgb(0)},${0.35 + k * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.st.radius * k, m.st.radius * k * 0.9, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(${rgb(0)},${0.1 + k * 0.12})`;
    ctx.fill();
  }
}

/** Glowing effects above everything (drawn additively after the darkness pass). */
// tiny deterministic generator so a bolt keeps its shape for a few frames instead of boiling
function boltRng(seed) { let a = seed | 0; return () => { a = (a * 1664525 + 1013904223) | 0; return ((a >>> 8) & 0xffff) / 0xffff; }; }

/** Jagged polyline between the bolt's points plus short forks; returns [main, branches]. */
function boltPath(b) {
  const rnd = boltRng(b.seed + Math.floor(b.t * 28) * 977);
  const main = [], forks = [];
  for (let i = 0; i < b.pts.length - 1; i++) {
    const [x0, y0] = b.pts[i], [x1, y1] = b.pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    const segs = Math.max(3, Math.floor(len / 22));
    main.push([x0, y0, true]);
    for (let sg = 1; sg < segs; sg++) {
      const k = sg / segs, off = (rnd() - 0.5) * 26 * Math.sin(k * Math.PI);
      const x = x0 + (x1 - x0) * k + nx * off, y = y0 + (y1 - y0) * k + ny * off;
      main.push([x, y, false]);
      if (rnd() < 0.3) {
        // a fork that wanders off sideways and dies out
        const dir = Math.atan2(y1 - y0, x1 - x0) + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.7);
        const f = [[x, y]]; let fx = x, fy = y, fa = dir;
        const n = 2 + Math.floor(rnd() * 3);
        for (let q = 0; q < n; q++) { fa += (rnd() - 0.5) * 0.9; const l = 10 + rnd() * 16; fx += Math.cos(fa) * l; fy += Math.sin(fa) * l; f.push([fx, fy]); }
        forks.push(f);
      }
    }
    main.push([x1, y1, false]);
  }
  return [main, forks];
}

/** Glowing effects above everything (drawn additively after the darkness pass). */
export function drawSpellAir(ctx) {
  for (const v of vortexes) {
    const R = v.st.radius, k = Math.min(1, v.t * 4) * Math.min(1, (v.st.dur - v.t) * 3);
    drawGlow(ctx, 'dark', v.x, v.y - 10, R * 0.7, 0.35);
    // light streaks falling into the event horizon
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const ph = (G.time * (0.9 + (i % 4) * 0.22) + i * 0.137) % 1, a = i * 2.399 + G.time * 1.6 + ph * 1.8;
      const r0 = R * (1 - ph) * 0.95 + 8, r1 = Math.max(6, r0 - R * 0.2 * (0.4 + ph));
      ctx.strokeStyle = `rgba(${i % 3 ? rgb(0) : '255,255,255'},${k * ph * 0.8})`; ctx.lineWidth = 1 + ph * 1.6;
      ctx.beginPath();
      ctx.moveTo(v.x + Math.cos(a) * r0, v.y - 10 + Math.sin(a) * r0 * 0.9);
      ctx.lineTo(v.x + Math.cos(a + 0.28) * r1, v.y - 10 + Math.sin(a + 0.28) * r1 * 0.9);
      ctx.stroke();
    }
    // bright accretion rim around the black core
    ctx.strokeStyle = `rgba(${rgb(1)},${0.85 * k})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(v.x, v.y - 10, 15 + Math.sin(G.time * 11) * 1.5, 13.5, 0, 0, TAU); ctx.stroke();
    drawGlow(ctx, 'dark', v.x, v.y - 10, 30, 0.5 * k);
  }
  const hero = G.player;
  if (hero && hero.ascendT > 0) {
    const k = Math.min(1, hero.ascendT);
    drawGlow(ctx, 'gold', hero.x, hero.y - 30, 78 + Math.sin(G.time * 9) * 6, 0.45 * k);
    const COL = [rgb(0), rgb(1), rgb(0), rgb(2)];
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = G.time * 3 + (i / 4) * TAU;
      // ribbon trail: fading arc segments behind each orbiting orb
      if (Q().trails) for (let q = 0; q < 9; q++) {
        const a0 = a - q * 0.13, a1 = a0 - 0.14;
        ctx.strokeStyle = `rgba(${COL[i]},${(1 - q / 9) * 0.7 * k})`; ctx.lineWidth = 6 * (1 - q / 9) + 0.5;
        ctx.beginPath(); ctx.moveTo(hero.x + Math.cos(a0) * 34, hero.y - 30 + Math.sin(a0) * 22); ctx.lineTo(hero.x + Math.cos(a1) * 34, hero.y - 30 + Math.sin(a1) * 22); ctx.stroke();
      }
      drawGlow(ctx, i % 2 ? guild().kinds.alt : guild().kinds.main, hero.x + Math.cos(a) * 34, hero.y - 30 + Math.sin(a) * 22, 15, 0.9 * k);
      drawGlow(ctx, 'white', hero.x + Math.cos(a) * 34, hero.y - 30 + Math.sin(a) * 22, 4, 0.9 * k);
    }
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const b of bolts) {
    const a = 1 - b.t / b.life;
    const [main, forks] = boltPath(b);
    // deep bloom, guild-coloured body, white-hot core
    const PASS = [[`rgba(${rgb(2)},${a * 0.35})`, 13], [`rgba(${rgb(0)},${a * 0.75})`, 6], [`rgba(255,255,255,${a})`, 2.2]];
    for (const [col, lw] of PASS) {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath();
      for (const [x, y, mv] of main) { if (mv) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(${rgb(0)},${a * 0.6})`; ctx.lineWidth = 3;
    ctx.beginPath(); for (const f of forks) { ctx.moveTo(f[0][0], f[0][1]); for (let q = 1; q < f.length; q++) ctx.lineTo(f[q][0], f[q][1]); } ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.9})`; ctx.lineWidth = 1.1;
    ctx.beginPath(); for (const f of forks) { ctx.moveTo(f[0][0], f[0][1]); for (let q = 1; q < f.length; q++) ctx.lineTo(f[q][0], f[q][1]); } ctx.stroke();
    for (let i = 1; i < b.pts.length; i++) { drawGlow(ctx, 'spark', b.pts[i][0], b.pts[i][1], 34, a); drawGlow(ctx, 'white', b.pts[i][0], b.pts[i][1], 10, a); }
    drawGlow(ctx, 'spark', b.pts[0][0], b.pts[0][1], 22, a);
  }
  for (const m of meteors) {
    const ft = m.t - m.delay;
    if (ft < 0 || ft >= m.fall) continue;
    const k = ft / m.fall;
    const fx = m.x + (1 - k) * 150, fy = m.y - (1 - k) * 460;
    // flame streak torn out of the sky
    const tx = fx + 62, ty = fy - 190;
    const g = ctx.createLinearGradient(fx, fy, tx, ty);
    g.addColorStop(0, `rgba(${rgb(1)},0.9)`); g.addColorStop(0.3, `rgba(${rgb(0)},0.55)`); g.addColorStop(1, `rgba(${rgb(2)},0)`);
    ctx.strokeStyle = g; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,240,200,0.5)'; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 31, fy - 95); ctx.stroke();
    drawGlow(ctx, 'fire', fx, fy, 34, 1);
    drawGlow(ctx, 'white', fx, fy, 12, 1);
  }
}
