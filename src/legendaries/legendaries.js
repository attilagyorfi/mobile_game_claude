// Legendary items: each one carries a unique effect that really changes how
// a spell (or the companion) behaves. Effects are active while equipped.
import { G } from '../engine/state.js';

export const LEGENDARIES = {
  twin: { slot: 'wand', name: 'Ikercsóva Pálcája', desc: 'A Tűzcsóva kettős, szélesebb sugárban lő ki.' },
  storm: { slot: 'amulet', name: 'Viharhozó Amulett', desc: 'A Villámlánc +2 célpontra ugrik, és minden ugrás 4% manát tölt vissza.' },
  winter: { slot: 'ring', name: 'Örök Tél Gyűrűje', desc: 'A Fagyhullám 1,5 másodpercre kővé dermeszti a nem-boss ellenfeleket.' },
  four: { slot: 'cloak', name: 'A Négy Kéz Köpenye', desc: 'Az elemi kombók +45% sebzést okoznak.' },
  pact: { slot: 'ring', name: 'Bestia Vérszerződése', desc: 'A varázsállat sebzése +25%, és sebzésének 10%-a gyógyítja a hőst.' },
  crown: { slot: 'amulet', name: 'Pokoltűz Koronája', desc: 'A Négykezű Pokoltűz 3 másodpercig lángoló talajt hagy maga után.' },
};
export const LEGENDARY_IDS = Object.keys(LEGENDARIES);

/** True while a legendary with this effect is equipped. */
export function hasLeg(id) {
  const p = G.player;
  if (!p) return false;
  for (const slot in p.equip) { const it = p.equip[slot]; if (it && it.leg === id) return true; }
  return false;
}
