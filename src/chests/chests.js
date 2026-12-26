// Loot chests: three tiers, opened with the contextual interaction button.
// Opened chests are remembered in the save file.
import { G, toast, addText } from '../engine/state.js';
import { randInt } from '../engine/utils.js';
import { burst, drawGlow } from '../engine/particles.js';
import { spawnDrop, dropItem, randomRune, setRoll } from '../loot/drops.js';
import { UNIQUE_IDS } from '../loot/uniques.js';
import { generateItem } from '../loot/items.js';
import { questEvent } from '../quests/quests.js';
import { saveGame } from '../save/save.js';
import { sfx } from '../audio/audio.js';

export const CHEST_TYPES = {
  wood: { name: 'Közönséges faláda', body: '#5a3d22', lid: '#6d4a2a', band: '#2c1d10' },
  iron: { name: 'Vaspántos kincsesláda', body: '#4a321e', lid: '#5a3e26', band: '#8a8d92' },
  rune: { name: 'Rúnázott ritka láda', body: '#2a2440', lid: '#3a3158', band: '#7fd8ff' },
};

/** `solved`: the lock puzzle of a runed chest was solved, its hidden compartment opens too. */
export function openChest(c, solved = false) {
  if (G.chestsOpened[c.id]) return;
  G.chestsOpened[c.id] = true;
  c.openAt = G.time;
  const L = c.level || 1;
  const gold = (n, lo, hi) => { for (let i = 0; i < n; i++) spawnDrop('gold', c.x, c.y, randInt(lo, hi) + L * 3); };
  if (c.type === 'wood') {
    gold(3, 10, 22);
    if (Math.random() < 0.6) spawnDrop('potion', c.x, c.y);
    if (Math.random() < 0.5) spawnDrop('item', c.x, c.y, generateItem(L, Math.random() < 0.4 ? 'magic' : 'common'));
  } else if (c.type === 'iron') {
    gold(5, 14, 30);
    spawnDrop('potion', c.x, c.y);
    spawnDrop('manapotion', c.x, c.y);
    spawnDrop('item', c.x, c.y, generateItem(L, Math.random() < 0.3 ? 'rare' : 'magic'));
    if (Math.random() < 0.25) spawnDrop('rune', c.x, c.y, randomRune(L));
  } else {
    gold(8, 20, 40);
    spawnDrop('potion', c.x, c.y); spawnDrop('potion', c.x, c.y); spawnDrop('manapotion', c.x, c.y);
    dropItem(c.x, c.y, generateItem(L + 1, Math.random() < 0.3 ? 'legendary' : 'rare'));
    spawnDrop('rune', c.x, c.y, randomRune(L));
    spawnDrop('item', c.x, c.y, generateItem(L, 'magic'));
    if (solved) {
      gold(5, 24, 46);
      spawnDrop('scroll', c.x, c.y);
      spawnDrop('rune', c.x, c.y, randomRune(L, 0.4));
      const uq = Math.random() < 0.22;
      dropItem(c.x, c.y, uq ? generateItem(L + 1, 'unique', UNIQUE_IDS[randInt(0, UNIQUE_IDS.length - 1)]) : generateItem(L + 1, Math.random() < 0.35 ? 'legendary' : 'rare'));
      if (setRoll(0.15)) dropItem(c.x, c.y, generateItem(L + 1, 'set'));
      addText(c.x, c.y - 64, 'Rejtett rekesz!', '#7fd8ff', 15, true);
    }
  }
  if (c.special === 'hammer') {
    G.flags.hammer = true;
    addText(c.x, c.y - 50, 'Kovácskalapács', '#ffd84a', 15, true);
    toast('Megtaláltad Alamahn elveszett kovácskalapácsát!', 3);
  }
  if (c.special === 'starsteel') {
    G.flags.starsteel = true;
    addText(c.x, c.y - 50, 'Csillagvas', '#ffd84a', 15, true);
    toast('Megtaláltad a Fekete Citadella csillagvastömbjét!', 3);
  }
  if (c.special === 'starice') {
    G.flags.starice = true;
    addText(c.x, c.y - 50, 'Csillagjég', '#8fd8ff', 15, true);
    toast('Megtaláltad a kráter csillagjegét!', 3);
  }
  if (c.special === 'plans') {
    G.flags.plans = true;
    addText(c.x, c.y - 50, 'A Bástya tervei', '#ffd84a', 15, true);
    toast('Megtaláltad a rend fegyverkovácsainak terveit!', 3);
  }
  burst('gold', c.x, c.y - 16, c.type === 'rune' ? 30 : 16, 200, 0.8, 6, 0, 2, 200);
  burst('dust', c.x, c.y - 8, 8, 60, 0.6, 10, 12, 2);
  sfx('chest');
  questEvent('chest', c);
  saveGame();
}

export function drawChest(ctx, c, time) {
  const T = CHEST_TYPES[c.type];
  const opened = !!G.chestsOpened[c.id];
  // lid animation: 0 closed .. 1 fully open
  const k = !opened ? 0 : c.openAt === undefined ? 1 : Math.min(1, (time - c.openAt) / 0.45);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.save(); ctx.scale(1, 0.4); drawGlow(ctx, 'shadow', 0, 0, 30, 0.95); ctx.restore();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0c0807'; ctx.lineWidth = 1.6;
  // open lid stands up behind the box
  if (k > 0) {
    const lh = 8 + k * 16;
    ctx.fillStyle = T.lid;
    ctx.beginPath(); ctx.moveTo(-19, -20); ctx.lineTo(-17, -20 - lh); ctx.lineTo(17, -20 - lh); ctx.lineTo(19, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#070505'; ctx.fillRect(-17, -23, 34, 5);
    if (k < 1 || time - (c.openAt || -9) < 1.5) { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, 'gold', 0, -22, 26, 0.8 * (1 - Math.min(1, (time - (c.openAt || 0)) / 1.5))); ctx.globalCompositeOperation = 'source-over'; }
  }
  // body
  ctx.fillStyle = T.body;
  ctx.fillRect(-19, -20, 38, 20); ctx.strokeRect(-19, -20, 38, 20);
  ctx.fillStyle = T.band;
  ctx.fillRect(-13, -20, 4, 20); ctx.fillRect(9, -20, 4, 20);
  if (k === 0) {
    // closed, rounded lid
    ctx.fillStyle = T.lid;
    ctx.beginPath(); ctx.moveTo(-20, -20); ctx.quadraticCurveTo(-20, -34, 0, -34); ctx.quadraticCurveTo(20, -34, 20, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = T.band;
    ctx.fillRect(-13, -32, 4, 12); ctx.fillRect(9, -32, 4, 12);
    ctx.fillStyle = c.type === 'rune' ? '#7fd8ff' : '#d9b54a';
    ctx.fillRect(-3, -23, 6, 7);
    if (c.type === 'rune') {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'frost', 0, -20, 30 + Math.sin(time * 3) * 4, 0.6);
      ctx.globalCompositeOperation = 'source-over';
    } else if (c.type === 'iron') {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'gold', 0, -20, 22, 0.25 + Math.sin(time * 3) * 0.1);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
}

export const chestHint = (c) => CHEST_TYPES[c.type].name;
