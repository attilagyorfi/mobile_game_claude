// Pure data for the later chapters: outdoor map specs (built by outdoor.js)
// and cave layouts (built by dungeon.js). No game logic lives here.

const SHARD = { label: 'Dimenzió-szilánk felvétele', title: 'Dimenzió-szilánk', sub: 'Hideg, mint a csillagok közti űr', glow: 'dark' };

// [x, y, level, types ('*' = elite), patrol target?, { name, tag } for the elite?]
const MARSH_PACKS = [
  // cursed bog
  [2600, 4150, 10, ['bog', 'bog', 'skeleton']],
  [2250, 4000, 10, ['bog', 'bog', 'bog']],
  [2950, 3950, 10, ['hound', 'hound', 'bog']],
  [2500, 3650, 10, ['bog', 'bog', 'wraith', 'wraith']],
  [2050, 3600, 10, ['skeleton', 'skeleton', 'bog', 'summoner']],
  [3050, 3550, 11, ['bog*', 'bog', 'bog']],
  [1650, 3350, 11, ['hound', 'hound', 'hound', 'summoner']],
  [2300, 3150, 11, ['bog', 'bog', 'summoner', 'wraith']],
  [3350, 3260, 11, ['hunter', 'hunter', 'bog*']],
  [2900, 2950, 11, ['bog', 'bog', 'bog', 'wraith']],
  [1500, 3850, 10, ['skeleton', 'skeleton', 'skeleton', 'bog']],
  [3650, 3600, 11, ['summoner*', 'bog', 'bog']],
  [980, 3880, 11, ['skeleton', 'wraith', 'wraith', 'summoner']],
  [4150, 3850, 12, ['bog', 'bog', 'hunter', 'hunter']],
  [3900, 3150, 12, ['hound', 'hound', 'hunter']],
  [1250, 3000, 11, ['bog', 'bog', 'hound', 'hound'], [1700, 2900]],
  // broken bastion
  [1500, 2350, 12, ['knight', 'knight', 'skeleton']],
  [1100, 2480, 12, ['knight', 'skeleton', 'skeleton', 'summoner']],
  [800, 2150, 12, ['knight', 'knight', 'summoner']],
  [1100, 2060, 13, ['hunter*', 'knight', 'knight'], null, { name: 'Szilánkőr', tag: 'shard2' }],
  [1400, 1800, 13, ['knight', 'knight', 'summoner', 'hunter']],
  [850, 1750, 13, ['knight', 'skeleton', 'skeleton', 'skeleton']],
  [1150, 1650, 13, ['summoner', 'summoner', 'knight*']],
  [600, 2450, 13, ['hunter', 'hunter', 'hunter']],
  [1750, 2050, 12, ['skeleton', 'skeleton', 'knight'], [1950, 2350]],
  // field of torn anchors
  [3600, 1890, 13, ['hunter', 'hunter', 'summoner']],
  [4300, 1940, 14, ['summoner', 'summoner', 'knight']],
  [3750, 2540, 14, ['hunter', 'hunter', 'hunter', 'wraith']],
  [4400, 2590, 14, ['knight*', 'summoner', 'hunter']],
  [3950, 2120, 14, ['hunter', 'wraith', 'wraith', 'summoner']],
  [3400, 2250, 13, ['knight', 'knight', 'hunter']],
  [4580, 2150, 14, ['hunter*', 'hunter']],
  [4100, 1500, 14, ['summoner', 'wraith', 'wraith', 'wraith']],
  [3550, 1400, 13, ['hound', 'hound', 'hunter', 'hunter']],
  // road to the obsidian court
  [2600, 1500, 15, ['knight', 'knight', 'summoner', 'hunter']],
  [2250, 1150, 15, ['hunter', 'hunter', 'hunter', 'summoner']],
  [2950, 1150, 15, ['knight*', 'knight', 'summoner']],
  [3080, 520, 15, ['summoner', 'summoner', 'wraith']],
  [2050, 700, 15, ['hunter', 'hunter', 'knight']],
  // wilderness
  [700, 3100, 12, ['bog', 'bog', 'hound', 'hound']],
  [450, 1400, 13, ['wraith', 'wraith', 'wraith', 'summoner']],
  [1800, 1300, 14, ['knight', 'hunter', 'hunter']],
  [1700, 700, 14, ['summoner', 'wraith', 'wraith', 'knight']],
  [4600, 3300, 13, ['bog', 'bog', 'bog*']],
  [4500, 4300, 12, ['hound', 'hound', 'hound', 'hound']],
  [3600, 4500, 11, ['skeleton', 'skeleton', 'bog', 'bog']],
  [1300, 4500, 10, ['skeleton', 'skeleton', 'hound']],
  [4700, 1100, 14, ['hunter', 'hunter', 'summoner*']],
  [700, 800, 14, ['knight', 'knight', 'knight']],
];

const MARSH = {
  id: 'marsh', name: 'Az Árnyékláp', chapter: 2, w: 5200, h: 5200, seed: 31337, ground: 'marsh',
  dark: 0.94, lightR: 470, mapTint: '#27302a', ambient: 'marsh',
  camp: { x: 2600, y: 4750, r: 320 }, gate: -Math.PI / 2,
  start: { x: 2600, y: 4835 }, waypoint: { x: 2470, y: 4905 },
  tents: [[-190, -110], [200, -125, 1], [-205, 120]],
  npcs: [
    { id: 'aldrik', x: 2520, y: 4705 }, { id: 'mira', x: 2690, y: 4700 }, { id: 'kovacs', x: 2700, y: 4850 },
    { id: 'vaelen', x: 2600, y: 4625, when: (F) => !!F.vaelenMet },
  ],
  zones: [
    { id: 'tcamp', name: 'Őrtorony Tábora', x: 2600, y: 4750, r: 320, tint: '#6a5a3a', safe: true },
    { id: 'court', name: 'Obszidián Udvar', x: 2600, y: 650, r: 430, tint: '#3a2248' },
    { id: 'bastion', name: 'Megtört Bástya', x: 1100, y: 2100, r: 640, tint: '#4a4644' },
    { id: 'anchors', name: 'Szakadt Horgonyok Mezeje', x: 3950, y: 2050, r: 720, tint: '#3c2c4c' },
    { id: 'bog', name: 'Elátkozott Lápvidék', x: 2550, y: 3450, r: 1050, tint: '#1d3a34' },
  ],
  arena: { x: 2600, y: 650, r: 250, color: '176,76,255' },
  arenaBoss: { type: 'vorgath', quest: 'n5', flag: 'vorgath', L: 16 },
  roads: [
    [[2600, 4410], [2600, 3900], [2500, 3300], [2600, 2700]],
    [[2600, 2700], [1900, 2400], [1350, 2200]],
    [[2600, 2700], [3300, 2350], [3700, 2150]],
    [[2600, 2700], [2600, 1800], [2600, 1000]],
  ],
  mouths: [
    { x: 780, y: 3750, to: 'sanctum', label: 'Belépés: A Rend Rejtett Szentélye' },
    { x: 4350, y: 3700, to: 'drowned', label: 'Belépés: Elárasztott Kripta', rift: true },
  ],
  rifts: [
    { id: 'a1', kind: 'anchor', x: 3600, y: 1750 }, { id: 'a2', kind: 'anchor', x: 4300, y: 1800 },
    { id: 'a3', kind: 'anchor', x: 3750, y: 2400 }, { id: 'a4', kind: 'anchor', x: 4400, y: 2450 },
  ],
  relics: [{ ...SHARD, flag: 'shard3', x: 3350, y: 3180 }],
  chests: [
    { id: 'm1', type: 'wood', x: 2300, y: 4150, level: 10 }, { id: 'm2', type: 'wood', x: 3050, y: 3850, level: 10 },
    { id: 'm3', type: 'iron', x: 1900, y: 3300, level: 11 }, { id: 'm4', type: 'iron', x: 3000, y: 2900, level: 11 },
    { id: 'm5', type: 'wood', x: 1500, y: 3950, level: 10 }, { id: 'm6', type: 'iron', x: 820, y: 1780, level: 12, special: 'plans' },
    { id: 'm7', type: 'iron', x: 1350, y: 1700, level: 13 }, { id: 'm8', type: 'rune', x: 700, y: 2500, level: 13 },
    { id: 'm9', type: 'iron', x: 4000, y: 2050, level: 14 }, { id: 'm10', type: 'wood', x: 4500, y: 3000, level: 13 },
    { id: 'm11', type: 'rune', x: 3080, y: 440, level: 15 }, { id: 'm12', type: 'wood', x: 900, y: 4400, level: 10 },
  ],
  pools: [{ zone: 'bog', count: 46, r: [90, 190] }],
  scatter: [
    { spr: 'trees', kind: 'tree', count: 150, minD: 118, zone: 'bog', cr: 12, scale: [0.8, 1.35] },
    { spr: 'trees', kind: 'tree', count: 130, minD: 190, cr: 12, scale: [0.8, 1.3] },
    { spr: 'reeds', kind: 'reed', count: 130, minD: 38, zone: 'bog', pool: true, scale: [0.8, 1.3] },
    { spr: 'rocks', kind: 'rock', count: 40, minD: 100, cr: 34, scale: [0.7, 1.3] },
    { spr: 'obsidian', kind: 'spike', count: 26, minD: 112, zone: 'anchors', cr: 22, scale: [0.8, 1.3] },
    { spr: 'ruins', kind: 'ruin', count: 16, minD: 90, zone: 'bastion', cr: 26, scale: [0.9, 1.2], spread: 1.1 },
  ],
  blotches: [
    { zone: 'bog', kind: 'shadow', n: 14, a: 0.5 }, { zone: 'bog', kind: 'dust', n: 10, a: 0.22 },
    { zone: 'anchors', kind: 'shadow', n: 12, a: 0.6 }, { zone: 'court', kind: 'shadow', n: 8, a: 0.6 },
  ],
  packs: MARSH_PACKS,
  build(a, P, rng, zone) {
    const C = a.camp;
    P('tower', 'tower', C.x + 215, C.y + 80, 1, 44);
    P('anvil', 'anvil', 2752, 4856, 1.1, 16);
    P('banner', 'banners', C.x - 60, C.y - 250, 1, 6);
    // the broken bastion: a ring of crumbling walls with three towers
    const B = zone('bastion');
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      if (i === 4 || i === 5 || i === 13) continue; // breaches
      const x = B.x + Math.cos(ang) * 390, y = B.y + Math.sin(ang) * 350;
      if (i % 6 === 0) P('tower', 'tower', x, y, 1, 46);
      else P('wall', rng() < 0.4 ? 'wall0' : rng() < 0.5 ? 'wall1' : 'wall2', x, y, 1, 0, rng() < 0.5, [[-50, 30], [0, 34], [50, 30]]);
    }
    P('banner', 'banners', B.x - 40, B.y - 40, 1, 6);
    P('banner', 'banner1', B.x + 150, B.y + 90, 1, 6);
    // obsidian court: a crown of glowing shards
    const R = a.arena;
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.2;
      if (Math.abs(ang - Math.PI / 2) < 0.4) continue; // entrance from the south
      P('spike', i % 2 ? 'obs0' : 'obs1', R.x + Math.cos(ang) * (R.r + 70), R.y + Math.sin(ang) * (R.r + 70), 1.2, 24);
    }
  },
};

export const OUTDOOR_SPECS = [MARSH];

/** Waypoint network: one stone in every chapter camp. */
export const WAYPOINTS = [
  { area: 'waste', chapter: 'I. fejezet', name: 'A Kies Puszta', camp: 'Menedéktábor', open: () => true },
  { area: 'marsh', chapter: 'II. fejezet', name: 'Az Árnyékláp', camp: 'Őrtorony Tábora', open: (F) => !!F.malakor || !!F.wp2, lock: 'Megnyílik, ha legyőzted Malakort' },
];

// ---------- caves ----------
// rooms: [col, row, width, height] in cells (see dungeon.js)
const RIFT_ROOMS = { ent: [2, 22, 5, 4], a: [10, 20, 7, 6], b: [9, 10, 6, 6], c: [2, 11, 4, 4], d: [19, 12, 7, 6], e: [20, 22, 6, 4], f: [29, 16, 6, 6], boss: [27, 3, 9, 8], end: [19, 3, 4, 4] };
const RIFT_LINKS = [['ent', 'a'], ['a', 'b'], ['b', 'c'], ['b', 'd'], ['a', 'e'], ['d', 'f'], ['e', 'f'], ['f', 'boss'], ['boss', 'end']];

export const DUNGEON_LAYOUTS = {
  sanctum: {
    name: 'A Rend Rejtett Szentélye', cols: 36, rows: 26, theme: 'sanctum', seed: 5151, chapter: 2,
    exit: { to: 'marsh', x: 780, y: 3846 }, enter: 'A falak még őrzik az Ezüstláng fényét',
    rooms: { ent: [2, 20, 5, 4], a: [10, 19, 7, 5], b: [10, 10, 6, 5], c: [2, 10, 5, 5], d: [20, 11, 7, 6], lib: [20, 20, 6, 4], boss: [24, 2, 9, 7], end: [15, 2, 5, 4] },
    links: [['ent', 'a'], ['a', 'b'], ['b', 'c'], ['b', 'd'], ['a', 'lib'], ['lib', 'd'], ['d', 'boss'], ['boss', 'end']],
    packs: {
      a: [11, ['skeleton', 'skeleton', 'wraith', 'summoner']],
      b: [11, ['knight', 'skeleton', 'skeleton', 'wraith']],
      c: [11, ['wraith', 'wraith', 'wraith']],
      d: [12, ['knight', 'knight', 'summoner*', 'skeleton']],
      lib: [12, ['summoner', 'summoner', 'wraith', 'wraith']],
      boss: [12, ['knight', 'knight', 'skeleton']],
    },
    chests: [{ id: 'z1', room: 'c', type: 'iron', level: 11 }, { id: 'z2', room: 'lib', type: 'wood', level: 11 }, { id: 'z3', room: 'boss', type: 'rune', level: 12, corner: true }],
    boss: { type: 'boss', name: 'A Szentély Megszállt Őre', tag: 'sanctumGuard', L: 12, hpMul: 1.7 },
    npcs: [{ id: 'vaelen', room: 'end', fx: 0.5, fy: 0.78, when: (F) => !!F.sanctumGuard && !F.vaelenMet }],
  },
  drowned: {
    name: 'Elárasztott Kripta', cols: 38, rows: 28, theme: 'flood', seed: 6262, chapter: 2,
    exit: { to: 'marsh', x: 4350, y: 3796 }, enter: 'Fekete víz csöpög a boltívekről',
    rooms: RIFT_ROOMS, links: RIFT_LINKS,
    packs: {
      a: [13, ['bog', 'bog', 'bog', 'skeleton', 'skeleton']],
      b: [13, ['wraith', 'wraith', 'summoner', 'bog']],
      c: [13, ['hunter', 'hunter', 'hunter']],
      d: [14, ['knight', 'knight', 'bog*', 'summoner']],
      e: [13, ['bog', 'bog', 'bog', 'bog']],
      f: [14, ['hunter*', 'hunter', 'summoner', 'summoner']],
      boss: [14, ['bog', 'bog', 'knight', 'knight']],
    },
    chests: [{ id: 'd1', room: 'c', type: 'iron', level: 13 }, { id: 'd2', room: 'e', type: 'wood', level: 13 }, { id: 'd3', room: 'boss', type: 'rune', level: 14, corner: true }],
    boss: { type: 'boss', variant: 'rift', name: 'Morvath, a Vízbefúlt Sírőr', tag: 'cryptLord', L: 14, hpMul: 1.9 },
    relic: { ...SHARD, flag: 'shard1', need: 'cryptLord', needMsg: 'A Vízbefúlt Sírőr ereje védi a szilánkot – előbb őt kell legyőznöd' },
  },
};
