// Legendary items: each one carries a unique effect that really changes how
// a spell (or the companion) behaves. Effects are active while equipped.
import { G } from '../engine/state.js';
import { guild } from '../guild/guilds.js';

const sp = (id) => guild().spells[id].name; // the slot's name in the hero's guild

export const LEGENDARIES = {
  twin: { slot: 'wand', name: 'Ikercsóva Pálcája', get desc() { return `${sp('flame')}: kettős, szélesebb sugárban tör elő.`; } },
  storm: { slot: 'amulet', name: 'Viharhozó Amulett', get desc() { return `${sp('lightning')}: +2 célpontra ugrik át, és minden ugrás 4% manát tölt vissza.`; } },
  winter: { slot: 'ring', name: 'Örök Tél Gyűrűje', get desc() { return `${sp('frost')}: 1,5 másodpercre kővé dermeszt mindenkit, aki nem főellenség.`; } },
  four: { slot: 'cloak', name: 'A Négy Kéz Köpenye', desc: 'A kombóid +45% sebzést okoznak.' },
  pact: { slot: 'ring', name: 'Bestia Vérszerződése', desc: 'A társaid sebzése +25%, és sebzésük 10%-a gyógyít téged.' },
  crown: { slot: 'amulet', name: 'Pokoltűz Koronája', get desc() { return `${sp('hellfire')}: a becsapódások helyén 3 másodpercig ég a föld.`; } },
};
export const LEGENDARY_IDS = Object.keys(LEGENDARIES);

/** True while a legendary with this effect is equipped. */
export function hasLeg(id) {
  const p = G.player;
  if (!p) return false;
  for (const slot in p.equip) { const it = p.equip[slot]; if (it && it.leg === id) return true; }
  return false;
}
