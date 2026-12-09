// Enterable caves (side dungeons). Each cave is a tile grid of rooms joined
// by corridors, with wall torches, chests, enemy packs and a guardian.
import { mulberry32, TAU } from '../engine/utils.js';
import { G } from '../engine/state.js';
import { newArea, addProp, addCollider, SPR } from '../world/world.js';
import { DUNGEON_LAYOUTS } from '../chapters/maps.js';

const CELL = 80;

// cave mouth positions on the waste (mirrors CAVES in world.js; kept here to avoid an import cycle at load)
const CAVES_XY = { catacomb: [2450, 2950], rift: [4050, 1950] };

// floor / wall tiles, wall face colours, torch-lit or rift-lit, minimap colour
const THEMES = {
  crypt: { floor: 'cryptFloor', wall: 'cryptWall', face: ['#57514a', '#3a3530'], torch: true, map: '#5c544a' },
  rift: { floor: 'riftFloor', wall: 'riftWall', face: ['#4a3d55', '#2c2234'], torch: false, map: '#4c3d5c' },
  sanctum: { floor: 'sanctumFloor', wall: 'sanctumWall', face: ['#4c5563', '#2b313b'], torch: true, map: '#4f5a6c' },
  flood: { floor: 'floodFloor', wall: 'floodWall', face: ['#3a524c', '#1f302c'], torch: false, map: '#3a5a52' },
  archive: { floor: 'archiveFloor', wall: 'archiveWall', face: ['#6a5a44', '#3c3122'], torch: true, map: '#6a5a44' },
  forge: { floor: 'forgeFloor', wall: 'forgeWall', face: ['#5a3034', '#2e1518'], torch: false, map: '#5c3438' },
};

// rooms: [col, row, width, height] in cells
const LAYOUTS = {
  catacomb: {
    name: 'Ősi Katakomba', cols: 34, rows: 26, theme: 'crypt', seed: 4041, chapter: 1, exit: { to: 'waste', x: CAVES_XY.catacomb[0], y: CAVES_XY.catacomb[1] + 96 }, enter: 'A rend halottai nyugtalanok',
    rooms: { ent: [2, 20, 6, 4], a: [11, 19, 6, 5], b: [10, 10, 7, 5], c: [2, 11, 5, 4], d: [21, 11, 6, 5], e: [21, 20, 5, 4], boss: [23, 2, 8, 6], end: [15, 2, 5, 4] },
    links: [['ent', 'a'], ['a', 'b'], ['b', 'c'], ['b', 'd'], ['d', 'e'], ['d', 'boss'], ['boss', 'end']],
    packs: {
      a: [4, ['skeleton', 'skeleton', 'skeleton', 'skeleton', 'hound']],
      b: [4, ['skeleton', 'skeleton', 'wraith', 'wraith', 'skeleton']],
      c: [4, ['skeleton', 'skeleton', 'skeleton']],
      d: [5, ['skeleton', 'skeleton', 'wraith', 'skeleton*', 'hound']],
      e: [5, ['hound', 'hound', 'hound', 'wraith']],
      boss: [5, ['skeleton', 'skeleton', 'skeleton', 'wraith']],
    },
    chests: [{ id: 'c1', room: 'c', type: 'wood', level: 4 }, { id: 'c2', room: 'e', type: 'iron', level: 5 }],
    boss: { type: 'boss', name: 'Csontőr, a Katakomba Őre', tag: 'catGuard', L: 5 },
    pedestal: true,
  },
  rift: {
    name: 'A Hasadék Barlangja', cols: 38, rows: 28, theme: 'rift', seed: 9092, chapter: 1, exit: { to: 'waste', x: CAVES_XY.rift[0], y: CAVES_XY.rift[1] + 96 }, enter: 'A levegő is idegen itt…',
    rooms: { ent: [2, 22, 5, 4], a: [10, 20, 7, 6], b: [9, 10, 6, 6], c: [2, 11, 4, 4], d: [19, 12, 7, 6], e: [20, 22, 6, 4], f: [29, 16, 6, 6], boss: [27, 3, 9, 8], end: [19, 3, 4, 4] },
    links: [['ent', 'a'], ['a', 'b'], ['b', 'c'], ['b', 'd'], ['a', 'e'], ['d', 'f'], ['e', 'f'], ['f', 'boss'], ['boss', 'end']],
    packs: {
      a: [7, ['scout', 'scout', 'scout', 'hound', 'hound']],
      b: [7, ['wraith', 'wraith', 'wraith', 'scout', 'scout']],
      c: [7, ['hound', 'hound', 'hound']],
      d: [8, ['scout', 'scout', 'scout', 'wraith*', 'hound', 'hound']],
      e: [8, ['skeleton', 'skeleton', 'skeleton', 'wraith', 'wraith']],
      f: [8, ['hound*', 'hound', 'hound', 'scout', 'scout', 'scout']],
      boss: [8, ['scout', 'scout', 'wraith', 'wraith']],
    },
    chests: [{ id: 'x1', room: 'c', type: 'iron', level: 8 }, { id: 'x2', room: 'boss', type: 'rune', level: 9, corner: true }],
    boss: { type: 'boss', variant: 'rift', name: 'Xal’Thur, a Hasadék Őrzője', tag: 'riftGuard', L: 8, hpMul: 1.35 },
  },
};

Object.assign(LAYOUTS, DUNGEON_LAYOUTS);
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
  const data = new Uint8Array(L.cols * L.rows).fill(1);
  const carve = (x, y, w, h) => {
    for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) if (cx > 0 && cy > 0 && cx < L.cols - 1 && cy < L.rows - 1) data[cx + cy * L.cols] = 0;
  };
  const centre = (r) => [r[0] + Math.floor(r[2] / 2), r[1] + Math.floor(r[3] / 2)];
  const px = (r, fx = 0.5, fy = 0.5) => [(r[0] + r[2] * fx) * CELL, (r[1] + r[3] * fy) * CELL];
  for (const k in L.rooms) carve(...L.rooms[k]);
  for (const [k1, k2] of L.links) {
    const [ax, ay] = centre(L.rooms[k1]), [bx, by] = centre(L.rooms[k2]);
    carve(Math.min(ax, bx) - 1, ay - 1, Math.abs(bx - ax) + 2, 2); // horizontal leg
    carve(bx - 1, Math.min(ay, by) - 1, 2, Math.abs(by - ay) + 2); // vertical leg
  }
  a.grid = { cols: L.cols, rows: L.rows, cell: CELL, data };

  const pillar = crypt ? SPR.pillarCrypt : SPR.pillarRift;
  for (const k in L.rooms) {
    const r = L.rooms[k];
    // wall torches (crypt) or glowing rift fissures (rift cave)
    for (const fx of r[2] >= 6 ? [0.22, 0.78] : [0.5]) {
      const tx = (r[0] + r[2] * fx) * CELL, ty = r[1] * CELL;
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
    // pillars in the corners of the larger chambers
    if (r[2] >= 6 && r[3] >= 5 && k !== 'ent') {
      for (const [fx, fy] of [[0.18, 0.3], [0.82, 0.3], [0.18, 0.86], [0.82, 0.86]]) { const [x, y] = px(r, fx, fy); addProp(a, 'pillar', pillar, x, y, 1, 22); }
    }
    for (let i = 0; i < 3; i++) { const [x, y] = px(r, 0.1 + rng() * 0.8, 0.15 + rng() * 0.75); a.decals.push({ img: SPR.decals[Math.floor(rng() * 3)], x, y, rot: rng() * TAU, s: 0.9 + rng() * 0.4 }); }
  }
  if (L.theme === 'crypt') {
    for (const k of ['b', 'd']) { const [x, y] = px(L.rooms[k], 0.5, 0.24); addProp(a, 'tomb', SPR.sarcophagus, x, y, 1.1, 30); }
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
  for (const k in L.packs) {
    const [x, y] = px(L.rooms[k], 0.5, k === 'boss' ? 0.62 : 0.55);
    a.packs.push({ x, y, L: L.packs[k][0], types: L.packs[k][1], spread: Math.min(L.rooms[k][2], L.rooms[k][3]) * CELL * 0.3, aggro: 270 });
  }
  const [bx, by] = px(L.rooms.boss, 0.5, 0.4);
  a.bossSpec = { ...L.boss, x: bx, y: by };
  if (L.endless) a.prepare = () => prepareEndless(a);
  return a;
}

const ENDLESS_POOL = ['voidling', 'voidling', 'ripper', 'devourer', 'paladin', 'hunter', 'knight', 'summoner', 'bog', 'wraith', 'hound'];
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
  a.bossSpec = { ...a.bossSpec, L: base + 1, variant: Math.random() < 0.5 ? 'rift' : null, name: `${pick(ENDLESS_BOSSES)} (${depth}. mélység)`, hpMul: 1.9 + 0.1 * depth };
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
  ctx.strokeStyle = '#3a2616'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const t of a.torches) {
    if (t.x < x0 - 20 || t.x > x1 + 20 || t.y < y0 - 60 || t.y > y1 + 20) continue;
    ctx.beginPath(); ctx.moveTo(t.x, t.y - 6); ctx.lineTo(t.x, t.y - 18); ctx.stroke();
  }
}
