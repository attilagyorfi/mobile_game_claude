// Quests of Chapter II (Az Árnyékláp) and Chapter III (A Bukott Főváros).
// Data-driven: objectives(c) lists the steps, on(type, data, c) advances
// counters and target(c, world, G) tells the minimap where to point.
import { G } from '../engine/state.js';

const F = () => G.flags;
const brokenCount = (ids) => ids.filter((id) => G.riftsClosed[id]).length;
const nearest = (list) => {
  const p = G.player;
  return list.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
};
const ANCHORS = [{ id: 'a1', x: 3600, y: 1750 }, { id: 'a2', x: 4300, y: 1800 }, { id: 'a3', x: 3750, y: 2400 }, { id: 'a4', x: 4400, y: 2450 }];
const inCave = (w, id) => w.id === id;

export const ORDER2_MAIN = ['n1', 'n2', 'n3', 'n4', 'n5'];
export const ORDER2_SIDE = ['k3', 'p2'];

export const QUESTS2 = {
  n1: {
    main: true, chapter: 2, giver: 'aldrik', req: 'm4', name: 'Út a Ködbe',
    summary: 'Utazz az Útponton át az Árnyéklápra, és tisztítsd meg az Őrtorony Táborának környékét.',
    offer: [
      'Malakor bukása óta világít a tábor szélén az a régi rúnakő. A rend Útpontja – azt hittem, örökre kihunyt.',
      'A másik varázsló nyomai északra vezetnek, az Árnyéklápra, ahol a rend utolsó bástyája állt. Lépj a kőre: mi, öregek és a karaván, utánad megyünk. Előbb azonban tisztítsd meg a tábor környékét a láp dögvészeitől.',
    ],
    done: [
      'Hát ez lenne az Őrtorony Tábora. A cölöpök állnak, a tűz ég – ennyi elég egy kezdethez.',
      'Érzed ezt a ködöt? Nem pára ez, gyermekem. A másik világ lehelete. Valaki nyitva tartja az ajtót.',
    ],
    reward: { xp: 1800, gold: 400, item: 'rare' },
    objectives: (c) => [
      { t: 'Lépj az Útpontra, és utazz az Árnyéklápra', ok: !!c.arrived || !!F().ch2 },
      { t: `Lápi dögvészek legyőzve: ${Math.min(c.kills || 0, 10)}/10`, ok: (c.kills || 0) >= 10 },
    ],
    on(type, data, c) {
      if (type === 'area' && data === 'marsh' && !c.arrived) { c.arrived = true; return 0; }
      if (type === 'kill' && data.type === 'bog' && (c.kills || 0) < 10) { c.kills = (c.kills || 0) + 1; return 1; }
      return null;
    },
    target: (c) => (c.arrived || F().ch2 ? { area: 'marsh', x: 2600, y: 4100 } : { area: 'marsh', x: 2600, y: 4835 }),
  },
  n2: {
    main: true, chapter: 2, giver: 'aldrik', req: 'n1', name: 'Nem Te Vagy az Utolsó',
    summary: 'Keresd meg a Rend Rejtett Szentélyét a láp nyugati szélén, és derítsd ki, ki járt előtted.',
    offer: [
      'A Katakombában talált rúna… ugyanaz a kéz rajzolta, amelyik a láp nyugati szélén a holt fákra véste a jelét. Ott rejtőzik a rend titkos szentélye.',
      'Ha a másik varázsló él, ott találod. Légy óvatos: nem tudjuk, barát-e – és azt sem, mi vigyáz most a szentélyre.',
    ],
    done: [
      'Vaelen… az Árnyékmágus. Gyerek volt, amikor a rend elbukott – azt hittem, a lángok közt veszett. Egész életedben hazudtam neked, bár nem tudtam róla: nem te vagy az utolsó.',
      'Ő látta, mi van a repedések túloldalán. Hallgass rá, de a szívedet tartsd meg magadnak.',
    ],
    reward: { xp: 2400, gold: 500, item: 'rare' },
    objectives: (c) => [
      { t: 'Találd meg a Rend Rejtett Szentélyét', ok: !!c.entered || !!F().sanctumGuard },
      { t: 'Győzd le a Szentély Megszállt Őrét', ok: !!F().sanctumGuard },
      { t: 'Beszélj az idegen varázslóval', ok: !!F().vaelenMet },
    ],
    on(type, data, c) {
      if (type === 'area' && data === 'sanctum' && !c.entered) { c.entered = true; return 0; }
      return null;
    },
    target(c, w) {
      if (inCave(w, 'sanctum')) {
        if (!F().sanctumGuard) return { area: 'sanctum', x: w.bossSpec.x, y: w.bossSpec.y };
        const n = w.npcs.find((x) => x.id === 'vaelen');
        return { area: 'sanctum', x: n.x, y: n.y };
      }
      return { area: 'sanctum', x: 0, y: 0 };
    },
  },
  n3: {
    main: true, chapter: 2, giver: 'vaelen', req: 'n2', name: 'A Másik Világ Árnyéka',
    summary: 'Gyűjts össze 3 Dimenzió-szilánkot: a Kriptából, a Bástya Szilánkőrétől és a Lápvidék romszigetéről.',
    offer: [
      'Húsz évet töltöttem a repedések árnyékában, testvérem. Amit ti démonoknak hívtok, az csak előőrs. A túloldalon egy akarat vár – az Űr –, és a hadura, Vorgath már itt van a lápon.',
      'Három szilánk maradt abból a tükörből, amellyel a rend a túloldalra látott. Egy a kriptában süllyedt el keleten, egyet a Bástya Szilánkőre hord a mellében, egy a Lápvidék romszigetén hever. Hozd el őket, és megmutatom, mivel állunk szemben.',
    ],
    done: [
      'Nézz bele. Látod a horgonyokat? Négy obszidián tüske, amely a mi világunkat a túloldalhoz láncolja. Amíg állnak, Vorgath sebezhetetlen.',
      'Megérdemled, hogy megtanítsalak valamire, amit az árnyékban tanultam: a Dimenzió-örvényt. A varázskönyvedben megtalálod.',
    ],
    reward: { xp: 3200, gold: 650, item: 'rare', flag: 'vortexTaught', text: ['Új varázslat: Dimenzió-örvény'] },
    objectives: () => [
      { t: 'Szilánk az Elárasztott Kriptából', ok: !!F().shard1 },
      { t: 'Szilánk a Megtört Bástya Szilánkőrétől', ok: !!F().shard2 },
      { t: 'Szilánk a Lápvidék romszigetéről', ok: !!F().shard3 },
    ],
    on(type, data) {
      if (type === 'relic') return data === 'shard1' ? 0 : data === 'shard3' ? 2 : null;
      if (type === 'kill' && data.tag === 'shard2') return 1;
      return null;
    },
    target(c, w) {
      if (inCave(w, 'drowned')) return F().shard1 ? null : F().cryptLord ? { area: 'drowned', x: w.relics[0].x, y: w.relics[0].y } : { area: 'drowned', x: w.bossSpec.x, y: w.bossSpec.y };
      if (!F().shard3) return { area: 'marsh', x: 3350, y: 3180 };
      if (!F().shard2) return { area: 'marsh', x: 1100, y: 2060 };
      return { area: 'drowned', x: 0, y: 0 };
    },
  },
  n4: {
    main: true, chapter: 2, giver: 'vaelen', req: 'n3', name: 'A Horgonyok Megtörése',
    summary: 'Törd meg a 4 Dimenzió-horgonyt a Szakadt Horgonyok Mezején.',
    offer: [
      'A horgonyok a láp északkeleti síkján állnak. Őrzik őket, és maguk is védekeznek – de a szilánkok erejével megrepesztheted a magjukat.',
      'Mind a négyet törd meg. Amíg egy is áll, a Hadúr visszahúzza magát a halálból.',
    ],
    done: [
      'Érzed, hogy megkönnyebbült a levegő? A láncok elszakadtak. Vorgath most már csak hús, vas és düh.',
      'Az Obszidián Udvarban vár, északon. Nem fog elfutni – a fajtája nem ismeri azt a szót.',
    ],
    reward: { xp: 4000, gold: 800, item: 'rare' },
    objectives: () => [{ t: `Dimenzió-horgonyok megtörve: ${brokenCount(['a1', 'a2', 'a3', 'a4'])}/4`, ok: brokenCount(['a1', 'a2', 'a3', 'a4']) >= 4 }],
    on: (type) => (type === 'rift' ? 0 : null),
    target() {
      const open = ANCHORS.filter((a) => !G.riftsClosed[a.id]);
      const t = open.length ? nearest(open) : null;
      return t ? { area: 'marsh', x: t.x, y: t.y } : null;
    },
  },
  n5: {
    main: true, chapter: 2, giver: 'vaelen', req: 'n4', name: 'A Hasadék Hadura',
    summary: 'Menj az Obszidián Udvarba, és győzd le Vorgathot, a Hasadék Hadurát.',
    offer: [
      'Itt az idő. Vorgath egykor a királyság hadvezére volt – az Űr adott neki új testet és régi haragot.',
      'Figyeld a földet a lába előtt: ahol a rúnák felizzanak, oda sújt le. Ha a páncélja vörösre vált, kétszer olyan veszélyes. Menj, testvérem. Én a horgonyok romjainál tartom a hátadat.',
    ],
    done: [
      'Vége. A láp fellélegzik… de hallottad, mit hörgött a végén? „A Főváros már az Övé.”',
      'Az Űr Ura nem a lápon ül, hanem a királyság szívében, a Bukott Fővárosban. Az Útpont már arra is nyitva áll. Pihenj, erősödj – a java még hátravan.',
    ],
    reward: { xp: 6000, gold: 1500, legendary: true, item: 'rare' },
    objectives: (c) => [
      { t: 'Menj az Obszidián Udvarba', ok: !!c.visit || !!F().vorgath },
      { t: 'Győzd le Vorgathot, a Hasadék Hadurát', ok: !!F().vorgath },
    ],
    on(type, data, c) {
      if (type === 'zone' && data === 'court' && !c.visit) { c.visit = true; return 0; }
      return null;
    },
    target: () => ({ area: 'marsh', x: 2600, y: 650 }),
  },
  k3: {
    chapter: 2, giver: 'kovacs', needFlag: 'ch2', name: 'A Megtört Bástya Tervei',
    summary: 'Szerezd meg a rend fegyverkovácsainak terveit a Megtört Bástya egyik vasládájából.',
    offer: [
      'Tudod, kik kovácsolták a rend pálcáit? A Bástya mesterei. A terveiket egy vasládában tartották a nyugati falnál.',
      'Ha elhozod nekem, olyan mélyre edzem a vasadat, amilyenre még soha: +8-ig. És ráadásnak kapsz valamit a saját kezem munkájából.',
    ],
    done: ['Ez az… nézd ezeket a vonalakat! Ezzel a tudással a tárgyaidat mostantól +8-ig fejlesztem. Ez pedig a tiéd – legendás darab, vigyázz rá.'],
    reward: { xp: 2500, gold: 600, legendary: true, flag: 'forge8', text: ['Kovácsolás +8-ig'] },
    objectives: () => [{ t: 'Találd meg a terveket a Megtört Bástya vasládájában', ok: !!F().plans }],
    on: (type, data) => (type === 'chest' && data.special === 'plans' ? 0 : null),
    target: () => ({ area: 'marsh', x: 820, y: 1780 }),
  },
  p2: {
    chapter: 2, giver: 'mira', needFlag: 'ch2', minLevel: 15, name: 'A Bestia Ébredése',
    summary: 'Vadássz le 12 Dimenzió-vadászt úgy, hogy a varázsállatod melletted harcol.',
    offer: [
      'A társad többre képes, mint hinnéd. A régi bestiaőrzők úgy hívták: Ébredés. Ehhez azonban a túloldal vadászainak esszenciája kell.',
      'Ejts el tizenkét Dimenzió-vadászt, miközben a társad melletted harcol. A többit bízd rám.',
    ],
    done: ['Nézd a szemét… már nem ugyanaz a lény. Minden társad felébredt: erősebbek, gyorsabbak, és a képességeik hamarabb töltődnek.'],
    reward: { xp: 3000, gold: 500, flag: 'petEvo', text: ['Varázsállat Ébredése (+35% erő, gyorsabb képesség)'] },
    objectives: (c) => [
      { t: 'Legyen melletted varázsállat', ok: !!G.pet.active },
      { t: `Dimenzió-vadászok legyőzve a társaddal: ${Math.min(c.kills || 0, 12)}/12`, ok: (c.kills || 0) >= 12 },
    ],
    on(type, data, c) {
      if (type === 'kill' && data.type === 'hunter' && G.petEnt && G.petEnt.hp > 0 && (c.kills || 0) < 12) { c.kills = (c.kills || 0) + 1; return 1; }
      return null;
    },
    target: () => ({ area: 'marsh', x: 3750, y: 2540 }),
  },
};
