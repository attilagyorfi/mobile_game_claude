// Derived character statistics: base attributes + equipment bonuses.
import { clamp } from '../engine/utils.js';
import { petAura } from '../pet/pet.js';
import { affixValue } from '../loot/items.js';
import { runeBonus } from '../crafting/crafting.js';
import { guildBonus } from '../guild/guilds.js';
import { compAura } from '../guild/companion.js';

export const STAT_KEYS = ['str', 'int', 'vit', 'dex'];
export const STAT_INFO = {
  str: { name: 'Erő', desc: 'Sebzéscsökkentés, lökőerő és kevés Max HP.' },
  int: { name: 'Intelligencia', desc: 'Varázssebzés, Max Mana és mana-regeneráció.' },
  vit: { name: 'Életerő', desc: 'Sok Max HP és életerő-regeneráció.' },
  dex: { name: 'Ügyesség', desc: 'Sebesség, kritikus esély, rövidebb töltési idők.' },
};

export { xpForLevel } from '../engine/balance.js';

/** Recalculate p.d (derived stats) and p.total (attributes incl. items). */
export function recalc(p) {
  const bonus = { str: 0, int: 0, vit: 0, dex: 0, hp: 0, mana: 0, flame: 0, lightning: 0, frost: 0, hellfire: 0, crit: 0, speed: 0, hpRegen: 0, manaRegen: 0, bane: 0 };
  for (const slot in p.equip) {
    const it = p.equip[slot];
    if (!it) continue;
    for (const a of it.affixes) if (a.k in bonus) bonus[a.k] += affixValue(it, a);
    if (it.rune) runeBonus(it.rune, bonus);
  }
  const t = {
    str: p.base.str + bonus.str,
    int: p.base.int + bonus.int,
    vit: p.base.vit + bonus.vit,
    dex: p.base.dex + bonus.dex,
  };
  const aura = petAura(); // passive bonus of the companion bought from Míra
  const ca = compAura(); // aura of the guild companion
  const gb = guildBonus(); // starting bonus and passive of the guild
  const tl = (id) => (p.talents && p.talents[id]) || 0; // talents of the skill tree
  p.total = t;
  p.bonus = bonus;
  p.d = {
    maxHp: Math.round((80 + t.vit * 12 + t.str * 3 + p.level * 8 + bonus.hp + gb.hp) * (1 + 0.06 * tl('o2'))),
    hpRegen: 0.6 + t.vit * 0.12 + bonus.hpRegen + gb.hpRegen + ca.hpRegen,
    maxMana: Math.round((50 + t.int * 8 + p.level * 4 + bonus.mana + gb.mana) * (1 + 0.08 * tl('o3'))),
    manaRegen: (3 + t.int * 0.35 + bonus.manaRegen + aura.manaRegen + ca.manaRegen) * gb.manaRegenMult * (1 + 0.08 * tl('o3')),
    spellMult: (1 + t.int * 0.04) * (1 + gb.spell),
    dr: clamp(t.str * 0.012 + aura.dr + ca.dr + gb.dr + 0.03 * tl('o1'), 0, 0.6),
    knockMult: 1 + t.str * 0.05,
    speed: (185 + Math.min(t.dex, 60) * 2.2) * (1 + bonus.speed / 100) * gb.speedMult,
    crit: clamp(0.05 + t.dex * 0.008 + bonus.crit / 100 + gb.crit + ca.crit, 0, 0.6),
    cdr: clamp(t.dex * 0.01, 0, 0.4),
    spellBonus: { flame: bonus.flame + aura.fire + ca.fire, lightning: bonus.lightning, frost: bonus.frost, hellfire: bonus.hellfire + aura.fire + ca.fire },
    dashCd: gb.dashCd * (1 - 0.08 * tl('v2')),
    bane: bonus.bane / 100, // extra damage against elites, champions and bosses (void rune)
  };
  if (p.hp > p.d.maxHp) p.hp = p.d.maxHp;
  if (p.mana > p.d.maxMana) p.mana = p.d.maxMana;
}
