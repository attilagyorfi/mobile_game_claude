// Item sets ("Készlet"): five named pieces each. Wearing 2, 3 or all 5 pieces
// of the same set switches on its bonuses (see stats.js for where they land).
import { G } from '../engine/state.js';

// fx keys: spell (× spell damage), crit (+chance), critDmg (+crit multiplier), hpPct, dr, hpRegenPct (of max HP / s),
// speedPct, cdr, manaRegenPct. `lean`: the affix a piece always carries.
export const SETS = {
  ash: {
    name: 'A Hamvak Zarándoka', color: '#ff9a5a', lean: ['flame', 'hellfire', 'int', 'crit'],
    pieces: { helm: 'A Zarándok Csuklyája', armor: 'A Zarándok Daróca', gloves: 'Hamuszín Kesztyű', belt: 'Vezeklőöv', boots: 'A Zarándok Saruja' },
    bonuses: [
      { n: 2, text: '+12% varázssebzés', fx: { spell: 0.12 } },
      { n: 3, text: '+8% kritikus esély', fx: { crit: 0.08 } },
      { n: 5, text: 'A kritikus találatok sebzése 180% helyett 230%', fx: { critDmg: 0.5 } },
    ],
  },
  ward: {
    name: 'Az Őrző Hagyatéka', color: '#8fd08a', lean: ['hp', 'vit', 'str', 'hpRegen'],
    pieces: { helm: 'Az Őrző Sisakpántja', armor: 'Az Őrző Vértje', cloak: 'Az Őrző Palástja', belt: 'Bástyaöv', ring: 'Az Őrző Pecsétje' },
    bonuses: [
      { n: 2, text: '+15% Max HP', fx: { hpPct: 0.15 } },
      { n: 3, text: '+8% sebzéscsökkentés', fx: { dr: 0.08 } },
      { n: 5, text: 'Másodpercenként a Max HP 1,5%-a visszatöltődik', fx: { hpRegenPct: 0.015 } },
    ],
  },
  storm: {
    name: 'A Viharjáró', color: '#8fb8ff', lean: ['lightning', 'frost', 'dex', 'speed'],
    pieces: { wand: 'Viharjáró Bot', orb: 'A Vihar Szeme', amulet: 'Mennykő Medál', gloves: 'Szikrafogó Kesztyű', boots: 'Széltaposó Csizma' },
    bonuses: [
      { n: 2, text: '+8% mozgási sebesség', fx: { speedPct: 0.08 } },
      { n: 3, text: '12%-kal rövidebb töltési idők', fx: { cdr: 0.12 } },
      { n: 5, text: '+20% varázssebzés és +30% mana-regeneráció', fx: { spell: 0.2, manaRegenPct: 0.3 } },
    ],
  },
};
export const SET_IDS = Object.keys(SETS);

/** Worn pieces per set id. */
export function setCounts(p = G.player) {
  const n = {};
  if (p) for (const slot in p.equip) { const it = p.equip[slot]; if (it && it.set && SETS[it.set]) n[it.set] = (n[it.set] || 0) + 1; }
  return n;
}

/** Sum of every set bonus that is active on the hero. */
export function setFx(p = G.player) {
  const fx = { spell: 0, crit: 0, critDmg: 0, hpPct: 0, dr: 0, hpRegenPct: 0, speedPct: 0, cdr: 0, manaRegenPct: 0 };
  const n = setCounts(p);
  for (const id in n) for (const b of SETS[id].bonuses) if (n[id] >= b.n) for (const k in b.fx) fx[k] += b.fx[k];
  return fx;
}
