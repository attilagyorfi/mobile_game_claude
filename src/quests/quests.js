// Quest system: a 4-part main chain (Aldrik) plus optional side quests
// (Kovács Gábor, Míra). All quest state lives in G.quests / G.flags.
import { G, banner, toast } from '../engine/state.js';
import { world, areas, ZONES, RITUAL, CAVES, RIFTS } from '../world/world.js';
import { gainXp } from '../player/player.js';
import { generateItem, BAG_MAX, RARITY } from '../loot/items.js';
import { spawnDrop } from '../loot/drops.js';
import { saveGame } from '../save/save.js';
import { sfx } from '../audio/audio.js';

const riftCount = () => RIFTS.filter((r) => G.riftsClosed[r.id]).length;

export const QUEST_ORDER = ['m1', 'm2', 'm3', 'm4', 'k1', 'k2', 'p1'];

export const QUESTS = {
  m1: {
    main: true, giver: 'aldrik', name: 'Az Égi Jel Öröksége',
    summary: 'Vizsgáld át a Felperzselt Falut, és győzz le 8 démoni felderítőt.',
    offer: [
      'Hát felnőttél, gyermekem. Azon az éjszakán, amikor az égi jel a kunyhónk fölé hullott, megesküdtem, hogy felkészítelek erre a napra.',
      'A démonok felderítői már a szomszéd falut is felperzselték. Kövesd a kövezett utat északkeletre, nézd meg, mi maradt belőle, és irts ki közülük nyolcat. Tudnunk kell, mit keresnek.',
    ],
    done: [
      'Nyolc felderítő… és mind ugyanazt a jelet viselte a homlokán. Nem portyáztak, fiam – kerestek valamit.',
      'A falu mögött áll a rended régi sírkamrája, az Ősi Katakomba. Attól tartok, oda tartottak.',
    ],
    reward: { xp: 250, gold: 80, item: 'magic' },
    objectives: (c) => [
      { t: 'Jutj el a Felperzselt Faluba', ok: !!c.visit },
      { t: `Démoni felderítők legyőzve: ${Math.min(c.kills || 0, 8)}/8`, ok: (c.kills || 0) >= 8 },
    ],
  },
  m2: {
    main: true, giver: 'aldrik', req: 'm1', name: 'A Rend Nyomában',
    summary: 'Lépj be az Ősi Katakombába, és szerezd vissza a Törött Máguspecsétet.',
    offer: [
      'Az Ezüstláng Rendje a Katakomba mélyén őrizte a Máguspecsétet – azzal zárták le egykor a világok közti átjárókat.',
      'A bejárat a falurom mögött nyílik, északkeletre. Győzd le, ami a mélyben őrködik, és hozd el a pecsétet, mielőtt a démonok kezébe kerül.',
    ],
    done: [
      'A pecsét… kettétört, de még van benne erő. Várj. Azt mondod, friss hamu volt a talapzaton, és egy izzó rúna, amit nem te rajzoltál?',
      'Ezt a rúnát csak a rend beavatottjai ismerik. Egész életedben azt mondtam neked, hogy te vagy az utolsó. Lehet, hogy tévedtem… valaki más is túlélte, és előtted járt ott.',
    ],
    reward: { xp: 500, gold: 150, item: 'rare' },
    objectives: (c) => [
      { t: 'Lépj be az Ősi Katakombába', ok: !!c.entered || !!G.flags.seal },
      { t: 'Győzd le a Katakomba Őrét', ok: !!G.flags.catGuard },
      { t: 'Szerezd meg a Törött Máguspecsétet', ok: !!G.flags.seal },
    ],
  },
  m3: {
    main: true, giver: 'aldrik', req: 'm2', name: 'Repedések a Világban',
    summary: 'Zárd le a 3 pulzáló dimenziórepedést, és győzd le a Hasadék Barlangjának őrzőjét.',
    offer: [
      'A pecsét fele is elég ahhoz, hogy összevarrd vele a világ sebeit. Három repedés pulzál a pusztán: egy a kráterben keleten, egy a Halott Erdő mélyén, egy pedig a déli síkon.',
      'Zárd le mindet, aztán keresd meg a Hasadék Barlangját a kráter mellett. Ami ott őrködik, az táplálja őket.',
    ],
    done: [
      'Érezted, ugye? A repedések túloldalán nem a mi poklunk van. Az a hideg… nem e világból való.',
      'A sötétség, amely elnyelte a rendet, egy másik dimenzióból szivárog át. És aki a Rituális Tisztáson áll, az csak kaput nyit neki.',
    ],
    reward: { xp: 900, gold: 250, item: 'rare' },
    objectives: () => [
      { t: `Dimenziórepedések lezárva: ${riftCount()}/3`, ok: riftCount() >= 3 },
      { t: 'Győzd le a Hasadék Barlangjának őrzőjét', ok: !!G.flags.riftGuard },
    ],
  },
  m4: {
    main: true, giver: 'aldrik', req: 'm3', name: 'A Hírnök Bukása',
    summary: 'Menj el a Rituális Tisztásra, és győzd le Malakort, a Dimenzió Hírnökét.',
    offer: [
      'A neve Malakor. A felderítők őt szolgálják, a repedéseket ő tépte fel. A puszta legtávolabbi sarkában, az ősi kőkörben várja, hogy megnyíljon a kapu.',
      'Nem küldenélek oda, ha lenne más. De az égi jel téged választott. Menj északkeletre, és vess véget neki.',
    ],
    done: [
      'Megtetted. Malakor elbukott… de hallottam, amit a szél idáig hozott: csak hírnök volt. Az igazi úr túl van a dimenziókon, és most már tud rólad.',
      'Pihenj, erősödj, és tartsd magad mellett a társadat. A másik varázsló is ott van valahol. Ha eljön az idő, a repedéseken túl kell folytatnunk.',
    ],
    reward: { xp: 1500, gold: 500, item: 'rare', item2: 'rare' },
    objectives: (c) => [
      { t: 'Menj el a Rituális Tisztásra', ok: !!c.visit || !!G.flags.malakor },
      { t: 'Győzd le Malakort, a Dimenzió Hírnökét', ok: !!G.flags.malakor },
    ],
  },
  k1: {
    giver: 'kovacs', name: 'Az Elveszett Kalapács',
    summary: 'Találd meg Gábor kovácskalapácsát a falurom egyik ládájában.',
    offer: [
      'Amikor a falu égett, mindent hátrahagytam. A kalapácsomat is – apámé volt, meg az ő apjáé. Egy vaspántos ládába zártam a műhely mögött, a falu északkeleti szélén.',
      'Ha arra jársz, hozd el nekem. Kalapács nélkül a kovács csak egy nagydarab ember a tűz mellett.',
    ],
    done: ['Ez az! Érzed a súlyát? Ezzel még a démonvasat is megformálom. Fogd, ez a tiéd – tisztességes munka tisztességes árat érdemel.'],
    reward: { xp: 300, gold: 120, item: 'magic' },
    objectives: () => [{ t: 'Találd meg a kovácskalapácsot a falurom ládájában', ok: !!G.flags.hammer }],
  },
  k2: {
    giver: 'kovacs', req: 'k1', name: 'Elitvadászat',
    summary: 'Vadássz le 5 elit szörnyet a pusztán vagy a barlangokban.',
    offer: [
      'A legjobb pengéhez a legerősebb szörnyek csontja kell. Tudod, azoké, amelyek körül aranyos-lila fény izzik.',
      'Ejts el közülük ötöt, és olyat kovácsolok neked, amilyet még nem láttál.',
    ],
    done: ['Öt elit… a tábor biztonságosabb lett tőled. Ahogy ígértem: ez a darab a legjobb munkám.'],
    reward: { xp: 450, gold: 200, item: 'rare' },
    objectives: (c) => [{ t: `Elit szörnyek levadászva: ${Math.min(c.elites || 0, 5)}/5`, ok: (c.elites || 0) >= 5 }],
  },
  p1: {
    giver: 'mira', minLevel: 10, name: 'Elveszett Lényesszencia',
    summary: 'Gyűjts 5 lényesszenciát az erősebb (4. szint feletti) szörnyektől.',
    offer: [
      'A démonok elnyelik a varázslények esszenciáját. Ha visszaszerzed, a társad erősebbé válhat tőle.',
      'Az erdő, a kráter és a barlangok szörnyei hordozzák. Hozz nekem ötöt.',
    ],
    done: ['Gyönyörű… még meleg. Tessék: a társad egy plusz fejlesztési pontot kap tőlem.'],
    reward: { xp: 300, gold: 100, petPoint: 1 },
    objectives: (c) => [{ t: `Lényesszencia: ${Math.min(c.ess || 0, 5)}/5`, ok: (c.ess || 0) >= 5 }],
  },
};

const counters = (id) => (G.quests[id] && G.quests[id].c) || {};

/** 'done' | 'ready' | 'active' | 'available' | 'locked' */
export function qState(id) {
  const Q = QUESTS[id], q = G.quests[id];
  if (q && q.s === 'done') return 'done';
  if (q && q.s === 'active') return Q.objectives(q.c).every((o) => o.ok) ? 'ready' : 'active';
  if (Q.req && qState(Q.req) !== 'done') return 'locked';
  if (Q.minLevel && G.player && G.player.level < Q.minLevel) return 'locked';
  return 'available';
}

export const questObjectives = (id) => QUESTS[id].objectives(counters(id));

export function acceptQuest(id) {
  if (qState(id) !== 'available') return;
  G.quests[id] = { s: 'active', c: {} };
  banner('Új küldetés', QUESTS[id].name, 3, '#e3c27a');
  sfx('quest');
  checkReady();
  saveGame();
}

export function rewardLines(id) {
  const r = QUESTS[id].reward, out = [`${r.xp} XP`, `${r.gold} arany`];
  if (r.item) out.push(`${RARITY[r.item].name} tárgy`);
  if (r.item2) out.push(`${RARITY[r.item2].name} tárgy`);
  if (r.petPoint) out.push('+1 varázsállat-fejlesztési pont');
  return out;
}

export function turnInQuest(id) {
  if (qState(id) !== 'ready') return;
  const p = G.player, r = QUESTS[id].reward;
  G.quests[id].s = 'done';
  p.gold += r.gold;
  for (const rar of [r.item, r.item2]) {
    if (!rar) continue;
    const it = generateItem(p.level, rar);
    if (p.bag.length < BAG_MAX) p.bag.push(it); else spawnDrop('item', p.x, p.y + 30, it);
  }
  if (r.petPoint) {
    const pet = G.pet.active && G.pet.owned[G.pet.active];
    if (pet) pet.pts += r.petPoint; else G.flags.petPointBank = (G.flags.petPointBank || 0) + r.petPoint;
  }
  sfx('quest');
  gainXp(r.xp);
  saveGame();
}

function checkReady() {
  for (const id of QUEST_ORDER) {
    const q = G.quests[id];
    if (!q || q.s !== 'active' || q.n) continue;
    if (qState(id) === 'ready') {
      q.n = true;
      banner('Küldetés teljesítve', `${QUESTS[id].name} – térj vissza a táborba`, 3.6, '#9fe69a');
      sfx('quest');
    }
  }
}

/** Game events that may advance quests. */
export function questEvent(type, data) {
  const act = (id) => G.quests[id] && G.quests[id].s === 'active';
  const prog = (id, i) => { const o = questObjectives(id)[i]; if (o) toast(o.t, 2.2); };
  if (type === 'kill') {
    if (act('m1') && data.type === 'scout' && (G.quests.m1.c.kills || 0) < 8) { G.quests.m1.c.kills = (G.quests.m1.c.kills || 0) + 1; prog('m1', 1); }
    if (act('k2') && data.elite && (G.quests.k2.c.elites || 0) < 5) { G.quests.k2.c.elites = (G.quests.k2.c.elites || 0) + 1; prog('k2', 0); }
  } else if (type === 'zone') {
    if (act('m1') && data === 'village' && !G.quests.m1.c.visit) { G.quests.m1.c.visit = true; prog('m1', 0); }
    if (act('m4') && data === 'ritual') G.quests.m4.c.visit = true;
  } else if (type === 'area') {
    if (act('m2') && data === 'catacomb') G.quests.m2.c.entered = true;
  } else if (type === 'essence') {
    if (act('p1')) { G.quests.p1.c.ess = (G.quests.p1.c.ess || 0) + 1; prog('p1', 0); }
  }
  checkReady();
}

/** The quest shown in the on-screen tracker (main chain first). */
export function trackedQuest() {
  let id = QUEST_ORDER.find((q) => { const s = qState(q); return s === 'active' || s === 'ready'; });
  if (id) {
    const ready = qState(id) === 'ready';
    return { id, title: QUESTS[id].name, lines: questObjectives(id), ready, hint: ready ? `Térj vissza: ${GIVER[QUESTS[id].giver]}` : '' };
  }
  id = QUEST_ORDER.find((q) => QUESTS[q].main && qState(q) === 'available');
  if (id) return { id, title: 'Új küldetés vár', lines: [], ready: false, hint: `Beszélj vele: ${GIVER[QUESTS[id].giver]}`, offer: true };
  return null;
}
const GIVER = { aldrik: 'Aldrik', kovacs: 'Kovács Gábor', mira: 'Míra' };

/** Where the minimap quest marker should point in the current area. */
export function questTarget() {
  const t = trackedQuest();
  if (!t) return null;
  const inWaste = world.id === 'waste';
  const npc = () => { const n = areas.waste.npcs.find((x) => x.id === QUESTS[t.id].giver); return inWaste ? { x: n.x, y: n.y } : exit(); };
  const exit = () => { const pt = world.portals[0]; return pt ? { x: pt.x, y: pt.y } : null; };
  if (t.ready || t.offer) return npc();
  switch (t.id) {
    case 'm1': return inWaste ? { x: ZONES[1].x, y: ZONES[1].y } : exit();
    case 'k1': return inWaste ? { x: 2100, y: 3235 } : exit();
    case 'm2':
      if (world.id === 'catacomb') return G.flags.catGuard ? world.pedestal : { x: world.bossSpec.x, y: world.bossSpec.y };
      return inWaste ? { x: CAVES.catacomb.x, y: CAVES.catacomb.y } : exit();
    case 'm3': {
      if (world.id === 'rift') return G.flags.riftGuard ? exit() : { x: world.bossSpec.x, y: world.bossSpec.y };
      if (!inWaste) return exit();
      const p = G.player;
      const open = RIFTS.filter((r) => !G.riftsClosed[r.id]).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      if (open.length) return { x: open[0].x, y: open[0].y };
      return { x: CAVES.rift.x, y: CAVES.rift.y };
    }
    case 'm4': return inWaste ? { x: RITUAL.x, y: RITUAL.y } : exit();
    default: return null;
  }
}

/** '?' when the NPC has a quest to hand in, '!' when a new one is offered. */
export function npcMarker(npcId) {
  let mark = null;
  for (const id of QUEST_ORDER) {
    if (QUESTS[id].giver !== npcId) continue;
    const s = qState(id);
    if (s === 'ready') return '?';
    if (s === 'available') mark = '!';
  }
  return mark;
}
