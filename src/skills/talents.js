// The skill tree: five paths, each holding its spells and a handful of
// talents bought with the same skill points. Two tiers open as points are
// spent in a path, and every path ends in a choice between two capstones that
// exclude each other - so two heroes of the same level rarely play alike.
// Ranks live in G.player.talents ({ id: rank }); a save without it has none.
// The damage elements and the resistances of the monsters live here too.
import { G } from '../engine/state.js';

/** Damage elements. Every damaging spell belongs to exactly one of them, whatever the guild calls it. */
export const ELEMENTS = {
  fire: { name: 'Tűz', color: '#ff8a3c' },
  frost: { name: 'Fagy', color: '#8fdcff' },
  shock: { name: 'Villám', color: '#ffe46a' },
  shadow: { name: 'Árny', color: '#b46cff' },
};
export const ELEMENT_IDS = Object.keys(ELEMENTS);
export const SPELL_ELEMENT = { flame: 'fire', hellfire: 'fire', frost: 'frost', lightning: 'shock', vortex: 'shadow' };

/**
 * Resistances per monster type: the part of the damage that is shrugged off.
 * Negative values are weaknesses (the monster takes that much more).
 */
export const RESIST = {
  skeleton: { frost: 0.4, shadow: 0.25, fire: -0.3 },
  hound: { fire: 0.35, frost: -0.3 },
  wraith: { shadow: 0.5, frost: 0.2, shock: -0.3 },
  scout: { fire: 0.5, frost: -0.35 },
  boss: { shock: 0.3, frost: -0.2 },
  malakor: { shadow: 0.4, fire: -0.2 },
  bog: { fire: 0.3, shadow: 0.2, shock: -0.35 },
  knight: { fire: 0.3, frost: 0.2, shock: -0.3 },
  summoner: { shadow: 0.5, fire: -0.3 },
  hunter: { shock: 0.4, frost: -0.3 },
  shade: { shadow: 0.6, fire: -0.4 },
  voidling: { shadow: 0.4, shock: -0.3 },
  paladin: { fire: 0.4, shock: 0.2, shadow: -0.3 },
  devourer: { frost: 0.4, shadow: 0.3, fire: -0.3 },
  ripper: { shock: 0.4, frost: -0.35 },
  vorgath: { fire: 0.3, frost: -0.2 },
  xarthul: { shadow: 0.5, shock: -0.2 },
  boneguard: { frost: 0.4, shadow: 0.2, fire: -0.25 },
  riftwarden: { shadow: 0.5, shock: -0.25 },
  sanctumguard: { fire: 0.4, shadow: -0.25 },
  cryptlord: { frost: 0.35, fire: 0.2, shock: -0.3 },
  archivist: { shadow: 0.35, fire: -0.3 },
  forgelord: { fire: 0.6, frost: -0.3 },
};

const pct = (v) => Math.round(v * 100);

/**
 * tier 1: open from the start · tier 2: needs 3 points in the path · tier 3: capstone, needs 8 points;
 * the two capstones of a path exclude each other. `fx(r)` is the effect text at rank r.
 */
export const PATHS = {
  fire: {
    name: 'A Láng Útja', element: 'fire', color: '#ff8a3c', spells: ['flame', 'hellfire'],
    lore: 'Perzselő erő és utóégés. Aki ezt az utat járja, annak nyomán a föld is ég.',
    nodes: [
      { id: 'f2', tier: 1, max: 3, name: 'Hosszú láng', fx: (r) => `A csóva hatótávja +${8 * r}%, manaigénye −${10 * r}%` },
      { id: 'f1', tier: 1, max: 3, name: 'Izzó tenyér', fx: (r) => `+${8 * r}% Tűz-sebzés` },
      { id: 'f3', tier: 2, max: 3, name: 'Futótűz', fx: (r) => `Az utóégés sebzése +${30 * r}%, ideje +${(0.5 * r).toFixed(1)} mp` },
      { id: 'f4', tier: 2, max: 3, name: 'Meteorzápor', fx: (r) => `+${r} meteor, a töltési idő −${5 * r}%` },
      { id: 'f6', tier: 3, max: 1, name: 'Olvasztó hő', fx: () => 'A Tűz-sebzésed az ellenfelek Tűz-ellenállásának 60%-át figyelmen kívül hagyja' },
      { id: 'f5', tier: 3, max: 1, name: 'Perzselt föld', fx: () => 'A becsapódó meteorok helyén 3 másodpercig ég a föld, és sebzi a benne állókat' },
    ],
  },
  frost: {
    name: 'A Dér Útja', element: 'frost', color: '#8fdcff', spells: ['frost'],
    lore: 'Lassítás, dermesztés, uralom. A megfagyott ellenfél nem üt vissza.',
    nodes: [
      { id: 'c1', tier: 1, max: 3, name: 'Csontig hatoló hideg', fx: (r) => `+${8 * r}% Fagy-sebzés` },
      { id: 'c2', tier: 1, max: 3, name: 'Táguló gyűrű', fx: (r) => `A hullám sugara +${8 * r}%` },
      { id: 'c3', tier: 2, max: 3, name: 'Mély fagy', fx: (r) => `A dermedés +${(0.25 * r).toFixed(2)} mp-cel tovább tart` },
      { id: 'c4', tier: 2, max: 3, name: 'Törékeny', fx: (r) => `A dermedt vagy lelassított ellenfelek minden forrásból +${5 * r}% sebzést kapnak` },
      { id: 'c5', tier: 3, max: 1, name: 'Szilánkrobbanás', fx: () => 'A dermedten vagy lelassítva elpusztuló ellenfél jégszilánkokra robban, és Fagy-sebzést okoz a közelében állóknak' },
      { id: 'c6', tier: 3, max: 1, name: 'Örök tél', fx: () => 'A hullám töltési ideje −25%, a lassítás 2 mp-cel tovább tart' },
    ],
  },
  shock: {
    name: 'A Vihar Útja', element: 'shock', color: '#ffe46a', spells: ['lightning'],
    lore: 'Gyors, sokfelé csapó erő. Minél többen állnak egymás mellett, annál rosszabb nekik.',
    nodes: [
      { id: 's1', tier: 1, max: 3, name: 'Túlfeszültség', fx: (r) => `+${8 * r}% Villám-sebzés` },
      { id: 's2', tier: 1, max: 3, name: 'Láncreakció', fx: (r) => `+${r} átugrás` },
      { id: 's3', tier: 2, max: 3, name: 'Statikus töltés', fx: (r) => `A lánc töltési ideje −${7 * r}%` },
      { id: 's4', tier: 2, max: 3, name: 'Manaszikra', fx: (r) => `Minden eltalált célpont után ${(1.5 * r).toFixed(1)} mana tér vissza` },
      { id: 's5', tier: 3, max: 1, name: 'Kettős kisülés', fx: () => '30% eséllyel a lánc azonnal, ingyen még egyszer lesújt' },
      { id: 's6', tier: 3, max: 1, name: 'Bénító sokk', fx: () => 'A lánc minden eltalált ellenfelet fél másodpercre megbénít (bajnokokat és főellenségeket rövidebb időre)' },
    ],
  },
  shadow: {
    name: 'Az Árny Útja', element: 'shadow', color: '#b46cff', spells: ['vortex'],
    lore: 'Hasadékok és cselek. Az árny összeterel, megjelöl, és visszaadja, amit elvett.',
    nodes: [
      { id: 'v1', tier: 1, max: 3, name: 'Sötét elme', fx: (r) => `+${8 * r}% Árny-sebzés` },
      { id: 'v2', tier: 1, max: 3, name: 'Árnylépés', fx: (r) => `A kitérés töltési ideje −${8 * r}%` },
      { id: 'v3', tier: 2, max: 3, name: 'Tátongó hasadék', fx: (r) => `Az örvény sugara +${8 * r}%` },
      { id: 'v4', tier: 2, max: 3, name: 'Hosszú éj', fx: (r) => `Az örvény +${(0.4 * r).toFixed(1)} mp-cel tovább forog` },
      { id: 'v5', tier: 3, max: 1, name: 'Végzet', fx: () => 'Az örvényben álló ellenfelek minden forrásból +20% sebzést kapnak' },
      { id: 'v6', tier: 3, max: 1, name: 'Lélekcsapolás', fx: () => 'Az örvény minden sebzése gyógyít: találatonként a Max HP 0,4%-át' },
    ],
  },
  order: {
    name: 'A Négy Kéz Útja', element: null, color: '#ffd84a', spells: ['ascend'],
    lore: 'A rend régi fegyelme: szívós test, mély manakút, és a végső felemelkedés.',
    nodes: [
      { id: 'o1', tier: 1, max: 3, name: 'Kőbőr', fx: (r) => `+${3 * r}% sebzéscsökkentés` },
      { id: 'o2', tier: 1, max: 3, name: 'Szívósság', fx: (r) => `+${6 * r}% Max HP` },
      { id: 'o3', tier: 2, max: 3, name: 'Manakút', fx: (r) => `+${8 * r}% Max Mana és mana-regeneráció` },
      { id: 'o4', tier: 2, max: 3, name: 'Italmester', fx: (r) => `Az italok +${12 * r}%-kal többet adnak vissza` },
      { id: 'o5', tier: 3, max: 1, name: 'Felemelkedett', fx: () => 'A végső varázslat 3 mp-cel tovább tart, töltési ideje −20%' },
      { id: 'o6', tier: 3, max: 1, name: 'Második lélegzet', fx: () => 'A halálos csapás helyett a Max HP 35%-ával talpon maradsz (150 mp-enként egyszer)' },
    ],
  },
};
export const PATH_IDS = Object.keys(PATHS);
export const TIER_NEED = { 1: 0, 2: 3, 3: 8 };

const NODE = {};
for (const pid of PATH_IDS) for (const n of PATHS[pid].nodes) NODE[n.id] = { ...n, path: pid };

/** Rank of a talent (0 when not learned). */
export const talent = (id) => (G.player && G.player.talents && G.player.talents[id]) || 0;

/** Skill points spent on the talents of a path (spell ranks are counted separately in the UI). */
export function pathPoints(pid) {
  let n = 0;
  for (const node of PATHS[pid].nodes) n += talent(node.id);
  return n;
}

export const totalTalentPoints = () => PATH_IDS.reduce((a, pid) => a + pathPoints(pid), 0);

/** null when the talent can be raised, otherwise the Hungarian reason why not. */
export function talentLock(id) {
  const n = NODE[id], p = G.player;
  if (talent(id) >= n.max) return 'Maximális';
  const have = pathPoints(n.path), need = TIER_NEED[n.tier];
  if (have < need) return `Még ${need - have} pont kell ebbe az útba`;
  if (n.tier === 3) {
    const other = PATHS[n.path].nodes.find((o) => o.tier === 3 && o.id !== id);
    if (talent(other.id) > 0) return `Kizárja: ${other.name}`;
  }
  if (p.skillPoints <= 0) return 'Nincs képességpontod';
  return null;
}

export function learnTalent(id) {
  if (!NODE[id] || talentLock(id)) return false;
  const p = G.player;
  p.talents[id] = talent(id) + 1;
  p.skillPoints--;
  return true;
}

/** Give every talent point back (Vaelen's respec). */
export function refundTalents() {
  const p = G.player;
  p.skillPoints += totalTalentPoints();
  p.talents = {};
}

// ---------- combat rules ----------

const DMG_TALENT = { fire: 'f1', frost: 'c1', shock: 's1', shadow: 'v1' };

/** Resistance of an enemy to an element after penetration (negative = weakness). */
export function resistOf(e, el) {
  let r = (e.res && e.res[el]) || 0;
  if (r > 0 && el === 'fire' && talent('f6')) r *= 0.4;
  return r;
}

/** Multiplier of one non-raw hit: talents of the element, statuses the talents exploit, resistance. */
export function elementMult(e, spell) {
  const el = SPELL_ELEMENT[spell];
  let m = 1;
  if (el) m *= (1 + 0.08 * talent(DMG_TALENT[el])) * (1 - resistOf(e, el));
  if ((e.freezeT > 0 || e.slowT > 0) && talent('c4')) m *= 1 + 0.05 * talent('c4');
  if (e.doomT > 0) m *= 1.2;
  return m;
}

/** Short Hungarian summary for name plates and the boss bar: [{ text, color, weak }]. */
export function resistTags(e) {
  const out = [];
  if (!e.res) return out;
  for (const el of ELEMENT_IDS) {
    const r = e.res[el];
    if (!r) continue;
    out.push({ el, weak: r < 0, text: `${ELEMENTS[el].name} ${r < 0 ? '+' : '−'}${pct(Math.abs(r))}%`, color: ELEMENTS[el].color });
  }
  return out;
}

/** Talent changes to the raw numbers of a spell (called at the end of spellStats). */
export function applySpellTalents(id, s) {
  const t = talent;
  if (id === 'flame') { s.range *= 1 + 0.08 * t('f2'); s.manaPerSec *= 1 - 0.1 * t('f2'); s.burn += 0.5 * t('f3'); s.burnMult = 1 + 0.3 * t('f3'); }
  else if (id === 'hellfire') { s.meteors += t('f4'); s.cd *= 1 - 0.05 * t('f4'); }
  else if (id === 'frost') { s.radius *= 1 + 0.08 * t('c2'); s.freeze += 0.25 * t('c3'); if (t('c6')) { s.cd *= 0.75; s.slow += 2; } }
  else if (id === 'lightning') { s.jumps += t('s2'); s.cd *= 1 - 0.07 * t('s3'); }
  else if (id === 'vortex') { s.radius *= 1 + 0.08 * t('v3'); s.dur += 0.4 * t('v4'); }
  else if (id === 'ascend') { if (t('o5')) { s.dur += 3; s.cd *= 0.8; } }
  if (s.range) s.range = Math.round(s.range);
  if (s.radius) s.radius = Math.round(s.radius);
  return s;
}
