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
  const ALIAS = { wall0: () => SPR.walls[0], wall1: () => SPR.walls[1], wall2: () => SPR.walls[2], obs0: () => SPR.obsidian[0], obs1: () => SPR.obsidian[1], banners: () => SPR.banners[0], banner1: () => SPR.banners[1], column0: () => SPR.columns[0], column1: () => SPR.columns[1], ice0: () => SPR.ice[0], ice1: () => SPR.ice[1], ice2: () => SPR.ice[2] };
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
  // spec.campStyle picks the look: default palisade, 'marsh' (reed fence, stilt huts, lanterns,
  // plank walks) or 'city' (walled stone courtyard with a gatehouse; expects a north or south gate).
  const C = spec.camp, gate = spec.gate === undefined ? -Math.PI / 2 : spec.gate, style = spec.campStyle || 'palisade';
  const n = Math.round(C.r / 5.5);
  const gu = [Math.cos(gate), Math.sin(gate)], gv = [-gu[1], gu[0]]; // gate frame: outward, along the wall
  const local = (out, side) => [C.x + gu[0] * out + gv[0] * side, C.y + gu[1] * out + gv[1] * side];
  const gateEnd = style === 'city' ? 0.96 : 0.3; // the city gatehouse replaces a wider arc of the ring
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU;
    if (Math.abs(angleDiff(ang, gate)) < gateEnd) continue;
    const x = C.x + Math.cos(ang) * C.r, y = C.y + Math.sin(ang) * C.r;
    if (style === 'marsh') {
      if (i % 5 === 0) P('stake', SPR.mossPost, x, y, 1, 16);
      else P('stake', SPR.wicker[i % 3], x, y, 1, 16, i % 2 === 1);
    } else if (style === 'city') {
      // tall columns only on the far (gate) half, so nothing inside the yard is hidden
      const back = Math.cos(angleDiff(ang, gate)) > -0.1;
      if (i % 4 === 0) P('column', SPR.columns[back ? 0 : 1 + ((i >> 2) % 2)], x, y, back ? 1 : 0.85, 16);
      else P('wall', SPR.courtWall[i % 3], x, y, 1, 16, i % 2 === 1);
    } else P('stake', SPR.stake, x, y, 1, 16);
  }
  if (style === 'city') {
    // gatehouse: a straight front of bastion wall (one side intact, one crumbling) and short returns to the ring
    const front = C.r - 14;
    for (const s of [-1, 1]) {
      const [wx, wy] = local(front, s * 175);
      P('wall', SPR.walls[s > 0 ? 0 : 1], wx, wy, 1, 0, s < 0);
      for (const d of [103, 138, 173, 208, 243]) { const [cx, cy] = local(front + 6, s * d); addCollider(a, { x: cx, y: cy, r: 20 }); }
      const [kx, ky] = local(front - 8, s * 262);
      if (s < 0) P('column', SPR.columns[0], kx, ky, 1.05, 22); else addCollider(a, { x: kx, y: ky, r: 22 });
      [44, 82, 120].forEach((back, k) => { const [rx, ry] = local(front - back, s * 263); P('wall', SPR.courtWall[k], rx, ry, 1, 18, s < 0); });
    }
  }
  // gate lights: torches on the palisade / gatehouse, lanterns on poles in the marsh
  for (const s of [-1, 1]) {
    const ang = gate + s * 0.34;
    let x = C.x + Math.cos(ang) * C.r, y = C.y + Math.sin(ang) * C.r + 2, h = 78;
    if (style === 'marsh') { const side = -s * Math.sign(gv[0] || 1); P('lantern', SPR.lanternPole, x, y + 4, 1, 0, side < 0); x += side * 18; }
    else if (style === 'city') { [x, y] = local(C.r - 14, s * 112); h = 112; }
    a.lights.push({ x, y, r: 260, kind: 'torch', h });
  }
  if (style === 'marsh') {
    // lantern poles along the inside of the fence
    for (const off of [1.62, -1.96, 3.32]) {
      const x = C.x + Math.cos(gate + off) * (C.r - 26), y = C.y + Math.sin(gate + off) * (C.r - 26);
      P('lantern', SPR.lanternPole, x, y, 1, 6);
      a.lights.push({ x: x + 18, y, r: 170, kind: 'torch', h: 78 });
    }
  }
  // hearth: always the big warm light of the sanctuary
  if (style === 'city') {
    P('hearth', SPR.fountainFire, C.x, C.y + 14, 0.82, 0);
    addCollider(a, { x: C.x, y: C.y + 5, r: 22 }); // only the pedestal blocks, like the campfire it replaces
  } else {
    P('fire', SPR.campfire, C.x, C.y + 10, 1.2, 22);
    if (style === 'marsh') P('tripod', SPR.tripod, C.x, C.y + 26, 1, 0);
  }
  a.lights.push({ x: C.x, y: C.y + 6, r: 560, kind: 'fire', h: style === 'city' ? 40 : 16, big: true });
  // shelters: tents, stilt huts with a lean-to, or market stalls and a patched tent
  const shelters = style === 'marsh' ? [[SPR.stiltHuts[0], 0.9, 36], [SPR.stiltHuts[1], 0.9, 36], [SPR.leanTo, 0.85, 34]]
    : style === 'city' ? [[SPR.stallRed, 0.9, 36], [SPR.stallBlue, 0.9, 36], [SPR.tents[1], 0.75, 30]] : null;
  (spec.tents || []).forEach(([dx, dy, flip], i) => {
    if (!shelters) { P('tent', SPR.tents[i % 3], C.x + dx, C.y + dy, 0.95, 44, !!flip); return; }
    const [sp, sc, half] = shelters[i % 3];
    P('tent', sp, C.x + dx, C.y + dy, sc, 0, !!flip, [[-half, 30], [half, 30]]);
  });
  a.npcs = spec.npcs || [];
  for (const npc of a.npcs) if (!npc.when) addCollider(a, { x: npc.x, y: npc.y - 3, r: 13 });
  if (style === 'marsh') {
    // plank walks over the mud: gate -> hearth -> waypoint, and out to the first two huts
    const walk = (ax, ay, bx, by, skipA, skipB) => {
      const len = Math.hypot(bx - ax, by - ay), rot = Math.atan2(by - ay, bx - ax);
      for (let d = skipA, k = 0; d <= len - skipB; d += 46, k++) {
        a.decals.push({ img: SPR.plank, x: ax + ((bx - ax) * d) / len + Math.sin(k * 2.3 + ax) * 3, y: ay + ((by - ay) * d) / len, rot: rot + Math.sin(k * 1.7 + ay) * 0.07, s: 1 });
      }
    };
    walk(C.x + gu[0] * (C.r + 40), C.y + gu[1] * (C.r + 40), C.x, C.y, 0, 70);
    walk(C.x, C.y, spec.waypoint.x, spec.waypoint.y, 70, 60);
    (spec.tents || []).slice(0, 2).forEach(([dx, dy]) => walk(C.x, C.y, C.x + dx, C.y + dy + 20, 80, 50));
  }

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
    P('anchor', r.kind === 'seal' ? SPR.sealPylon : r.kind === 'frost' ? SPR.frostAnchor : SPR.anchor, r.x, r.y - 6, 1, 24);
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
