// Pure cave carving: turns a layout (rooms with shapes, links with corridor
// styles) into a wall grid. No game state in here, so layouts can be checked
// outside the browser as well.
import { mulberry32 } from '../engine/utils.js';

export const CELL = 80;

/**
 * Room: [col, row, w, h, shape?]; shape is one of
 *   'round' (oval chamber), 'cross', 'pill' (hall with wall pillars),
 *   'lib' (rows of shelves), 'cave' (ragged natural walls).
 * Link: [roomA, roomB, style?]; style letters: n = narrow, w = wide,
 *   v = vertical leg first, z = zig-zag through the midpoint.
 * Returns { data (1 = wall), centre(room) -> [col, row] }.
 */
export function carveLayout(L) {
  const rng = mulberry32(L.seed);
  const { cols, rows } = L;
  const data = new Uint8Array(cols * rows).fill(1);
  const inside = (x, y) => x > 0 && y > 0 && x < cols - 1 && y < rows - 1;
  const set = (x, y, v) => { if (inside(x, y)) data[x + y * cols] = v; };
  const carve = (x, y, w, h) => { for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) set(cx, cy, 0); };
  const centre = (r) => [r[0] + Math.floor(r[2] / 2), r[1] + Math.floor(r[3] / 2)];

  for (const k in L.rooms) {
    const r = L.rooms[k], [x, y, w, h] = r, shape = r[4] || 'rect';
    const [mx, my] = centre(r);
    const mid = (cx, cy) => (cx === mx || cx === mx - 1) || (cy === my || cy === my - 1); // corridor lanes stay open
    if (shape === 'round') {
      for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) {
        const dx = (cx + 0.5 - (x + w / 2)) / (w / 2), dy = (cy + 0.5 - (y + h / 2)) / (h / 2);
        if (dx * dx + dy * dy <= 1.08) set(cx, cy, 0);
      }
    } else if (shape === 'cross') {
      const bh = Math.max(2, Math.ceil(h / 2)), bw = Math.max(2, Math.ceil(w / 2));
      carve(x, y + Math.floor((h - bh) / 2), w, bh);
      carve(x + Math.floor((w - bw) / 2), y, bw, h);
    } else {
      carve(x, y, w, h);
      if (shape === 'pill') {
        for (const ox of [1, w - 2]) for (const oy of [1, h - 2]) if (!mid(x + ox, y + oy)) set(x + ox, y + oy, 1);
        if (w >= 9) for (const oy of [1, h - 2]) for (const ox of [3, w - 4]) if (!mid(x + ox, y + oy)) set(x + ox, y + oy, 1);
      } else if (shape === 'lib') {
        for (const oy of [1, h - 2]) {
          const gap = x + 1 + Math.floor(rng() * (w - 2));
          for (let cx = x + 1; cx < x + w - 1; cx++) if (!mid(cx, y + oy) && cx !== gap) set(cx, y + oy, 1);
        }
      } else if (shape === 'cave') {
        for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) {
          const edge = cx === x || cy === y || cx === x + w - 1 || cy === y + h - 1;
          const corner = (cx <= x + 1 || cx >= x + w - 2) && (cy <= y + 1 || cy >= y + h - 2);
          if (!mid(cx, cy) && ((edge && rng() < 0.42) || (corner && rng() < 0.6))) set(cx, cy, 1);
        }
      }
    }
    carve(mx - 1, my - 1, 2, 2);
  }

  const hleg = (y, x0, x1, t) => {
    const a = Math.min(x0, x1), n = Math.abs(x1 - x0);
    if (t === 1) carve(a, y, n + 1, 1); else if (t === 3) carve(a - 1, y - 1, n + 3, 3); else carve(a - 1, y - 1, n + 2, 2);
  };
  const vleg = (x, y0, y1, t) => {
    const a = Math.min(y0, y1), n = Math.abs(y1 - y0);
    if (t === 1) carve(x, a, 1, n + 1); else if (t === 3) carve(x - 1, a - 1, 3, n + 3); else carve(x - 1, a - 1, 2, n + 2);
  };
  for (const [k1, k2, style = ''] of L.links) {
    const [ax, ay] = centre(L.rooms[k1]), [bx, by] = centre(L.rooms[k2]);
    const t = style.includes('n') ? 1 : style.includes('w') ? 3 : 2;
    if (style.includes('z')) {
      const mx = Math.round((ax + bx) / 2);
      hleg(ay, ax, mx, t); vleg(mx, ay, by, t); hleg(by, mx, bx, t);
    } else if (style.includes('v')) { vleg(ax, ay, by, t); hleg(by, ax, bx, t); }
    else { hleg(ay, ax, bx, t); vleg(bx, ay, by, t); }
  }
  // rock pockets cut off by ragged walls are filled in again, so nothing can spawn out of reach
  const seen = new Uint8Array(cols * rows), stack = [centre(L.rooms.ent)];
  seen[stack[0][0] + stack[0][1] * cols] = 1;
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, i = nx + ny * cols;
      if (!inside(nx, ny) || seen[i] || data[i]) continue;
      seen[i] = 1; stack.push([nx, ny]);
    }
  }
  for (let i = 0; i < data.length; i++) if (!data[i] && !seen[i]) data[i] = 1;
  return { data, centre };
}

/** Pixel position inside a room; snaps to the nearest floor cell if the wanted spot is rock. */
export function roomSpot(L, data, r, fx = 0.5, fy = 0.5) {
  const x = (r[0] + r[2] * fx) * CELL, y = (r[1] + r[3] * fy) * CELL;
  const wall = (cx, cy) => cx < 0 || cy < 0 || cx >= L.cols || cy >= L.rows || data[cx + cy * L.cols] === 1;
  if (!wall(Math.floor(x / CELL), Math.floor(y / CELL))) return [x, y];
  let best = null, bd = Infinity;
  for (let cy = r[1]; cy < r[1] + r[3]; cy++) for (let cx = r[0]; cx < r[0] + r[2]; cx++) {
    if (wall(cx, cy)) continue;
    const px = (cx + 0.5) * CELL, py = (cy + 0.5) * CELL, d = Math.hypot(px - x, py - y);
    if (d < bd) { bd = d; best = [px, py]; }
  }
  return best || [x, y];
}
