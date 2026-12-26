// Contextual interaction: finds the nearest usable thing (chest, NPC, cave
// entrance, rift, relic) and exposes it as G.interact for the HUD button.
import { G, banner, toast, shake } from './state.js';
import { burst } from './particles.js';
import { world, areas } from '../world/world.js';
import { openChest } from '../chests/chests.js';
import { qState, questEvent } from '../quests/quests.js';
import { saveGame } from '../save/save.js';
import { sfx } from '../audio/audio.js';
import { townPortalHere, enterTownPortal } from '../world/townPortal.js';
import { FROST_BREAK } from '../chapters/peak.js';

// anchors (Chapter II) and seals (Chapter III) reuse the rift mechanics
const BREAK = {
  anchor: { quest: 'n4', label: 'Horgony megtörése', deny: 'A horgony magja sértetlen – előbb a Dimenzió-szilánkok kellenek hozzá', title: 'Horgony megtörve', sub: 'Egy lánc elszakadt a két világ között' },
  seal: { quest: 'o4', label: 'Pecsét feltörése', deny: 'A pecsét ellenáll – előbb el kell némítanod az Űr Kohóját', title: 'Pecsét feltörve', sub: 'A trónterem kapuja megremeg' },
  frost: FROST_BREAK,
};

function closeRift(r) {
  const B = r.kind ? BREAK[r.kind] : null;
  const s = qState(B ? B.quest : 'm3');
  if (s !== 'active' && s !== 'ready') {
    toast(B ? B.deny : 'A repedés ellenáll – a Máguspecsét ereje nélkül nem zárhatod le', 2.6);
    sfx('deny');
    return;
  }
  G.riftsClosed[r.id] = true;
  if (B) {
    burst('dark', r.x, r.y - 90, 60, 420, 1.1, 12, 6, 2);
    burst('white', r.x, r.y - 90, 26, 300, 0.6, 8);
    shake(11); G.flash = 0.4;
    banner(B.title, B.sub, 2.8, '#d98aff');
    sfx('rift'); sfx('boom');
    questEvent('rift', r);
    saveGame();
    return;
  }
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

/** Quest relics lying on pedestals or in the open (shards, codex, void core). */
function takeRelic(q) {
  if (q.need && !G.flags[q.need]) { toast(q.needMsg, 2.8); sfx('deny'); return; }
  G.flags[q.flag] = true;
  burst(q.glow || 'dark', q.x, q.y - 40, 30, 220, 0.9, 8);
  burst('gold', q.x, q.y - 40, 20, 180, 0.9, 6, 0, 2, -40);
  banner(q.title, q.sub, 4, '#d98aff');
  sfx('quest');
  questEvent('relic', q.flag);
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
  for (const c of a.chests) if (!G.chestsOpened[c.id]) offer(c.x, c.y, 62, c.type === 'rune' ? 'Rúnazár megfejtése' : 'Kinyitás', () => (c.type === 'rune' ? G.hooks.openMenu('puzzle', c) : openChest(c)));
  for (const n of a.npcs) if (!n.when || n.when(G.flags)) offer(n.x, n.y, 70, 'Beszélgetés', () => G.hooks.openMenu('dialog', n.id));
  if (a.riftGate) offer(a.riftGate.x, a.riftGate.y + 8, 74, 'Dimenzió-hasadékok', () => {
    if (G.flags.xarthul) G.hooks.openMenu('riftgate');
    else { toast('A kapu néma. Csak akkor nyílik meg, ha az Űr Ura elbukott.', 2.8); sfx('deny'); }
  });
  const tp = townPortalHere();
  if (tp) offer(tp.px, tp.py, 66, 'Vissza a portálon', enterTownPortal);
  if (a.waypoint) offer(a.waypoint.x, a.waypoint.y, 78, 'Útpont', () => G.hooks.openMenu('waypoint'));
  for (const q of a.relics || []) if (!G.flags[q.flag]) offer(q.x, q.y, 72, q.label, () => takeRelic(q));
  for (const pt of a.portals) {
    if (pt.when && !pt.when(G.flags)) continue;
    if (pt.act) { offer(pt.x, pt.y, pt.r, pt.label, pt.act); continue; }
    offer(pt.x, pt.y, pt.r, pt.label || 'Belépés', () => {
      const t = areas[pt.to];
      G.hooks.travel(pt.to, pt.tx === undefined ? t.start.x : pt.tx, pt.ty === undefined ? t.start.y : pt.ty);
    });
  }
  for (const r of a.rifts) if (!G.riftsClosed[r.id]) offer(r.x, r.y, r.kind ? 104 : 92, r.kind ? BREAK[r.kind].label : 'Repedés lezárása', () => closeRift(r));
  if (a.pedestal && !G.flags.seal) offer(a.pedestal.x, a.pedestal.y, 70, 'Pecsét felvétele', takeSeal);
  G.interact = best;
}

export function doInteract() {
  if (G.interact && G.mode === 'play' && !G.fade) G.interact.run();
}
