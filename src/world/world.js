// Area management and the overworld "A Kies Puszta" (4800x4800): safe camp,
// burnt village, dead forest, dimension crater and the ritual clearing.
// Also owns static collision (spatial hash + cave tile grid) and ground rendering.
import { G } from '../engine/state.js';
import { TAU, mulberry32, clamp, angleDiff, rand } from '../engine/utils.js';
import { drawGlow, emit } from '../engine/particles.js';
import * as S from './sprites.js';
import * as S2 from './sprites2.js';
import { buildDungeon, drawCaveTiles, DUNGEON_IDS } from '../dungeon/dungeon.js';
import { OUTDOOR_SPECS } from '../chapters/maps.js';
import { buildOutdoor } from '../chapters/outdoor.js';

export const CAMP = { x: 620, y: 4180, r: 340 };
export const RITUAL = { x: 4150, y: 680, r: 235 };
export const CAVES = {
  catacomb: { x: 2450, y: 2950, name: 'Ősi Katakomba' },
  rift: { x: 4050, y: 1950, name: 'A Hasadék Barlangja' },
};
export const RIFTS = [
  { id: 'r1', x: 3450, y: 2450 },
  { id: 'r2', x: 1250, y: 1350 },
  { id: 'r3', x: 3550, y: 3850 },
];
// checked in order; the first zone containing the hero names the place
export const ZONES = [
  { id: 'camp', name: 'Menedéktábor', x: CAMP.x, y: CAMP.y, r: CAMP.r, tint: '#6a5a3a' },
  { id: 'village', name: 'Felperzselt Falu', x: 1750, y: 3450, r: 520, tint: '#2e2824' },
  { id: 'crater', name: 'Dimenzió-kráter', x: 3450, y: 2450, r: 480, tint: '#4a2a5a' },
  { id: 'ritual', name: 'Rituális Tisztás', x: RITUAL.x, y: RITUAL.y, r: 330, tint: '#5a2228' },
  { id: 'forest', name: 'Csupasz Halott Erdő', x: 1350, y: 1750, r: 950, tint: '#34382c' },
];
const ROAD = [[880, 3990], [1300, 3720], [1750, 3450], [2150, 3180], [2450, 3010]];

export let world = null; // the current area (live binding)
export const areas = {};
export let SPR = null;

const HC = 240; // spatial hash cell size

export function newArea(o) {
  return {
    kind: 'outdoor', dark: 0.92, lightR: 500, fogCell: 100,
    colliders: [], hash: new Map(), props: [], decals: [], blotches: [],
    lights: [], portals: [], npcs: [], chests: [], rifts: [], packs: [],
    enemies: [], drops: [], projectiles: [], grid: null, cracks: null,
    ...o,
  };
}

export function addCollider(a, c) {
  a.colliders.push(c);
  const m = c.r + 40;
  for (let cx = Math.floor((c.x - m) / HC); cx <= Math.floor((c.x + m) / HC); cx++) {
    for (let cy = Math.floor((c.y - m) / HC); cy <= Math.floor((c.y + m) / HC); cy++) {
      const k = cx + cy * 512;
      let list = a.hash.get(k);
      if (!list) a.hash.set(k, (list = []));
      list.push(c);
    }
  }
}

export function addProp(a, kind, spr, x, y, scale = 1, cr = 0, flip = false) {
  a.props.push({ kind, img: spr.img, ox: spr.ox, oy: spr.oy, x, y, scale, flip });
  if (cr) addCollider(a, { x, y: y - 4 * scale, r: cr });
}

function buildSprites() {
  const rng = mulberry32(777);
  SPR = {
    ground: S.makeGroundTile(rng),
    trees: Array.from({ length: 7 }, () => S.makeTree(rng)),
    ruins: [0, 1, 2].map((t) => S.makeRuin(rng, t)),
    menhir: S.makeRuin(rng, 3),
    decals: [0, 1, 2].map((t) => S.makeDecal(rng, t)),
    stake: S.makeStake(rng),
    tents: [S.makeTent(rng, '#8a7350', '#4a3c28'), S.makeTent(rng, '#6d5a66', '#33283a'), S.makeTent(rng, '#77704e', '#3a3624')],
    campfire: S.makeCampfire(),
    houses: [S.makeHouse(rng), S.makeHouse(rng), S.makeHouse(rng)],
    cart: S.makeCart(rng),
    well: S.makeWell(),
    rocks: [S.makeRock(rng), S.makeRock(rng), S.makeRock(rng)],
    spikes: [S.makeRock(rng, true, '#d05cff'), S.makeRock(rng, true, '#ff4a7a')],
    caveMouth: S.makeCaveMouth(rng, false),
    riftMouth: S.makeCaveMouth(rng, true),
    arch: S.makeArch(),
    pillarCrypt: S.makeCavePillar(rng, 78),
    pillarRift: S.makeCavePillar(rng, 62),
    sarcophagus: S.makeSarcophagus(),
    pedestal: S.makePedestal(),
    anvil: S.makeAnvil(),
    cobble: S.makeCobble(rng),
    cryptFloor: S.makeStoneTile(rng, '#5b564f', '200,190,170', '20,18,16'),
    cryptWall: S.makeStoneTile(rng, '#1c1a18', '90,84,76', '0,0,0'),
    riftFloor: S.makeStoneTile(rng, '#4b4250', '200,170,220', '18,10,24'),
    riftWall: S.makeStoneTile(rng, '#17121b', '90,70,110', '0,0,0'),
    // --- later chapters ---
    marsh: S2.makeTintGround(rng, { base: '#3f4a3e', patches: ['30,52,44', '70,78,50', '24,30,28'], dark: '14,20,16', light: '150,170,130' }),
    city: S2.makeTintGround(rng, { base: '#4d474b', patches: ['70,60,72', '40,36,40', '86,74,66'], dark: '18,14,18', light: '190,180,190', slabs: true }),
    tower: S2.makeTower(),
    walls: [S2.makeWall(rng, false), S2.makeWall(rng, true), S2.makeWall(rng, true)],
    anchor: S2.makeAnchor('#d05cff'),
    sealPylon: S2.makeAnchor('#ff4a5a'),
    waypoint: S2.makeWaypoint(),
    columns: [S2.makeColumn(rng, false), S2.makeColumn(rng, true), S2.makeColumn(rng, true)],
    statue: S2.makeStatue(),
    reeds: [S2.makeReeds(rng), S2.makeReeds(rng), S2.makeReeds(rng)],
    banners: [S2.makeBanner('#7a2430'), S2.makeBanner('#2c3f6a')],
    throne: S2.makeThrone(),
    obsidian: [S.makeRock(rng, true, '#b04cff'), S.makeRock(rng, true, '#ff4a7a'), S.makeRock(rng, false, '#b04cff')],
    sanctumFloor: S.makeStoneTile(rng, '#4f5560', '180,200,230', '14,18,26'),
    sanctumWall: S.makeStoneTile(rng, '#171a20', '80,96,120', '0,0,0'),
    floodFloor: S.makeStoneTile(rng, '#3f524c', '150,200,180', '10,24,20'),
    floodWall: S.makeStoneTile(rng, '#111a18', '60,100,90', '0,0,0'),
    archiveFloor: S.makeStoneTile(rng, '#5f5346', '230,200,150', '26,18,10'),
    archiveWall: S.makeStoneTile(rng, '#1d1712', '120,96,60', '0,0,0'),
    forgeFloor: S.makeStoneTile(rng, '#4a3a3c', '255,150,120', '24,8,10'),
    forgeWall: S.makeStoneTile(rng, '#190e10', '140,50,50', '0,0,0'),
  };
  // --- camp props: own generator, so the sprites above keep their shapes ---
  const crng = mulberry32(4242);
  Object.assign(SPR, {
    crates: S2.makeCrates(crng),
    barrel: S2.makeBarrel(),
    woodpile: S2.makeWoodpile(crng),
    herbRack: S2.makeRack(crng, 'herb'),
    fishRack: S2.makeRack(crng, 'fish'),
    netRack: S2.makeRack(crng, 'net'),
    herbTable: S2.makeHerbTable(),
    watchPlatform: S2.makeWatchPlatform(),
    noticeBoard: S2.makeNoticeBoard(),
    logBench: S2.makeLogBench(),
    wicker: [S2.makeWicker(crng), S2.makeWicker(crng), S2.makeWicker(crng)],
    mossPost: S2.makeMossPost(),
    lanternPole: S2.makeLanternPole(),
    plank: S2.makePlank(crng),
    boat: S2.makeBoat(),
    stiltHuts: [S2.makeStiltHut(crng, '#8a7a44'), S2.makeStiltHut(crng, '#7a7450')],
    leanTo: S2.makeLeanTo(),
    tripod: S2.makeTripod(),
    fountainFire: S2.makeFountainFire(),
    courtWall: [S2.makeCourtWall(crng), S2.makeCourtWall(crng), S2.makeCourtWall(crng)],
    stallRed: S2.makeStall('#8a2c34', '#d8c8a0'),
    stallBlue: S2.makeStall('#2c4a6a', '#d8c8a0'),
    bedrollBrown: S2.makeBedroll('#6a4a3a'),
    bedrollBlue: S2.makeBedroll('#44506a'),
    bedrollGreen: S2.makeBedroll('#5a6040'),
    lectern: S2.makeLectern(),
    weaponRack: S2.makeWeaponRack(),
  });
  // --- Chapter IV: its own generator again, so nothing older changes shape ---
  const prng = mulberry32(5150);
  Object.assign(SPR, {
    snow: S2.makeTintGround(prng, { base: '#76838f', patches: ['150,165,180', '96,110,126', '60,72,88'], dark: '24,32,44', light: '225,238,248' }),
    ice: [S.makeRock(prng, true, '#8fd8ff'), S.makeRock(prng, false, '#8fd8ff'), S.makeRock(prng, true, '#d6f3ff')].map(frosted),
    frostAnchor: S2.makeAnchor('#7fd4ff'),
  });
}

/** Turn a rock sprite into ice: a pale blue wash, lighter towards the top, only where the rock is. */
function frosted(sp) {
  const g = sp.img.getContext('2d'), h = sp.img.height;
  g.globalCompositeOperation = 'source-atop';
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(225,245,255,0.8)'); gr.addColorStop(0.6, 'rgba(120,190,230,0.6)'); gr.addColorStop(1, 'rgba(60,110,160,0.55)');
  g.fillStyle = gr; g.fillRect(0, 0, sp.img.width, h);
  g.globalCompositeOperation = 'source-over';
  return sp;
}

function distToRoad(x, y) {
  let best = Infinity;
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, ay] = ROAD[i], [bx, by] = ROAD[i + 1];
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

function buildWaste() {
  const rng = mulberry32(20240613);
  const a = newArea({ id: 'waste', name: 'A Kies Puszta', chapter: 1, w: 4800, h: 4800, pattern: SPR.ground, start: { x: 650, y: 4255 }, zones: ZONES, camp: CAMP, arena: RITUAL, waypoint: { x: 612, y: 4408 } });
  const P = (kind, spr, x, y, sc, cr, flip) => addProp(a, kind, spr, x, y, sc, cr, flip);
  const far = (x, y, minD) => a.props.every((p) => Math.abs(p.x - x) > minD || Math.abs(p.y - y) > minD || Math.hypot(p.x - x, p.y - y) > minD);

  // --- safe camp: palisade ring with a gate facing the road ---
  const gate = Math.atan2(ROAD[0][1] - CAMP.y, ROAD[0][0] - CAMP.x);
  for (let i = 0; i < 62; i++) {
    const ang = (i / 62) * TAU;
    if (Math.abs(angleDiff(ang, gate)) < 0.3) continue;
    P('stake', SPR.stake, CAMP.x + Math.cos(ang) * CAMP.r, CAMP.y + Math.sin(ang) * CAMP.r, 1, 16);
  }
  for (const s of [-1, 1]) {
    const ang = gate + s * 0.34;
    a.lights.push({ x: CAMP.x + Math.cos(ang) * CAMP.r, y: CAMP.y + Math.sin(ang) * CAMP.r + 2, r: 260, kind: 'torch', h: 78 });
  }
  P('fire', SPR.campfire, CAMP.x, CAMP.y + 10, 1.2, 22);
  a.lights.push({ x: CAMP.x, y: CAMP.y + 6, r: 560, kind: 'fire', h: 16, big: true });
  // a lived-in refugee camp: tents in the north-west, the gate guard's post, the herbalist's corner
  P('tent', SPR.tents[0], 420, 4060, 1, 46);
  P('tent', SPR.tents[1], 590, 3940, 1, 46, true);
  P('tent', SPR.tents[2], 450, 4350, 0.9, 42);
  P('ruin', SPR.ruins[1], 800, 4380, 1.1, 34);
  P('ruin', SPR.ruins[2], 352, 4262, 1, 26);
  P('anvil', SPR.anvil, 752, 4300, 1.1, 16);
  P('platform', SPR.watchPlatform, 907, 4127, 1, 26); // watch platform south of the gate
  P('board', SPR.noticeBoard, 795, 3930, 1, 14); // bounty list by the gate
  P('table', SPR.herbTable, 398, 4214, 1, 20);
  P('rack', SPR.herbRack, 405, 4152, 1, 14);
  P('crates', SPR.crates, 505, 3990, 1, 24);
  P('barrel', SPR.barrel, 548, 4004, 1, 13);
  P('crates', SPR.crates, 884, 4196, 0.9, 22, true);
  P('woodpile', SPR.woodpile, 835, 4246, 1, 24);
  P('barrel', SPR.barrel, 846, 4322, 1, 13);
  P('bench', SPR.logBench, 552, 4204, 1, 14);
  P('bench', SPR.logBench, 630, 4118, 1, 14, true);
  a.npcs = [
    { id: 'aldrik', x: 548, y: 4138 }, { id: 'mira', x: 742, y: 4132 }, { id: 'kovacs', x: 700, y: 4296 },
    { id: 'borka', x: 446, y: 4212 }, { id: 'gergo', x: 752, y: 3968 },
  ];
  for (const n of a.npcs) addCollider(a, { x: n.x, y: n.y - 3, r: 13 });
  // waypoint stone: the road to the later chapters
  P('waypoint', SPR.waypoint, a.waypoint.x, a.waypoint.y, 1, 0);
  for (const s of [-1, 1]) addCollider(a, { x: a.waypoint.x + s * 61, y: a.waypoint.y, r: 12 });
  a.lights.push({ x: a.waypoint.x, y: a.waypoint.y, r: 230, kind: 'portal', h: 20 });

  // --- burnt village ---
  const V = ZONES[1];
  const houses = [[-300, -220], [-60, -310], [230, -250], [-350, 50], [310, 20], [-240, 290], [50, 310], [320, 270]];
  houses.forEach(([dx, dy], i) => P('house', SPR.houses[i % 3], V.x + dx, V.y + dy, 1, 0, i % 2 === 1));
  houses.forEach(([dx, dy]) => { for (const o of [-55, 0, 55]) addCollider(a, { x: V.x + dx + o, y: V.y + dy - 8, r: 30 }); });
  P('well', SPR.well, V.x + 10, V.y - 10, 1, 40);
  P('cart', SPR.cart, V.x - 150, V.y + 130, 1, 30);
  P('cart', SPR.cart, V.x + 170, V.y - 90, 1, 30, true);
  P('cart', SPR.cart, V.x + 400, V.y - 150, 0.9, 28);
  // cobbled road from the camp gate through the village to the catacomb
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, ay] = ROAD[i], [bx, by] = ROAD[i + 1];
    const len = Math.hypot(bx - ax, by - ay), rot = Math.atan2(by - ay, bx - ax);
    for (let d = 0; d < len; d += 62) {
      if (rng() < 0.22) continue; // gaps: only remains of the road are left
      a.decals.push({ img: SPR.cobble, x: ax + ((bx - ax) * d) / len + (rng() - 0.5) * 26, y: ay + ((by - ay) * d) / len + (rng() - 0.5) * 26, rot: rot + (rng() - 0.5) * 0.3, s: 0.9 + rng() * 0.3 });
    }
  }

  // --- cave entrances ---
  const mouth = (c, spr, to, label) => {
    P('cave', spr, c.x, c.y, 1, 0);
    for (const [dx, dy, r] of [[-86, -44, 50], [0, -84, 62], [86, -44, 50], [-56, -8, 22], [56, -8, 22]]) addCollider(a, { x: c.x + dx, y: c.y + dy, r });
    for (const s of [-1, 1]) a.lights.push({ x: c.x + s * 78, y: c.y + 4, r: 240, kind: to === 'rift' ? 'rift' : 'torch', h: 82 });
    a.portals.push({ x: c.x, y: c.y + 24, r: 74, label, to, kind: 'mouth' });
  };
  mouth(CAVES.catacomb, SPR.caveMouth, 'catacomb', 'Belépés: Ősi Katakomba');
  mouth(CAVES.rift, SPR.riftMouth, 'rift', 'Belépés: A Hasadék Barlangja');

  // --- ritual clearing: ring of standing stones ---
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU + 0.26;
    P('stone', SPR.menhir, RITUAL.x + Math.cos(ang) * (RITUAL.r - 20), RITUAL.y + Math.sin(ang) * (RITUAL.r - 20), 1.15, 18);
  }

  // --- dimension crater: glowing spikes and cracks ---
  const C = ZONES[2];
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * TAU + rng() * 0.25, d = 300 + rng() * 170;
    const x = C.x + Math.cos(ang) * d, y = C.y + Math.sin(ang) * d;
    if (far(x, y, 80)) P('spike', SPR.spikes[i % 2], x, y, 0.8 + rng() * 0.5, 22, rng() < 0.5);
  }
  a.cracks = [];
  for (let i = 0; i < 16; i++) {
    let ang = (i / 16) * TAU + rng() * 0.3, x = C.x + Math.cos(ang) * 40, y = C.y + Math.sin(ang) * 40;
    const pts = [[x, y]];
    for (let k = 0; k < 7; k++) { ang += (rng() - 0.5) * 0.9; x += Math.cos(ang) * (40 + rng() * 30); y += Math.sin(ang) * (40 + rng() * 30); pts.push([x, y]); }
    a.cracks.push(pts);
  }
  a.rifts = RIFTS;
  for (const r of RIFTS) a.lights.push({ x: r.x, y: r.y, r: 300, kind: 'rift', h: 20, rift: r.id });

  // --- ruin clusters scattered over the waste ---
  const ruinSpots = [[3000, 4300], [2700, 1300], [2400, 2200], [3900, 3300], [600, 2950], [1950, 650], [3050, 1500], [4300, 2900], [1100, 3300]];
  for (const [cx, cy] of ruinSpots) {
    const n = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const ang = rng() * TAU, d = 40 + rng() * 120;
      const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d;
      if (!far(x, y, 66)) continue;
      const t = Math.floor(rng() * 3);
      P('ruin', SPR.ruins[t], x, y, 0.9 + rng() * 0.3, t === 1 ? 34 : t === 0 ? 20 : 26, rng() < 0.5);
    }
  }

  // --- trees: dense dead forest + sparse scatter elsewhere ---
  const blocked = (x, y) => {
    if (Math.hypot(x - CAMP.x, y - CAMP.y) < CAMP.r + 110) return true;
    if (Math.hypot(x - V.x, y - V.y) < 470) return true;
    if (Math.hypot(x - C.x, y - C.y) < 300) return true;
    if (Math.hypot(x - RITUAL.x, y - RITUAL.y) < RITUAL.r + 100) return true;
    for (const k in CAVES) if (Math.hypot(x - CAVES[k].x, y - CAVES[k].y - 60) < 210) return true;
    for (const r of RIFTS) if (Math.hypot(x - r.x, y - r.y) < 130) return true;
    return distToRoad(x, y) < 95;
  };
  const F = ZONES[4];
  const plant = (count, minD, gen) => {
    let placed = 0, attempts = 0;
    while (placed < count && attempts < count * 40) {
      attempts++;
      const [x, y] = gen();
      if (x < 90 || x > a.w - 90 || y < 120 || y > a.h - 80 || blocked(x, y) || !far(x, y, minD)) continue;
      const sc = 0.8 + rng() * 0.55;
      P('tree', SPR.trees[Math.floor(rng() * 7)], x, y, sc, 12 * sc, rng() < 0.5);
      placed++;
    }
  };
  plant(175, 116, () => { const ang = rng() * TAU, d = Math.sqrt(rng()) * F.r; return [F.x + Math.cos(ang) * d, F.y + Math.sin(ang) * d]; });
  plant(170, 185, () => [rng() * a.w, rng() * a.h]);
  // rock outcrops, mostly in the forest
  for (let i = 0; i < 60; i++) {
    const inForest = i < 34;
    const ang = rng() * TAU, d = Math.sqrt(rng()) * F.r;
    const x = inForest ? F.x + Math.cos(ang) * d : 120 + rng() * (a.w - 240), y = inForest ? F.y + Math.sin(ang) * d : 150 + rng() * (a.h - 260);
    if (x < 100 || y < 140 || blocked(x, y) || !far(x, y, 92)) continue;
    const sc = 0.7 + rng() * 0.6;
    P('rock', SPR.rocks[i % 3], x, y, sc, 34 * sc, rng() < 0.5);
  }

  // --- loot chests (hidden among ruins) ---
  a.chests = [
    { id: 'w1', type: 'wood', x: 1470, y: 3650, level: 2 },
    { id: 'w2', type: 'iron', x: 2100, y: 3235, level: 3, special: 'hammer' },
    { id: 'w3', type: 'wood', x: 640, y: 2890, level: 3 },
    { id: 'w4', type: 'iron', x: 900, y: 1150, level: 5 },
    { id: 'w5', type: 'iron', x: 3720, y: 2760, level: 6 },
    { id: 'w6', type: 'rune', x: 4380, y: 470, level: 9 },
    { id: 'w7', type: 'wood', x: 3020, y: 4330, level: 4 },
  ];

  // --- ground decoration ---
  for (let i = 0; i < 170; i++) {
    const near = i < 16 ? RITUAL : i < 40 ? V : i < 56 ? C : null;
    const x = near ? near.x + (rng() - 0.5) * 760 : 60 + rng() * (a.w - 120);
    const y = near ? near.y + (rng() - 0.5) * 760 : 60 + rng() * (a.h - 120);
    if (Math.hypot(x - CAMP.x, y - CAMP.y) < CAMP.r) continue;
    a.decals.push({ img: SPR.decals[Math.floor(rng() * 3)], x, y, rot: rng() * TAU, s: 0.8 + rng() * 0.5 });
  }
  for (let i = 0; i < 80; i++) a.blotches.push({ x: rng() * a.w, y: rng() * a.h, r: 160 + rng() * 260, kind: rng() < 0.6 ? 'smoke' : 'dust', a: 0.25 + rng() * 0.3 });
  const tint = (z, kind, n, alpha, spread) => {
    for (let i = 0; i < n; i++) { const ang = rng() * TAU, d = Math.sqrt(rng()) * z.r * spread; a.blotches.push({ x: z.x + Math.cos(ang) * d, y: z.y + Math.sin(ang) * d, r: 200 + rng() * 220, kind, a: alpha }); }
  };
  tint(V, 'smoke', 12, 0.55, 0.9); // ash
  tint(C, 'shadow', 12, 0.6, 0.9);
  tint(F, 'shadow', 11, 0.5, 1);
  tint(F, 'dust', 7, 0.26, 1); // fog banks
  tint(ZONES[0], 'dust', 5, 0.3, 0.7);
  return a;
}

export function initWorld() {
  buildSprites();
  areas.waste = buildWaste();
  for (const spec of OUTDOOR_SPECS) areas[spec.id] = buildOutdoor(spec);
  for (const id of DUNGEON_IDS) areas[id] = buildDungeon(id);
  for (const id in areas) {
    const a = areas[id];
    a.fogCols = Math.ceil(a.w / a.fogCell);
    a.fogRows = Math.ceil(a.h / a.fogCell);
    for (const c of a.chests) { c.area = id; addCollider(a, { x: c.x, y: c.y - 4, r: 16 }); }
  }
  setArea('waste');
}

/** Switch the current area and re-point the shared entity arrays. */
export function setArea(id) {
  world = areas[id];
  world.projectiles.length = 0;
  G.enemies = world.enemies;
  G.projectiles = world.projectiles;
  G.drops = world.drops;
  G.boss = null;
}

export const inCamp = (x, y, extra = 0) => !!world.camp && Math.hypot(x - world.camp.x, y - world.camp.y) < world.camp.r + extra;

export function zoneAt(x, y) {
  if (!world.zones) return null;
  for (const z of world.zones) if (Math.hypot(x - z.x, y - z.y) < z.r) return z;
  return null;
}

/** The outdoor map a cave belongs to (or the area itself). */
export const surfaceOf = (a = world) => (a.kind === 'cave' ? areas[a.exitTo] : a);

/** True while the point lies in cursed water (slows the hero). */
export function inPool(x, y) {
  const ps = world.pools;
  if (!ps) return false;
  for (let i = 0; i < ps.length; i++) { const o = ps[i], dx = x - o.x, dy = y - o.y; if (dx * dx + dy * dy < o.r * o.r * 0.72) return true; }
  return false;
}

// ---------- collision ----------

const solid = (g, cx, cy) => cx < 0 || cy < 0 || cx >= g.cols || cy >= g.rows || g.data[cx + cy * g.cols] === 1;

/** Push a circle out of static colliders, cave walls and the map edge. */
export function resolveColliders(ent, r) {
  const a = world;
  const list = a.hash.get(Math.floor(ent.x / HC) + Math.floor(ent.y / HC) * 512);
  if (list) {
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const dx = ent.x - c.x, dy = ent.y - c.y;
      const min = r + c.r;
      if (dx > min || dx < -min || dy > min || dy < -min) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 0.001;
        ent.x = c.x + (dx / d) * min;
        ent.y = c.y + (dy / d) * min;
      }
    }
  }
  const g = a.grid;
  if (g) {
    const cs = g.cell;
    const x0 = Math.floor((ent.x - r) / cs), x1 = Math.floor((ent.x + r) / cs);
    const y0 = Math.floor((ent.y - r) / cs), y1 = Math.floor((ent.y + r) / cs);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (!solid(g, cx, cy)) continue;
        const nx = clamp(ent.x, cx * cs, cx * cs + cs), ny = clamp(ent.y, cy * cs, cy * cs + cs);
        const dx = ent.x - nx, dy = ent.y - ny, d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          ent.x = nx + (dx / d) * r; ent.y = ny + (dy / d) * r;
        } else {
          // centre is inside the wall: leave through the nearest face
          const l = ent.x - cx * cs, rr = cx * cs + cs - ent.x, t = ent.y - cy * cs, b = cy * cs + cs - ent.y;
          const m = Math.min(l, rr, t, b);
          if (m === l) ent.x = cx * cs - r; else if (m === rr) ent.x = cx * cs + cs + r; else if (m === t) ent.y = cy * cs - r; else ent.y = cy * cs + cs + r;
        }
      }
    }
  }
  ent.x = clamp(ent.x, 36, a.w - 36);
  ent.y = clamp(ent.y, 50, a.h - 30);
}

export function pointBlocked(x, y, r = 0) {
  const a = world;
  const g = a.grid;
  if (g && solid(g, Math.floor(x / g.cell), Math.floor(y / g.cell))) return true;
  const list = a.hash.get(Math.floor(x / HC) + Math.floor(y / HC) * 512);
  if (!list) return false;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    const dx = x - c.x, dy = y - c.y, m = c.r + r;
    if (dx * dx + dy * dy < m * m) return true;
  }
  return false;
}

/** Find a free spot near (x, y). */
export function freeSpot(x, y, spread = 80, r = 16) {
  for (let i = 0; i < 14; i++) {
    const px = x + rand(-spread, spread), py = y + rand(-spread, spread);
    if (px > 50 && py > 60 && px < world.w - 50 && py < world.h - 50 && !pointBlocked(px, py, r)) return [px, py];
  }
  return [x, y];
}

// ---------- rendering ----------

/** Ground layer: texture, cave walls, zone art, decals, prop shadows. */
export function drawGround(ctx, x0, y0, x1, y1) {
  const a = world;
  if (!a.patObj) a.patObj = ctx.createPattern(a.pattern, 'repeat');
  const gx0 = Math.max(0, x0), gy0 = Math.max(0, y0), gx1 = Math.min(a.w, x1), gy1 = Math.min(a.h, y1);
  ctx.fillStyle = a.patObj;
  ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);

  for (const b of a.blotches) {
    if (b.x + b.r < x0 || b.x - b.r > x1 || b.y + b.r < y0 || b.y - b.r > y1) continue;
    drawGlow(ctx, b.kind, b.x, b.y, b.r, b.a);
  }

  if (a.kind === 'cave') {
    if (a.pools) drawPools(ctx, a, x0, y0, x1, y1);
    drawCaveTiles(ctx, a, x0, y0, x1, y1);
    if (a.cracks) drawCrater(ctx, a, x0, y0, x1, y1, true);
  } else {
    // fog at the edges of the map
    const E = 170;
    const edge = (gx, gy, gw, gh, ax, ay, bx, by) => {
      const gr = ctx.createLinearGradient(ax, ay, bx, by);
      gr.addColorStop(0, 'rgba(6,5,4,1)');
      gr.addColorStop(1, 'rgba(6,5,4,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(gx, gy, gw, gh);
    };
    if (x0 < E) edge(0, gy0, E, gy1 - gy0, 0, 0, E, 0);
    if (x1 > a.w - E) edge(a.w - E, gy0, E, gy1 - gy0, a.w, 0, a.w - E, 0);
    if (y0 < E) edge(gx0, 0, gx1 - gx0, E, 0, 0, 0, E);
    if (y1 > a.h - E) edge(gx0, a.h - E, gx1 - gx0, E, 0, a.h, 0, a.h - E);
    if (a.id === 'waste') { drawRitualGround(ctx, x0, y0, x1, y1); drawCrater(ctx, a, x0, y0, x1, y1); }
    else { drawPools(ctx, a, x0, y0, x1, y1); if (a.arena) drawArena(ctx, a, x0, y0, x1, y1); }
  }

  for (const d of a.decals) {
    if (d.x < x0 - 70 || d.x > x1 + 70 || d.y < y0 - 70 || d.y > y1 + 70) continue;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.scale(d.s, d.s);
    ctx.drawImage(d.img, -d.img.width / 2, -d.img.height / 2);
    ctx.restore();
  }

  // dimension rifts (open: pulsing tear, closed: dark scar)
  for (const r of a.rifts) {
    if (r.x < x0 - 120 || r.x > x1 + 120 || r.y < y0 - 120 || r.y > y1 + 120) continue;
    const closed = !!G.riftsClosed[r.id];
    const pulse = closed ? 0 : 0.6 + Math.sin(G.time * 3 + r.x) * 0.3;
    if (r.kind) {
      // anchor / seal: a rune ring around the pylon, dark once broken
      const col = r.kind === 'seal' ? '255,74,90' : r.kind === 'frost' ? '127,212,255' : '208,92,255';
      ctx.strokeStyle = closed ? 'rgba(50,44,56,0.7)' : `rgba(${col},${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 78, 60, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 62, 47, 0, 0, TAU); ctx.stroke();
      continue;
    }
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.fillStyle = closed ? 'rgba(12,8,12,0.8)' : '#07020a';
    ctx.strokeStyle = closed ? 'rgba(60,40,60,0.8)' : `rgba(230,90,255,${pulse})`;
    ctx.lineWidth = closed ? 2 : 4;
    ctx.beginPath();
    const w = closed ? 8 : 20 + Math.sin(G.time * 2.3) * 4;
    ctx.moveTo(-70, 4); ctx.lineTo(-38, -w * 0.5); ctx.lineTo(-10, -w); ctx.lineTo(18, -w * 0.4); ctx.lineTo(44, -w * 0.9); ctx.lineTo(72, 0);
    ctx.lineTo(40, w * 0.7); ctx.lineTo(12, w * 0.5); ctx.lineTo(-16, w); ctx.lineTo(-44, w * 0.5); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // soft shadows under props
  for (const p of a.props) {
    if (p.x < x0 - 160 || p.x > x1 + 160 || p.y < y0 - 60 || p.y > y1 + 300) continue;
    const s = p.scale;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, 0.34);
    if (p.kind === 'tree') {
      drawGlow(ctx, 'shadow', 14 * s, 0, 52 * s, 0.9);
    } else if (p.kind === 'house' || p.kind === 'cave' || p.kind === 'tent') {
      drawGlow(ctx, 'shadow', 12 * s, 0, 130 * s, 0.9);
    } else if (p.kind === 'waypoint') {
      // flat dais: no shadow
    } else if (p.kind !== 'fire') {
      drawGlow(ctx, 'shadow', 10 * s, 0, 58 * s, 0.9);
    }
    ctx.restore();
  }
}

/** Cursed water: dark pools with slow ripples. */
function drawPools(ctx, a, x0, y0, x1, y1) {
  const t = G.time;
  for (const o of a.pools) {
    if (o.x + o.r < x0 || o.x - o.r > x1 || o.y + o.r < y0 || o.y - o.r > y1) continue;
    const gr = ctx.createRadialGradient(o.x, o.y, o.r * 0.2, o.x, o.y, o.r);
    gr.addColorStop(0, 'rgba(8,26,30,0.92)'); gr.addColorStop(0.8, 'rgba(14,40,40,0.8)'); gr.addColorStop(1, 'rgba(20,46,40,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r, o.r * 0.86, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(120,200,180,${0.1 + Math.sin(t * 1.3 + o.ph) * 0.05})`; ctx.lineWidth = 1.5;
    const k = (t * 0.25 + o.ph) % 1;
    ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r * (0.2 + k * 0.6), o.r * 0.86 * (0.2 + k * 0.6), 0, 0, TAU); ctx.stroke();
  }
}

/** Boss arena of the later chapters: scorched rune circle. */
function drawArena(ctx, a, x0, y0, x1, y1) {
  const R = a.arena;
  if (R.x + R.r + 40 < x0 || R.x - R.r - 40 > x1 || R.y + R.r + 40 < y0 || R.y - R.r - 40 > y1) return;
  const col = R.color || '176,76,255';
  const gr = ctx.createRadialGradient(R.x, R.y, 20, R.x, R.y, R.r + 30);
  gr.addColorStop(0, 'rgba(10,6,14,0.88)'); gr.addColorStop(0.75, 'rgba(14,10,18,0.6)'); gr.addColorStop(1, 'rgba(14,10,18,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(R.x, R.y, R.r + 30, 0, TAU); ctx.fill();
  const pulse = 0.5 + Math.sin(G.time * 2) * 0.2 + (G.boss ? 0.25 : 0);
  ctx.strokeStyle = `rgba(${col},${pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(R.x, R.y, R.r - 50, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(R.x, R.y, R.r - 66, 0, TAU); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * TAU + G.time * 0.04, a1 = a0 + (TAU * 2) / 6;
    ctx.moveTo(R.x + Math.cos(a0) * (R.r - 50), R.y + Math.sin(a0) * (R.r - 50));
    ctx.lineTo(R.x + Math.cos(a1) * (R.r - 50), R.y + Math.sin(a1) * (R.r - 50));
  }
  ctx.stroke();
}

function drawCrater(ctx, a, x0, y0, x1, y1, force = false) {
  const C = ZONES[2];
  if (!force && (C.x + 620 < x0 || C.x - 620 > x1 || C.y + 620 < y0 || C.y - 620 > y1)) return;
  const pulse = 0.45 + Math.sin(G.time * 1.7) * 0.2;
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? `rgba(240,130,255,${pulse})` : 'rgba(10,4,14,0.9)';
    ctx.lineWidth = pass ? 2 : 7;
    ctx.beginPath();
    for (const pts of a.cracks) pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }
}

function drawRitualGround(ctx, x0, y0, x1, y1) {
  const R = RITUAL;
  if (R.x + R.r + 40 < x0 || R.x - R.r - 40 > x1 || R.y + R.r + 40 < y0 || R.y - R.r - 40 > y1) return;
  const t = G.time;
  ctx.save();
  ctx.translate(R.x, R.y);
  const gr = ctx.createRadialGradient(0, 0, 20, 0, 0, R.r + 30);
  gr.addColorStop(0, 'rgba(18,8,10,0.85)');
  gr.addColorStop(0.75, 'rgba(22,12,12,0.6)');
  gr.addColorStop(1, 'rgba(22,12,12,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(0, 0, R.r + 30, 0, TAU); ctx.fill();
  const pulse = 0.55 + Math.sin(t * 2) * 0.2 + (G.boss ? 0.25 : 0);
  ctx.strokeStyle = `rgba(190,40,60,${pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, R.r - 60, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, R.r - 76, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i <= 4; i++) {
      const ang = ((i * 2 + k) / 8) * TAU + 0.26;
      const px = Math.cos(ang) * (R.r - 60), py = Math.sin(ang) * (R.r - 60);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * TAU + t * 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * (R.r - 74), Math.sin(ang) * (R.r - 74));
    ctx.lineTo(Math.cos(ang + 0.04) * (R.r - 62), Math.sin(ang + 0.04) * (R.r - 62));
    ctx.stroke();
  }
  ctx.restore();
}

const lightOn = (l) => !(l.rift && G.riftsClosed[l.rift]) && !(l.seal && G.flags.seal) && !(l.relic && G.flags[l.relic]);

/** Additive glows drawn after the darkness pass: fires, rifts, portals. */
export function drawAreaGlow(ctx, x0, y0, x1, y1) {
  const a = world, t = G.time;
  for (const l of a.lights) {
    if (!lightOn(l) || l.x < x0 - 300 || l.x > x1 + 300 || l.y < y0 - 300 || l.y > y1 + 300) continue;
    const fl = 1 + Math.sin(t * 11 + l.x) * 0.06;
    if (l.kind === 'rift') { drawGlow(ctx, 'dark', l.x, l.y - l.h * 0.5, 150 * fl, 0.5); drawGlow(ctx, 'ember', l.x, l.y, 90, 0.2); }
    else if (l.kind === 'portal') drawGlow(ctx, 'frost', l.x, l.y - l.h, 70 * fl, 0.55);
    else drawGlow(ctx, 'fire', l.x, l.y - l.h, (l.big ? 130 : 60) * fl, 0.35);
  }
  for (const q of a.relics || []) {
    if (G.flags[q.flag] || q.x < x0 - 80 || q.x > x1 + 80 || q.y < y0 - 80 || q.y > y1 + 120) continue;
    const by = q.y - 46 + Math.sin(t * 2.4 + q.x) * 5;
    drawGlow(ctx, q.glow || 'dark', q.x, by, 34, 0.8); drawGlow(ctx, 'white', q.x, by, 9, 0.9);
  }
  if (a.arena && a.id !== 'waste' && a.arena.x > x0 - 500 && a.arena.x < x1 + 500 && a.arena.y > y0 - 500 && a.arena.y < y1 + 500) {
    drawGlow(ctx, 'dark', a.arena.x, a.arena.y, a.arena.r + 60, 0.14 + Math.sin(t * 2) * 0.05 + (G.boss ? 0.12 : 0));
  }
  if (a.id === 'waste' && RITUAL.x > x0 - 400 && RITUAL.x < x1 + 400 && RITUAL.y > y0 - 400 && RITUAL.y < y1 + 400) {
    const al = 0.16 + Math.sin(t * 2) * 0.05 + (G.boss ? 0.14 : 0);
    drawGlow(ctx, 'ember', RITUAL.x, RITUAL.y, RITUAL.r + 60, al);
    drawGlow(ctx, 'dark', RITUAL.x, RITUAL.y, 110, al);
  }
}

/** Flames, sparks and rift wisps of the visible light sources. */
export function emitAreaFx(dt, x0, y0, x1, y1) {
  for (const l of world.lights) {
    if (!lightOn(l) || l.x < x0 - 60 || l.x > x1 + 60 || l.y < y0 - 60 || l.y > y1 + 140) continue;
    if (l.kind === 'fire' || l.kind === 'torch') {
      const n = l.big ? 3 : 1;
      for (let i = 0; i < n; i++) {
        if (Math.random() > dt * 60) continue;
        const sp = l.big ? 12 : 4;
        emit(Math.random() < 0.3 ? 'ember' : 'fire', l.x + rand(-sp, sp), l.y - l.h + rand(-3, 3), rand(-10, 10), -rand(30, l.big ? 90 : 50), rand(0.3, 0.6), l.big ? rand(8, 13) : rand(4, 7), -8, 0.5);
      }
      if (l.big && Math.random() < dt * 4) emit('smoke', l.x, l.y - 40, rand(-8, 8), -40, 1.6, 10, 14, 0.3, 0, 0.4);
    } else if (l.kind === 'rift' && Math.random() < dt * 14) {
      emit('dark', l.x + rand(-50, 50), l.y - l.h + rand(-8, 8), rand(-12, 12), -rand(30, 90), rand(0.6, 1.2), rand(4, 9), 0, 0.5);
    } else if (l.kind === 'portal' && Math.random() < dt * 12) {
      emit('frost', l.x + rand(-22, 22), l.y - rand(10, 90), 0, -rand(10, 40), 0.7, rand(3, 6));
    }
  }
}

export { lightOn };

export function drawProp(ctx, p) {
  const s = p.scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.flip ? -s : s, s);
  ctx.drawImage(p.img, -p.ox, -p.oy);
  ctx.restore();
}
