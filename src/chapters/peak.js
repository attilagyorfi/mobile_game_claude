// Chapter IV: A Dermedt Orom. The frozen mountain where the First Rift was sealed.
// Pure data like maps.js / quests2.js: the outdoor map spec, the quests, the story pages
// and the champions of the region. The enemies live in enemies/types4.js.
import { G } from '../engine/state.js';

const F = () => G.flags;
const brokenCount = (ids) => ids.filter((id) => G.riftsClosed[id]).length;
const nearest = (list) => {
  const p = G.player;
  return list.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
};
const companionAlive = () => (G.petEnt && G.petEnt.hp > 0) || (G.compEnt && G.compEnt.hp > 0);

const PAGE = { label: 'A naplólap felvétele', title: 'A Nagymester naplója', glow: 'frost' };
const PAGES = [
  { ...PAGE, flag: 'ilvar1', x: 900, y: 2520, sub: '„Az első télen még számoltam a napokat. A kapu csendes, a kezem biztos.”' },
  { ...PAGE, flag: 'ilvar2', x: 1460, y: 2960, sub: '„A századik télen már nem fázom. A jég nem ellenség: a jég türelem.”' },
  { ...PAGE, flag: 'ilvar3', x: 700, y: 3240, sub: '„Ha a rab meghal, a börtönőrre nincs többé szükség. Félek attól a naptól.”' },
];
const FROST_ANCHORS = [{ id: 'f1', x: 4050, y: 2450 }, { id: 'f2', x: 4850, y: 2500 }, { id: 'f3', x: 4200, y: 3100 }, { id: 'f4', x: 4800, y: 3050 }];
const FROST_IDS = FROST_ANCHORS.map((a) => a.id);

// [x, y, level, types ('*' = elite), patrol target?, { name, tag } for the elite?]
const PEAK_PACKS = [
  // rime-covered pinewood
  [2800, 4500, 23, ['frostling', 'frostling', 'frostling', 'frostling']],
  [2400, 4300, 23, ['icehorn', 'frostling', 'frostling']],
  [3250, 4250, 23, ['rimeseer', 'frostling', 'frostling']],
  [2800, 3950, 23, ['glacier', 'frostling', 'frostling']],
  [2250, 3750, 24, ['icehorn', 'icehorn', 'frostling']],
  [3350, 3700, 24, ['rimeseer', 'rimeseer', 'frostling', 'frostling']],
  [2650, 3400, 24, ['glacier', 'rimeseer', 'frostling']],
  [3100, 3350, 24, ['icehorn*', 'icehorn', 'frostling']],
  [1900, 4150, 23, ['frostling', 'frostling', 'frostling', 'frostling', 'frostling']],
  [3750, 4150, 23, ['icehorn', 'rimeseer']],
  [2050, 3350, 24, ['frostling', 'frostling', 'frostling', 'icehorn'], [2500, 3250]],
  // the silent watch-house
  [1500, 3250, 24, ['glacier', 'rimeseer', 'frostling']],
  [1000, 3200, 25, ['rimeseer', 'rimeseer', 'frostling', 'frostling']],
  [650, 2800, 25, ['glacier', 'glacier']],
  [1150, 2700, 25, ['rimeseer*', 'glacier', 'frostling', 'frostling']],
  [1650, 2650, 25, ['icehorn', 'icehorn', 'glacier']],
  [800, 2300, 25, ['rimeseer', 'frostling', 'frostling', 'frostling']],
  [1350, 2200, 25, ['glacier', 'icehorn', 'rimeseer']],
  [500, 3350, 25, ['frostling', 'frostling', 'frostling', 'frostling', 'icehorn']],
  [1250, 3600, 24, ['icehorn', 'icehorn', 'frostling', 'frostling']],
  // starfall crater
  [4050, 2590, 25, ['rimeseer', 'glacier', 'frostling']],
  [4850, 2640, 26, ['icehorn', 'icehorn', 'rimeseer']],
  [4200, 3240, 26, ['glacier*', 'frostling', 'frostling', 'frostling']],
  [4800, 3190, 26, ['rimeseer', 'rimeseer', 'icehorn']],
  [4450, 2780, 26, ['frostling', 'frostling', 'frostling', 'frostling', 'frostling', 'frostling']],
  [3950, 2050, 26, ['icehorn', 'glacier']],
  [5050, 3400, 26, ['rimeseer', 'frostling', 'frostling', 'frostling']],
  [4600, 3650, 25, ['icehorn', 'icehorn', 'icehorn']],
  [4950, 2100, 26, ['glacier', 'rimeseer', 'rimeseer']],
  // roaring glacier
  [2800, 2700, 26, ['glacier', 'icehorn', 'frostling', 'frostling']],
  [2400, 2350, 26, ['rimeseer', 'rimeseer', 'frostling', 'frostling']],
  [3200, 2350, 26, ['icehorn', 'icehorn', 'glacier']],
  [2300, 1900, 27, ['icehorn*', 'icehorn', 'rimeseer']],
  [3300, 1900, 27, ['rimeseer*', 'rimeseer', 'glacier']],
  [2800, 2050, 27, ['frostling', 'frostling', 'frostling', 'frostling', 'frostling', 'glacier']],
  [2500, 1500, 27, ['glacier', 'glacier', 'rimeseer']],
  [3100, 1500, 27, ['icehorn', 'icehorn', 'rimeseer', 'frostling']],
  [2800, 1250, 27, ['glacier*', 'glacier', 'rimeseer', 'icehorn'], null, { name: 'A Hágó Hallgatag Őre', tag: 'peakwarden' }],
  // wilderness
  [900, 4500, 23, ['frostling', 'frostling', 'frostling', 'icehorn']],
  [4700, 4600, 23, ['icehorn', 'icehorn', 'frostling']],
  [3900, 4900, 23, ['rimeseer', 'frostling', 'frostling']],
  [1700, 4900, 23, ['frostling', 'frostling', 'frostling', 'frostling']],
  [600, 1500, 26, ['rimeseer', 'rimeseer', 'glacier']],
  [1500, 1200, 26, ['icehorn', 'icehorn', 'icehorn']],
  [900, 700, 27, ['glacier', 'rimeseer', 'frostling', 'frostling']],
  [4200, 1200, 27, ['icehorn', 'glacier', 'rimeseer']],
  [5000, 1500, 27, ['rimeseer', 'rimeseer', 'frostling', 'frostling', 'frostling']],
  [4700, 700, 27, ['glacier', 'glacier', 'icehorn']],
  [1900, 650, 27, ['icehorn', 'rimeseer', 'frostling', 'frostling']],
  [3700, 650, 27, ['glacier', 'rimeseer', 'icehorn']],
];

export const PEAK = {
  id: 'peak', name: 'A Dermedt Orom', chapter: 4, w: 5600, h: 5600, seed: 41177, ground: 'snow',
  dark: 0.93, lightR: 500, mapTint: '#2a3340', ambient: 'peak', roadGaps: 0.3,
  camp: { x: 2800, y: 5150, r: 320 }, gate: -Math.PI / 2,
  start: { x: 2800, y: 5235 }, waypoint: { x: 2670, y: 5305 },
  tents: [[-170, -195], [225, -60, 1], [-195, 120]],
  npcs: [
    { id: 'aldrik', x: 2720, y: 5105 }, { id: 'mira', x: 2890, y: 5100 }, { id: 'kovacs', x: 2900, y: 5250 },
    { id: 'vaelen', x: 2800, y: 5025 },
  ],
  zones: [
    { id: 'pcamp', name: 'Jégtörők Tábora', x: 2800, y: 5150, r: 320, tint: '#6a5a3a', safe: true },
    { id: 'summit', name: 'Az Első Seb', x: 2800, y: 620, r: 460, tint: '#3a5a7a' },
    { id: 'glacier', name: 'Zúgó Gleccser', x: 2800, y: 1950, r: 760, tint: '#4a6478' },
    { id: 'watch', name: 'A Néma Őrház', x: 1150, y: 2750, r: 800, tint: '#4a4a56' },
    { id: 'crater', name: 'Csillaghullás Krátere', x: 4450, y: 2700, r: 800, tint: '#2e3a5a' },
    { id: 'pines', name: 'Dérlepte Fenyves', x: 2800, y: 3900, r: 900, tint: '#3a4440' },
  ],
  arena: { x: 2800, y: 620, r: 270, color: '127,212,255' },
  arenaBoss: { type: 'ilvar', quest: 'v5', flag: 'ilvar', L: 28 },
  roads: [
    [[2800, 4810], [2800, 3900], [2800, 2900]],
    [[2800, 3300], [1900, 3050], [1200, 2850]],
    [[2800, 3300], [3700, 3000], [4350, 2800]],
    [[2800, 2900], [2800, 1900], [2800, 980]],
  ],
  relics: PAGES,
  rifts: FROST_ANCHORS.map((a) => ({ ...a, kind: 'frost' })),
  chests: [
    { id: 'pk1', type: 'wood', x: 2450, y: 4550, level: 23 }, { id: 'pk2', type: 'wood', x: 3300, y: 4450, level: 23 },
    { id: 'pk3', type: 'iron', x: 2100, y: 3700, level: 24 }, { id: 'pk4', type: 'iron', x: 3500, y: 3500, level: 24 },
    { id: 'pk5', type: 'rune', x: 1150, y: 2560, level: 25 }, { id: 'pk6', type: 'iron', x: 600, y: 2500, level: 25 },
    { id: 'pk7', type: 'iron', x: 4450, y: 2640, level: 26, special: 'starice' }, { id: 'pk8', type: 'rune', x: 5050, y: 2600, level: 26 },
    { id: 'pk9', type: 'iron', x: 2350, y: 2100, level: 27 }, { id: 'pk10', type: 'rune', x: 3250, y: 1350, level: 27 },
    { id: 'pk11', type: 'wood', x: 900, y: 4700, level: 23 }, { id: 'pk12', type: 'rune', x: 3280, y: 420, level: 28 },
  ],
  scatter: [
    { spr: 'ice', kind: 'spike', count: 70, minD: 140, zone: 'glacier', cr: 22, scale: [0.9, 1.5] },
    { spr: 'ice', kind: 'spike', count: 50, minD: 140, zone: 'crater', cr: 22, scale: [0.9, 1.6] },
    { spr: 'ruins', kind: 'ruin', count: 40, minD: 150, zone: 'watch', cr: 26, scale: [0.9, 1.3] },
    { spr: 'columns', kind: 'column', count: 26, minD: 170, zone: 'watch', cr: 20, scale: [0.9, 1.15] },
    { spr: 'trees', kind: 'tree', count: 120, minD: 170, zone: 'pines', cr: 12, scale: [0.85, 1.25] },
    { spr: 'trees', kind: 'tree', count: 90, minD: 220, cr: 12, scale: [0.8, 1.2] },
    { spr: 'rocks', kind: 'rock', count: 90, minD: 120, cr: 34, scale: [0.7, 1.4] },
    { spr: 'ice', kind: 'spike', count: 60, minD: 200, cr: 22, scale: [0.8, 1.3] },
  ],
  blotches: [
    { zone: 'crater', kind: 'shadow', n: 16, a: 0.6 }, { zone: 'summit', kind: 'shadow', n: 10, a: 0.65 },
    { zone: 'glacier', kind: 'smoke', n: 12, a: 0.3 }, { zone: 'watch', kind: 'dust', n: 10, a: 0.25 },
  ],
  packs: PEAK_PACKS,
  build(a, P, rng, zone) {
    const C = a.camp;
    // the icebreakers' camp: watch platform, forge corner, supplies against the cold
    P('platform', 'watchPlatform', C.x + 250, C.y - 250, 1, 30);
    P('anvil', 'anvil', 2952, 5256, 1.1, 16);
    P('woodpile', 'woodpile', C.x - 240, C.y - 40, 1, 24);
    P('woodpile', 'woodpile', C.x + 236, C.y + 70, 1, 24, true);
    P('board', 'noticeBoard', C.x + 196, C.y - 226, 1, 14);
    P('table', 'herbTable', C.x - 262, C.y + 40, 1, 20);
    P('crates', 'crates', C.x - 180, C.y + 214, 0.9, 22);
    P('barrel', 'barrel', C.x + 262, C.y + 28, 1, 13);
    P('bedroll', 'bedrollBlue', C.x - 112, C.y + 230, 1, 0, true);
    P('bedroll', 'bedrollBrown', C.x + 70, C.y + 236, 1, 0);
    // the watch-house of the order: a broken nave around the statue of the first Grand Master
    const K = zone('watch');
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) P('column', i % 2 ? 'column0' : 'column1', K.x + s * 150, K.y + i * 105 - 60, 1.15, 20);
    for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) P('wall', i % 2 ? 'wall1' : 'wall0', K.x + s * 300, K.y + i * 150 - 60, 1, 0, s < 0, [[-50, 30], [0, 34], [50, 30]]);
    P('statue', 'statue', K.x, K.y - 420, 1.3, 24);
    P('tower', 'tower', K.x - 420, K.y + 300, 1.05, 46);
    // the crater: a crown of ice around the place where the star fell
    const D = zone('crater');
    for (let i = 0; i < 12; i++) { const ang = (i / 12) * Math.PI * 2 + 0.3; P('spike', i % 2 ? 'ice0' : 'ice1', D.x + Math.cos(ang) * 200, D.y + Math.sin(ang) * 180 - 110, 1.3, 22); }
    // glacier gate: two rows of ice teeth funnel the road towards the summit
    for (let y = 2600; y >= 1150; y -= 290) for (const s of [-1, 1]) P('spike', s > 0 ? 'ice0' : 'ice2', 2800 + s * 160, y, 1.25, 22);
    // the summit: a ring of ice and columns around the First Rift
    const R = a.arena;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.2;
      if (Math.abs(ang - Math.PI / 2) < 0.42) continue;
      P(i % 2 ? 'spike' : 'column', i % 2 ? 'ice1' : 'column0', R.x + Math.cos(ang) * (R.r + 80), R.y + Math.sin(ang) * (R.r + 80), 1.25, 24);
    }
    P('statue', 'statue', R.x, R.y - R.r - 40, 1.5, 28);
    a.lights.push({ x: R.x, y: R.y - R.r - 40, r: 340, kind: 'portal', h: 90 });
  },
};

export const WAYPOINT4 = {
  area: 'peak', chapter: 'IV. fejezet', name: 'A Dermedt Orom', camp: 'Jégtörők Tábora',
  open: (Fl) => !!Fl.xarthul || !!Fl.wp4, lock: "Megnyílik, ha legyőzted Xar'Thult",
};

/** Breaking a frost anchor reuses the rift mechanics (see interact.js). */
export const FROST_BREAK = {
  quest: 'v3', label: 'Dérhorgony megtörése', deny: 'A dérhorgony jege ellenáll – előbb a Nagymester naplójából kell megtudnod, hogyan törhető meg',
  title: 'Dérhorgony megtörve', sub: 'A jég megreped az Orom körül',
};

export const CHAMPIONS4 = [
  { type: 'icehorn', x: 2960, y: 4120, L: 24, name: 'Zúzmara, a Csordavezér', tag: 'mb_rime', kit: ['leap', 'quake', 'frenzy'], elem: 'frost' },
  { type: 'rimeseer', x: 880, y: 2980, L: 25, name: 'Az Őrház Utolsó Kántora', tag: 'mb_chant', kit: ['ring', 'volley', 'summon'], elem: 'frost', minion: 'frostling' },
  { type: 'glacier', x: 4720, y: 2440, L: 26, name: 'A Kráter Szíve', tag: 'mb_heart', kit: ['quake', 'mortar', 'cross'], elem: 'frost' },
];

export const ORDER4_MAIN = ['v1', 'v2', 'v3', 'v4', 'v5'];
export const ORDER4_SIDE = ['w1', 'w2'];

export const QUESTS4 = {
  v1: {
    main: true, chapter: 4, giver: 'aldrik', req: 'o5', name: 'Észak Hívása',
    summary: 'Utazz az Útponton át a Dermedt Oromra, és tisztítsd meg a Jégtörők Táborának környékét.',
    offer: [
      "Xar'Thul elbukott, az ég begyógyult – mégis fázom, gyermekem. A rúnakő újra világít, és ezúttal észak felé mutat: a Dermedt Oromra, ahol a rend egykor először zárta be az Űrt.",
      'Ott nyílt az Első Seb, a legrégebbi hasadék. Ha az még nyitva áll, a győzelmünk csak haladék. Menj előre, mi megyünk utánad – és ritkítsd meg, ami a tábor körül a hóban ólálkodik.',
    ],
    done: [
      'Ez hát a Jégtörők Tábora. A rend őrei innen indultak fel az Oromra, és ide tértek vissza – amíg volt, aki visszatérjen.',
      'Azok a lények nem az Űr szülöttei. Ez a hegy maga ébredt fel. Valami odafent nem akarja, hogy a jég megolvadjon.',
    ],
    reward: { xp: 12000, gold: 2000, item: 'rare' },
    objectives: (c) => [
      { t: 'Lépj az Útpontra, és utazz a Dermedt Oromra', ok: !!c.arrived || !!F().ch4 },
      { t: `Dérszülöttek legyőzve: ${Math.min(c.kills || 0, 10)}/10`, ok: (c.kills || 0) >= 10 },
    ],
    on(type, data, c) {
      if (type === 'area' && data === 'peak' && !c.arrived) { c.arrived = true; return 0; }
      if (type === 'kill' && data.type === 'frostling' && (c.kills || 0) < 10) { c.kills = (c.kills || 0) + 1; return 1; }
      return null;
    },
    target: (c) => (c.arrived || F().ch4 ? { area: 'peak', x: 2800, y: 4450 } : { area: 'peak', x: 2800, y: 5235 }),
  },
  v2: {
    main: true, chapter: 4, giver: 'vaelen', req: 'v1', name: 'A Nagymester Naplója',
    summary: 'Keresd meg Ilvar Nagymester naplójának 3 lapját a Néma Őrház romjai között.',
    offer: [
      'Ismerem ezt a helyet a rend krónikáiból. Nyugatra áll a Néma Őrház: ott élt Ilvar, az első Nagymester, aki az Első Sebet lezárta.',
      'A krónika szerint nem halt meg. Felment a csúcsra, és soha nem jött le. A naplóját az őrházban hagyta – három lapja biztosan megmaradt a jég alatt. Hozd el őket.',
    ],
    done: [
      '„Ha a rab meghal, a börtönőrre nincs többé szükség.” …Érted, mit jelent ez? Ilvar nem pecsétet tett a kapura. Ő maga lett a pecsét. Ezer éve áll ott, jégbe fagyva, és tartja zárva az Első Sebet.',
      "És mi megöltük a rabot. Xar'Thul halálával a kapu másik oldala kiürült – ami most Ilvarban ég, az már nem az Ezüstláng.",
    ],
    reward: { xp: 14000, gold: 2400, item: 'rare' },
    objectives: () => [{ t: `Naplólapok megtalálva: ${PAGES.filter((q) => F()[q.flag]).length}/3`, ok: PAGES.every((q) => F()[q.flag]) }],
    on: (type) => (type === 'relic' ? 0 : null),
    target() {
      const open = PAGES.filter((q) => !F()[q.flag]);
      const t = open.length ? nearest(open) : null;
      return t ? { area: 'peak', x: t.x, y: t.y } : null;
    },
  },
  v3: {
    main: true, chapter: 4, giver: 'vaelen', req: 'v2', name: 'A Dérhorgonyok',
    summary: 'Törd meg a 4 dérhorgonyt a Csillaghullás Kráterében.',
    offer: [
      'A napló utolsó lapja szerint Ilvar négy horgonyt vert a kráterbe, oda, ahol az égi jel lehullott: azok táplálják a jeget, amely őt életben tartja.',
      'Amíg állnak, a csúcsra vezető hágót áttörhetetlen fagy zárja el. Törd meg mind a négyet. Sajnálom, hogy ezt kell kérnem – a rend legnagyobb művét rombolod le.',
    ],
    done: [
      'Hallottad? Megroppant az egész hegy. A hágó megnyílt.',
      'Már csak egy valami áll közted és a csúcs között: az őr, akit Ilvar a saját jegéből faragott. Aldrik tudja, hogyan kell szólni hozzá – vagy hogyan kell hallgatni.',
    ],
    reward: { xp: 16000, gold: 2800, item: 'rare' },
    objectives: () => [{ t: `Dérhorgonyok megtörve: ${brokenCount(FROST_IDS)}/4`, ok: brokenCount(FROST_IDS) >= 4 }],
    on: (type) => (type === 'rift' ? 0 : null),
    target() {
      const open = FROST_ANCHORS.filter((a) => !G.riftsClosed[a.id]);
      const t = open.length ? nearest(open) : null;
      return t ? { area: 'peak', x: t.x, y: t.y } : null;
    },
  },
  v4: {
    main: true, chapter: 4, giver: 'aldrik', req: 'v3', name: 'A Hágó Őre',
    summary: 'Győzd le a Hágó Hallgatag Őrét a Zúgó Gleccser északi végén.',
    offer: [
      'A Hallgatag Őr. A mesterem mesélt róla: jégből van, és ezer éve senkit nem engedett fel a csúcsra. Sem ellenséget, sem barátot.',
      'Nem gonosz, gyermekem. Csak hűséges valakihez, aki már nincs. Ne gyűlöld, amikor ledöntöd.',
    ],
    done: [
      'Szóval szabad az út. Ülj le egy percre a tűzhöz. Nem, nem pihenni – csak hadd nézzelek meg még egyszer.',
      'Ilvar volt az első, aki négy kézzel szőtte a lángot. Te vagy az utolsó. Illő, hogy ti ketten fejezzétek be, amit a rend elkezdett.',
    ],
    reward: { xp: 18000, gold: 3200, item: 'rare' },
    objectives: () => [{ t: 'Győzd le a Hágó Hallgatag Őrét', ok: !!F().peakwarden }],
    on: (type, data) => (type === 'kill' && data.tag === 'peakwarden' ? 0 : null),
    target: () => ({ area: 'peak', x: 2800, y: 1250 }),
  },
  v5: {
    main: true, chapter: 4, giver: 'aldrik', req: 'v4', name: 'Az Első Láng',
    summary: 'Menj fel az Első Sebhez, és szabadítsd fel Ilvart, a Megfagyott Nagymestert.',
    offer: [
      'Odafent nem szörny vár, hanem egy ember, aki ezer évig tartotta a vállán a világot, és közben elfelejtette, miért. Nem fog megismerni. Ellenségnek lát majd, aki a kapuját jött betörni.',
      'Három alakja van: a mester, a vihar és a jég, ami a helyén maradt. Az utolsónál ne habozz. Ha ő elesik, az Első Seb vele együtt zárul be – végleg. Menj. És ezúttal is gyere haza.',
    ],
    done: [
      'Láttam a csúcsot a táborból. A fény nem kék volt, amikor kialudt… hanem ezüst. Megismert a végén, ugye? Tudtam.',
      'Nincs több kapu, gyermekem. Sem első, sem utolsó. A rendnek mostantól nem őrök kellenek, hanem tanítók – és azt hiszem, tudom, ki lesz az első.',
    ],
    reward: { xp: 30000, gold: 8000, legendary: true, ancient: true, item: 'set' },
    objectives: (c) => [
      { t: 'Menj fel az Első Sebhez', ok: !!c.visit || !!F().ilvar },
      { t: 'Szabadítsd fel Ilvart, a Megfagyott Nagymestert', ok: !!F().ilvar },
    ],
    on(type, data, c) {
      if (type === 'zone' && data === 'summit' && !c.visit) { c.visit = true; return 0; }
      return null;
    },
    target: () => ({ area: 'peak', x: 2800, y: 620 }),
  },
  w1: {
    chapter: 4, giver: 'mira', needFlag: 'ch4', name: 'Fagyott Szívek',
    summary: 'Győzz le 12 Jégszarvút úgy, hogy a társad melletted harcol.',
    offer: [
      'Láttad azokat a szarvas jószágokat? Jégszarvúak. Valaha a hegy csordái voltak – a fagy belülről ette meg őket.',
      'A társad érzi a szenvedésüket, azért olyan nyugtalan. Adjatok nekik nyugalmat, ketten együtt. Tizenkettő elég lesz, hogy a csorda megértse.',
    ],
    done: ['Nézd, hogy megnyugodott a kis barátod. Aki irgalmat tanul, az erősebb lesz tőle – tessék, ezt megérdemli.'],
    reward: { xp: 9000, gold: 1800, petPoint: 1 },
    objectives: (c) => [
      { t: 'Legyen melletted társ', ok: !!G.pet.active || !!G.compEnt },
      { t: `Jégszarvúak legyőzve a társaddal: ${Math.min(c.kills || 0, 12)}/12`, ok: (c.kills || 0) >= 12 },
    ],
    on(type, data, c) {
      if (type === 'kill' && data.type === 'icehorn' && companionAlive() && (c.kills || 0) < 12) { c.kills = (c.kills || 0) + 1; return 1; }
      return null;
    },
    target: () => ({ area: 'peak', x: 2400, y: 4300 }),
  },
  w2: {
    chapter: 4, giver: 'kovacs', needFlag: 'ch4', name: 'Csillagjég',
    summary: 'Hozz egy darab csillagjeget a Csillaghullás Kráterének vasládájából.',
    offer: [
      'Csillagvasat már hoztál nekem. De ahol az a csillag lehullott, ott a jég is más lett: nem olvad, és keményebb az acélnál. Csillagjégnek hívják.',
      'A rend őrei egy vasládában gyűjtötték a kráter közepén. Hozz belőle egy darabot, és olyasmit adok érte, amit nem kovácsolni szokás, hanem örökölni.',
    ],
    done: ['Hideg, mint a nagyanyám tekintete. Megér egy darabot a rend régi készleteiből – viseld egészséggel.'],
    reward: { xp: 9000, gold: 2000, item: 'set', item2: 'rare' },
    objectives: () => [{ t: 'Találd meg a csillagjeget a kráter vasládájában', ok: !!F().starice }],
    on: (type, data) => (type === 'chest' && data.special === 'starice' ? 0 : null),
    target: () => ({ area: 'peak', x: 4450, y: 2640 }),
  },
};

export const STORY4 = {
  intro4: {
    eyebrow: 'IV. fejezet', flag: 'story_intro4',
    title: 'A Dermedt Orom',
    button: 'Fel a hegyre',
    pages: [
      'Az Útpont fénye után a hideg úgy ér, mint egy ütés. Hó, szél és csend: ez a Dermedt Orom, a királyság északi pereme, ahová ezer éve nem járnak zarándokok.',
      'A rend legrégebbi krónikái szerint itt hasadt fel először az ég, és itt zárták be először az Űrt. A sebet, amely azóta is a csúcson tátong, úgy hívják: az Első Seb.',
      "Xar'Thul elbukott, de a hegy nem nyugodott meg – épp ellenkezőleg. A jég megindult, és ami benne aludt, felébredt. A válasz odafent vár, a felhők fölött.",
    ],
  },
  outro4: {
    eyebrow: 'A IV. fejezet vége', flag: 'story_outro4', after: ['Az Első Seb bezárult', 'A rend utolsó őre megpihenhet – Aldrik vár a táborban'],
    title: 'Ezüst a jég alatt',
    button: 'Vissza a világba',
    pages: [
      'A jég utoljára reped meg, és Ilvar térdre ereszkedik. A négy keze közül három élettelenül lóg – a negyedikkel a homlokodhoz ér, ahogy a rendben a mester érinti a tanítványt.',
      '„Négy kéz…” A hangja olyan, mint az olvadó hó. „Hát mégis maradt valaki. Akkor leteszem.” A szemében a kék fény ezüstre vált, aztán kialszik.',
      'Mögötte az Első Seb összezárul, mint egy fáradt szem. Ezer év óta először nem fúj a szél a csúcson. A felhők alatt, messze délen, tábortüzek égnek – és mind hazafelé mutatnak.',
    ],
  },
};
