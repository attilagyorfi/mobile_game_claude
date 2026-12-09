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

// ---------- Chapter III: the fallen capital ----------
const CAPITAL_PACKS = [
  // abandoned market
  [2800, 4500, 17, ['voidling', 'voidling', 'voidling', 'skeleton']],
  [2400, 4300, 17, ['paladin', 'voidling', 'voidling']],
  [3250, 4250, 17, ['knight', 'knight', 'summoner']],
  [2800, 3950, 18, ['voidling', 'voidling', 'voidling', 'devourer']],
  [2250, 3750, 18, ['paladin', 'paladin', 'skeleton', 'skeleton']],
  [3350, 3700, 18, ['ripper', 'ripper', 'voidling']],
  [2650, 3400, 18, ['devourer', 'voidling', 'voidling', 'voidling']],
  [3100, 3350, 18, ['paladin*', 'knight', 'knight']],
  [1900, 4150, 17, ['hound', 'hound', 'voidling', 'voidling']],
  [3750, 4150, 17, ['wraith', 'wraith', 'devourer']],
  [2050, 3350, 18, ['ripper', 'voidling', 'voidling', 'voidling'], [2500, 3250]],
  // smouldering cathedral quarter
  [1500, 3250, 18, ['paladin', 'paladin', 'summoner']],
  [1000, 3200, 19, ['paladin', 'wraith', 'wraith', 'wraith']],
  [650, 2800, 19, ['devourer', 'voidling', 'voidling', 'voidling']],
  [1150, 2700, 19, ['paladin*', 'paladin', 'summoner', 'summoner'], null, { name: 'Az Utolsó Lovagparancsnok', tag: 'commander' }],
  [1650, 2650, 19, ['knight', 'knight', 'paladin']],
  [800, 2300, 19, ['wraith', 'wraith', 'devourer', 'devourer']],
  [1350, 2200, 19, ['paladin', 'paladin', 'ripper']],
  [1750, 2150, 19, ['ripper', 'ripper', 'ripper']],
  [500, 3350, 19, ['skeleton', 'skeleton', 'skeleton', 'paladin']],
  [1250, 3600, 18, ['voidling', 'voidling', 'voidling', 'voidling', 'devourer']],
  // black citadel
  [4000, 3150, 19, ['ripper', 'ripper', 'devourer']],
  [4500, 3200, 19, ['paladin', 'paladin', 'ripper']],
  [4950, 2850, 20, ['devourer', 'devourer', 'voidling', 'voidling']],
  [4450, 2600, 20, ['ripper*', 'ripper', 'paladin', 'devourer']],
  [3950, 2550, 20, ['paladin', 'knight', 'knight', 'summoner']],
  [4850, 2300, 20, ['ripper', 'ripper', 'voidling', 'voidling']],
  [4300, 2100, 20, ['devourer*', 'voidling', 'voidling', 'voidling']],
  [3850, 2050, 20, ['paladin', 'paladin', 'paladin']],
  [5050, 3400, 20, ['hunter', 'hunter', 'ripper', 'ripper']],
  [4600, 3650, 19, ['voidling', 'voidling', 'voidling', 'voidling', 'voidling']],
  // royal promenade
  [2800, 2700, 20, ['paladin', 'paladin', 'devourer']],
  [2400, 2350, 20, ['ripper', 'ripper', 'voidling', 'voidling']],
  [3200, 2350, 20, ['devourer', 'devourer', 'paladin']],
  [2300, 1900, 21, ['paladin*', 'paladin', 'ripper']],
  [3300, 1900, 21, ['ripper*', 'ripper', 'devourer']],
  [2800, 2050, 21, ['devourer', 'voidling', 'voidling', 'voidling', 'voidling']],
  [2500, 1500, 21, ['paladin', 'ripper', 'ripper']],
  [3100, 1500, 21, ['devourer', 'devourer', 'ripper']],
  [2800, 1250, 22, ['paladin*', 'paladin', 'devourer', 'ripper']],
  // outskirts
  [900, 4500, 17, ['hound', 'hound', 'hound', 'skeleton']],
  [4700, 4600, 17, ['skeleton', 'skeleton', 'voidling', 'voidling']],
  [3900, 4900, 17, ['wraith', 'wraith', 'voidling']],
  [1700, 4900, 17, ['skeleton', 'skeleton', 'knight']],
  [600, 1500, 20, ['wraith', 'wraith', 'wraith', 'devourer']],
  [1500, 1200, 20, ['ripper', 'ripper', 'paladin']],
  [900, 700, 21, ['devourer', 'devourer', 'voidling', 'voidling']],
  [4200, 1200, 21, ['paladin', 'paladin', 'ripper*']],
  [5000, 1500, 21, ['ripper', 'ripper', 'ripper', 'devourer']],
  [4700, 700, 21, ['voidling', 'voidling', 'voidling', 'voidling', 'devourer']],
  [1900, 650, 21, ['paladin', 'devourer', 'ripper']],
  [3700, 650, 21, ['paladin', 'devourer', 'ripper']],
];

const CAPITAL = {
  id: 'capital', name: 'A Bukott Főváros', chapter: 3, w: 5600, h: 5600, seed: 90210, ground: 'city',
  dark: 0.95, lightR: 480, mapTint: '#2c2a30', ambient: 'city', roadGaps: 0.08,
  camp: { x: 2800, y: 5150, r: 320 }, gate: -Math.PI / 2,
  start: { x: 2800, y: 5235 }, waypoint: { x: 2670, y: 5305 }, riftGate: { x: 2960, y: 5330 },
  tents: [[-190, -110], [200, -125, 1], [-205, 120]],
  npcs: [
    { id: 'aldrik', x: 2720, y: 5105 }, { id: 'mira', x: 2890, y: 5100 }, { id: 'kovacs', x: 2900, y: 5250 },
    { id: 'vaelen', x: 2800, y: 5025 },
  ],
  zones: [
    { id: 'ccamp', name: 'Menekültek Udvara', x: 2800, y: 5150, r: 320, tint: '#6a5a3a', safe: true },
    { id: 'throne', name: 'Az Űr Trónterme', x: 2800, y: 620, r: 460, tint: '#4a1c3c' },
    { id: 'promenade', name: 'Királyi Sétány', x: 2800, y: 1950, r: 760, tint: '#4a4250' },
    { id: 'cathedral', name: 'Hamvadó Katedrális-negyed', x: 1150, y: 2750, r: 800, tint: '#5a3a2a' },
    { id: 'citadel', name: 'Fekete Citadella', x: 4450, y: 2700, r: 800, tint: '#26222e' },
    { id: 'market', name: 'Elhagyott Piactér', x: 2800, y: 3900, r: 900, tint: '#3c3a36' },
  ],
  arena: { x: 2800, y: 620, r: 270, color: '255,74,122' },
  arenaBoss: { type: 'xarthul', quest: 'o5', flag: 'xarthul', L: 22 },
  roads: [
    [[2800, 4810], [2800, 3900], [2800, 2900]],
    [[2800, 3300], [1900, 3050], [1200, 2850]],
    [[2800, 3300], [3700, 3000], [4350, 2800]],
    [[2800, 2900], [2800, 1900], [2800, 980]],
    [[1900, 3900], [2800, 3900], [3700, 3900]],
  ],
  mouths: [
    { x: 620, y: 3950, to: 'archive', label: 'Belépés: A Rend Ősi Levéltára' },
    { x: 5000, y: 3950, to: 'voidforge', label: 'Belépés: Az Űr Kohója', rift: true },
  ],
  rifts: [
    { id: 's1', kind: 'seal', x: 2280, y: 1700 }, { id: 's2', kind: 'seal', x: 3320, y: 1700 }, { id: 's3', kind: 'seal', x: 2800, y: 2300 },
  ],
  chests: [
    { id: 'c1', type: 'wood', x: 2450, y: 4550, level: 17 }, { id: 'c2', type: 'wood', x: 3300, y: 4450, level: 17 },
    { id: 'c3', type: 'iron', x: 2100, y: 3700, level: 18 }, { id: 'c4', type: 'iron', x: 3500, y: 3500, level: 18 },
    { id: 'c5', type: 'wood', x: 1500, y: 3700, level: 18 }, { id: 'c6', type: 'rune', x: 1150, y: 2560, level: 19 },
    { id: 'c7', type: 'iron', x: 600, y: 2500, level: 19 }, { id: 'c8', type: 'iron', x: 4450, y: 2720, level: 20, special: 'starsteel' },
    { id: 'c9', type: 'rune', x: 5050, y: 2600, level: 20 }, { id: 'c10', type: 'iron', x: 3900, y: 3300, level: 19 },
    { id: 'c11', type: 'iron', x: 2350, y: 2100, level: 21 }, { id: 'c12', type: 'rune', x: 3250, y: 1350, level: 21 },
    { id: 'c13', type: 'wood', x: 900, y: 4700, level: 17 }, { id: 'c14', type: 'rune', x: 3280, y: 420, level: 22 },
  ],
  scatter: [
    { spr: 'columns', kind: 'column', count: 60, minD: 150, zone: 'promenade', cr: 20, scale: [0.9, 1.2] },
    { spr: 'columns', kind: 'column', count: 46, minD: 170, zone: 'market', cr: 20, scale: [0.85, 1.1] },
    { spr: 'ruins', kind: 'ruin', count: 34, minD: 150, zone: 'market', cr: 26, scale: [0.9, 1.25] },
    { spr: 'ruins', kind: 'ruin', count: 30, minD: 150, zone: 'cathedral', cr: 26, scale: [0.9, 1.3] },
    { spr: 'obsidian', kind: 'spike', count: 44, minD: 130, zone: 'citadel', cr: 22, scale: [0.9, 1.5] },
    { spr: 'statue', kind: 'statue', count: 16, minD: 260, zone: 'promenade', cr: 20, scale: [1, 1.15] },
    { spr: 'trees', kind: 'tree', count: 90, minD: 210, cr: 12, scale: [0.8, 1.2] },
    { spr: 'rocks', kind: 'rock', count: 60, minD: 120, cr: 34, scale: [0.7, 1.3] },
    { spr: 'ruins', kind: 'ruin', count: 40, minD: 200, cr: 26, scale: [0.8, 1.2] },
  ],
  blotches: [
    { zone: 'cathedral', kind: 'dust', n: 14, a: 0.3 }, { zone: 'citadel', kind: 'shadow', n: 16, a: 0.65 },
    { zone: 'throne', kind: 'shadow', n: 10, a: 0.7 }, { zone: 'promenade', kind: 'smoke', n: 10, a: 0.35 },
  ],
  packs: CAPITAL_PACKS,
  build(a, P, rng, zone) {
    const C = a.camp;
    P('tower', 'tower', C.x + 215, C.y + 80, 1, 44);
    P('anvil', 'anvil', 2952, 5256, 1.1, 16);
    P('banner', 'banners', C.x - 60, C.y - 250, 1, 6);
    P('statue', 'statue', C.x - 150, C.y + 190, 1, 20);
    // the gate to the endless rifts (wakes up after the final boss)
    const g = a.riftGate = { ...CAPITAL.riftGate };
    P('arch', 'arch', g.x, g.y, 1, 0);
    a.lights.push({ x: g.x, y: g.y, r: 220, kind: 'rift', h: 56 });
    // city walls with towers around the royal promenade (gates to the south, west and east)
    const Z = zone('promenade');
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2;
      const gate = [Math.PI / 2, Math.PI, 0, -Math.PI / 2].some((g0) => Math.abs(Math.atan2(Math.sin(ang - g0), Math.cos(ang - g0))) < 0.24);
      if (gate) continue;
      const x = Z.x + Math.cos(ang) * 820, y = Z.y + Math.sin(ang) * 760;
      if (i % 5 === 2) P('tower', 'tower', x, y, 1.05, 46);
      else P('wall', rng() < 0.6 ? 'wall0' : rng() < 0.5 ? 'wall1' : 'wall2', x, y, 1, 0, rng() < 0.5, [[-50, 30], [0, 34], [50, 30]]);
    }
    // avenue of banners leading to the throne
    for (let y = 2600; y >= 1150; y -= 290) for (const s of [-1, 1]) P('banner', s > 0 ? 'banners' : 'banner1', 2800 + s * 150, y, 1, 6);
    // cathedral: a nave of columns and broken walls
    const K = zone('cathedral');
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) P('column', i % 2 ? 'column0' : 'column1', K.x + s * 150, K.y + i * 105 - 60, 1.15, 20);
    for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) P('wall', i % 2 ? 'wall1' : 'wall0', K.x + s * 300, K.y + i * 150 - 60, 1, 0, s < 0, [[-50, 30], [0, 34], [50, 30]]);
    P('statue', 'statue', K.x, K.y - 420, 1.3, 24);
    // citadel: three towers and a crown of obsidian
    const D = zone('citadel');
    for (let i = 0; i < 3; i++) { const ang = -Math.PI / 2 + (i / 3) * Math.PI * 2; P('tower', 'tower', D.x + Math.cos(ang) * 260, D.y + Math.sin(ang) * 230, 1.15, 48); }
    // throne room: obsidian ring, columns and the throne itself
    const R = a.arena;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.2;
      if (Math.abs(ang - Math.PI / 2) < 0.42) continue;
      P(i % 2 ? 'spike' : 'column', i % 2 ? 'obs1' : 'column0', R.x + Math.cos(ang) * (R.r + 80), R.y + Math.sin(ang) * (R.r + 80), 1.25, 24);
    }
    P('throne', 'throne', R.x, R.y - R.r - 30, 1.2, 40);
    a.lights.push({ x: R.x, y: R.y - R.r - 40, r: 320, kind: 'rift', h: 90 });
  },
};

export const OUTDOOR_SPECS = [MARSH, CAPITAL];

/** Waypoint network: one stone in every chapter camp. */
export const WAYPOINTS = [
  { area: 'waste', chapter: 'I. fejezet', name: 'A Kies Puszta', camp: 'Menedéktábor', open: () => true },
  { area: 'marsh', chapter: 'II. fejezet', name: 'Az Árnyékláp', camp: 'Őrtorony Tábora', open: (F) => !!F.malakor || !!F.wp2, lock: 'Megnyílik, ha legyőzted Malakort' },
  { area: 'capital', chapter: 'III. fejezet', name: 'A Bukott Főváros', camp: 'Menekültek Udvara', open: (F) => !!F.vorgath || !!F.wp3, lock: 'Megnyílik, ha legyőzted Vorgathot' },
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
  archive: {
    name: 'A Rend Ősi Levéltára', cols: 38, rows: 28, theme: 'archive', seed: 7373, chapter: 3,
    exit: { to: 'capital', x: 620, y: 4046 }, enter: 'Por, pergamen és suttogó árnyak',
    rooms: { ent: [2, 22, 5, 4], a: [10, 21, 7, 5], b: [10, 12, 7, 5], c: [2, 12, 5, 5], d: [20, 13, 7, 6], lib: [21, 22, 7, 4], e: [30, 14, 6, 6], boss: [25, 2, 10, 8], end: [16, 2, 5, 4] },
    links: [['ent', 'a'], ['a', 'b'], ['b', 'c'], ['b', 'd'], ['a', 'lib'], ['lib', 'e'], ['d', 'e'], ['e', 'boss'], ['d', 'boss'], ['boss', 'end']],
    packs: {
      a: [18, ['paladin', 'skeleton', 'skeleton', 'wraith']],
      b: [18, ['summoner', 'summoner', 'paladin', 'wraith']],
      c: [18, ['wraith', 'wraith', 'wraith', 'devourer']],
      d: [19, ['paladin', 'paladin', 'devourer*']],
      lib: [19, ['summoner', 'devourer', 'wraith', 'wraith']],
      e: [19, ['ripper', 'ripper', 'paladin']],
      boss: [19, ['paladin', 'paladin', 'summoner']],
    },
    chests: [{ id: 'v1', room: 'c', type: 'iron', level: 18 }, { id: 'v2', room: 'lib', type: 'iron', level: 19 }, { id: 'v3', room: 'boss', type: 'rune', level: 19, corner: true }],
    boss: { type: 'boss', name: 'Az Utolsó Levéltáros', tag: 'archivist', L: 19, hpMul: 2.3 },
    relic: { label: 'A Négy Kéz Kódexének felvétele', title: 'A Négy Kéz Kódexe', sub: 'A lapok maguktól fordulnak – a rend végső varázslata a tiéd', glow: 'gold', flag: 'codex', need: 'archivist', needMsg: 'A Levéltáros szelleme őrzi a kódexet – előbb őt kell legyőznöd' },
  },
  voidforge: {
    name: 'Az Űr Kohója', cols: 38, rows: 28, theme: 'forge', seed: 8484, chapter: 3,
    exit: { to: 'capital', x: 5000, y: 4046 }, enter: 'A falak lüktetnek, mint egy idegen szív',
    rooms: RIFT_ROOMS, links: RIFT_LINKS,
    packs: {
      a: [20, ['voidling', 'voidling', 'voidling', 'voidling', 'ripper']],
      b: [20, ['devourer', 'devourer', 'voidling', 'voidling']],
      c: [20, ['ripper', 'ripper', 'ripper']],
      d: [21, ['paladin', 'paladin', 'devourer*', 'voidling']],
      e: [20, ['voidling', 'voidling', 'voidling', 'voidling', 'voidling']],
      f: [21, ['ripper*', 'ripper', 'devourer', 'devourer']],
      boss: [21, ['ripper', 'ripper', 'paladin', 'paladin']],
    },
    chests: [{ id: 'u1', room: 'c', type: 'iron', level: 20 }, { id: 'u2', room: 'e', type: 'iron', level: 20 }, { id: 'u3', room: 'boss', type: 'rune', level: 21, corner: true }],
    boss: { type: 'boss', variant: 'rift', name: 'Kharzul, a Kohó Mestere', tag: 'forgeLord', L: 21, hpMul: 2.6 },
    relic: { label: 'Az Űrmag kioltása', title: 'Az Űr Kohója elnémult', sub: 'A három pecsét védtelen maradt a Királyi Sétányon', glow: 'dark', flag: 'voidcore', need: 'forgeLord', needMsg: 'A Kohó Mestere táplálja a magot – előbb őt kell legyőznöd' },
  },
  // endgame: re-rolled on every visit (see prepareEndless in dungeon.js)
  endless: {
    name: 'Dimenzió-hasadék', cols: 38, rows: 28, theme: 'rift', seed: 9595, chapter: 3, endless: true,
    exit: { to: 'capital', x: 2890, y: 5350 }, enter: 'A mélység válaszol',
    rooms: RIFT_ROOMS, links: RIFT_LINKS,
    packs: { a: [20, ['voidling']], b: [20, ['voidling']], c: [20, ['voidling']], d: [20, ['voidling']], e: [20, ['voidling']], f: [20, ['voidling']], boss: [20, ['voidling']] },
    chests: [{ id: 'e1', room: 'c', type: 'iron', level: 20 }, { id: 'e2', room: 'e', type: 'iron', level: 20 }, { id: 'e3', room: 'boss', type: 'rune', level: 20, corner: true }],
    boss: { type: 'boss', variant: 'rift', name: 'A Hasadék Őre', tag: 'endlessBoss', L: 21, hpMul: 2 },
  },
};
