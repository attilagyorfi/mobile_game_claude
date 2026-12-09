// Bag (20 slots) and equipment operations + item comparison for the UI.
import { G } from '../engine/state.js';
import { BAG_MAX, affixValue } from '../loot/items.js';
import { recalc } from '../player/stats.js';
import { runeBonus } from '../crafting/crafting.js';

export const bagFull = () => G.player.bag.length >= BAG_MAX;

export function findItem(where, key) {
  const p = G.player;
  return where === 'equip' ? p.equip[key] : p.bag.find((b) => b.id === key);
}

export function equipFromBag(id) {
  const p = G.player, i = p.bag.findIndex((it) => it.id === id);
  if (i < 0) return null;
  const it = p.bag[i], old = p.equip[it.slot];
  p.equip[it.slot] = it;
  if (old) p.bag[i] = old; else p.bag.splice(i, 1);
  recalc(p);
  return it;
}

export function unequip(slot) {
  const p = G.player, it = p.equip[slot];
  if (!it || bagFull()) return null;
  p.bag.push(it); p.equip[slot] = null;
  recalc(p);
  return it;
}

export function discard(id) {
  const p = G.player, i = p.bag.findIndex((it) => it.id === id);
  if (i >= 0) p.bag.splice(i, 1);
}

/** Flat totals of an item (upgraded affixes + rune) keyed like stats bonuses. */
export function itemTotals(it) {
  const out = {};
  if (!it) return out;
  for (const a of it.affixes) out[a.k] = (out[a.k] || 0) + affixValue(it, a);
  if (it.rune) {
    const r = { flame: 0, hellfire: 0, crit: 0, hp: 0, manaRegen: 0 };
    runeBonus(it.rune, r);
    for (const k in r) if (r[k]) out[k] = (out[k] || 0) + r[k];
  }
  return out;
}

/** Differences when swapping `cur` for `next`: [{ k, d }] with d = next - cur. */
export function compareItems(next, cur) {
  const a = itemTotals(next), b = itemTotals(cur), out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = (a[k] || 0) - (b[k] || 0);
    if (d) out.push({ k, d });
  }
  return out;
}
