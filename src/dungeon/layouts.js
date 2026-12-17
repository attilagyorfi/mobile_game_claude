// Cave layouts (pure data, carved by carve.js and furnished by dungeon.js).
// Every cave has its own floor plan: room shapes, corridor styles, a champion
// chamber half-way ("mid"), a hidden side room ("sec") and its own hazards.
// rooms: key -> [col, row, w, h, shape?]; links: [a, b, style?] (see carve.js)

const SHARD = { label: 'Dimenzió-szilánk felvétele', title: 'Dimenzió-szilánk', sub: 'Hideg, mint a csillagok közti űr', glow: 'dark' };

export const CAVE_LAYOUTS = {
  // a cross-shaped burial complex with a looped lower gallery
  catacomb: {
    name: 'Ősi Katakomba', cols: 36, rows: 28, theme: 'crypt', seed: 4041, chapter: 1, exit: { to: 'waste', x: 2450, y: 3046 }, enter: 'A rend halottai nyugtalanok',
    rooms: {
      ent: [2, 22, 5, 4], a: [10, 21, 6, 5, 'pill'], mid: [10, 12, 7, 6, 'cross'], c: [2, 12, 5, 4], b: [20, 13, 6, 5],
      e: [21, 22, 5, 4], d: [28, 13, 6, 6, 'round'], sec: [29, 22, 4, 3], boss: [24, 2, 9, 7], end: [15, 2, 5, 4],
    },
    links: [['ent', 'a'], ['a', 'mid', 'v'], ['mid', 'c', 'n'], ['mid', 'b'], ['b', 'e', 'v'], ['a', 'e', 'n'], ['b', 'd'], ['e', 'sec', 'n'], ['d', 'boss', 'v'], ['boss', 'end']],
    packs: {
      a: [4, ['skeleton', 'skeleton', 'skeleton', 'skeleton', 'hound']],
      b: [4, ['skeleton', 'skeleton', 'wraith', 'wraith', 'skeleton']],
      c: [4, ['skeleton', 'skeleton', 'skeleton']],
      d: [5, ['skeleton', 'skeleton', 'wraith', 'skeleton*', 'hound']],
      e: [5, ['hound', 'hound', 'hound', 'wraith']],
      boss: [5, ['skeleton', 'skeleton', 'skeleton', 'wraith']],
    },
    chests: [{ id: 'c1', room: 'c', type: 'wood', level: 4 }, { id: 'c2', room: 'e', type: 'iron', level: 5 }, { id: 'c3', room: 'sec', type: 'rune', level: 5 }],
    tombs: ['b', 'd', 'mid'],
    boss: { type: 'boneguard', name: 'Csontőr, a Katakomba Őre', tag: 'catGuard', L: 5 },
    pedestal: true,
  },
  // ragged natural caverns winding around an oval heart chamber
  rift: {
    name: 'A Hasadék Barlangja', cols: 40, rows: 30, theme: 'rift', seed: 9092, chapter: 1, exit: { to: 'waste', x: 4050, y: 2046 }, enter: 'A levegő is idegen itt…',
    rooms: {
      ent: [2, 24, 5, 4], a: [10, 22, 7, 6, 'cave'], b: [9, 12, 6, 6, 'cave'], c: [2, 13, 4, 4], mid: [18, 13, 7, 6, 'round'],
      d: [19, 3, 6, 6, 'cave'], sec: [9, 3, 5, 4], e: [21, 23, 6, 4], f: [30, 19, 7, 7, 'cave'], boss: [29, 6, 9, 8, 'round'], end: [31, 1, 4, 3],
    },
    links: [['ent', 'a'], ['a', 'b', 'v'], ['b', 'c', 'n'], ['b', 'mid'], ['mid', 'd', 'v'], ['d', 'sec', 'n'], ['a', 'e'], ['e', 'f'], ['mid', 'f'], ['f', 'boss'], ['boss', 'end']],
    packs: {
      a: [7, ['scout', 'scout', 'scout', 'hound', 'hound']],
      b: [7, ['wraith', 'wraith', 'wraith', 'scout', 'scout']],
      c: [7, ['hound', 'hound', 'hound']],
      d: [8, ['scout', 'scout', 'scout', 'wraith*', 'hound', 'hound']],
      e: [8, ['skeleton', 'skeleton', 'skeleton', 'wraith', 'wraith']],
      f: [8, ['hound*', 'hound', 'hound', 'scout', 'scout', 'scout']],
      boss: [8, ['scout', 'scout', 'wraith', 'wraith']],
    },
    chests: [{ id: 'x1', room: 'c', type: 'iron', level: 8 }, { id: 'x2', room: 'boss', type: 'rune', level: 9, corner: true }, { id: 'x3', room: 'sec', type: 'wood', level: 8 }],
    vents: { rooms: ['mid', 'f'], kind: 'dark' },
    boss: { type: 'riftwarden', name: 'Xal’Thur, a Hasadék Őrzője', tag: 'riftGuard', L: 8, hpMul: 1.35 },
  },
  // a temple: pillared nave with two wings, the guardian waits behind the round choir
  sanctum: {
    name: 'A Rend Rejtett Szentélye', cols: 38, rows: 28, theme: 'sanctum', seed: 5151, chapter: 2,
    exit: { to: 'marsh', x: 780, y: 3846 }, enter: 'A falak még őrzik az Ezüstláng fényét',
    rooms: {
      ent: [16, 23, 6, 4], a: [15, 15, 8, 6, 'pill'], b: [4, 15, 7, 6, 'pill'], c: [4, 6, 6, 5], lib: [27, 15, 7, 6, 'lib'],
      d: [28, 6, 7, 5, 'cross'], mid: [15, 8, 8, 5, 'round'], sec: [1, 23, 4, 3], boss: [13, 1, 12, 5], end: [32, 1, 4, 3],
    },
    links: [['ent', 'a', 'w'], ['a', 'b'], ['a', 'lib'], ['b', 'c', 'v'], ['lib', 'd', 'v'], ['c', 'mid'], ['d', 'mid'], ['a', 'mid', 'n'], ['b', 'sec', 'n'], ['mid', 'boss', 'w'], ['boss', 'end']],
    packs: {
      a: [11, ['skeleton', 'skeleton', 'wraith', 'summoner']],
      b: [11, ['knight', 'skeleton', 'skeleton', 'wraith']],
      c: [11, ['wraith', 'wraith', 'wraith']],
      d: [12, ['knight', 'knight', 'summoner*', 'skeleton']],
      lib: [12, ['summoner', 'summoner', 'wraith', 'wraith']],
      boss: [12, ['knight', 'knight', 'skeleton']],
    },
    chests: [{ id: 'z1', room: 'c', type: 'iron', level: 11 }, { id: 'z2', room: 'lib', type: 'wood', level: 11 }, { id: 'z3', room: 'boss', type: 'rune', level: 12, corner: true }, { id: 'z4', room: 'sec', type: 'iron', level: 12 }],
    boss: { type: 'sanctumguard', name: 'A Szentély Megszállt Őre', tag: 'sanctumGuard', L: 12, hpMul: 1.7 },
    npcs: [{ id: 'vaelen', room: 'end', fx: 0.5, fy: 0.78, when: (F) => !!F.sanctumGuard && !F.vaelenMet }],
  },
  // flooded halls descending from the north-west, black water in every chamber
  drowned: {
    name: 'Elárasztott Kripta', cols: 40, rows: 30, theme: 'flood', seed: 6262, chapter: 2,
    exit: { to: 'marsh', x: 4350, y: 3796 }, enter: 'Fekete víz csöpög a boltívekről',
    rooms: {
      ent: [2, 3, 5, 4], a: [10, 2, 8, 5], b: [10, 11, 6, 6, 'round'], c: [2, 12, 4, 4], e: [21, 3, 7, 4], mid: [20, 11, 8, 6, 'cross'],
      d: [10, 21, 8, 6, 'pill'], sec: [2, 23, 4, 4], f: [22, 21, 7, 6, 'cave'], boss: [31, 18, 8, 9], end: [33, 10, 5, 4],
    },
    links: [['ent', 'a'], ['a', 'b', 'v'], ['b', 'c', 'n'], ['a', 'e'], ['e', 'mid', 'v'], ['b', 'mid'], ['b', 'd', 'v'], ['d', 'sec', 'n'], ['d', 'f', 'w'], ['mid', 'f', 'v'], ['f', 'boss'], ['boss', 'end']],
    packs: {
      a: [13, ['bog', 'bog', 'bog', 'skeleton', 'skeleton']],
      b: [13, ['wraith', 'wraith', 'summoner', 'bog']],
      c: [13, ['hunter', 'hunter', 'hunter']],
      d: [14, ['knight', 'knight', 'bog*', 'summoner']],
      e: [13, ['bog', 'bog', 'bog', 'bog']],
      f: [14, ['hunter*', 'hunter', 'summoner', 'summoner']],
      boss: [14, ['bog', 'bog', 'knight', 'knight']],
    },
    chests: [{ id: 'd1', room: 'c', type: 'iron', level: 13 }, { id: 'd2', room: 'e', type: 'wood', level: 13 }, { id: 'd3', room: 'boss', type: 'rune', level: 14, corner: true }, { id: 'd4', room: 'sec', type: 'iron', level: 14 }],
    pools: ['a', 'b', 'mid', 'd', 'f', 'boss'],
    boss: { type: 'cryptlord', name: 'Morvath, a Vízbefúlt Sírőr', tag: 'cryptLord', L: 14, hpMul: 1.9 },
    relic: { ...SHARD, flag: 'shard1', need: 'cryptLord', needMsg: 'A Vízbefúlt Sírőr ereje védi a szilánkot – előbb őt kell legyőznöd' },
  },
  // a library: reading halls cut up by rows of shelves
  archive: {
    name: 'A Rend Ősi Levéltára', cols: 40, rows: 30, theme: 'archive', seed: 7373, chapter: 3,
    exit: { to: 'capital', x: 620, y: 4046 }, enter: 'Por, pergamen és suttogó árnyak',
    rooms: {
      ent: [2, 24, 5, 4], a: [10, 22, 8, 6, 'lib'], b: [10, 12, 8, 6, 'lib'], c: [2, 13, 5, 4], lib: [22, 23, 8, 5, 'lib'], d: [22, 12, 7, 6, 'pill'],
      e: [32, 14, 6, 7], mid: [11, 3, 7, 5, 'round'], sec: [2, 3, 5, 4], boss: [30, 2, 9, 8], end: [22, 2, 5, 4],
    },
    links: [['ent', 'a'], ['a', 'b', 'v'], ['b', 'c', 'n'], ['b', 'd'], ['a', 'lib'], ['lib', 'e'], ['d', 'e'], ['b', 'mid', 'v'], ['mid', 'sec', 'n'], ['e', 'boss', 'v'], ['boss', 'end']],
    packs: {
      a: [18, ['paladin', 'skeleton', 'skeleton', 'wraith']],
      b: [18, ['summoner', 'summoner', 'paladin', 'wraith']],
      c: [18, ['wraith', 'wraith', 'wraith', 'devourer']],
      d: [19, ['paladin', 'paladin', 'devourer*']],
      lib: [19, ['summoner', 'devourer', 'wraith', 'wraith']],
      e: [19, ['ripper', 'ripper', 'paladin']],
      boss: [19, ['paladin', 'paladin', 'summoner']],
    },
    chests: [{ id: 'v1', room: 'c', type: 'iron', level: 18 }, { id: 'v2', room: 'lib', type: 'iron', level: 19 }, { id: 'v3', room: 'boss', type: 'rune', level: 19, corner: true }, { id: 'v4', room: 'sec', type: 'iron', level: 19 }],
    boss: { type: 'archivist', name: 'Az Utolsó Levéltáros', tag: 'archivist', L: 19, hpMul: 2.3 },
    relic: { label: 'A Négy Kéz Kódexének felvétele', title: 'A Négy Kéz Kódexe', sub: 'A lapok maguktól fordulnak – a rend végső varázslata a tiéd', glow: 'gold', flag: 'codex', need: 'archivist', needMsg: 'A Levéltáros szelleme őrzi a kódexet – előbb őt kell legyőznöd' },
  },
  // workshops around a central crucible, fire vents in the floor
  voidforge: {
    name: 'Az Űr Kohója', cols: 42, rows: 30, theme: 'forge', seed: 8484, chapter: 3,
    exit: { to: 'capital', x: 5000, y: 4046 }, enter: 'A falak lüktetnek, mint egy idegen szív',
    rooms: {
      ent: [2, 13, 5, 4], a: [10, 11, 7, 7, 'round'], b: [10, 2, 7, 5], c: [2, 3, 5, 4], d: [20, 2, 8, 6, 'pill'], mid: [21, 12, 7, 6, 'cross'],
      e: [11, 22, 8, 5], sec: [2, 23, 5, 4], f: [22, 22, 8, 6, 'cave'], boss: [32, 10, 9, 9, 'round'], end: [34, 2, 5, 4],
    },
    links: [['ent', 'a'], ['a', 'b', 'v'], ['b', 'c', 'n'], ['b', 'd'], ['a', 'e', 'v'], ['e', 'sec', 'n'], ['e', 'f'], ['d', 'mid', 'v'], ['a', 'mid', 'n'], ['f', 'mid', 'v'], ['mid', 'boss', 'w'], ['boss', 'end']],
    packs: {
      a: [20, ['voidling', 'voidling', 'voidling', 'voidling', 'ripper']],
      b: [20, ['devourer', 'devourer', 'voidling', 'voidling']],
      c: [20, ['ripper', 'ripper', 'ripper']],
      d: [21, ['paladin', 'paladin', 'devourer*', 'voidling']],
      e: [20, ['voidling', 'voidling', 'voidling', 'voidling', 'voidling']],
      f: [21, ['ripper*', 'ripper', 'devourer', 'devourer']],
      boss: [21, ['ripper', 'ripper', 'paladin', 'paladin']],
    },
    chests: [{ id: 'u1', room: 'c', type: 'iron', level: 20 }, { id: 'u2', room: 'e', type: 'iron', level: 20 }, { id: 'u3', room: 'boss', type: 'rune', level: 21, corner: true }, { id: 'u4', room: 'sec', type: 'iron', level: 21 }],
    vents: { rooms: ['a', 'mid', 'f', 'd'], kind: 'fire' },
    boss: { type: 'forgelord', name: 'Kharzul, a Kohó Mestere', tag: 'forgeLord', L: 21, hpMul: 2.6 },
    relic: { label: 'Az Űrmag kioltása', title: 'Az Űr Kohója elnémult', sub: 'A három pecsét védtelen maradt a Királyi Sétányon', glow: 'dark', flag: 'voidcore', need: 'forgeLord', needMsg: 'A Kohó Mestere táplálja a magot – előbb őt kell legyőznöd' },
  },
  // endgame: a ring of caverns around a heart chamber, re-rolled on every visit (see prepareEndless in dungeon.js)
  endless: {
    name: 'Dimenzió-hasadék', cols: 46, rows: 30, theme: 'rift', seed: 9595, chapter: 3, endless: true,
    exit: { to: 'capital', x: 2890, y: 5350 }, enter: 'A mélység válaszol',
    rooms: {
      ent: [18, 25, 6, 4], a: [8, 19, 7, 6, 'cave'], b: [3, 10, 6, 6, 'cave'], c: [9, 2, 6, 5], d: [19, 3, 7, 5, 'round'], mid: [17, 12, 8, 6, 'round'],
      f: [28, 3, 6, 6, 'cave'], e: [27, 19, 7, 6, 'cave'], boss: [36, 10, 9, 9, 'round'], end: [38, 2, 5, 4],
    },
    links: [['ent', 'a'], ['a', 'b', 'v'], ['b', 'c', 'v'], ['c', 'd'], ['d', 'f'], ['f', 'e', 'v'], ['e', 'ent'], ['d', 'mid', 'v'], ['mid', 'ent', 'nv'], ['e', 'boss'], ['f', 'boss', 'v'], ['boss', 'end']],
    packs: { a: [20, ['voidling']], b: [20, ['voidling']], c: [20, ['voidling']], d: [20, ['voidling']], e: [20, ['voidling']], f: [20, ['voidling']], boss: [20, ['voidling']] },
    chests: [{ id: 'e1', room: 'c', type: 'iron', level: 20 }, { id: 'e2', room: 'e', type: 'iron', level: 20 }, { id: 'e3', room: 'boss', type: 'rune', level: 20, corner: true }],
    vents: { rooms: ['mid'], kind: 'dark' },
    boss: { type: 'riftwarden', name: 'A Hasadék Őre', tag: 'endlessBoss', L: 21, hpMul: 2 },
  },
};
