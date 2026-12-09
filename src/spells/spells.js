// Spell system: definitions, per-level scaling, casting and active effects.
import { G, shake, toast, banner } from '../engine/state.js';
import { TAU, angleDiff, rand } from '../engine/utils.js';
import { emit, burst, drawGlow } from '../engine/particles.js';
import { damageEnemy } from '../enemies/enemies.js';
import { aimForCast } from '../player/player.js';
import { sfx } from '../audio/audio.js';
import { hasLeg } from '../legendaries/legendaries.js';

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
    name: 'Dimenzió-örvény', req: 12, color: '#b04cff', needFlag: 'vortexTaught', lockText: 'Vaelen tanítja meg (A Másik Világ Árnyéka)',
    desc: 'Örvényt nyit a célponton: magához rántja a közeli ellenfeleket, és árnyéksebzést okoz, amíg forog. A főellenségeket nem mozdítja el.',
  },
  ascend: {
    name: 'A Négy Kéz Felemelkedése', req: 18, color: '#ffd84a', needFlag: 'codex', lockText: 'A Négy Kéz Kódexe tanítja meg (A Rend Ősi Levéltára)',
    desc: 'Végső varázslat. Rövid időre mind a négy kéz önállóan varázsol: nő a varázssebzés, a varázslatok nem fogyasztanak manát, és másodpercenként váltakozó elemi lökéshullám indul a hősből – ezek maguktól is kombókat váltanak ki.',
  },
};

/** Level requirement and story unlock (the last two spells are taught in the later chapters). */
export const spellUnlocked = (id) => G.player.level >= SPELLS[id].req && (!SPELLS[id].needFlag || !!G.flags[SPELLS[id].needFlag]);
export const spellLockText = (id) => (SPELLS[id].needFlag && !G.flags[SPELLS[id].needFlag] ? SPELLS[id].lockText : `Feloldás: ${SPELLS[id].req}. szint`);

/** Raw numbers of a spell at a given skill level (before Intelligence scaling). */
export function spellStats(id, lvl) {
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
let flameTick = 0;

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
        e.burnDps = st.dps * 0.25 * p.d.spellMult * (1 + p.d.spellBonus.flame / 100);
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
  if (id === 'lightning') ok = castLightning(st);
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
  if (!target) { toast('Nincs célpont a villámhoz'); sfx('deny'); return false; }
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
    burst('spark', cur.x, cur.y - cur.h * 0.5, 8, 160, 0.3, 5);
    const from = cur;
    damageEnemy(cur, dmg, { spell: 'lightning', angle: p.aim, knock: 60 });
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
  bolts.push({ pts, t: 0, life: 0.3 });
  G.flash = Math.max(G.flash, 0.12);
  sfx('lightning');
  return true;
}

// ---------- 3. Frost Nova ----------
function castFrost(st) {
  const p = G.player;
  p.cast = { id: 'frost', t: 0.45 };
  rings.push({ x: p.x, y: p.y, r: 16, maxR: st.radius, st, hit: new Set(), winter: hasLeg('winter') });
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
  G.flash = Math.max(G.flash, 0.5); shake(9);
  banner('A NÉGY KÉZ FELEMELKEDÉSE', '', 2, '#ffd84a');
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
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d > st.radius + e.r) continue;
      if (!e.boss && d > 14) {
        const pull = st.pull * (e.elite ? 0.5 : 1) / Math.max(1, e.mass * 0.6) * dt;
        e.x += (dx / d) * Math.min(pull, d); e.y += (dy / d) * Math.min(pull, d);
      }
      if (hitNow) damageEnemy(e, st.dps * 0.25, { spell: 'vortex', tick: true });
    }
    for (let k = 0; k < 3; k++) {
      const a = Math.random() * TAU, r = st.radius * (0.4 + Math.random() * 0.6);
      emit('dark', v.x + Math.cos(a) * r, v.y - 10 + Math.sin(a) * r * 0.9, -Math.cos(a) * r * 1.6 - Math.sin(a) * 60, -Math.sin(a) * r * 1.6 + Math.cos(a) * 60, 0.5, rand(4, 8), 0, 1);
    }
    if (v.t >= st.dur) { burst('dark', v.x, v.y - 10, 30, 300, 0.6, 10); vortexes.splice(i, 1); }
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
        if (!e.dead) {
          e.freezeT = e.boss ? r.st.freeze * 0.35 : r.st.freeze + (r.winter ? 1.5 : 0);
          if (r.winter && !e.boss) e.stone = true;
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
      shake(6);
      G.flash = Math.max(G.flash, 0.1);
      sfx('boom');
      if (hasLeg('crown')) fires.push({ x: m.x, y: m.y, r: m.st.radius * 0.85, t: 3, tick: 0, dmg: m.st.dmg * 0.14 });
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

/** Ground-level effects (below characters): frost ring, meteor target markers. */
export function drawSpellGround(ctx) {
  for (const v of vortexes) {
    const k = Math.min(1, v.t * 4) * Math.min(1, (v.st.dur - v.t) * 3), R = v.st.radius;
    const gr = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, R);
    gr.addColorStop(0, `rgba(6,2,12,${0.9 * k})`); gr.addColorStop(0.5, `rgba(50,16,80,${0.45 * k})`); gr.addColorStop(1, 'rgba(50,16,80,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(v.x, v.y, R, R * 0.9, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(200,120,255,${0.6 * k})`; ctx.lineWidth = 2.5;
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
    ctx.strokeStyle = `rgba(170,230,255,${0.8 * (1 - k * 0.6)})`;
    ctx.lineWidth = 10 * (1 - k * 0.5);
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.94, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(140,210,255,${0.12 * (1 - k)})`;
    ctx.fill();
  }
  for (const f of fires) {
    ctx.fillStyle = `rgba(255,90,20,${0.22 * Math.min(1, f.t)})`;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.9, 0, 0, TAU); ctx.fill();
  }
  for (const m of meteors) {
    const ft = m.t - m.delay;
    if (ft < -0.25) continue;
    const k = Math.min(1, (ft + 0.25) / (m.fall + 0.25));
    ctx.strokeStyle = `rgba(255,120,40,${0.35 + k * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.st.radius * k, m.st.radius * k * 0.9, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(255,90,20,${0.1 + k * 0.12})`;
    ctx.fill();
  }
}

/** Glowing effects above everything (drawn additively after the darkness pass). */
export function drawSpellAir(ctx) {
  for (const v of vortexes) { drawGlow(ctx, 'dark', v.x, v.y - 10, v.st.radius * 0.7, 0.35); drawGlow(ctx, 'white', v.x, v.y - 10, 10, 0.7); }
  const hero = G.player;
  if (hero && hero.ascendT > 0) {
    const k = Math.min(1, hero.ascendT);
    drawGlow(ctx, 'gold', hero.x, hero.y - 30, 78 + Math.sin(G.time * 9) * 6, 0.45 * k);
    for (let i = 0; i < 4; i++) { const a = G.time * 3 + (i / 4) * TAU; drawGlow(ctx, ['fire', 'frost', 'spark', 'dark'][i], hero.x + Math.cos(a) * 34, hero.y - 30 + Math.sin(a) * 22, 15, 0.9 * k); }
  }
  for (const b of bolts) {
    const a = 1 - b.t / b.life;
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? `rgba(255,255,255,${a})` : `rgba(110,160,255,${a * 0.7})`;
      ctx.lineWidth = pass ? 2 : 7;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < b.pts.length - 1; i++) {
        const [x0, y0] = b.pts[i], [x1, y1] = b.pts[i + 1];
        const len = Math.hypot(x1 - x0, y1 - y0) || 1;
        const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
        const segs = Math.max(3, Math.floor(len / 26));
        ctx.moveTo(x0, y0);
        for (let s = 1; s < segs; s++) {
          const k = s / segs, off = rand(-11, 11);
          ctx.lineTo(x0 + (x1 - x0) * k + nx * off, y0 + (y1 - y0) * k + ny * off);
        }
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }
    for (let i = 1; i < b.pts.length; i++) drawGlow(ctx, 'spark', b.pts[i][0], b.pts[i][1], 26, a);
  }
  for (const m of meteors) {
    const ft = m.t - m.delay;
    if (ft < 0 || ft >= m.fall) continue;
    const k = ft / m.fall;
    const fx = m.x + (1 - k) * 150, fy = m.y - (1 - k) * 460;
    drawGlow(ctx, 'fire', fx, fy, 30, 1);
    drawGlow(ctx, 'white', fx, fy, 11, 1);
  }
}
