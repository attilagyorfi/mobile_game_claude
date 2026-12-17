// Unique items ("Egyedi"): rare named relics with a fixed set of affixes and
// one passive property that is active while the item is worn.
import { G } from '../engine/state.js';

// affixes: keys rolled on the item ('spell' = a random spell damage bonus)
export const UNIQUES = {
  thorns: { slot: 'cloak', name: 'Tövisköpeny', affixes: ['hp', 'vit', 'str'], desc: 'A rád mért közelharci csapások erejének 35%-a visszaüt a támadóra.' },
  phoenix: { slot: 'cloak', name: 'Főnixtoll Köpeny', affixes: ['hp', 'hpRegen', 'vit'], desc: 'A halálos csapás nem öl meg: 40% életerővel talpon maradsz. Három percenként egyszer.' },
  leech: { slot: 'ring', name: 'A Vérszomj Pecsétgyűrűje', affixes: ['crit', 'hp', 'dex'], desc: 'Varázslataid sebzésének 2%-a életerőként tér vissza hozzád.' },
  alchemist: { slot: 'ring', name: 'Az Alkimista Gyűrűje', affixes: ['vit', 'hpRegen', 'manaRegen'], desc: 'Az italaid másfélszer annyit töltenek vissza.' },
  merchant: { slot: 'amulet', name: 'A Kalmárherceg Medálja', affixes: ['mana', 'int', 'speed'], desc: 'Minden felvett érme 60%-kal többet ér.' },
  scholar: { slot: 'amulet', name: 'A Tanítvány Csillaga', affixes: ['int', 'manaRegen', 'mana'], desc: '15%-kal több tapasztalatot szerzel.' },
  headsman: { slot: 'wand', name: 'A Hóhér Pálcája', affixes: ['spell', 'crit', 'int'], desc: '+40% sebzés azokra az ellenfelekre, akiknek az életereje 30% alá esett.' },
  gale: { slot: 'wand', name: 'Szélhívó Pálca', affixes: ['spell', 'speed', 'dex'], desc: 'A kitérésed 35%-kal hamarabb újratölt.' },
};
export const UNIQUE_IDS = Object.keys(UNIQUES);

/** True while the unique item with this property is equipped. */
export function hasUnique(id) {
  const p = G.player;
  if (!p) return false;
  for (const slot in p.equip) { const it = p.equip[slot]; if (it && it.uq === id) return true; }
  return false;
}
