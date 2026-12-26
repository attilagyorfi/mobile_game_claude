// Bag (30 slots) and equipment operations + item comparison for the UI.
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
  if (i >= 0 && !p.bag[i].lock) p.bag.splice(i, 1);
}

/** Locked items cannot be discarded, sold or salvaged (v14). */
export function toggleLock(where, key) {
  const it = findItem(where, key);
  if (it) { if (it.lock) delete it.lock; else it.lock = true; }
  return it;
}

/** Order the bag by slot, strongest first inside a slot. */
export function sortBag() {
  const order = Object.keys(G.player.equip);
  G.player.bag.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot) || itemScore(b) - itemScore(a));
}

/** Flat totals of an item (upgraded affixes + rune) keyed like stats bonuses. */
export function itemTotals(it) {
  const out = {};
  if (!it) return out;
  for (const a of it.affixes) out[a.k] = (out[a.k] || 0) + affixValue(it, a);
  if (it.rune) {
    const r = {};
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

// how much one point of each bonus is worth when two items are weighed against each other
const WEIGHT = { str: 4, int: 4, vit: 4, dex: 4, hp: 0.25, mana: 0.3, flame: 1, lightning: 1, frost: 1, hellfire: 1, crit: 3, speed: 2, hpRegen: 4, manaRegen: 4, bane: 1.2 };

/** A single "power" number for an item: weighted bonuses, plus a premium for a special property. */
export function itemScore(it) {
  if (!it) return 0;
  const t = itemTotals(it);
  let s = 0;
  for (const k in t) s += t[k] * (WEIGHT[k] || 1);
  if (it.leg || it.uq || it.set) s *= 1.25;
  return Math.round(s);
}

/** 1: stronger than the worn item of the same slot, -1: weaker, 0: about the same. */
export function itemVerdict(it) {
  const cur = G.player.equip[it.slot];
  if (!cur) return 1;
  const a = itemScore(it), b = itemScore(cur);
  return a > b * 1.03 ? 1 : a < b * 0.97 ? -1 : 0;
}
