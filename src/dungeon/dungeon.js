// Enterable caves (side dungeons). Each cave is a tile grid carved from its
// own floor plan (see layouts.js / carve.js) and furnished here: wall torches,
// chests, enemy packs, a champion half-way, hazards and a guardian.
import { mulberry32, TAU } from '../engine/utils.js';
import { G } from '../engine/state.js';
import { newArea, addProp, addCollider, SPR } from '../world/world.js';
import { carveLayout, roomSpot, CELL } from './carve.js';
import { CAVE_LAYOUTS } from './layouts.js';
import { CAVE_CHAMPIONS, ABILITIES } from '../enemies/champions.js';
import { addHazard } from '../elites/elites.js';
import { dmgScale } from '../engine/balance.js';
import { drawGlow } from '../engine/particles.js';

// floor / wall tiles, wall face colours, torch-lit or rift-lit, minimap colour
const THEMES = {
  crypt: { floor: 'cryptFloor', wall: 'cryptWall', face: ['#57514a', '#3a3530'], torch: true, map: '#5c544a' },
  rift: { floor: 'riftFloor', wall: 'riftWall', face: ['#4a3d55', '#2c2234'], torch: false, map: '#4c3d5c' },
  sanctum: { floor: 'sanctumFloor', wall: 'sanctumWall', face: ['#4c5563', '#2b313b'], torch: true, map: '#4f5a6c' },
  flood: { floor: 'floodFloor', wall: 'floodWall', face: ['#3a524c', '#1f302c'], torch: false, map: '#3a5a52' },
  archive: { floor: 'archiveFloor', wall: 'archiveWall', face: ['#6a5a44', '#3c3122'], torch: true, map: '#6a5a44' },
  forge: { floor: 'forgeFloor', wall: 'forgeWall', face: ['#5a3034', '#2e1518'], torch: false, map: '#5c3438' },
};

const LAYOUTS = CAVE_LAYOUTS;
export const DUNGEON_IDS = Object.keys(LAYOUTS);

export function buildDungeon(id) {
  const L = LAYOUTS[id];
  const rng = mulberry32(L.seed);
  const T = THEMES[L.theme];
  const crypt = T.torch;
  const a = newArea({
    id, name: L.name, kind: 'cave', w: L.cols * CELL, h: L.rows * CELL,
    dark: 0.975, lightR: 400, fogCell: CELL,
    pattern: SPR[T.floor], wallTile: SPR[T.wall], faceColor: T.face, mapColor: T.map,
    torches: [], chapter: L.chapter, exitTo: L.exit.to, enterText: L.enter || '', relics: [], ambient: 'cave',
  });
  const { data } = carveLayout(L);
  a.grid = { cols: L.cols, rows: L.rows, cell: CELL, data };
  const wall = (cx, cy) => cx < 0 || cy < 0 || cx >= L.cols || cy >= L.rows || data[cx + cy * L.cols] === 1;
  /** A spot inside a room (fractions of its box), always on the floor. */
  const px = (r, fx = 0.5, fy = 0.5) => roomSpot(L, data, r, fx, fy);

  const pillar = crypt ? SPR.pillarCrypt : SPR.pillarRift;
  for (const k in L.rooms) {
    const r = L.rooms[k], plain = !r[4];
    // wall torches (lit themes) or glowing fissures (rift-lit themes); a torch needs floor under a wall
    const tops = [];
    for (let cx = r[0]; cx < r[0] + r[2]; cx++) if (!wall(cx, r[1]) && wall(cx, r[1] - 1)) tops.push(cx);
    const wants = r[2] >= 6 ? [0.22, 0.78] : [0.5];
    const used = new Set();
    for (const fx of tops.length ? wants : []) {
      const want = r[0] + r[2] * fx - 0.5;
      const cx = tops.reduce((b, c) => (Math.abs(c - want) < Math.abs(b - want) ? c : b));
      if (used.has(cx)) continue;
      used.add(cx);
      const tx = (cx + 0.5) * CELL, ty = r[1] * CELL;
      if (crypt || k === 'ent' || k === 'end') { a.torches.push({ x: tx, y: ty }); a.lights.push({ x: tx, y: ty + 16, r: 250, kind: 'torch', h: 34 }); }
    }
    if (!crypt && k !== 'ent' && k !== 'end') {
      const [lx, ly] = px(r, 0.25 + rng() * 0.5, 0.3 + rng() * 0.4);
      a.lights.push({ x: lx, y: ly, r: 250, kind: 'rift', h: 10 });
      (a.cracks || (a.cracks = [])).push(...[0, 1, 2].map(() => {
        let ang = rng() * TAU, x = lx, y = ly;
        const pts = [[x, y]];
        for (let i = 0; i < 4; i++) { ang += (rng() - 0.5) * 1.2; x += Math.cos(ang) * 34; y += Math.sin(ang) * 34; pts.push([x, y]); }
        return pts;
      }));
    }
    // free-standing pillars in the corners of the larger plain chambers
    if (plain && r[2] >= 6 && r[3] >= 5 && k !== 'ent') {
      for (const [fx, fy] of [[0.18, 0.3], [0.82, 0.3], [0.18, 0.86], [0.82, 0.86]]) { const [x, y] = px(r, fx, fy); addProp(a, 'pillar', pillar, x, y, 1, 22); }
    }
    for (let i = 0; i < 3; i++) { const [x, y] = px(r, 0.1 + rng() * 0.8, 0.15 + rng() * 0.75); a.decals.push({ img: SPR.decals[Math.floor(rng() * 3)], x, y, rot: rng() * TAU, s: 0.9 + rng() * 0.4 }); }
  }
  for (const k of L.tombs || []) { const [x, y] = px(L.rooms[k], 0.5, 0.24); addProp(a, 'tomb', SPR.sarcophagus, x, y, 1.1, 30); }

  // black water that slows the hero (flooded caves)
  if (L.pools) {
    a.pools = [];
    for (const k of L.pools) {
      const r = L.rooms[k];
      for (let i = 0; i < (r[2] * r[3] >= 48 ? 2 : 1); i++) {
        const [x, y] = px(r, 0.2 + rng() * 0.6, 0.25 + rng() * 0.55);
        a.pools.push({ x, y, r: 70 + rng() * 55, ph: rng() * 6 });
      }
    }
  }
  // floor vents that erupt on a timer (forge fire, rift tears)
  if (L.vents) {
    a.vents = [];
    for (const k of L.vents.rooms) {
      const r = L.rooms[k];
      for (const [fx, fy] of [[0.24, 0.3], [0.76, 0.72]]) {
        const [x, y] = px(r, fx + (rng() - 0.5) * 0.12, fy + (rng() - 0.5) * 0.12);
        const period = 4.2 + rng() * 2.4;
        a.vents.push({ x, y, r: 84, period, t: rng() * period, kind: L.vents.kind });
      }
    }
  }

  // entrance and exit portals (both lead back in front of the cave mouth)
  const back = { to: L.exit.to, tx: L.exit.x, ty: L.exit.y, label: 'Kilépés a felszínre', r: 78, kind: 'arch' };
  const [ex, ey] = px(L.rooms.ent, 0.2, 0.5);
  addProp(a, 'arch', SPR.arch, ex, ey, 1, 0);
  for (const s of [-1, 1]) addCollider(a, { x: ex + s * 40, y: ey - 6, r: 14 });
  a.portals.push({ ...back, x: ex, y: ey + 8 });
  a.lights.push({ x: ex, y: ey, r: 240, kind: 'portal', h: 56 });
  const [ox, oy] = px(L.rooms.end, 0.5, 0.42);
  addProp(a, 'arch', SPR.arch, ox, oy, 1, 0);
  for (const s of [-1, 1]) addCollider(a, { x: ox + s * 40, y: oy - 6, r: 14 });
  if (L.endless) {
    // endgame: the far portal leads one level deeper once the guardian is dead
    a.portals.push({
      x: ox, y: oy + 8, r: 78, kind: 'arch', label: 'Mélyebbre a hasadékban', when: (F) => !!F.endlessBoss,
      act: () => { G.flags.riftDepth = (G.flags.riftDepth || 1) + 1; G.hooks.travel(id, a.start.x, a.start.y); },
    });
  } else a.portals.push({ ...back, x: ox, y: oy + 8, label: 'Portál a felszínre' });
  a.lights.push({ x: ox, y: oy, r: 240, kind: 'portal', h: 56 });
  const [sx, sy] = px(L.rooms.ent, 0.55, 0.55);
  a.start = { x: sx, y: sy };

  if (L.pedestal) {
    const [qx, qy] = px(L.rooms.end, 0.5, 0.8);
    addProp(a, 'pedestal', SPR.pedestal, qx, qy, 1, 18);
    a.pedestal = { x: qx, y: qy };
    a.lights.push({ x: qx, y: qy, r: 170, kind: 'portal', h: 66, seal: true });
  }

  if (L.relic) {
    const [qx, qy] = px(L.rooms.end, 0.5, 0.8);
    addProp(a, 'pedestal', SPR.pedestal, qx, qy, 1, 18);
    a.relics.push({ ...L.relic, x: qx, y: qy - 6 });
    a.lights.push({ x: qx, y: qy, r: 170, kind: 'portal', h: 66, relic: L.relic.flag });
  }
  for (const n of L.npcs || []) { const [nx, ny] = px(L.rooms[n.room], n.fx, n.fy); a.npcs.push({ id: n.id, x: nx, y: ny, when: n.when }); }

  a.chests = L.chests.map((c) => {
    const [x, y] = c.corner ? px(L.rooms[c.room], 0.86, 0.18) : px(L.rooms[c.room], 0.5, 0.3);
    return { id: c.id, type: c.type, level: c.level, x, y };
  });
  if (L.rooms.sec) { const [x, y] = px(L.rooms.sec, 0.5, 0.5); a.lights.push({ x, y, r: 200, kind: 'portal', h: 20 }); }
  for (const k in L.packs) {
    const [x, y] = px(L.rooms[k], 0.5, k === 'boss' ? 0.62 : 0.55);
    a.packs.push({ x, y, L: L.packs[k][0], types: L.packs[k][1], spread: Math.min(L.rooms[k][2], L.rooms[k][3]) * CELL * 0.3, aggro: 270 });
  }
  // the champion of the cave holds the chamber half-way to the guardian
  if (L.rooms.mid && CAVE_CHAMPIONS[id]) { const [x, y] = px(L.rooms.mid, 0.5, 0.5); a.minis = [{ ...CAVE_CHAMPIONS[id], x, y }]; }
  const [bx, by] = px(L.rooms.boss, 0.5, 0.4);
  a.bossSpec = { ...L.boss, x: bx, y: by };
  if (L.endless) a.prepare = () => prepareEndless(a);
  return a;
}

/** Floor vents of the current cave: warn, then erupt (only near the hero). */
export function updateDungeon(dt, a) {
  if (!a.vents) return;
  const p = G.player, L = a.maxL || 10;
  for (const v of a.vents) {
    if (Math.abs(v.x - p.x) > 760 || Math.abs(v.y - p.y) > 520) continue;
    v.t -= dt;
    if (v.t > 0) continue;
    v.t = v.period;
    addHazard(v.x, v.y, v.r, 1.3, (8 + 2.2 * L) * dmgScale(L), v.kind);
  }
}

const ENDLESS_POOL = ['voidling', 'voidling', 'ripper', 'devourer', 'paladin', 'hunter', 'knight', 'summoner', 'bog', 'wraith', 'hound'];
const ENDLESS_GUARDIANS = ['boneguard', 'riftwarden', 'sanctumguard', 'cryptlord', 'archivist', 'forgelord'];
const ENDLESS_CHAMPS = ['ripper', 'paladin', 'devourer', 'knight', 'hunter'];
const ENDLESS_CHAMP_NAMES = ['A Mélység Bajnoka', 'Az Űr Hóhéra', 'A Csend Vadásza', 'Szilánkszívű'];
const ENDLESS_BOSSES = ['A Hasadék Őre', 'Az Éhező Mélység', 'Csillagtalan Őrszem', 'A Csend Hírnöke', 'Űrből Szőtt Zsarnok', 'Az Utolsó Visszhang'];

/** Endless Dimension Rifts: every visit re-rolls packs, guardian and chests for the current depth. */
function prepareEndless(a) {
  const depth = G.flags.riftDepth || 1;
  const base = Math.max(18, G.player.level) + Math.floor((depth - 1) * 1.5);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  a.endless = true;
  a.depth = depth;
  a.hpMul = 1 + 0.12 * (depth - 1);
  a.name = `Dimenzió-hasadék · ${depth}. mélység`;
  a.enterText = depth === 1 ? 'A mélység válaszol' : 'Minden szinttel éhesebb a sötét';
  delete G.flags.endlessBoss;
  for (const pk of a.packs) {
    const n = 3 + Math.floor(Math.random() * 3) + (depth >= 6 ? 1 : 0);
    pk.L = base;
    pk.types = Array.from({ length: n }, () => pick(ENDLESS_POOL));
    if (Math.random() < Math.min(0.85, 0.25 + 0.06 * depth)) pk.types[0] += '*';
  }
  a.bossSpec = { ...a.bossSpec, L: base + 1, type: pick(ENDLESS_GUARDIANS), name: `${pick(ENDLESS_BOSSES)} (${depth}. mélység)`, hpMul: 1.9 + 0.1 * depth };
  // a fresh champion with a random kit on every level
  const kits = Object.keys(ABILITIES).filter((k) => k !== 'frenzy' && k !== 'summon').sort(() => Math.random() - 0.5).slice(0, 2);
  if (Math.random() < 0.5) kits.push('frenzy');
  Object.assign(a.minis[0], { type: pick(ENDLESS_CHAMPS), L: base, kit: kits, name: `${pick(ENDLESS_CHAMP_NAMES)} (${depth}. mélység)` });
  for (const c of a.chests) { delete G.chestsOpened[c.id]; c.level = base; }
}

const isWall = (g, cx, cy) => cx < 0 || cy < 0 || cx >= g.cols || cy >= g.rows || g.data[cx + cy * g.cols] === 1;

/** Draws the visible wall tiles, their lit front faces and wall torches. */
export function drawCaveTiles(ctx, a, x0, y0, x1, y1) {
  const g = a.grid, cs = g.cell;
  if (!a.wallPat) a.wallPat = ctx.createPattern(a.wallTile, 'repeat');
  const cx0 = Math.max(0, Math.floor(x0 / cs)), cx1 = Math.min(g.cols - 1, Math.floor(x1 / cs));
  const cy0 = Math.max(0, Math.floor(y0 / cs)), cy1 = Math.min(g.rows - 1, Math.floor(y1 / cs));
  // wall tops, merged into horizontal runs
  ctx.fillStyle = a.wallPat;
  for (let cy = cy0; cy <= cy1; cy++) {
    let run = -1;
    for (let cx = cx0; cx <= cx1 + 1; cx++) {
      const w = cx <= cx1 && isWall(g, cx, cy);
      if (w && run < 0) run = cx;
      else if (!w && run >= 0) { ctx.fillRect(run * cs, cy * cs, (cx - run) * cs, cs + 0.5); run = -1; }
    }
  }
  const FH = 38;
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const x = cx * cs, y = cy * cs;
      if (isWall(g, cx, cy)) {
        if (!isWall(g, cx, cy + 1)) {
          // front face of a wall that has floor south of it
          ctx.fillStyle = a.faceColor[0]; ctx.fillRect(x, y + cs - FH, cs, FH);
          ctx.fillStyle = a.faceColor[1]; ctx.fillRect(x, y + cs - FH * 0.45, cs, FH * 0.45);
          ctx.fillStyle = 'rgba(255,240,220,0.12)'; ctx.fillRect(x, y + cs - FH, cs, 3);
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(x + 20, y + cs - FH + 3, 1.5, FH * 0.5); ctx.fillRect(x + 60, y + cs - FH + 3, 1.5, FH * 0.5);
          ctx.fillRect(x + 40, y + cs - FH * 0.45, 1.5, FH * 0.45); ctx.fillRect(x, y + cs - 2, cs, 2);
        }
      } else {
        // ambient occlusion where floor meets rock
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        if (isWall(g, cx, cy - 1)) ctx.fillRect(x, y, cs, 16);
        ctx.fillStyle = 'rgba(0,0,0,0.26)';
        if (isWall(g, cx - 1, cy)) ctx.fillRect(x, y, 9, cs);
        if (isWall(g, cx + 1, cy)) ctx.fillRect(x + cs - 9, y, 9, cs);
        if (isWall(g, cx, cy + 1)) ctx.fillRect(x, y + cs - 9, cs, 9);
      }
    }
  }
  // floor vents: a cracked grate that glows brighter as the eruption nears
  for (const v of a.vents || []) {
    if (v.x < x0 - 90 || v.x > x1 + 90 || v.y < y0 - 90 || v.y > y1 + 90) continue;
    const k = 1 - Math.min(1, v.t / v.period), fire = v.kind === 'fire';
    ctx.fillStyle = 'rgba(8,5,6,0.8)';
    ctx.beginPath(); ctx.ellipse(v.x, v.y, 30, 22, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = fire ? `rgba(255,${Math.round(90 + k * 90)},40,${0.35 + k * 0.6})` : `rgba(190,90,255,${0.35 + k * 0.6})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(v.x, v.y, 30, 22, 0, 0, TAU);
    ctx.moveTo(v.x - 22, v.y - 8); ctx.lineTo(v.x + 6, v.y + 2); ctx.lineTo(v.x + 24, v.y - 6);
    ctx.moveTo(v.x - 14, v.y + 12); ctx.lineTo(v.x + 6, v.y + 2);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, fire ? 'fire' : 'dark', v.x, v.y, 34 + k * 26, 0.25 + k * 0.5);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.strokeStyle = '#3a2616'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const t of a.torches) {
    if (t.x < x0 - 20 || t.x > x1 + 20 || t.y < y0 - 60 || t.y > y1 + 20) continue;
    ctx.beginPath(); ctx.moveTo(t.x, t.y - 6); ctx.lineTo(t.x, t.y - 18); ctx.stroke();
  }
}
