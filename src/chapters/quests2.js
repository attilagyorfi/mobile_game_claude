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

/** Either companion counts for the companion quests: the guild's own or the one bought from Míra. */
const companionAlive = () => (G.petEnt && G.petEnt.hp > 0) || (G.compEnt && G.compEnt.hp > 0);

export const ORDER2_MAIN = ['n1', 'n2', 'n3', 'n4', 'n5', 'o1', 'o2', 'o3', 'o4', 'o5'];
export const ORDER2_SIDE = ['k3', 'p2', 'k4', 'p3'];
const SEALS = [{ id: 's1', x: 2280, y: 1700 }, { id: 's2', x: 3320, y: 1700 }, { id: 's3', x: 2800, y: 2300 }];

export const QUESTS2 = {
  n1: {
    main: true, chapter: 2, giver: 'aldrik', req: 'm4', name: 'Út a Ködbe',
    summary: 'Utazz az Útponton át az Árnyéklápra, és tisztítsd meg az Őrtorony Táborának környékét.',
    offer: [
      'Malakor bukása óta világít a tábor szélén az a régi rúnakő. A rend Útpontja – azt hittem, örökre kihunyt.',
      'A másik varázsló nyomai északra vezetnek, az Árnyéklápra, ahol a rend utolsó bástyája állt. Lépj a kőre: mi, öregek, meg a karaván megyünk utánad. De előbb tisztítsd meg a tábor környékét a láp dögvészeitől.',
    ],
    done: [
      'Hát ez lenne az Őrtorony Tábora. A cölöpök állnak, a tűz ég – kezdetnek ennyi is elég.',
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
      'A Katakombában talált rúna… ugyanaz a kéz rótta, amelyik a láp nyugati szélén a holt fákra véste a jelét. Ott rejtőzik a rend titkos szentélye.',
      'Ha a másik varázsló él, ott találod. Légy résen: nem tudjuk, barát-e – és azt sem, mi vigyáz most a szentélyre.',
    ],
    done: [
      'Vaelen… az Árnyékmágus. Gyerek volt, amikor a rend elbukott – azt hittem, a lángok közt veszett oda. Egész életedben hazudtam neked, ha tudtomon kívül is: nem te vagy az utolsó.',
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
      'Húsz évet töltöttem a repedések árnyékában, testvérem. Amit ti démonoknak hívtok, az csak előőrs. A túloldalon egy akarat vár – az Űr –, és a hadura, Vorgath, már itt jár a lápon.',
      'Három szilánk maradt abból a tükörből, amellyel a rend a túloldalra látott. Egy a kriptában süllyedt el keleten, egyet a Bástya Szilánkőre hord a mellében, egy a Lápvidék romszigetén hever. Hozd el őket, és megmutatom, mivel állunk szemben.',
    ],
    done: [
      'Nézz bele. Látod a horgonyokat? Négy obszidiántüske, amely a mi világunkat a túloldalhoz láncolja. Amíg állnak, Vorgath sebezhetetlen.',
      'Kiérdemelted, hogy megtanítsalak valamire, amit az árnyékban lestem el: a Dimenzió-örvényre. A Varázskönyvedben megtalálod.',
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
      'Mind a négyet törd meg. Amíg egy is áll, a Hadúr visszarántja magát a halálból.',
    ],
    done: [
      'Érzed, hogy megkönnyebbült a levegő? A láncok elszakadtak. Vorgath most már csak hús, vas és düh.',
      'Az Obszidián Udvarban vár, északon. Nem fut el – a fajtája nem ismeri ezt a szót.',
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
      'Figyeld a földet a lába előtt: ahol a rúnák felizzanak, oda sújt le. Ha a páncélja vörösre vált, kétszer olyan veszélyes. Menj, testvérem. Én a horgonyok romjainál vigyázom a hátadat.',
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
      'Ha elhozod őket, olyan mélyre edzem a vasadat, amilyenre még soha: +8-ig. És ráadásnak kapsz valamit a saját kezem munkájából.',
    ],
    done: ['Ez az… nézd ezeket a vonalakat! Ezzel a tudással a tárgyaidat mostantól +8-ig fejlesztem. Ez pedig a tiéd – legendás darab, vigyázz rá.'],
    reward: { xp: 2500, gold: 600, legendary: true, flag: 'forge8', text: ['Kovácsolás +8-ig'] },
    objectives: () => [{ t: 'Találd meg a terveket a Megtört Bástya vasládájában', ok: !!F().plans }],
    on: (type, data) => (type === 'chest' && data.special === 'plans' ? 0 : null),
    target: () => ({ area: 'marsh', x: 820, y: 1780 }),
  },
  p2: {
    chapter: 2, giver: 'mira', needFlag: 'ch2', minLevel: 15, name: 'A Bestia Felébresztése',
    summary: 'Vadássz le 12 Dimenzió-vadászt úgy, hogy a társad melletted harcol.',
    offer: [
      'A társad többre képes, mint hinnéd. A régi bestiaőrzők úgy hívták: Felébresztés. Ehhez azonban a túloldal vadászainak esszenciája kell.',
      'Ejts el tizenkét Dimenzió-vadászt, miközben a társad melletted harcol. A többit bízd rám.',
    ],
    done: ['Nézd a szemét… már nem ugyanaz a lény. Minden társad felébredt: erősebbek, gyorsabbak, és a képességeik hamarabb töltődnek.'],
    reward: { xp: 3000, gold: 500, flag: 'petEvo', text: ['A társ Felébresztése (+35% erő, gyorsabb képesség)'] },
    objectives: (c) => [
      { t: 'Legyen melletted társ', ok: !!G.pet.active || !!G.compEnt },
      { t: `Dimenzió-vadászok legyőzve a társaddal: ${Math.min(c.kills || 0, 12)}/12`, ok: (c.kills || 0) >= 12 },
    ],
    on(type, data, c) {
      if (type === 'kill' && data.type === 'hunter' && companionAlive() && (c.kills || 0) < 12) { c.kills = (c.kills || 0) + 1; return 1; }
      return null;
    },
    target: () => ({ area: 'marsh', x: 3750, y: 2540 }),
  },
  // ---------- Chapter III ----------
  o1: {
    main: true, chapter: 3, giver: 'vaelen', req: 'n5', name: 'A Halott Város Kapujában',
    summary: 'Utazz az Útponton át a Bukott Fővárosba, és tisztítsd meg az Elhagyott Piacteret az Űrszülöttektől.',
    offer: [
      'A Főváros. Gyerekként innen néztem a rend tornyait… most fekete füst száll belőlük. A menekültek egy udvart még tartanak a déli falnál – az Útpont oda visz.',
      'A piactéren hemzsegnek az Űrszülöttek: apró, éhes lények, a túloldal első hulláma. Ritkítsd meg őket, hogy a tábor lélegzethez jusson.',
    ],
    done: [
      'A menekültek azt mondják, napok óta először aludtak. Hálásak érte – és én is.',
      'Láttad a tornyot a trónterem fölött? Az nem füst. Az égbolt szakadt be fölötte.',
    ],
    reward: { xp: 7000, gold: 1200, item: 'rare' },
    objectives: (c) => [
      { t: 'Lépj az Útpontra, és utazz a Bukott Fővárosba', ok: !!c.arrived || !!F().ch3 },
      { t: `Űrszülöttek legyőzve: ${Math.min(c.kills || 0, 14)}/14`, ok: (c.kills || 0) >= 14 },
    ],
    on(type, data, c) {
      if (type === 'area' && data === 'capital' && !c.arrived) { c.arrived = true; return 0; }
      if (type === 'kill' && data.type === 'voidling' && (c.kills || 0) < 14) { c.kills = (c.kills || 0) + 1; return 1; }
      return null;
    },
    target: (c) => (c.arrived || F().ch3 ? { area: 'capital', x: 2800, y: 4300 } : { area: 'capital', x: 2800, y: 5235 }),
  },
  o2: {
    main: true, chapter: 3, giver: 'aldrik', req: 'o1', name: 'A Négy Kéz Kódexe',
    summary: 'Keresd meg a Rend Ősi Levéltárát a város nyugati szélén, és szerezd meg a Négy Kéz Kódexét.',
    offer: [
      'Gyermekem, itt az ideje, hogy elmondjam, amit egész életedben elhallgattam. A rendnek volt egy utolsó varázslata – olyan, amelyhez mind a négy kéz és egy egész élet kell. Egy kódexben őrizték, a Levéltárban.',
      'A levéltárost ismertem. Jó ember volt… ami most a polcok között jár, az már csak az árnyéka. Hozd el a kódexet. Xar\'Thul ellen szükséged lesz rá.',
    ],
    done: [
      'A Négy Kéz Felemelkedése… a mestereid ezzel zárták be az Űr Urát ezer éve. Most a te kezedben van.',
      'Nyisd ki a Varázskönyvedet, és tanuld meg. De ne feledd: a rend nem az erejétől volt nagy, hanem attól, amit védett vele.',
    ],
    reward: { xp: 8000, gold: 1400, item: 'rare' },
    objectives: (c) => [
      { t: 'Találd meg a Rend Ősi Levéltárát', ok: !!c.entered || !!F().archivist },
      { t: 'Győzd le az Utolsó Levéltárost', ok: !!F().archivist },
      { t: 'Vedd fel a Négy Kéz Kódexét', ok: !!F().codex },
    ],
    on(type, data, c) {
      if (type === 'area' && data === 'archive' && !c.entered) { c.entered = true; return 0; }
      if (type === 'relic' && data === 'codex') return 2;
      return null;
    },
    target(c, w) {
      if (inCave(w, 'archive')) return F().archivist ? { area: 'archive', x: w.relics[0].x, y: w.relics[0].y } : { area: 'archive', x: w.bossSpec.x, y: w.bossSpec.y };
      return { area: 'archive', x: 0, y: 0 };
    },
  },
  o3: {
    main: true, chapter: 3, giver: 'vaelen', req: 'o2', name: 'Az Űr Kohója',
    summary: 'Hatolj be az Űr Kohójába a város keleti szélén, győzd le a Kohó Mesterét, és oltsd ki az Űrmagot.',
    offer: [
      'A trónterem kapuját három pecsét zárja, és mindhármat egyetlen forrás táplálja: az Űr Kohója, keleten. Ott öntik formába azt, ami átjön a túloldalról.',
      'Öld meg a Kohó Mesterét, és oltsd ki a magot. Amíg az lüktet, a pecsétekhez hozzá sem érhetsz.',
    ],
    done: [
      'Hallod? Csend. Húsz éve először nem zúg a fülemben az a hang.',
      'A pecsétek most már csak kő és rúna. Törd fel őket a Királyi Sétányon – és a trónterem kapuja megnyílik.',
    ],
    reward: { xp: 9000, gold: 1600, item: 'rare' },
    objectives: (c) => [
      { t: 'Találd meg az Űr Kohóját', ok: !!c.entered || !!F().forgeLord },
      { t: 'Győzd le Kharzult, a Kohó Mesterét', ok: !!F().forgeLord },
      { t: 'Oltsd ki az Űrmagot', ok: !!F().voidcore },
    ],
    on(type, data, c) {
      if (type === 'area' && data === 'voidforge' && !c.entered) { c.entered = true; return 0; }
      if (type === 'relic' && data === 'voidcore') return 2;
      return null;
    },
    target(c, w) {
      if (inCave(w, 'voidforge')) return F().forgeLord ? { area: 'voidforge', x: w.relics[0].x, y: w.relics[0].y } : { area: 'voidforge', x: w.bossSpec.x, y: w.bossSpec.y };
      return { area: 'voidforge', x: 0, y: 0 };
    },
  },
  o4: {
    main: true, chapter: 3, giver: 'vaelen', req: 'o3', name: 'A Három Pecsét',
    summary: 'Törd fel a trónterem kapuját záró 3 pecsétet a Királyi Sétányon.',
    offer: [
      'Három pecsét, három őrség. A Sétány falain belül állnak, a régi királyok szobrai között.',
      'Amikor az utolsó is megreped, Ő tudni fogja, hogy jössz. Nem baj. Hadd tudja.',
    ],
    done: [
      'A kapu nyitva. Innen már nincs több zár, nincs több hírnök, nincs több hadúr.',
      'Csak Ő van – és te. Menj Aldrikhoz, mielőtt elindulsz. Az öreg nem mondja, de fél, hogy nem lát többé.',
    ],
    reward: { xp: 10000, gold: 1800, item: 'rare' },
    objectives: () => [{ t: `Pecsétek feltörve: ${brokenCount(['s1', 's2', 's3'])}/3`, ok: brokenCount(['s1', 's2', 's3']) >= 3 }],
    on: (type) => (type === 'rift' ? 0 : null),
    target() {
      const open = SEALS.filter((a) => !G.riftsClosed[a.id]);
      const t = open.length ? nearest(open) : null;
      return t ? { area: 'capital', x: t.x, y: t.y } : null;
    },
  },
  o5: {
    main: true, chapter: 3, giver: 'aldrik', req: 'o4', name: 'Az Űr Ura',
    summary: "Lépj be az Űr Tróntermébe, és pusztítsd el Xar'Thult.",
    offer: [
      'Amikor az égi jel kettéhasította az eget a bölcsőd fölött, azt hittem, áldás. Aztán azt hittem, átok. Ma már tudom: egyszerűen csak te voltál az, akire a világnak szüksége volt.',
      "Xar'Thul három alakban harcol, és mindegyik dühösebb az előzőnél. Használd a Felemelkedést, amikor a legsötétebb. Menj, fiam. Lányom. Kiválasztottam. És gyere haza.",
    ],
    done: [
      'Visszajöttél. …Bocsáss meg egy öregembernek, a füst csípi a szemem.',
      'Az ég begyógyult a trónterem fölött. A hasadékok azonban nem tűntek el mind – a tábor szélén a régi kapu felizzott. Ha valaha hiányozna a harc, tudod, hol keresd. Én addig megfőzöm a levest.',
    ],
    reward: { xp: 20000, gold: 5000, legendary: true, ancient: true, item: 'rare' },
    objectives: (c) => [
      { t: 'Lépj be az Űr Tróntermébe', ok: !!c.visit || !!F().xarthul },
      { t: "Pusztítsd el Xar'Thult, az Űr Urát", ok: !!F().xarthul },
    ],
    on(type, data, c) {
      if (type === 'zone' && data === 'throne' && !c.visit) { c.visit = true; return 0; }
      return null;
    },
    target: () => ({ area: 'capital', x: 2800, y: 620 }),
  },
  k4: {
    chapter: 3, giver: 'kovacs', needFlag: 'ch3', name: 'Csillagvas',
    summary: 'Hozz egy tömb csillagvasat a Fekete Citadella vasládájából.',
    offer: [
      'A Citadella kovácsai olyan fémmel dolgoztak, ami az égből hullott: csillagvassal. Azt beszélik, egy tömb még ott hever a középső torony tövében, egy vasládában.',
      'Ha elhozod, a rend ősi mesterei sem edzettek nálam különbül: +10-ig viszem a tárgyaidat. És kapsz tőlem egy darabot, amit még az öregek kovácsoltak – ősit.',
    ],
    done: ['Fogd meg… érzed, hogy zümmög? Ezzel a tárgyaidat mostantól +10-ig fejlesztem. Ez pedig a tiéd: Ősi Legendás darab, erősebb mindennél, amit eddig láttál.'],
    reward: { xp: 6000, gold: 1500, legendary: true, ancient: true, flag: 'forge10', text: ['Kovácsolás +10-ig'] },
    objectives: () => [{ t: 'Találd meg a csillagvasat a Fekete Citadella vasládájában', ok: !!F().starsteel }],
    on: (type, data) => (type === 'chest' && data.special === 'starsteel' ? 0 : null),
    target: () => ({ area: 'capital', x: 4450, y: 2720 }),
  },
  p3: {
    chapter: 3, giver: 'mira', needFlag: 'ch3', minLevel: 18, name: 'Lélekkötés',
    summary: 'Győzz le 12 Űrhasítót úgy, hogy a társad melletted harcol.',
    offer: [
      'Figyeltelek titeket. Már nem gazda és állat vagytok – egy lélek két testben. Van egy régi szertartás erre: a Lélekkötés.',
      'A túloldal leggyorsabb vadászai, az Űrhasítók szívében van, ami kell hozzá. Ejts el tizenkettőt a társaddal együtt.',
    ],
    done: ['Kész. Mostantól a társad minden csapása annak az elemnek az erejével sújt, amelyet te utoljára használtál – és együtt váltjátok ki az elemi kombókat.'],
    reward: { xp: 7000, gold: 1200, flag: 'petSyn', text: ['Lélekkötés: a társ a hős utolsó varázselemével támad (+15% sebzés)'] },
    objectives: (c) => [
      { t: 'Legyen melletted társ', ok: !!G.pet.active || !!G.compEnt },
      { t: `Űrhasítók legyőzve a társaddal: ${Math.min(c.kills || 0, 12)}/12`, ok: (c.kills || 0) >= 12 },
    ],
    on(type, data, c) {
      if (type === 'kill' && data.type === 'ripper' && companionAlive() && (c.kills || 0) < 12) { c.kills = (c.kills || 0) + 1; return 1; }
      return null;
    },
    target: () => ({ area: 'capital', x: 4450, y: 2600 }),
  },
};
