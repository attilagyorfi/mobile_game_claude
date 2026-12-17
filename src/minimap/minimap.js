// Fog of war, the corner minimap and the full-screen area map.
import { G } from '../engine/state.js';
import { TAU, clamp, makeCanvas } from '../engine/utils.js';
import { world, areas } from '../world/world.js';
import { questTarget } from '../quests/quests.js';

const PX = 4; // map pixels per fog cell
const FONT = 'Georgia, "Times New Roman", serif';
const maps = {}; // area id -> { base, fog (canvas), fctx }

function buildBase(a) {
  const c = makeCanvas(a.fogCols * PX, a.fogRows * PX);
  const g = c.getContext('2d');
  const k = PX / a.fogCell;
  if (a.kind === 'cave') {
    g.fillStyle = '#0b0908'; g.fillRect(0, 0, c.width, c.height);
    const gr = a.grid;
    g.fillStyle = a.mapColor || '#5c544a';
    for (let y = 0; y < gr.rows; y++) for (let x = 0; x < gr.cols; x++) if (!gr.data[x + y * gr.cols]) g.fillRect(x * PX, y * PX, PX, PX);
  } else {
    g.fillStyle = a.mapTint || '#3a3026'; g.fillRect(0, 0, c.width, c.height);
    for (const z of a.zones.slice().reverse()) {
      g.globalAlpha = 0.75; g.fillStyle = z.tint;
      g.beginPath(); g.arc(z.x * k, z.y * k, z.r * k, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    for (const p of a.props) {
      if (p.kind === 'tree') g.fillStyle = '#1c2016';
      else if (p.kind === 'house' || p.kind === 'ruin') g.fillStyle = '#17120f';
      else if (p.kind === 'rock' || p.kind === 'wall' || p.kind === 'tower' || p.kind === 'column') g.fillStyle = '#55504a';
      else continue;
      g.fillRect(p.x * k - 1, p.y * k - 1, 2, 2);
    }
    g.strokeStyle = '#c9a85a'; g.lineWidth = 1.5;
    for (const o of a.pools || []) { g.fillStyle = 'rgba(10,34,38,0.9)'; g.beginPath(); g.arc(o.x * k, o.y * k, o.r * k, 0, TAU); g.fill(); }
    g.strokeStyle = '#c9a85a'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(a.camp.x * k, a.camp.y * k, a.camp.r * k, 0, TAU); g.stroke();
    if (a.arena) { g.strokeStyle = '#b03a4a'; g.beginPath(); g.arc(a.arena.x * k, a.arena.y * k, a.arena.r * k * 0.7, 0, TAU); g.stroke(); }
  }
  return c;
}

function paintFog(id) {
  const a = areas[id], m = maps[id], f = G.fog[id];
  m.fctx.globalCompositeOperation = 'source-over';
  m.fctx.fillStyle = '#050403';
  m.fctx.fillRect(0, 0, m.fog.width, m.fog.height);
  for (let i = 0; i < f.length; i++) if (f[i]) m.fctx.clearRect((i % a.fogCols) * PX, Math.floor(i / a.fogCols) * PX, PX, PX);
}

/** (Re)create fog arrays; `saved` is the base64 map from the save file. */
export function initFog(saved) {
  for (const id in areas) {
    const a = areas[id], n = a.fogCols * a.fogRows;
    const f = new Uint8Array(n);
    if (saved && typeof saved[id] === 'string') {
      try {
        const bin = atob(saved[id]);
        for (let i = 0; i < n && i < bin.length * 8; i++) f[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
      } catch (e) { /* corrupt fog data: start unexplored */ }
    }
    G.fog[id] = f;
    if (!maps[id]) {
      const fog = makeCanvas(a.fogCols * PX, a.fogRows * PX);
      maps[id] = { base: buildBase(a), fog, fctx: fog.getContext('2d') };
    }
    paintFog(id);
  }
}

/** Bit-packed base64 fog for the save file. */
export function fogToSave() {
  const out = {};
  for (const id in G.fog) {
    const f = G.fog[id];
    const bytes = new Uint8Array(Math.ceil(f.length / 8));
    for (let i = 0; i < f.length; i++) if (f[i]) bytes[i >> 3] |= 1 << (i & 7);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    out[id] = btoa(s);
  }
  return out;
}

export function revealFog(x, y) {
  const a = world, f = G.fog[a.id], m = maps[a.id];
  if (!f || !m) return;
  const R = a.kind === 'cave' ? 330 : 520, cs = a.fogCell;
  const cx0 = Math.max(0, Math.floor((x - R) / cs)), cx1 = Math.min(a.fogCols - 1, Math.floor((x + R) / cs));
  const cy0 = Math.max(0, Math.floor((y - R) / cs)), cy1 = Math.min(a.fogRows - 1, Math.floor((y + R) / cs));
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const i = cx + cy * a.fogCols;
      if (f[i]) continue;
      if (Math.hypot((cx + 0.5) * cs - x, (cy + 0.5) * cs - y) > R) continue;
      f[i] = 1;
      m.fctx.clearRect(cx * PX, cy * PX, PX, PX);
    }
  }
}

export function isRevealed(x, y, a = world) {
  const f = G.fog[a.id];
  if (!f) return false;
  const cx = Math.floor(x / a.fogCell), cy = Math.floor(y / a.fogCell);
  return cx >= 0 && cy >= 0 && cx < a.fogCols && cy < a.fogRows && !!f[cx + cy * a.fogCols];
}

// ---------- icons ----------

function dot(ctx, x, y, r, fill, stroke = '#000') {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = stroke; ctx.stroke();
}

function diamond(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#000'; ctx.stroke();
}

function door(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.moveTo(x - r, y + r); ctx.lineTo(x - r, y - r * 0.2); ctx.arc(x, y - r * 0.2, r, Math.PI, 0); ctx.lineTo(x + r, y + r); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#000'; ctx.stroke();
}

/** Collect the icons of the current area: [{ kind, x, y }]. */
function icons() {
  const a = world, out = [];
  for (const pt of a.portals) if (isRevealed(pt.x, pt.y) || a.kind === 'cave') out.push({ kind: pt.to === 'rift' || pt.rift ? 'riftcave' : 'cave', x: pt.x, y: pt.y });
  if (a.waypoint) out.push({ kind: 'waypoint', x: a.waypoint.x, y: a.waypoint.y });
  for (const q of a.relics || []) if (!G.flags[q.flag] && (isRevealed(q.x, q.y) || a.kind === 'cave')) out.push({ kind: 'rift', x: q.x, y: q.y });
  for (const c of a.chests) if (isRevealed(c.x, c.y)) out.push({ kind: G.chestsOpened[c.id] ? 'chestOpen' : 'chest', x: c.x, y: c.y });
  for (const r of a.rifts) if (!G.riftsClosed[r.id] && isRevealed(r.x, r.y)) out.push({ kind: 'rift', x: r.x, y: r.y });
  for (const n of a.npcs) if (!n.when || n.when(G.flags)) out.push({ kind: 'npc', x: n.x, y: n.y });
  for (const d of a.drops) if (d.kind === 'item' && d.data.rarity === 'legendary') out.push({ kind: 'legend', x: d.x, y: d.y });
  for (const e of a.enemies) if (e.boss && !e.dead && (e.mode === 'aggro' || isRevealed(e.x, e.y))) out.push({ kind: 'boss', x: e.x, y: e.y });
  for (const e of a.enemies) if (e.mini && !e.dead && (e.mode === 'aggro' || isRevealed(e.x, e.y))) out.push({ kind: 'mini', x: e.x, y: e.y });
  const bossFlag = a.id === 'waste' ? 'malakor' : a.arenaBoss ? a.arenaBoss.flag : null;
  if (bossFlag && !G.flags[bossFlag] && !a.enemies.some((e) => e.boss && !e.dead) && isRevealed(a.arena.x, a.arena.y)) out.push({ kind: 'bossSpot', x: a.arena.x, y: a.arena.y });
  return out;
}

function drawIcon(ctx, ic, x, y, s, time) {
  switch (ic.kind) {
    case 'npc': dot(ctx, x, y, 3 * s, '#ffd84a'); break;
    case 'cave': door(ctx, x, y, 3.6 * s, '#d9c9a4'); break;
    case 'riftcave': door(ctx, x, y, 3.6 * s, '#d98aff'); break;
    case 'chest': ctx.fillStyle = '#e0a040'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.fillRect(x - 3 * s, y - 2.4 * s, 6 * s, 4.8 * s); ctx.strokeRect(x - 3 * s, y - 2.4 * s, 6 * s, 4.8 * s); break;
    case 'chestOpen': ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1; ctx.strokeRect(x - 2.6 * s, y - 2 * s, 5.2 * s, 4 * s); break;
    case 'rift': diamond(ctx, x, y, 3.4 * s, '#c050ff'); break;
    case 'waypoint': ctx.beginPath(); ctx.arc(x, y, 3.6 * s, 0, TAU); ctx.fillStyle = '#0d1a24'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#8fd8ff'; ctx.stroke(); break;
    case 'legend': diamond(ctx, x, y, (4 + Math.sin(time * 6)) * s, '#ff8a1e'); break;
    case 'boss': dot(ctx, x, y, (4 + Math.sin(time * 6)) * s, '#ff3040', '#fff'); break;
    case 'mini': dot(ctx, x, y, 3.4 * s, '#ff9a3c', '#fff'); break;
    case 'bossSpot': dot(ctx, x, y, 3.4 * s, '#7a1c28', '#d0606a'); break;
    default: break;
  }
}

function playerArrow(ctx, x, y, s) {
  const p = G.player;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(p.aim);
  ctx.beginPath(); ctx.moveTo(6 * s, 0); ctx.lineTo(-4 * s, -4 * s); ctx.lineTo(-2 * s, 0); ctx.lineTo(-4 * s, 4 * s); ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#000'; ctx.stroke();
  ctx.restore();
}

function questIcon(ctx, x, y, s, time) {
  const r = (4.5 + Math.sin(time * 5) * 1.2) * s;
  ctx.beginPath(); ctx.arc(x, y, r + 3 * s, 0, TAU);
  ctx.strokeStyle = `rgba(255,216,74,${0.5 + Math.sin(time * 5) * 0.3})`; ctx.lineWidth = 1.5; ctx.stroke();
  diamond(ctx, x, y, r, '#ffd84a');
}

// ---------- corner minimap ----------

export function drawMinimap(ctx, R, time) {
  const a = world, m = maps[a.id], p = G.player, s = G.view.ui;
  if (!m) return;
  const span = a.kind === 'cave' ? 1500 : 1900; // world units shown across
  const sc = R.w / span;
  const oct = (g) => {
    const c = R.w * 0.27, x0 = R.x - g, y0 = R.y - g, x1 = R.x + R.w + g, y1 = R.y + R.h + g;
    ctx.beginPath(); ctx.moveTo(x0 + c, y0); ctx.lineTo(x1 - c, y0); ctx.lineTo(x1, y0 + c); ctx.lineTo(x1, y1 - c); ctx.lineTo(x1 - c, y1); ctx.lineTo(x0 + c, y1); ctx.lineTo(x0, y1 - c); ctx.lineTo(x0, y0 + c); ctx.closePath();
  };
  ctx.save();
  oct(0); ctx.clip();
  ctx.fillStyle = '#050403'; ctx.fillRect(R.x, R.y, R.w, R.h);
  const k = PX / a.fogCell; // world -> map canvas
  const sx = (p.x - span / 2) * k, sy = (p.y - span / 2) * k, sw = span * k;
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 0.92;
  ctx.drawImage(m.base, sx, sy, sw, sw, R.x, R.y, R.w, R.h);
  ctx.globalAlpha = 1;
  ctx.drawImage(m.fog, sx, sy, sw, sw, R.x, R.y, R.w, R.h);
  const tx = (wx) => R.x + R.w / 2 + (wx - p.x) * sc, ty = (wy) => R.y + R.h / 2 + (wy - p.y) * sc;
  for (const ic of icons()) {
    const x = tx(ic.x), y = ty(ic.y);
    if (x < R.x - 4 || x > R.x + R.w + 4 || y < R.y - 4 || y > R.y + R.h + 4) continue;
    drawIcon(ctx, ic, x, y, s * 0.8, time);
  }
  const pet = G.petEnt;
  if (pet && pet.hp > 0) dot(ctx, tx(pet.x), ty(pet.y), 2 * s, '#7fe0c0');
  const comp = G.compEnt;
  if (comp && comp.hp > 0) dot(ctx, tx(comp.x), ty(comp.y), 2 * s, '#ffd08a');
  // quest target, pinned to the rim when it is outside the window
  const qt = questTarget();
  if (qt) {
    const pad = 6 * s;
    questIcon(ctx, clamp(tx(qt.x), R.x + pad, R.x + R.w - pad), clamp(ty(qt.y), R.y + pad, R.y + R.h - pad), s * 0.8, time);
  }
  playerArrow(ctx, R.x + R.w / 2, R.y + R.h / 2, s * 0.9);
  ctx.restore();
  // frame + place name
  // octagonal gothic frame: dark band, bronze edge, studs on the corners
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 5.5 * s; ctx.strokeStyle = '#09070b'; oct(0); ctx.stroke();
  const fg = ctx.createLinearGradient(0, R.y, 0, R.y + R.h);
  fg.addColorStop(0, '#ecd29a'); fg.addColorStop(0.5, '#9e7b42'); fg.addColorStop(1, '#4a3820');
  ctx.lineWidth = 2.4 * s; ctx.strokeStyle = fg; oct(0); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(200,162,90,0.35)'; oct(-4 * s); ctx.stroke();
  const c = R.w * 0.27;
  ctx.fillStyle = '#c8a25a';
  for (const [x, y] of [[R.x + c, R.y], [R.x + R.w - c, R.y], [R.x + R.w, R.y + c], [R.x + R.w, R.y + R.h - c], [R.x + R.w - c, R.y + R.h], [R.x + c, R.y + R.h], [R.x, R.y + R.h - c], [R.x, R.y + c]]) { ctx.beginPath(); ctx.arc(x, y, 2.2 * s, 0, Math.PI * 2); ctx.fill(); }
  // north marker
  const nx = R.x + R.w / 2, ny = R.y;
  ctx.fillStyle = '#09070b';
  ctx.beginPath(); ctx.moveTo(nx, ny - 9 * s); ctx.lineTo(nx + 7 * s, ny + 2 * s); ctx.lineTo(nx, ny + 8 * s); ctx.lineTo(nx - 7 * s, ny + 2 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ecd29a';
  ctx.beginPath(); ctx.moveTo(nx, ny - 7 * s); ctx.lineTo(nx + 4.5 * s, ny + 2 * s); ctx.lineTo(nx, ny + 5 * s); ctx.lineTo(nx - 4.5 * s, ny + 2 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b3262a';
  ctx.beginPath(); ctx.moveTo(nx, ny - 7 * s); ctx.lineTo(nx + 4.5 * s, ny + 2 * s); ctx.lineTo(nx, ny + 0.5 * s); ctx.closePath(); ctx.fill();
  ctx.font = `700 ${Math.round(7.5 * s)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ecd29a'; ctx.fillText('É', nx, ny + 14 * s);
}

// ---------- full map ----------

const LEGEND = [
  ['player', 'Te'], ['npc', 'Tábor / NPC'], ['quest', 'Küldetéscél'], ['waypoint', 'Útpont'], ['cave', 'Barlang / kijárat'],
  ['chest', 'Felfedezett láda'], ['legend', 'Legendás tárgy'], ['rift', 'Repedés / horgony'], ['boss', 'Főellenség'], ['mini', 'Bajnok'],
];

export function drawBigMap(ctx, time) {
  const a = world, m = maps[a.id], { w, h, ui: s } = G.view;
  if (!m) return;
  ctx.fillStyle = 'rgba(4,3,2,0.9)'; ctx.fillRect(0, 0, w, h);
  const top = 34 * s, side = Math.min(h - top - 14 * s, w - 190 * s);
  const aspect = a.w / a.h;
  const mh = aspect >= 1 ? side / aspect : side, mw = aspect >= 1 ? side : side * aspect;
  const mx = (w - 150 * s - mw) / 2, my = top + (h - top - 14 * s - mh) / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(m.base, mx, my, mw, mh);
  ctx.drawImage(m.fog, mx, my, mw, mh);
  ctx.lineWidth = 4; ctx.strokeStyle = '#1b1410'; ctx.strokeRect(mx, my, mw, mh);
  ctx.lineWidth = 2; ctx.strokeStyle = '#8a6d3a'; ctx.strokeRect(mx, my, mw, mh);
  const tx = (wx) => mx + (wx / a.w) * mw, ty = (wy) => my + (wy / a.h) * mh;

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (a.zones) {
    ctx.font = `italic ${Math.round(10.5 * s)}px ${FONT}`;
    for (const z of a.zones) {
      if (!isRevealed(z.x, z.y)) continue;
      const y = ty(z.y) + (z.r < 450 ? -18 * s : 0);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(z.name, tx(z.x), y);
      ctx.fillStyle = '#d9c9a4'; ctx.fillText(z.name, tx(z.x), y);
    }
  }
  for (const ic of icons()) drawIcon(ctx, ic, tx(ic.x), ty(ic.y), s * 1.1, time);
  const qt = questTarget();
  if (qt) questIcon(ctx, tx(qt.x), ty(qt.y), s * 1.1, time);
  playerArrow(ctx, tx(G.player.x), ty(G.player.y), s * 1.2);

  // title, legend and hint
  ctx.font = `700 ${Math.round(16 * s)}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e3c27a';
  ctx.fillText(a.name, mx, 18 * s);
  const lx = mx + mw + 22 * s;
  let ly = my + 10 * s;
  ctx.font = `${Math.round(11.5 * s)}px ${FONT}`;
  for (const [kind, label] of LEGEND) {
    if (kind === 'player') { ctx.save(); ctx.translate(lx, ly); ctx.beginPath(); ctx.moveTo(6 * s, 0); ctx.lineTo(-4 * s, -4 * s); ctx.lineTo(-2 * s, 0); ctx.lineTo(-4 * s, 4 * s); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore(); }
    else if (kind === 'quest') diamond(ctx, lx, ly, 4.5 * s, '#ffd84a');
    else drawIcon(ctx, { kind }, lx, ly, s * 1.1, 0);
    ctx.fillStyle = '#d9c9a4'; ctx.fillText(label, lx + 14 * s, ly);
    ly += 20 * s;
  }
  ctx.fillStyle = '#a39780'; ctx.font = `italic ${Math.round(11 * s)}px ${FONT}`;
  ctx.fillText('Koppints a bezáráshoz', lx - 6 * s, my + mh - 8 * s);
}
