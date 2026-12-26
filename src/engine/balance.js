// Difficulty engine: the experience curve and the way monsters keep pace
// with the hero. Every number that decides how hard the world pushes back
// lives here, so the balance can be tuned in one place.
import { G } from './state.js';

/** Experience needed to leave `level`. */
export const xpForLevel = (level) => Math.floor(80 * Math.pow(level, 1.65));

const heroLevel = () => (G.player ? G.player.level : 1);

/** Highest hand-placed level of an area (packs, champions and its guardian). */
export function areaMaxLevel(a) {
  let m = 1;
  for (const pk of a.packs || []) m = Math.max(m, pk.L);
  for (const c of a.minis || []) m = Math.max(m, c.L);
  if (a.bossSpec) m = Math.max(m, a.bossSpec.L);
  return m;
}

/**
 * Level a monster actually spawns with. A pack never drops below the level it
 * was placed with, but once the hero outgrows a region its monsters follow:
 * the hardest packs match the hero, the easier ones trail half as far behind
 * as they originally did.
 */
export function scaledLevel(baseL, a) {
  const gap = Math.round((Math.max(a.maxL || baseL, baseL) - baseL) * 0.5);
  return Math.max(baseL, heroLevel() - gap);
}

/** Guardians, champions and chapter bosses are never weaker than the hero. */
export const bossLevel = (baseL) => Math.max(baseL, heroLevel());

/** Health and damage multipliers on top of the linear per-level growth. */
// v13: measured against a hero wearing ordinary gear in most slots. Equipment multiplies the hero's
// damage and toughness quickly over the first twenty levels, so monsters ramp up with it and then
// settle on the slow exponential (an average pack monster lasts about two seconds at every level).
const ramp = (L) => Math.min(1, (L - 1) / 20);
export const hpScale = (L) => 1.45 * Math.pow(1.027, L - 1) * (1 + 3 * ramp(L));
export const dmgScale = (L) => 1.3 * Math.pow(1.02, L - 1) * (1 + 0.6 * ramp(L));

/** Monsters far below the hero are worth less experience. */
export function xpFactor(L) {
  const d = heroLevel() - L;
  return d <= 3 ? 1 : Math.max(0.2, 1 - (d - 3) * 0.2);
}

// champions (mini-bosses): between an elite and a guardian
export const MINI = { hp: 6, dmg: 1.35, xp: 9, size: 1.45, mass: 4 };
