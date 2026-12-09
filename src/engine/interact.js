// Contextual interaction: finds the nearest usable thing (chest, NPC, cave
// entrance, rift, relic) and exposes it as G.interact for the HUD button.
import { G, banner, toast, shake } from './state.js';
import { burst } from './particles.js';
import { world, areas } from '../world/world.js';
import { openChest } from '../chests/chests.js';
import { qState, questEvent } from '../quests/quests.js';
import { saveGame } from '../save/save.js';
import { sfx } from '../audio/audio.js';

function closeRift(r) {
  const s = qState('m3');
  if (s !== 'active' && s !== 'ready') {
    toast('A repedés ellenáll – a Máguspecsét ereje nélkül nem zárható le', 2.6);
    sfx('deny');
    return;
  }
  G.riftsClosed[r.id] = true;
  burst('dark', r.x, r.y - 10, 50, 380, 1.1, 12, 6, 2);
  burst('white', r.x, r.y - 10, 26, 300, 0.6, 8);
  shake(9); G.flash = 0.4;
  banner('Repedés lezárva', 'A világ szövete összeforrt', 2.6, '#d98aff');
  sfx('rift');
  questEvent('rift', r);
  saveGame();
}

function takeSeal() {
  if (!G.flags.catGuard) {
    toast('A Katakomba Őrének ereje védi a pecsétet – előbb őt kell legyőznöd', 2.8);
    sfx('deny');
    return;
  }
  const q = world.pedestal;
  G.flags.seal = true;
  burst('frost', q.x, q.y - 40, 30, 220, 0.9, 8);
  burst('gold', q.x, q.y - 40, 20, 180, 0.9, 6, 0, 2, -40);
  banner('Törött Máguspecsét', 'A talapzaton friss hamu és egy idegen, izzó rúna – valaki járt itt előtted', 5.5, '#8fd8ff');
  sfx('quest');
  questEvent('seal');
  saveGame();
}

/** Refresh G.interact; called every frame while playing. */
export function updateInteract() {
  const p = G.player, a = world;
  let best = null, bd = Infinity;
  const offer = (x, y, range, label, run) => {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < range && d < bd) { bd = d; best = { label, run, x, y }; }
  };
  for (const c of a.chests) if (!G.chestsOpened[c.id]) offer(c.x, c.y, 62, 'Kinyitás', () => openChest(c));
  for (const n of a.npcs) offer(n.x, n.y, 70, 'Beszélgetés', () => G.hooks.openMenu('dialog', n.id));
  for (const pt of a.portals) {
    offer(pt.x, pt.y, pt.r, pt.label || 'Belépés', () => {
      const t = areas[pt.to];
      G.hooks.travel(pt.to, pt.tx === undefined ? t.start.x : pt.tx, pt.ty === undefined ? t.start.y : pt.ty);
    });
  }
  for (const r of a.rifts) if (!G.riftsClosed[r.id]) offer(r.x, r.y, 92, 'Repedés lezárása', () => closeRift(r));
  if (a.pedestal && !G.flags.seal) offer(a.pedestal.x, a.pedestal.y, 70, 'Pecsét felvétele', takeSeal);
  G.interact = best;
}

export function doInteract() {
  if (G.interact && G.mode === 'play' && !G.fade) G.interact.run();
}
