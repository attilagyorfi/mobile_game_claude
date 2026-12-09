// Data-driven builder for the outdoor maps of the later chapters.
// A spec lists the camp, zones, roads, pools, cave mouths, anchors, chests
// and scatter rules; bespoke set pieces go into spec.build().
import { TAU, mulberry32, clamp, angleDiff } from '../engine/utils.js';
import { newArea, addProp, addCollider, SPR } from '../world/world.js';

const segDist = (x, y, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};

export function buildOutdoor(spec) {
  const rng = mulberry32(spec.seed);
  const a = newArea({
    id: spec.id, name: spec.name, chapter: spec.chapter, w: spec.w, h: spec.h,
    pattern: SPR[spec.ground], dark: spec.dark || 0.93, lightR: spec.lightR || 480,
    start: spec.start, camp: spec.camp, zones: spec.zones, arena: spec.arena || null,
    waypoint: spec.waypoint, pools: [], relics: spec.relics || [], rifts: spec.rifts || [],
    arenaBoss: spec.arenaBoss || null, mapTint: spec.mapTint || '#2c3028', edge: spec.edge || '6,5,4',
    ambient: spec.ambient || 'surface', slow: spec.slow || 0,
  });
  const ALIAS = { wall0: () => SPR.walls[0], wall1: () => SPR.walls[1], wall2: () => SPR.walls[2], obs0: () => SPR.obsidian[0], obs1: () => SPR.obsidian[1], banners: () => SPR.banners[0], banner1: () => SPR.banners[1], column0: () => SPR.columns[0], column1: () => SPR.columns[1] };
  /** spr may be a sprite or a key of SPR; `extra` adds colliders at [dx, dy] offsets (r = 30). */
  const P = (kind, spr, x, y, sc = 1, cr = 0, flip = false, extra = null) => {
    const sp = typeof spr === 'string' ? (ALIAS[spr] ? ALIAS[spr]() : SPR[spr]) : spr;
    addProp(a, kind, sp, x, y, sc, cr, flip);
    if (extra) for (const [dx, dy] of extra) addCollider(a, { x: x + dx, y: y - dy * 0.3, r: 30 });
  };
  const far = (x, y, minD) => a.props.every((p) => Math.abs(p.x - x) > minD || Math.abs(p.y - y) > minD || Math.hypot(p.x - x, p.y - y) > minD);
  const zone = (id) => spec.zones.find((z) => z.id === id);
  const roads = spec.roads || [];
  const roadDist = (x, y) => {
    let best = Infinity;
    for (const r of roads) for (let i = 0; i < r.length - 1; i++) best = Math.min(best, segDist(x, y, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]));
    return best;
  };

  // --- safe camp: palisade with a gate, fire, tents, torches ---
  const C = spec.camp, gate = spec.gate === undefined ? -Math.PI / 2 : spec.gate;
  const n = Math.round(C.r / 5.5);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU;
    if (Math.abs(angleDiff(ang, gate)) < 0.3) continue;
    P('stake', SPR.stake, C.x + Math.cos(ang) * C.r, C.y + Math.sin(ang) * C.r, 1, 16);
  }
  for (const s of [-1, 1]) {
    const ang = gate + s * 0.34;
    a.lights.push({ x: C.x + Math.cos(ang) * C.r, y: C.y + Math.sin(ang) * C.r + 2, r: 260, kind: 'torch', h: 78 });
  }
  P('fire', SPR.campfire, C.x, C.y + 10, 1.2, 22);
  a.lights.push({ x: C.x, y: C.y + 6, r: 560, kind: 'fire', h: 16, big: true });
  (spec.tents || []).forEach(([dx, dy, flip], i) => P('tent', SPR.tents[i % 3], C.x + dx, C.y + dy, 0.95, 44, !!flip));
  a.npcs = spec.npcs || [];
  for (const npc of a.npcs) if (!npc.when) addCollider(a, { x: npc.x, y: npc.y - 3, r: 13 });

  // --- waypoint stone ---
  const W = spec.waypoint;
  P('waypoint', SPR.waypoint, W.x, W.y, 1, 0);
  for (const s of [-1, 1]) addCollider(a, { x: W.x + s * 61, y: W.y, r: 12 });
  a.lights.push({ x: W.x, y: W.y, r: 230, kind: 'portal', h: 20 });

  // --- roads ---
  for (const r of roads) {
    for (let i = 0; i < r.length - 1; i++) {
      const [ax, ay] = r[i], [bx, by] = r[i + 1];
      const len = Math.hypot(bx - ax, by - ay), rot = Math.atan2(by - ay, bx - ax);
      for (let d = 0; d < len; d += 62) {
        if (rng() < (spec.roadGaps === undefined ? 0.25 : spec.roadGaps)) continue;
        a.decals.push({ img: SPR.cobble, x: ax + ((bx - ax) * d) / len + (rng() - 0.5) * 26, y: ay + ((by - ay) * d) / len + (rng() - 0.5) * 26, rot: rot + (rng() - 0.5) * 0.3, s: 0.9 + rng() * 0.3 });
      }
    }
  }

  // --- cave mouths ---
  for (const m of spec.mouths || []) {
    P('cave', m.rift ? SPR.riftMouth : SPR.caveMouth, m.x, m.y, 1, 0);
    for (const [dx, dy, r] of [[-86, -44, 50], [0, -84, 62], [86, -44, 50], [-56, -8, 22], [56, -8, 22]]) addCollider(a, { x: m.x + dx, y: m.y + dy, r });
    for (const s of [-1, 1]) a.lights.push({ x: m.x + s * 78, y: m.y + 4, r: 240, kind: m.rift ? 'rift' : 'torch', h: 82 });
    a.portals.push({ x: m.x, y: m.y + 24, r: 74, label: m.label, to: m.to, kind: 'mouth', rift: !!m.rift });
  }

  // --- dimension anchors / seals: breakable pylons ---
  for (const r of a.rifts) {
    P('anchor', r.kind === 'seal' ? SPR.sealPylon : SPR.anchor, r.x, r.y - 6, 1, 24);
    a.lights.push({ x: r.x, y: r.y, r: 300, kind: 'rift', h: 100, rift: r.id });
  }
  for (const q of a.relics) a.lights.push({ x: q.x, y: q.y, r: 190, kind: 'portal', h: 40, relic: q.flag });

  if (spec.build) spec.build(a, P, rng, zone);

  // --- pools of cursed water (slow the hero) ---
  const reserved = (x, y, pad = 0) => {
    if (Math.hypot(x - C.x, y - C.y) < C.r + 110 + pad) return true;
    if (spec.arena && Math.hypot(x - spec.arena.x, y - spec.arena.y) < spec.arena.r + 60 + pad) return true;
    for (const m of spec.mouths || []) if (Math.hypot(x - m.x, y - m.y - 60) < 210 + pad) return true;
    for (const r of a.rifts) if (Math.hypot(x - r.x, y - r.y) < 130 + pad) return true;
    for (const q of a.relics) if (Math.hypot(x - q.x, y - q.y) < 110 + pad) return true;
    for (const c of spec.chests || []) if (Math.hypot(x - c.x, y - c.y) < 70 + pad) return true;
    return roadDist(x, y) < 95 + pad;
  };
  for (const ps of spec.pools || []) {
    const z = zone(ps.zone);
    let placed = 0, tries = 0;
    while (placed < ps.count && tries++ < ps.count * 30) {
      const ang = rng() * TAU, d = Math.sqrt(rng()) * z.r * 0.95;
      const x = z.x + Math.cos(ang) * d, y = z.y + Math.sin(ang) * d, r = ps.r[0] + rng() * (ps.r[1] - ps.r[0]);
      if (reserved(x, y, r * 0.8) || a.pools.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 30)) continue;
      a.pools.push({ x, y, r, ph: rng() * 6 });
      placed++;
    }
  }
  const inPool = (x, y, pad = 0) => a.pools.some((o) => Math.hypot(o.x - x, o.y - y) < o.r * 0.9 + pad);

  // --- scatter: trees, rocks, columns, reeds… ---
  for (const s of spec.scatter || []) {
    const z = s.zone ? zone(s.zone) : null;
    const list = Array.isArray(SPR[s.spr]) ? SPR[s.spr] : [SPR[s.spr]];
    let placed = 0, tries = 0;
    while (placed < s.count && tries++ < s.count * 40) {
      let x, y;
      if (z) { const ang = rng() * TAU, d = Math.sqrt(rng()) * z.r * (s.spread || 1); x = z.x + Math.cos(ang) * d; y = z.y + Math.sin(ang) * d; }
      else { x = rng() * a.w; y = rng() * a.h; }
      if (x < 90 || x > a.w - 90 || y < 130 || y > a.h - 80 || reserved(x, y) || !far(x, y, s.minD)) continue;
      if (s.pool ? !inPool(x, y, 30) : inPool(x, y, 10)) continue;
      const sc = (s.scale ? s.scale[0] + rng() * (s.scale[1] - s.scale[0]) : 1);
      P(s.kind, list[Math.floor(rng() * list.length)], x, y, sc, (s.cr || 0) * sc, rng() < 0.5);
      placed++;
    }
  }

  a.chests = (spec.chests || []).map((c) => ({ ...c }));

  // --- ground decoration and tinted fog banks per zone ---
  for (let i = 0; i < (spec.decals || 150); i++) {
    const x = 60 + rng() * (a.w - 120), y = 60 + rng() * (a.h - 120);
    if (Math.hypot(x - C.x, y - C.y) < C.r) continue;
    a.decals.push({ img: SPR.decals[Math.floor(rng() * 3)], x, y, rot: rng() * TAU, s: 0.8 + rng() * 0.5 });
  }
  for (let i = 0; i < 70; i++) a.blotches.push({ x: rng() * a.w, y: rng() * a.h, r: 160 + rng() * 260, kind: rng() < 0.6 ? 'smoke' : 'shadow', a: 0.25 + rng() * 0.3 });
  for (const b of spec.blotches || []) {
    const z = zone(b.zone);
    for (let i = 0; i < b.n; i++) { const ang = rng() * TAU, d = Math.sqrt(rng()) * z.r * 0.95; a.blotches.push({ x: z.x + Math.cos(ang) * d, y: z.y + Math.sin(ang) * d, r: 200 + rng() * 220, kind: b.kind, a: b.a }); }
  }
  a.packSpec = spec.packs || [];
  return a;
}
