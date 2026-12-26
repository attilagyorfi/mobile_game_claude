// Blacksmith services: salvaging, item upgrades (+1..+5, later +8 and +10) and rune sockets.
import { G } from '../engine/state.js';
import { RARITY, RARITY_ORDER, maxUpgrade, sellValue } from '../loot/items.js';
import { recalc } from '../player/stats.js';
import { guild } from '../guild/guilds.js';

export const RUNES = {
  ember: { name: 'Parázsrúna', color: '#ff8a3c', desc: (lv) => `+${6 * lv}% sebzés: ${guild().spells.flame.name}, ${guild().spells.hellfire.name}` },
  ice: { name: 'Jégrúna', color: '#9fe6ff', desc: (lv) => `+${2 * lv}% kritikus esély` },
  blood: { name: 'Vérkő', color: '#e0465a', desc: (lv) => `+${30 * lv} Max HP` },
  ether: { name: 'Éterrúna', color: '#9a8cff', desc: (lv) => `+${lv} mana-regeneráció / mp` },
  // ősrúnák: rare stones, mostly from champions and sealed chests
  storm: { name: 'Viharrúna', color: '#c8b4ff', rare: true, desc: (lv) => `+${5 * lv}% sebzés: ${guild().spells.lightning.name}, ${guild().spells.frost.name}` },
  wind: { name: 'Szélrúna', color: '#bff5d8', rare: true, desc: (lv) => `+${2 * lv}% mozgási sebesség` },
  heart: { name: 'Szívrúna', color: '#ff9ab0', rare: true, desc: (lv) => `+${2 * lv} HP-regeneráció / mp` },
  void: { name: 'Űrrúna', color: '#d05cff', rare: true, desc: (lv) => `+${6 * lv}% sebzés elitek, bajnokok és főellenségek ellen` },
};
export const RUNE_IDS = Object.keys(RUNES);
export const COMMON_RUNE_IDS = RUNE_IDS.filter((k) => !RUNES[k].rare);
export const RARE_RUNE_IDS = RUNE_IDS.filter((k) => RUNES[k].rare);
export const RUNE_TIERS = ['', 'Csorba', 'Tiszta', 'Tökéletes'];
export const runeKey = (k, lv) => `${k}${lv}`;
export const runeName = (r) => `${RUNE_TIERS[r.lv]} ${RUNES[r.k].name}`;

/** Bonuses of a socketed rune, in the keys used by stats.recalc(). */
export function runeBonus(r, out) {
  const add = (k, v) => { out[k] = (out[k] || 0) + v; };
  if (r.k === 'ember') { add('flame', 6 * r.lv); add('hellfire', 6 * r.lv); }
  else if (r.k === 'ice') add('crit', 2 * r.lv);
  else if (r.k === 'blood') add('hp', 30 * r.lv);
  else if (r.k === 'ether') add('manaRegen', r.lv);
  else if (r.k === 'storm') { add('lightning', 5 * r.lv); add('frost', 5 * r.lv); }
  else if (r.k === 'wind') add('speed', 2 * r.lv);
  else if (r.k === 'heart') add('hpRegen', 2 * r.lv);
  else if (r.k === 'void') add('bane', 6 * r.lv);
}

const SALVAGE = { common: [2, 0], magic: [4, 1], rare: [8, 3], legendary: [20, 10], unique: [16, 8], set: [16, 8] };

export function salvageYield(it) {
  const [d, o] = SALVAGE[it.rarity];
  const up = it.up || 0;
  return { dust: d + up * 2, ore: o + up };
}

/** Break a bag item down into Rune Dust and Dark Ore. */
export function salvage(id) {
  const p = G.player, i = p.bag.findIndex((it) => it.id === id);
  if (i < 0 || p.bag[i].lock) return null;
  const y = salvageYield(p.bag[i]);
  if (p.bag[i].rune) addRune(p.bag[i].rune.k, p.bag[i].rune.lv); // the rune is recovered
  p.bag.splice(i, 1);
  p.mats.dust += y.dust; p.mats.ore += y.ore;
  return y;
}

export function upgradeCost(it) {
  const n = (it.up || 0) + 1, r = Math.min(4, RARITY_ORDER.indexOf(it.rarity) + 1);
  return { gold: 50 * n * r, dust: 3 * n + r, ore: Math.max(0, n * r - 2) };
}

export function canUpgrade(it) {
  const p = G.player, c = upgradeCost(it);
  return (it.up || 0) < maxUpgrade() && p.gold >= c.gold && p.mats.dust >= c.dust && p.mats.ore >= c.ore;
}

export function upgradeItem(it) {
  if (!canUpgrade(it)) return false;
  const p = G.player, c = upgradeCost(it);
  p.gold -= c.gold; p.mats.dust -= c.dust; p.mats.ore -= c.ore;
  it.up = (it.up || 0) + 1;
  recalc(p);
  return true;
}

export const canSocket = (it) => it.rarity === 'rare' || it.rarity === 'legendary' || it.rarity === 'unique' || it.rarity === 'set';
export const socketCost = (lv) => 120 * lv;

export function addRune(k, lv) {
  const p = G.player, key = runeKey(k, lv);
  p.runes[key] = (p.runes[key] || 0) + 1;
}

/** Owned runes as [{ k, lv, n }], strongest first. */
export function ownedRunes() {
  const p = G.player, out = [];
  for (const k of RUNE_IDS) for (let lv = 3; lv >= 1; lv--) { const n = p.runes[runeKey(k, lv)] || 0; if (n > 0) out.push({ k, lv, n }); }
  return out;
}

/** Set a rune into a rare / legendary item (overwrites the old one). */
export function socketRune(it, k, lv) {
  const p = G.player, key = runeKey(k, lv);
  if (!canSocket(it) || !(p.runes[key] > 0) || p.gold < socketCost(lv)) return false;
  p.gold -= socketCost(lv);
  p.runes[key]--;
  it.rune = { k, lv };
  recalc(p);
  return true;
}

/** Convenience: sell every common (white) item in the bag. Returns gold earned. */
/** Sell every bag item the predicate picks; locked items always stay. Returns the gold earned. */
export function sellWhere(pred) {
  const p = G.player;
  let gold = 0;
  p.bag = p.bag.filter((it) => { if (it.lock || !pred(it)) return true; gold += sellValue(it); return false; });
  p.gold += gold;
  return gold;
}

/** Salvage every bag item the predicate picks; locked items always stay. Returns the totals or null. */
export function salvageWhere(pred) {
  const ids = G.player.bag.filter((it) => !it.lock && pred(it)).map((it) => it.id);
  const sum = { n: 0, dust: 0, ore: 0 };
  for (const id of ids) { const y = salvage(id); if (y) { sum.n++; sum.dust += y.dust; sum.ore += y.ore; } }
  return sum.n ? sum : null;
}

/** Rune tier that monsters of a given level drop. */
export const runeTierFor = (L) => (L >= 9 ? 3 : L >= 5 ? 2 : 1);
export const rarityLabel = (it) => RARITY[it.rarity].name;
