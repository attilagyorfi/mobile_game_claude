// Item (relic) generation: 10 slots, 5 rarities, random affixes.
// Optional item fields (v3): up (upgrade level 0..5), rune ({ k, lv }), leg (legendary id);
// v8: uq (unique id) on items of the 'unique' rarity; v13: set (set id) on items of the 'set' rarity.
import { G } from '../engine/state.js';
import { rand, randInt, pick } from '../engine/utils.js';
import { LEGENDARIES, LEGENDARY_IDS } from '../legendaries/legendaries.js';
import { guild } from '../guild/guilds.js';
import { UNIQUES, UNIQUE_IDS } from './uniques.js';
import { SETS, SET_IDS } from './sets.js';

export const SLOTS = ['helm', 'amulet', 'cloak', 'wand', 'armor', 'orb', 'gloves', 'ring', 'belt', 'boots'];
export const SLOT_NAMES = { ring: 'Gyűrű', amulet: 'Amulett', cloak: 'Köpeny', wand: 'Pálca', helm: 'Süveg', armor: 'Köntös', orb: 'Gömb', gloves: 'Kesztyű', belt: 'Öv', boots: 'Csizma' };
/**
 * The six slots added in v11 carry smaller numbers than the four classic relics, so a full set
 * roughly doubles (not multiplies) the power of gear. `lean`: affixes the slot favours, `p`: how often.
 */
const SLOT_RULES = {
  helm: { mul: 0.65, p: 0.7, lean: ['int', 'mana', 'manaRegen'] },
  armor: { mul: 0.75, p: 0.85, lean: ['hp', 'vit', 'str', 'hpRegen'] },
  orb: { mul: 0.75, p: 1, lean: ['flame', 'lightning', 'frost', 'hellfire', 'mana', 'int'] },
  gloves: { mul: 0.6, p: 0.7, lean: ['crit', 'dex', 'flame', 'lightning', 'frost', 'hellfire'] },
  belt: { mul: 0.55, p: 0.7, lean: ['hp', 'vit', 'mana', 'hpRegen'] },
  boots: { mul: 0.6, p: 0.85, lean: ['speed', 'dex'] },
};
export const slotMul = (slot) => (SLOT_RULES[slot] ? SLOT_RULES[slot].mul : 1);
export const RARITY = {
  common: { name: 'Közönséges', color: '#e6e2d8', affixes: [1, 1], mul: 0.8, sell: 8 },
  magic: { name: 'Mágikus', color: '#6fa8ff', affixes: [2, 2], mul: 1.0, sell: 22 },
  rare: { name: 'Ritka', color: '#ffd84a', affixes: [3, 4], mul: 1.3, sell: 55 },
  legendary: { name: 'Legendás', color: '#ff8a1e', affixes: [4, 4], mul: 1.5, sell: 180 },
  unique: { name: 'Egyedi', color: '#3fe0c5', affixes: [3, 3], mul: 1.45, sell: 160 },
  set: { name: 'Készlet', color: '#6fe36a', affixes: [3, 3], mul: 1.35, sell: 150 },
};
export const RARITY_ORDER = ['common', 'magic', 'rare', 'legendary', 'unique', 'set'];
export const BAG_MAX = 30;
export const MAX_UPGRADE = 5;
/** Upgrade cap: +5, +8 once Alamahn has the Bastion plans, +10 after the forge of the capital. */
export const maxUpgrade = () => (G.flags.forge10 ? 10 : G.flags.forge8 ? 8 : MAX_UPGRADE);

// spell affixes are labelled with the name the slot bears in the hero's guild
const spellName = (id) => guild().spells[id].name;

// key -> { label formatter, value range by item level, name prefix }
const AFFIXES = {
  str: { fmt: (v) => `+${v} Erő`, min: (l) => 1 + l * 0.4, max: (l) => 3 + l * 0.7, prefix: 'Erős' },
  int: { fmt: (v) => `+${v} Intelligencia`, min: (l) => 1 + l * 0.4, max: (l) => 3 + l * 0.7, prefix: 'Bölcs' },
  vit: { fmt: (v) => `+${v} Életerő`, min: (l) => 1 + l * 0.4, max: (l) => 3 + l * 0.7, prefix: 'Szívós' },
  dex: { fmt: (v) => `+${v} Ügyesség`, min: (l) => 1 + l * 0.4, max: (l) => 3 + l * 0.7, prefix: 'Fürge' },
  hp: { fmt: (v) => `+${v} Max HP`, min: (l) => 10 + l * 4, max: (l) => 22 + l * 6, prefix: 'Vérvörös' },
  mana: { fmt: (v) => `+${v} Max Mana`, min: (l) => 8 + l * 3, max: (l) => 18 + l * 5, prefix: 'Azúr' },
  flame: { fmt: (v) => `+${v}% ${spellName('flame')} sebzés`, min: (l) => 6 + l * 0.5, max: (l) => 13 + l, prefix: 'Parázsló', spell: true },
  lightning: { fmt: (v) => `+${v}% ${spellName('lightning')} sebzés`, min: (l) => 6 + l * 0.5, max: (l) => 13 + l, prefix: 'Viharos', spell: true },
  frost: { fmt: (v) => `+${v}% ${spellName('frost')} sebzés`, min: (l) => 6 + l * 0.5, max: (l) => 13 + l, prefix: 'Dermesztő', spell: true },
  hellfire: { fmt: (v) => `+${v}% ${spellName('hellfire')} sebzés`, min: (l) => 6 + l * 0.5, max: (l) => 13 + l, prefix: 'Pokoli', spell: true },
  crit: { fmt: (v) => `+${v}% Kritikus esély`, min: () => 2, max: (l) => 4 + l * 0.2, prefix: 'Éles' },
  speed: { fmt: (v) => `+${v}% Mozgási sebesség`, min: () => 3, max: (l) => 6 + l * 0.15, prefix: 'Szélsebes' },
  hpRegen: { fmt: (v) => `+${v} HP-regeneráció / mp`, min: () => 1, max: (l) => 2 + l * 0.25, prefix: 'Éltető' },
  manaRegen: { fmt: (v) => `+${v} Mana-regeneráció / mp`, min: () => 1, max: (l) => 2 + l * 0.25, prefix: 'Sugárzó' },
};
const AFFIX_KEYS = Object.keys(AFFIXES);
const SPELL_KEYS = AFFIX_KEYS.filter((k) => AFFIXES[k].spell);
const SUFFIXES = ['a Hamvak Öröksége', 'a Puszta Átka', 'az Őrző Könnye', 'a Négy Kéz Titka', 'a Csontok Éneke', 'a Kihunyt Nap'];

let nextId = 1;

export function rollRarity(bonus = 0) {
  const r = Math.random();
  if (r < 0.1 + bonus) return 'rare';
  if (r < 0.4 + bonus * 2) return 'magic';
  return 'common';
}

export function generateItem(ilvl, rarity = rollRarity(), legId = null) {
  const R = RARITY[rarity];
  const leg = rarity === 'legendary' ? legId || pick(LEGENDARY_IDS) : null;
  const uq = rarity === 'unique' ? (UNIQUES[legId] ? legId : pick(UNIQUE_IDS)) : null;
  const set = rarity === 'set' ? (SETS[legId] ? legId : pick(SET_IDS)) : null;
  const slot = leg ? LEGENDARIES[leg].slot : uq ? UNIQUES[uq].slot : set ? pick(Object.keys(SETS[set].pieces)) : pick(SLOTS);
  const count = randInt(R.affixes[0], R.affixes[1]);
  const keys = [];
  // wands always carry a spell damage bonus, cloaks lean defensive; uniques have a fixed set
  if (uq) for (const k of UNIQUES[uq].affixes) keys.push(k === 'spell' ? pick(SPELL_KEYS) : k);
  else if (set) keys.push(pick(SETS[set].lean));
  else if (slot === 'wand') keys.push(pick(SPELL_KEYS));
  if (!uq && slot === 'cloak' && Math.random() < 0.7) keys.push(pick(['hp', 'vit', 'str', 'hpRegen']));
  const rule = SLOT_RULES[slot];
  if (!uq && rule && Math.random() < rule.p) keys.push(pick(rule.lean));
  while (keys.length < count) {
    const k = pick(AFFIX_KEYS);
    if (!keys.includes(k)) keys.push(k);
  }
  const affixes = keys.slice(0, count).map((k) => {
    const A = AFFIXES[k];
    const v = Math.max(1, Math.round(rand(A.min(ilvl), A.max(ilvl)) * R.mul * slotMul(slot)));
    return { k, v };
  });
  let name = `${AFFIXES[affixes[0].k].prefix} ${SLOT_NAMES[slot]}`;
  if (rarity === 'rare') name += ` – ${pick(SUFFIXES)}`;
  if (leg) name = LEGENDARIES[leg].name;
  if (uq) name = UNIQUES[uq].name;
  if (set) name = SETS[set].pieces[slot];
  const it = { id: `${Date.now().toString(36)}-${nextId++}`, slot, rarity, ilvl, name, affixes, up: 0, rune: null };
  if (leg) it.leg = leg;
  if (uq) it.uq = uq;
  if (set) it.set = set;
  return it;
}

/** Affix value including the item's upgrade level (+10% per level). */
export const affixValue = (it, a) => Math.max(1, Math.round(a.v * (1 + 0.1 * (it.up || 0))));
export const describeAffix = (a, it) => (AFFIXES[a.k] ? AFFIXES[a.k].fmt(it ? affixValue(it, a) : a.v) : '');
// bonuses that only runes grant (shown in comparisons)
const EXTRA = { bane: (v) => `${v}% sebzés elitek, bajnokok és főellenségek ellen` };
export const affixLabel = (k, v) => (AFFIXES[k] ? AFFIXES[k].fmt(v).replace(/^\+/, '') : EXTRA[k] ? EXTRA[k](v) : k);
export const itemName = (it) => (it.up ? `${it.name} +${it.up}` : it.name);
export const sellValue = (item) => Math.round(RARITY[item.rarity].sell * (1 + item.ilvl * 0.2) * (1 + 0.25 * (item.up || 0)));
