// Screen-space layout of the touch HUD. Shared by input hit-testing and HUD drawing.
// Left half: joystick area (+ quest tracker under the DOM top bar).
// Bottom row: orbs with the spell bar between them; a second row holds dash,
// potions and the companions. The minimap sits alone in the top-right corner.
import { G } from '../engine/state.js';
import { spellUnlocked } from '../spells/spells.js';

export const MINIMAP_SIZE = 92; // CSS pixels, fixed on every screen

export function getLayout() {
  const { w, h, ui: s } = G.view;
  // bottom row: HP orb - spell bar - attack - mana orb, all on one line
  const rowY = h - 52 * s;
  const ax = w - 130 * s;
  const buttons = [{ id: 'attack', x: ax, y: h - 56 * s, r: 38 * s }];
  const bar = ['lightning', 'frost', 'hellfire'];
  // the two story spells only take a slot once the hero may learn them
  if (G.player && (G.player.skills.vortex > 0 || spellUnlocked('vortex'))) bar.push('vortex');
  if (G.player && (G.player.skills.ascend > 0 || spellUnlocked('ascend'))) bar.push('ascend');
  bar.forEach((id, i) => buttons.push({ id, x: w - (202 + i * 54) * s, y: rowY, r: 22 * s }));
  // second row above it, right to left: dash, potions, then the companions' abilities
  const row2 = h - 124 * s;
  buttons.push({ id: 'dash', x: w - 44 * s, y: h - 128 * s, r: 25 * s });
  buttons.push({ id: 'potion', x: w - 98 * s, y: row2, r: 21 * s });
  buttons.push({ id: 'manapotion', x: w - 146 * s, y: row2, r: 21 * s });
  let cx = w - 194 * s;
  if (G.compEnt) { buttons.push({ id: 'comp', x: cx, y: row2, r: 20 * s }); cx -= 46 * s; }
  // the bought companion's active ability, once it has been learned
  const pet = G.pet.active && G.pet.owned[G.pet.active];
  if (pet && pet.act > 0 && G.petEnt) buttons.push({ id: 'pet', x: cx, y: row2, r: 20 * s });
  // the scroll of homecoming sits alone above the dash, away from the combat buttons
  if (G.player && G.player.scrolls > 0) buttons.push({ id: 'scroll', x: w - 40 * s, y: h - 188 * s, r: 18 * s });
  const mm = MINIMAP_SIZE;
  return {
    hpOrb: { x: 48 * s, y: h - 54 * s, r: 36 * s },
    manaOrb: { x: w - 48 * s, y: h - 54 * s, r: 36 * s },
    buttons,
    minimap: { x: w - 8 - mm, y: 8, w: mm, h: mm },
    tracker: { x: 8, y: 54, w: 206 * s, h: 22 * s }, // header row (tap toggles the list)
    interact: { x: w / 2 - 80 * s, y: h - 184 * s, w: 160 * s, h: 40 * s },
    toastY: Math.max(58, 52 * s), // top centre, under the top bar: clear of the hero and of every button
    // status discs of the two companions, stacked above the HP orb
    compIcon: { x: 22 * s, y: h - 112 * s, r: 12 * s },
    petIcon: { x: 22 * s, y: h - 142 * s, r: 12 * s },
  };
}

export const inRect = (r, x, y, pad = 0) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
