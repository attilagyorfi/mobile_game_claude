// Enemy placement: hand-placed packs, camps and patrols instead of waves.
// Packs in the overworld slowly respawn while the hero is far away;
// caves are repopulated every time the hero enters them.
import { G } from '../engine/state.js';
import { world, freeSpot } from '../world/world.js';
import { spawnEnemy } from './enemies.js';
import { qState } from '../quests/quests.js';
import { scaledLevel, bossLevel, areaMaxLevel } from '../engine/balance.js';
import { CHAMPIONS } from './champions.js';

// [x, y, level, types ('*' = elite), optional patrol target]
const WASTE_PACKS = [
  [1180, 3960, 1, ['skeleton', 'skeleton', 'skeleton']],
  [1420, 3780, 1, ['skeleton', 'skeleton', 'hound']],
  // burnt village: demon scouts
  [1500, 3380, 2, ['scout', 'scout', 'scout', 'skeleton']],
  [1830, 3260, 2, ['scout', 'scout', 'skeleton', 'skeleton']],
  [2020, 3540, 2, ['scout', 'scout', 'scout']],
  [1690, 3700, 2, ['scout', 'scout', 'hound']],
  [1960, 3050, 3, ['scout*', 'scout', 'scout', 'skeleton']],
  [2360, 3150, 3, ['skeleton', 'skeleton', 'wraith', 'skeleton']],
  // southern and eastern wastes
  [2500, 3900, 3, ['hound', 'hound', 'hound']],
  [3000, 4180, 3, ['skeleton', 'skeleton', 'wraith', 'skeleton']],
  [3550, 3760, 4, ['hound*', 'hound', 'hound', 'wraith']],
  [4100, 4200, 4, ['skeleton', 'skeleton', 'skeleton', 'wraith', 'wraith']],
  [2900, 3400, 3, ['scout', 'scout', 'hound'], [3300, 3000]],
  [2400, 2300, 4, ['skeleton', 'wraith', 'skeleton', 'hound']],
  [2750, 2750, 4, ['hound', 'hound', 'scout', 'scout'], [2300, 2650]],
  [640, 3050, 3, ['skeleton', 'skeleton', 'skeleton', 'skeleton']],
  [3900, 3300, 5, ['wraith', 'wraith', 'skeleton', 'skeleton']],
  // dead forest
  [1150, 2350, 4, ['hound', 'hound', 'hound']],
  [1600, 2150, 4, ['wraith', 'wraith', 'skeleton', 'skeleton']],
  [800, 1800, 5, ['skeleton', 'skeleton', 'skeleton', 'wraith*']],
  [1250, 1450, 5, ['wraith*', 'wraith', 'hound', 'hound']],
  [1750, 1500, 5, ['hound', 'hound', 'hound', 'hound'], [1500, 1900]],
  [950, 1080, 5, ['skeleton', 'skeleton', 'wraith', 'wraith']],
  [1500, 950, 5, ['scout', 'scout', 'scout', 'hound']],
  [2050, 1850, 5, ['hound*', 'hound', 'wraith']],
  // north
  [2700, 1300, 6, ['skeleton', 'skeleton', 'scout', 'scout', 'wraith']],
  [1950, 650, 6, ['wraith', 'wraith', 'wraith']],
  // dimension crater
  [3200, 2720, 6, ['scout', 'scout', 'scout', 'hound']],
  [3450, 2340, 7, ['scout*', 'scout', 'wraith', 'wraith']],
  [3760, 2660, 6, ['hound', 'hound', 'scout', 'scout']],
  [3150, 2150, 6, ['wraith', 'wraith', 'scout']],
  [3820, 2160, 7, ['scout', 'scout', 'hound', 'wraith*']],
  [4300, 2900, 6, ['skeleton', 'skeleton', 'skeleton', 'hound', 'hound']],
  // road to the ritual clearing
  [3050, 1500, 7, ['scout', 'scout', 'wraith', 'hound']],
  [3600, 1250, 8, ['hound', 'hound', 'hound', 'scout*']],
  [4250, 1350, 8, ['wraith', 'wraith', 'scout', 'scout', 'skeleton'], [3850, 1100]],
  [3700, 700, 8, ['skeleton', 'skeleton', 'skeleton', 'wraith', 'wraith']],
  [4380, 560, 9, ['skeleton*', 'hound*']],
];

let tick = 0;

function spawnSlot(pack, slot, fresh) {
  const [x, y] = freeSpot(pack.x, pack.y, pack.spread || 85, 16);
  const named = slot.elite && pack.named ? pack.named : null;
  const e = spawnEnemy(slot.type, x, y, scaledLevel(pack.L, world) + (world.bonusL || 0), { elite: slot.elite, pack, slot, aggro: pack.aggro, patrol: pack.patrol, name: named ? named.name : undefined, tag: named ? named.tag : undefined, hpMul: world.hpMul });
  if (fresh) e.spawnT = 0;
  slot.e = e;
  slot.deadAt = -1;
}

function spawnMini(c) {
  const [x, y] = freeSpot(c.x, c.y, 70, 26);
  c.e = spawnEnemy(c.type, x, y, bossLevel(c.L), { mini: c, name: c.name, tag: c.tag, hpMul: world.hpMul });
  c.e.spawnT = 0;
  c.deadAt = -1;
}

/** (Re)create every enemy of the current area. Must be called after setArea(). */
export function populateArea() {
  const a = world;
  a.enemies.length = 0;
  const spec = a.id === 'waste' ? WASTE_PACKS : a.packSpec;
  if (spec && !a.packs.length) {
    a.packs = spec.map(([x, y, L, types, pt, named]) => ({ x, y, L, types, patrol: pt ? [[x, y], pt] : null, named: named || null }));
  }
  if (!a.minis) a.minis = (CHAMPIONS[a.id] || []).map((c) => ({ ...c }));
  a.maxL = areaMaxLevel(a);
  for (const pack of a.packs) {
    pack.slots = pack.types.map((t) => ({ type: t.replace('*', ''), elite: t.endsWith('*'), e: null, deadAt: -1 }));
    for (const s of pack.slots) spawnSlot(pack, s, true);
  }
  if (a.bossSpec && !G.flags[a.bossSpec.tag]) {
    const b = a.bossSpec;
    spawnEnemy(b.type, b.x, b.y, bossLevel(b.L) + (a.bonusL || 0), { name: b.name, tag: b.tag, variant: b.variant, hpMul: (b.hpMul || 1) * (a.hpMul || 1), endless: !!a.endless, legend: !!a.endless && Math.random() < 0.5 }).spawnT = 0;
  }
  for (const c of a.minis) spawnMini(c);
  a.malakor = null;
}

export function updateSpawns(dt) {
  tick += dt;
  if (tick < 1.5 || world.kind === 'cave') return;
  tick = 0;
  const p = G.player, a = world;
  for (const pack of a.packs) {
    if (Math.hypot(p.x - pack.x, p.y - pack.y) < 1300) continue;
    for (const s of pack.slots) if (!s.e && s.deadAt >= 0 && G.time - s.deadAt > 150) spawnSlot(pack, s, true);
  }
  // a fallen champion's place is taken after a good while
  for (const c of a.minis) if (!c.e && c.deadAt >= 0 && G.time - c.deadAt > 480 && Math.hypot(p.x - c.x, p.y - c.y) > 1300) spawnMini(c);
  // the chapter boss waits on the ritual clearing once the last quest is active
  const B = a.id === 'waste' ? { type: 'malakor', quest: 'm4', flag: 'malakor', L: 9 } : a.arenaBoss;
  if (!B) return;
  const q = qState(B.quest);
  if ((q === 'active' || q === 'ready') && !G.flags[B.flag] && (!a.malakor || a.malakor.dead)) {
    a.malakor = spawnEnemy(B.type, a.arena.x, a.arena.y, bossLevel(B.L), { tag: B.flag, aggro: 300 });
  }
}
