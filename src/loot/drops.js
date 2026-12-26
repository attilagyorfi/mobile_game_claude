// Ground loot: health/mana orbs, gold, potions and relic items.
import { G, addText, toast } from '../engine/state.js';
import { TAU, rand, randInt } from '../engine/utils.js';
import { burst, drawGlow } from '../engine/particles.js';
import { generateItem, rollRarity, RARITY, RARITY_ORDER, BAG_MAX, itemName } from './items.js';
import { sfx } from '../audio/audio.js';
import { qState, questEvent } from '../quests/quests.js';
import { RUNES, COMMON_RUNE_IDS, RARE_RUNE_IDS, addRune, runeName, runeTierFor } from '../crafting/crafting.js';
import { hasUnique } from './uniques.js';
import { itemVerdict } from '../inventory/inventory.js';

export const MAX_SCROLLS = 5;
/** A rune stone for monster level L; `rare` is the chance of an ősrúna instead of a common one. */
const randomRune = (L, rare = 0.06) => {
  const pool = Math.random() < rare ? RARE_RUNE_IDS : COMMON_RUNE_IDS;
  return { k: pool[Math.floor(Math.random() * pool.length)], lv: runeTierFor(L) };
};
/** Legendary drops announce themselves with a chime. */
function dropItem(x, y, it) {
  spawnDrop('item', x, y, it);
  if (it.rarity === 'legendary') { sfx('legend'); toast('Legendás tárgy esett!', 2.4); if (G.hooks.haptic) G.hooks.haptic('legend'); }
  else if (it.rarity === 'unique') { sfx('legend'); toast('Egyedi tárgy esett!', 2.4); if (G.hooks.haptic) G.hooks.haptic('legend'); }
  else if (it.rarity === 'set') { sfx('legend'); toast('Készlettárgy esett!', 2.4); if (G.hooks.haptic) G.hooks.haptic('legend'); }
}
/** Set pieces are endgame loot: the odds grow with the Torment level. */
const setRoll = (base) => Math.random() < base * (1 + 0.5 * (G.flags.torment || 0));
export { setRoll };
export { dropItem, randomRune };

export function spawnDrop(kind, x, y, data) {
  G.drops.push({ kind, x, y, vx: rand(-90, 90), vy: rand(-90, 90), z: 0, vz: rand(150, 230), t: 0, data });
}

/** Called when an enemy dies. */
export function rollDrops(e) {
  const L = e.L;
  // quest drop: creature essence from stronger monsters (Míra's side quest)
  if (L >= 4 && qState('p1') === 'active' && Math.random() < (e.elite || e.boss ? 1 : 0.3)) spawnDrop('essence', e.x, e.y);
  if (e.mini) {
    // champions: a sure rare, good odds for something special
    const r = Math.random();
    dropItem(e.x, e.y, generateItem(L + 1, r < 0.14 ? 'unique' : r < 0.22 ? 'legendary' : 'rare'));
    spawnDrop('item', e.x, e.y, generateItem(L, 'magic'));
    if (setRoll(0.1)) dropItem(e.x, e.y, generateItem(L + 1, 'set'));
    if (Math.random() < 0.6) spawnDrop('rune', e.x, e.y, randomRune(L, 0.4));
    if (Math.random() < 0.5) spawnDrop('scroll', e.x, e.y);
    for (let i = 0; i < 5; i++) spawnDrop('gold', e.x, e.y, randInt(10, 20) + L * 3);
    spawnDrop('potion', e.x, e.y);
    spawnDrop(Math.random() < 0.5 ? 'hp' : 'mana', e.x, e.y);
    return;
  }
  if (e.boss) {
    dropItem(e.x, e.y, generateItem(L + 1, Math.random() < (e.legend ? 1 : e.type === 'malakor' ? 0.6 : 0.2) ? 'legendary' : 'rare')); // guaranteed Rare or better
    if (Math.random() < 0.5) spawnDrop('rune', e.x, e.y, randomRune(L, 0.25));
    if (Math.random() < 0.12) dropItem(e.x, e.y, generateItem(L + 1, 'unique'));
    if (setRoll(e.endless ? 0.2 : 0.12)) dropItem(e.x, e.y, generateItem(L + 1, 'set'));
    spawnDrop('scroll', e.x, e.y);
    if (e.type === 'malakor') { spawnDrop('item', e.x, e.y, generateItem(L + 2, 'rare')); for (let i = 0; i < 8; i++) spawnDrop('gold', e.x, e.y, randInt(25, 45)); }
    spawnDrop('manapotion', e.x, e.y);
    spawnDrop('item', e.x, e.y, generateItem(L + 1, 'magic'));
    for (let i = 0; i < 6; i++) spawnDrop('gold', e.x, e.y, randInt(12, 24) + L * 3);
    spawnDrop('potion', e.x, e.y);
    spawnDrop('potion', e.x, e.y);
    spawnDrop('hp', e.x, e.y);
    spawnDrop('mana', e.x, e.y);
    return;
  }
  if (e.elite) {
    for (let i = 0; i < 3; i++) spawnDrop('gold', e.x, e.y, randInt(8, 16) + L * 2);
    { const r = Math.random(); dropItem(e.x, e.y, generateItem(L, r < 0.03 ? 'unique' : r < 0.1 ? 'legendary' : r < 0.42 ? 'rare' : 'magic')); }
    if (setRoll(0.025)) dropItem(e.x, e.y, generateItem(L, 'set'));
    if (Math.random() < 0.12) spawnDrop('scroll', e.x, e.y);
    if (Math.random() < 0.15) spawnDrop('rune', e.x, e.y, randomRune(L));
    if (Math.random() < 0.5) spawnDrop(Math.random() < 0.5 ? 'potion' : 'manapotion', e.x, e.y);
    return;
  }
  const r = Math.random();
  if (r < 0.13) spawnDrop('hp', e.x, e.y);
  else if (r < 0.26) spawnDrop('mana', e.x, e.y);
  const tor = G.flags.torment || 0; // Torment: more gold and better odds for rare loot
  if (Math.random() < 0.45) spawnDrop('gold', e.x, e.y, Math.round(randInt(3, 8) * (1 + 0.2 * L) * (1 + 0.5 * tor)));
  if (Math.random() < 0.045) spawnDrop('potion', e.x, e.y);
  else if (Math.random() < 0.03) spawnDrop('manapotion', e.x, e.y);
  if (Math.random() < 0.012) spawnDrop('rune', e.x, e.y, randomRune(L));
  if (Math.random() < 0.012) spawnDrop('scroll', e.x, e.y);
  if (Math.random() < 0.0015) dropItem(e.x, e.y, generateItem(L, 'unique'));
  if (Math.random() < 0.1 * (1 + 0.25 * tor)) spawnDrop('item', e.x, e.y, generateItem(L, rollRarity(Math.min(0.08, L * 0.008) * (1 + 0.5 * tor))));
}

let filterTold = false; // the loot filter explains itself once per session

export function updateDrops(dt) {
  const p = G.player;
  const arr = G.drops;
  for (let i = arr.length - 1; i >= 0; i--) {
    const d = arr[i];
    d.t += dt;
    // little pop-out arc
    if (d.z > 0 || d.vz > 0) {
      d.z += d.vz * dt; d.vz -= 700 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.z <= 0) { d.z = 0; d.vz = 0; }
    }
    const dx = p.x - d.x, dy = p.y - d.y;
    const dist = Math.hypot(dx, dy) || 1;
    const magnetic = d.kind === 'gold' || d.kind === 'hp' || d.kind === 'mana' || d.kind === 'essence';
    if (magnetic && d.t > 0.45 && dist < 130) {
      d.x += (dx / dist) * 420 * dt;
      d.y += (dy / dist) * 420 * dt;
    }
    let taken = false;
    if (d.t > 0.4 && dist < 30) {
      if (d.kind === 'hp') {
        const v = Math.round(p.d.maxHp * 0.18);
        p.hp = Math.min(p.d.maxHp, p.hp + v);
        addText(p.x, p.y - 66, `+${v}`, '#ff6a6a', 14);
        burst('heal', p.x, p.y - 24, 8, 80, 0.5, 6);
        sfx('orb'); taken = true;
      } else if (d.kind === 'mana') {
        const v = Math.round(p.d.maxMana * 0.22);
        p.mana = Math.min(p.d.maxMana, p.mana + v);
        addText(p.x, p.y - 66, `+${v}`, '#6f9dff', 14);
        burst('mana', p.x, p.y - 24, 8, 80, 0.5, 6);
        sfx('orb'); taken = true;
      } else if (d.kind === 'gold') {
        const g = Math.round(d.data * (hasUnique('merchant') ? 1.6 : 1));
        p.gold += g;
        addText(p.x, p.y - 60, `+${g} arany`, '#ffd84a', 13);
        sfx('gold'); taken = true;
      } else if (d.kind === 'potion') {
        if (p.potions < 9) { p.potions++; addText(p.x, p.y - 66, '+1 ital', '#ff8a8a', 14); sfx('potion'); taken = true; }
      } else if (d.kind === 'manapotion') {
        if (p.manaPotions < 9) { p.manaPotions++; addText(p.x, p.y - 66, '+1 manaital', '#8ab4ff', 14); sfx('potion'); taken = true; }
      } else if (d.kind === 'scroll') {
        if (p.scrolls < MAX_SCROLLS) { p.scrolls++; addText(p.x, p.y - 66, 'Hazatérés tekercse', '#9fe6ff', 14); sfx('rune'); taken = true; }
      } else if (d.kind === 'rune') {
        addRune(d.data.k, d.data.lv);
        addText(p.x, p.y - 70, runeName(d.data), RUNES[d.data.k].color, 14);
        burst('gold', d.x, d.y - 10, 8, 90, 0.5, 5);
        sfx('rune'); taken = true;
      } else if (d.kind === 'essence') {
        addText(p.x, p.y - 66, 'Lényesszencia', '#8fe0a0', 14);
        burst('heal', p.x, p.y - 24, 10, 90, 0.5, 6);
        sfx('orb'); questEvent('essence'); taken = true;
      } else if (d.kind === 'item' && RARITY_ORDER.indexOf(d.data.rarity) < (G.settings.lootMin || 0)) {
        // loot filter: lesser items stay on the ground
        if (!filterTold) { filterTold = true; toast('Tárgyszűrő: a gyengébb ritkaságú tárgyak a földön maradnak (Beállítások)', 3.2); }
      } else if (d.kind === 'item') {
        if (p.bag.length < BAG_MAX) {
          p.bag.push(d.data);
          { const v = itemVerdict(d.data); addText(p.x, p.y - 70, `${v > 0 ? '▲ ' : v < 0 ? '▼ ' : ''}${itemName(d.data)}`, RARITY[d.data.rarity].color, 14); }
          burst('gold', d.x, d.y - 10, 10, 90, 0.5, 5);
          sfx('item'); taken = true;
        } else toast('A táska megtelt – adj el vagy cserélj tárgyat');
      }
    }
    const special = d.data && (d.data.rarity === 'legendary' || d.data.rarity === 'unique' || d.data.rarity === 'set');
    const maxAge = d.kind === 'item' || d.kind === 'essence' || d.kind === 'rune' || d.kind === 'scroll' ? (special ? 900 : 180) : 45;
    if (taken || d.t > maxAge) { arr[i] = arr[arr.length - 1]; arr.pop(); }
  }
}

const RUNE_GLOW = { ember: 'fire', ice: 'frost', blood: 'heal', storm: 'mana', wind: 'heal', heart: 'heal' };

function slotIcon(ctx, slot, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  if (slot === 'ring') {
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 5, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -6, 2.6, 0, TAU); ctx.fill();
  } else if (slot === 'amulet') {
    ctx.beginPath(); ctx.arc(0, -4, 6, Math.PI * 0.1, Math.PI * 0.9, true); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(4, 4); ctx.lineTo(0, 8); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
  } else if (slot === 'cloak') {
    ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(4, -8); ctx.lineTo(8, 7); ctx.lineTo(3, 4); ctx.lineTo(0, 8); ctx.lineTo(-3, 4); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(5, -5); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, -7, 3.2, 0, TAU); ctx.fill();
  }
}

export function drawDrop(ctx, d, time) {
  const bob = d.z > 0 ? -d.z : -6 - Math.sin(time * 4 + d.x) * 3;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.save(); ctx.scale(1, 0.4); drawGlow(ctx, 'shadow', 0, 0, 10, 0.8); ctx.restore();
  ctx.translate(0, bob);
  if (d.kind === 'hp' || d.kind === 'mana') {
    const hp = d.kind === 'hp';
    ctx.fillStyle = hp ? '#d8262a' : '#2a56e0';
    ctx.beginPath(); ctx.arc(0, -4, 6.5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.arc(-2, -6.5, 2, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, hp ? 'heal' : 'mana', 0, -4, 17, 0.9);
  } else if (d.kind === 'gold') {
    ctx.fillStyle = '#8a6a1c';
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath(); ctx.ellipse(0, -1.5, 6, 3.4, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4, -4.5, 5, 2.8, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'gold', 1, -3, 12, 0.5);
  } else if (d.kind === 'potion') {
    ctx.fillStyle = '#c0221e'; ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, -4, 6, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-2.2, -14, 4.4, 5);
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-2.6, -16, 5.2, 2.6);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'heal', 0, -4, 13, 0.5);
  } else if (d.kind === 'manapotion') {
    ctx.fillStyle = '#2446c8'; ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, -4, 6, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-2.2, -14, 4.4, 5);
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-2.6, -16, 5.2, 2.6);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'mana', 0, -4, 13, 0.5);
  } else if (d.kind === 'scroll') {
    // rolled parchment with a glowing seal
    ctx.fillStyle = '#d9c9a0'; ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 1.4;
    ctx.save(); ctx.rotate(-0.35);
    ctx.fillRect(-8, -7, 16, 8); ctx.strokeRect(-8, -7, 16, 8);
    ctx.fillStyle = '#b8a47a'; ctx.fillRect(-10, -8, 3, 10); ctx.fillRect(7, -8, 3, 10);
    ctx.restore();
    ctx.fillStyle = '#4ab8e8'; ctx.beginPath(); ctx.arc(0, -3, 2.6, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'frost', 0, -3, 15 + Math.sin(time * 4) * 2, 0.7);
  } else if (d.kind === 'rune') {
    const R = RUNES[d.data.k];
    ctx.fillStyle = '#17120f'; ctx.strokeStyle = R.color; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(7, -6); ctx.lineTo(4, 3); ctx.lineTo(-4, 3); ctx.lineTo(-7, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -1); ctx.moveTo(-3, -7); ctx.lineTo(3, -4); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, RUNE_GLOW[d.data.k] || 'dark', 0, -6, (R.rare ? 22 : 16) + Math.sin(time * 4) * 2, R.rare ? 0.95 : 0.7);
  } else if (d.kind === 'essence') {
    ctx.fillStyle = '#bff5c8';
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(6, -6, 0, 1); ctx.quadraticCurveTo(-6, -6, 0, -13); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'heal', 0, -6, 20 + Math.sin(time * 5) * 3, 0.9);
  } else {
    const col = RARITY[d.data.rarity].color;
    ctx.fillStyle = 'rgba(10,8,8,0.75)';
    ctx.beginPath(); ctx.arc(0, -4, 11, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(0, -4); slotIcon(ctx, d.data.slot, col); ctx.restore();
    // name label
    if (d.z <= 0) {
      ctx.font = '600 11px Georgia, serif';
      ctx.textAlign = 'center';
      // the arrow tells at a glance whether it beats what the hero wears
      const v = itemVerdict(d.data), mark = v > 0 ? '▲' : v < 0 ? '▼' : '';
      const nw = ctx.measureText(itemName(d.data)).width, mw = mark ? 13 : 0, w = nw + mw + 10;
      ctx.fillStyle = 'rgba(8,6,6,0.75)';
      ctx.fillRect(-w / 2, -33, w, 15);
      ctx.fillStyle = col;
      ctx.fillText(itemName(d.data), mw / 2, -22);
      if (mark) { ctx.fillStyle = v > 0 ? '#7fe07a' : '#e0605a'; ctx.fillText(mark, -nw / 2 - 1, -22); }
    }
    ctx.globalCompositeOperation = 'lighter';
    const leg = d.data.rarity === 'legendary', st = d.data.rarity === 'set', uq = d.data.rarity === 'unique' || st;
    const kind = leg ? 'fire' : st ? 'heal' : uq ? 'frost' : d.data.rarity === 'rare' ? 'gold' : d.data.rarity === 'magic' ? 'mana' : 'white';
    drawGlow(ctx, kind, 0, -4, 20, 0.55);
    if (leg) {
      // classic tall orange beam marks legendary loot
      const gr = ctx.createLinearGradient(0, -330, 0, 0);
      gr.addColorStop(0, 'rgba(255,138,30,0)'); gr.addColorStop(1, 'rgba(255,150,40,0.85)');
      ctx.fillStyle = gr; ctx.fillRect(-5 - Math.sin(time * 6), -330, 10 + Math.sin(time * 6) * 2, 330);
      drawGlow(ctx, 'fire', 0, -4, 40, 0.8);
    } else if (uq) {
      // a teal beam for unique relics
      const gr = ctx.createLinearGradient(0, -300, 0, 0);
      gr.addColorStop(0, st ? 'rgba(111,227,106,0)' : 'rgba(63,224,197,0)'); gr.addColorStop(1, st ? 'rgba(111,227,106,0.8)' : 'rgba(63,224,197,0.8)');
      ctx.fillStyle = gr; ctx.fillRect(-4 - Math.sin(time * 5), -300, 8 + Math.sin(time * 5) * 2, 300);
      drawGlow(ctx, st ? 'heal' : 'frost', 0, -4, 36, 0.8);
    } else if (d.data.rarity === 'rare') {
      // light pillar marks rare loot
      const gr = ctx.createLinearGradient(0, -150, 0, 0);
      gr.addColorStop(0, 'rgba(255,216,74,0)'); gr.addColorStop(1, 'rgba(255,216,74,0.5)');
      ctx.fillStyle = gr; ctx.fillRect(-3, -150, 6, 150);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

export { slotIcon };
