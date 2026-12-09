// Screen-space layout of the touch HUD. Shared by input hit-testing and HUD drawing.
// Left half: joystick area (+ quest tracker under the DOM top bar).
// Right side: action buttons, potions, minimap in the top-right corner.
import { G } from '../engine/state.js';
import { spellUnlocked } from '../spells/spells.js';

export function getLayout() {
  const { w, h, ui: s } = G.view;
  const ax = w - 150 * s;
  const ay = h - 86 * s;
  const buttons = [
    { id: 'attack', x: ax, y: ay, r: 42 * s },
    { id: 'lightning', x: ax - 90 * s, y: ay + 8 * s, r: 27 * s },
    { id: 'frost', x: ax - 54 * s, y: ay - 76 * s, r: 27 * s },
    { id: 'hellfire', x: ax + 28 * s, y: ay - 94 * s, r: 27 * s },
    { id: 'dash', x: w - 46 * s, y: h - 138 * s, r: 26 * s },
    { id: 'potion', x: w - 46 * s, y: h - 198 * s, r: 23 * s },
    { id: 'manapotion', x: w - 46 * s, y: h - 250 * s, r: 21 * s },
  ];
  // the two story spells only take a slot once the hero may learn them
  if (G.player && (G.player.skills.vortex > 0 || spellUnlocked('vortex'))) buttons.push({ id: 'vortex', x: ax - 128 * s, y: ay - 58 * s, r: 25 * s });
  if (G.player && (G.player.skills.ascend > 0 || spellUnlocked('ascend'))) buttons.push({ id: 'ascend', x: ax - 36 * s, y: ay - 148 * s, r: 27 * s });
  // the companion's active ability, once it has been learned
  const pet = G.pet.active && G.pet.owned[G.pet.active];
  if (pet && pet.act > 0 && G.petEnt) buttons.push({ id: 'pet', x: ax - 176 * s, y: ay + 14 * s, r: 22 * s });
  const mm = 84 * s;
  return {
    hpOrb: { x: 48 * s, y: h - 54 * s, r: 36 * s },
    manaOrb: { x: w - 48 * s, y: h - 54 * s, r: 36 * s },
    buttons,
    minimap: { x: w - 8 * s - mm, y: 8 * s, w: mm, h: mm },
    tracker: { x: 8, y: 54, w: 206 * s, h: 22 * s }, // header row (tap toggles the list)
    interact: { x: w / 2 - 80 * s, y: h - 76 * s, w: 160 * s, h: 40 * s },
    petIcon: { x: 46 * s, y: h - 118 * s, r: 16 * s },
  };
}

export const inRect = (r, x, y, pad = 0) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
