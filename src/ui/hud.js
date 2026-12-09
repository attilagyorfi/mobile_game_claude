// In-game HUD drawn on the canvas: HP / Mana orbs, XP bar, touch buttons with
// cooldown sweeps, joystick, boss bar, banners, floating combat text, plus the
// v2 widgets: minimap, quest tracker, interaction button and companion status.
import { G } from '../engine/state.js';
import { TAU, clamp } from '../engine/utils.js';
import { input } from '../engine/input.js';
import { getLayout } from './layout.js';
import { SPELLS, manaCost } from '../spells/spells.js';
import { xpForLevel } from '../player/stats.js';
import { drawMinimap, drawBigMap } from '../minimap/minimap.js';
import { trackedQuest } from '../quests/quests.js';
import { PETS, REVIVE_TIME } from '../pet/pet.js';
import { world, zoneAt } from '../world/world.js';

const FONT = 'Georgia, "Times New Roman", serif';

function orb(ctx, o, frac, c0, c1, label, time) {
  const { x, y, r } = o;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#0c0808'; ctx.fill();
  ctx.clip();
  const top = y + r - 2 * r * clamp(frac, 0, 1);
  const gr = ctx.createLinearGradient(0, y - r, 0, y + r);
  gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.moveTo(x - r, y + r);
  ctx.lineTo(x - r, top);
  for (let i = 0; i <= 8; i++) ctx.lineTo(x - r + (i / 8) * 2 * r, top + Math.sin(time * 3 + i * 1.3) * 1.6);
  ctx.lineTo(x + r, y + r);
  ctx.closePath(); ctx.fill();
  // glass highlight + inner shade
  const hl = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x - r * 0.35, y - r * 0.4, r * 0.8);
  hl.addColorStop(0, 'rgba(255,255,255,0.35)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  const sh = ctx.createRadialGradient(x, y, r * 0.6, x, y, r);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
  // gothic metal rim
  ctx.lineWidth = r * 0.13; ctx.strokeStyle = '#1b1410';
  ctx.beginPath(); ctx.arc(x, y, r + r * 0.03, 0, TAU); ctx.stroke();
  ctx.lineWidth = r * 0.08; ctx.strokeStyle = '#8a6d3a';
  ctx.beginPath(); ctx.arc(x, y, r + r * 0.03, 0, TAU); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * (TAU / 4) + TAU / 8;
    ctx.fillStyle = '#8a6d3a';
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * (r + r * 0.03), y + Math.sin(a) * (r + r * 0.03), r * 0.09, 0, TAU); ctx.fill();
  }
  ctx.font = `600 ${Math.round(r * 0.36)}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(label, x, y); ctx.fillStyle = '#f2e9d8'; ctx.fillText(label, x, y);
}

function icon(ctx, id, r, color) {
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const s = r / 27;
  ctx.save(); ctx.scale(s, s);
  if (id === 'attack') {
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.bezierCurveTo(13, -2, 12, 13, 0, 15); ctx.bezierCurveTo(-12, 13, -11, 2, -5, -5); ctx.bezierCurveTo(-4, 1, 0, 0, 0, -16);
    ctx.fill();
    ctx.fillStyle = '#ffe7a0';
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.bezierCurveTo(6, 4, 5, 11, 0, 12); ctx.bezierCurveTo(-5, 11, -5, 5, 0, -2); ctx.fill();
  } else if (id === 'lightning') {
    ctx.beginPath(); ctx.moveTo(4, -15); ctx.lineTo(-8, 2); ctx.lineTo(-1, 2); ctx.lineTo(-5, 15); ctx.lineTo(8, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill();
  } else if (id === 'frost') {
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      const cx = Math.cos(a), sy = Math.sin(a);
      ctx.beginPath(); ctx.moveTo(-cx * 14, -sy * 14); ctx.lineTo(cx * 14, sy * 14); ctx.stroke();
      for (const k of [-1, 1]) {
        const bx = cx * 9 * k, by = sy * 9 * k;
        ctx.beginPath(); ctx.moveTo(bx + (-sy) * 4 + cx * 3 * k, by + cx * 4 + sy * 3 * k); ctx.lineTo(bx, by); ctx.lineTo(bx - (-sy) * 4 + cx * 3 * k, by - cx * 4 + sy * 3 * k); ctx.stroke();
      }
    }
  } else if (id === 'hellfire') {
    ctx.beginPath(); ctx.arc(-3, 5, 8, 0, TAU); ctx.fill();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(3, -1); ctx.lineTo(13, -14); ctx.moveTo(-1, -4); ctx.lineTo(5, -15); ctx.moveTo(6, 3); ctx.lineTo(15, -6); ctx.stroke();
    ctx.fillStyle = '#ffe7a0'; ctx.beginPath(); ctx.arc(-4, 6, 3.4, 0, TAU); ctx.fill();
  } else if (id === 'vortex') {
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      for (let k = 0; k <= 10; k++) { const f = k / 10, a = (i / 3) * TAU + f * 3.4, r = 15 * (1 - f); if (k) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
  } else if (id === 'ascend') {
    // four raised hands around a star
    ctx.lineWidth = 3;
    for (const [x, y] of [[-11, -2], [-5, -10], [5, -10], [11, -2]]) { ctx.beginPath(); ctx.moveTo(x * 0.5, 10); ctx.lineTo(x, y); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y - 2, 2.6, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(0, -15, 3, 0, TAU); ctx.fill();
  } else if (id === 'dash') {
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-10, -9); ctx.lineTo(-1, 0); ctx.lineTo(-10, 9); ctx.moveTo(1, -9); ctx.lineTo(10, 0); ctx.lineTo(1, 9); ctx.stroke();
  } else if (id === 'potion') {
    ctx.beginPath(); ctx.arc(0, 4, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-3.5, -13, 7, 8);
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-4.5, -16, 9, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-3.5, 1, 2.6, 0, TAU); ctx.fill();
  } else if (id === 'manapotion') {
    ctx.beginPath(); ctx.moveTo(-9, 12); ctx.lineTo(-3, -4); ctx.lineTo(3, -4); ctx.lineTo(9, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-3.5, -13, 7, 9);
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-4.5, -16, 9, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-2.5, 6, 2.4, 0, TAU); ctx.fill();
  } else if (id === 'pet') {
    // paw print
    ctx.beginPath(); ctx.ellipse(0, 5, 8, 6.5, 0, 0, TAU); ctx.fill();
    for (const [x, y] of [[-9, -4], [-3.5, -10], [3.5, -10], [9, -4]]) { ctx.beginPath(); ctx.arc(x, y, 3.4, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}

function padlock(ctx, r) {
  const s = r / 27;
  ctx.save(); ctx.scale(s, s);
  ctx.strokeStyle = '#b9a47a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -5, 6, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#b9a47a'; ctx.fillRect(-8, -5, 16, 13);
  ctx.fillStyle = '#1a1410'; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, TAU); ctx.fill(); ctx.fillRect(-1, 0, 2, 5);
  ctx.restore();
}

function button(ctx, b, time) {
  const p = G.player, s = G.view.ui;
  const isSpell = b.id in SPELLS && b.id !== 'attack';
  const spellId = b.id === 'attack' ? 'flame' : b.id;
  const locked = isSpell && p.skills[b.id] <= 0;
  const isPet = b.id === 'pet';
  const pe = G.petEnt;
  const cd = isPet ? (pe && pe.hp > 0 ? Math.max(0, pe.cd) : 1) : p.cd[b.id] || 0;
  const cdMax = isPet ? (pe && pe.hp > 0 ? pe.cdMax : 1) : p.cdMax[b.id] || 1;
  const cost = isSpell && !locked ? manaCost(b.id) : 0;
  const noMana = isSpell && !locked && p.mana < cost;
  const pressed = (input.pressed[b.id] || 0) > 0 || (b.id === 'attack' && p.flameOn);
  const color = b.id === 'dash' ? '#d9c9a4' : b.id === 'potion' ? '#c9282a' : b.id === 'manapotion' ? '#3a66e0' : isPet ? PETS[G.pet.active].color : SPELLS[spellId].color;

  ctx.save();
  ctx.translate(b.x, b.y);
  const r = b.r * (pressed ? 0.94 : 1);
  const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  gr.addColorStop(0, pressed ? '#4a3626' : '#2c211a'); gr.addColorStop(1, '#0e0a08');
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.4 * s;
  ctx.strokeStyle = locked ? '#4a4034' : pressed ? '#f0d48a' : '#8a6d3a';
  ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.beginPath(); ctx.arc(0, 0, r - 3 * s, 0, TAU); ctx.stroke();

  if (locked) {
    padlock(ctx, b.r);
    ctx.font = `${Math.round(9.5 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b9a47a';
    ctx.fillText(p.level >= SPELLS[b.id].req ? 'Tanuld meg' : `${SPELLS[b.id].req}. szint`, 0, b.r * 0.62);
  } else {
    ctx.globalAlpha = noMana || cd > 0 ? 0.35 : 1;
    icon(ctx, b.id, b.id === 'attack' ? b.r * 0.72 : b.r * 0.8, color);
    ctx.globalAlpha = 1;
    if (cd > 0) {
      // radial cooldown sweep + seconds
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r - 2, -Math.PI / 2, -Math.PI / 2 + TAU * (cd / cdMax)); ctx.closePath(); ctx.fill();
      if (b.id !== 'potion' && b.id !== 'manapotion' && !(isPet && (!pe || pe.hp <= 0))) {
        ctx.font = `700 ${Math.round(b.r * 0.7)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f2e9d8';
        ctx.fillText(cd >= 1 ? Math.ceil(cd) : cd.toFixed(1), 0, 1);
      }
    }
    if (isSpell) {
      ctx.font = `600 ${Math.round(10 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(cost, 0, b.r + 7 * s);
      ctx.fillStyle = noMana ? '#ff6a6a' : '#7fb0ff';
      ctx.fillText(cost, 0, b.r + 7 * s);
    }
    if (b.id === 'potion' || b.id === 'manapotion') {
      const n = b.id === 'potion' ? p.potions : p.manaPotions;
      ctx.font = `700 ${Math.round(12 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.strokeText(n, b.r * 0.7, b.r * 0.62);
      ctx.fillStyle = n > 0 ? '#f2e9d8' : '#ff6a6a';
      ctx.fillText(n, b.r * 0.7, b.r * 0.62);
    }
    if (b.id === 'attack' && p.flameOn && p.flameWeak) {
      ctx.font = `600 ${Math.round(10 * s)}px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillStyle = '#ff6a6a'; ctx.fillText('nincs mana', 0, -b.r - 8 * s);
    }
  }
  ctx.restore();
}

function outlined(ctx, text, x, y, color) {
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}

/** Shorten a line so it fits into `max` pixels. */
function fit(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

function drawTracker(ctx, L, s) {
  const q = trackedQuest();
  if (!q) return;
  const T = L.tracker, hidden = G.settings.trackerHidden;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(11.5 * s)}px ${FONT}`;
  const lines = hidden ? [] : q.hint ? [...q.lines, { t: q.hint, hint: true }] : q.lines;
  const bw = hidden ? ctx.measureText('▸ Küldetés').width + 18 * s : T.w;
  const bh = T.h + lines.length * 15 * s + (lines.length ? 5 * s : 0);
  ctx.fillStyle = 'rgba(10,8,7,0.62)'; ctx.fillRect(T.x, T.y, bw, bh);
  ctx.strokeStyle = 'rgba(138,109,58,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(T.x + 0.5, T.y + 0.5, bw, bh);
  ctx.fillStyle = q.ready ? '#9fe69a' : '#e3c27a';
  ctx.fillText(hidden ? '▸ Küldetés' : fit(ctx, `▾ ${q.title}`, bw - 14 * s), T.x + 8 * s, T.y + T.h / 2 + 1);
  ctx.font = `${Math.round(10.5 * s)}px ${FONT}`;
  lines.forEach((l, i) => {
    const y = T.y + T.h + 6 * s + i * 15 * s;
    ctx.fillStyle = l.hint ? '#9fe69a' : l.ok ? '#8a8272' : '#e9dfca';
    ctx.fillText(fit(ctx, `${l.hint ? '➜' : l.ok ? '✔' : '•'} ${l.t}`, bw - 14 * s), T.x + 8 * s, y);
  });
}

function drawInteract(ctx, L, s, time) {
  const it = G.interact;
  if (!it || G.fade) return;
  const R = L.interact, pressed = (input.pressed.interact || 0) > 0;
  const pulse = 0.6 + Math.sin(time * 5) * 0.4;
  ctx.fillStyle = pressed ? 'rgba(74,54,38,0.95)' : 'rgba(22,16,12,0.9)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(R.x, R.y, R.w, R.h, R.h / 2); else ctx.rect(R.x, R.y, R.w, R.h);
  ctx.fill();
  ctx.lineWidth = 2 * s; ctx.strokeStyle = `rgba(240,212,138,${0.55 + pulse * 0.45})`; ctx.stroke();
  // hand icon bubble
  ctx.fillStyle = '#e3c27a';
  ctx.beginPath(); ctx.arc(R.x + R.h / 2, R.y + R.h / 2, R.h * 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a120c'; ctx.font = `700 ${Math.round(13 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('E', R.x + R.h / 2, R.y + R.h / 2 + 1);
  ctx.font = `700 ${Math.round(13.5 * s)}px ${FONT}`;
  ctx.fillStyle = '#f2e9d8';
  ctx.fillText(fit(ctx, it.label, R.w - R.h - 8 * s), R.x + R.h / 2 + R.w / 2 - 2 * s, R.y + R.h / 2 + 1);
}

function drawPetIcon(ctx, L, s) {
  const e = G.petEnt;
  if (!e) return;
  const { x, y, r } = L.petIcon, P = PETS[e.id];
  const dead = e.hp <= 0;
  ctx.fillStyle = 'rgba(14,10,8,0.85)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.lineWidth = 3 * s; ctx.strokeStyle = '#2a1f17'; ctx.stroke();
  // health (or revive progress) ring
  ctx.strokeStyle = dead ? '#8a8272' : '#5ad06a';
  const frac = dead ? 1 - e.deadT / REVIVE_TIME : e.hp / e.maxHp;
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(frac, 0, 1)); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (dead) {
    ctx.font = `700 ${Math.round(14 * s)}px ${FONT}`;
    ctx.fillStyle = '#ff9a8a'; ctx.fillText(Math.ceil(e.deadT), x, y + 1);
  } else {
    ctx.save(); ctx.translate(x, y); icon(ctx, 'pet', r * 0.95, P.color); ctx.restore();
  }
  ctx.font = `600 ${Math.round(9.5 * s)}px ${FONT}`; ctx.textAlign = 'left';
  outlined(ctx, dead ? 'újraéled…' : `${P.name} · ${G.pet.owned[e.id].lvl}.`, x + r + 6 * s, y, dead ? '#ff9a8a' : '#d9c9a4');
}

export function drawHUD(ctx, time) {
  const p = G.player;
  if (!p) return;
  const { w, h, ui: s, zoom } = G.view;
  const L = getLayout();

  // floating combat text (world space -> screen)
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of G.texts) {
    const sx = (t.x - G.cam.x - G.cam.sx) * zoom + w / 2;
    const sy = (t.y - G.cam.y - G.cam.sy) * zoom + h / 2;
    const k = t.t / t.life;
    const pop = t.big ? 1 + Math.max(0, 0.25 - t.t) * 2.4 : 1;
    ctx.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
    ctx.font = `700 ${Math.round(t.size * s * pop)}px ${FONT}`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(t.text, sx, sy);
    ctx.fillStyle = t.color; ctx.fillText(t.text, sx, sy);
  }
  ctx.globalAlpha = 1;

  if (G.mode === 'map') { drawBigMap(ctx, time); return; }
  if (G.mode !== 'play' && G.mode !== 'menu' && G.mode !== 'dying') return;

  // XP bar
  const need = xpForLevel(p.level);
  const bx = L.hpOrb.x + L.hpOrb.r + 14 * s, bw = L.manaOrb.x - L.manaOrb.r - 14 * s - bx, by = h - 13 * s, bh = 6 * s;
  ctx.fillStyle = 'rgba(8,6,5,0.85)'; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
  ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 1; ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
  const xg = ctx.createLinearGradient(0, by, 0, by + bh);
  xg.addColorStop(0, '#f6d77a'); xg.addColorStop(1, '#a8802a');
  ctx.fillStyle = xg; ctx.fillRect(bx, by, bw * clamp(p.xp / need, 0, 1), bh);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let i = 1; i < 10; i++) ctx.fillRect(bx + (bw * i) / 10, by, 1, bh);
  ctx.font = `600 ${Math.round(11 * s)}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  outlined(ctx, `${p.level}. szint`, bx, by - 6 * s, '#e3c27a');

  // orbs
  orb(ctx, L.hpOrb, p.hp / p.d.maxHp, '#ff5046', '#7a0c10', `${Math.ceil(p.hp)}`, time);
  orb(ctx, L.manaOrb, p.mana / p.d.maxMana, '#5c8cff', '#0e1f7a', `${Math.floor(p.mana)}`, time + 2);

  for (const b of L.buttons) button(ctx, b, time);
  drawPetIcon(ctx, L, s);

  // floating joystick
  const j = input.joy;
  if (j.active) {
    const max = 54 * s;
    ctx.strokeStyle = 'rgba(200,170,110,0.5)'; ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(20,14,10,0.35)';
    ctx.beginPath(); ctx.arc(j.ox, j.oy, max, 0, TAU); ctx.fill(); ctx.stroke();
    let dx = j.x - j.ox, dy = j.y - j.oy;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    ctx.fillStyle = 'rgba(200,170,110,0.55)';
    ctx.beginPath(); ctx.arc(j.ox + dx, j.oy + dy, 24 * s, 0, TAU); ctx.fill();
  }

  // minimap (top right) with place name and gold underneath
  const M = L.minimap;
  drawMinimap(ctx, M, time);
  const z = zoneAt(p.x, p.y);
  const place = z ? z.name : world.name;
  ctx.font = `600 ${Math.round(10.5 * s)}px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  outlined(ctx, place, M.x - 7 * s, M.y + 1 * s, '#d9c9a4');
  if (G.flags.torment) outlined(ctx, `Kín ${'I'.repeat(G.flags.torment)}`, M.x - 7 * s, M.y + 29 * s, '#ff5a6e');
  outlined(ctx, `${p.gold} arany`, M.x - 7 * s, M.y + 15 * s, '#ffd84a');

  drawTracker(ctx, L, s);
  drawInteract(ctx, L, s, time);

  // boss bar, between the top bar and the minimap
  const boss = G.boss;
  if (boss && !boss.dead) {
    const left = (G.pet.active ? 300 : 252) + 10 * s, right = M.x - 96 * s;
    const bw2 = clamp(right - left, 120 * s, 340 * s), bx2 = Math.max(left, (left + right) / 2 - bw2 / 2), by2 = 24 * s, bh2 = 11 * s;
    ctx.font = `700 ${Math.round(12 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    outlined(ctx, fit(ctx, boss.name, bw2 + 40 * s), bx2 + bw2 / 2, by2 - 5 * s, '#e0a8ff');
    ctx.fillStyle = 'rgba(8,6,5,0.9)'; ctx.fillRect(bx2 - 3, by2 - 3, bw2 + 6, bh2 + 6);
    ctx.strokeStyle = '#8a6d3a'; ctx.lineWidth = 1.5; ctx.strokeRect(bx2 - 3, by2 - 3, bw2 + 6, bh2 + 6);
    const bg = ctx.createLinearGradient(0, by2, 0, by2 + bh2);
    bg.addColorStop(0, '#d0364a'); bg.addColorStop(1, '#5a0c1c');
    ctx.fillStyle = bg; ctx.fillRect(bx2, by2, bw2 * clamp(boss.hp / boss.maxHp, 0, 1), bh2);

    // direction arrow when the boss is off-screen
    const sx = (boss.x - G.cam.x) * zoom + w / 2, sy = (boss.y - 50 - G.cam.y) * zoom + h / 2;
    if (sx < 0 || sx > w || sy < 0 || sy > h) {
      const a = Math.atan2(sy - h / 2, sx - w / 2), rr = Math.min(w, h) * 0.36;
      ctx.save();
      ctx.translate(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr);
      ctx.rotate(a);
      ctx.fillStyle = `rgba(208,92,255,${0.65 + Math.sin(time * 6) * 0.3})`;
      ctx.beginPath(); ctx.moveTo(16 * s, 0); ctx.lineTo(-8 * s, -10 * s); ctx.lineTo(-3 * s, 0); ctx.lineTo(-8 * s, 10 * s); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // banner
  const b = G.banner;
  if (b) {
    const k = b.t / b.life;
    const a = k < 0.12 ? k / 0.12 : k > 0.75 ? (1 - k) / 0.25 : 1;
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(28 * s)}px ${FONT}`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    const yy = h * 0.3;
    ctx.strokeText(b.text, w / 2, yy); ctx.fillStyle = b.color; ctx.fillText(b.text, w / 2, yy);
    if (b.sub) {
      ctx.font = `italic ${Math.round(13.5 * s)}px ${FONT}`; ctx.lineWidth = 3;
      // long subtitles wrap onto two lines
      const words = b.sub.split(' ');
      const rows = [''];
      for (const wd of words) {
        const cur = rows[rows.length - 1];
        if (cur && ctx.measureText(`${cur} ${wd}`).width > w * 0.62) rows.push(wd); else rows[rows.length - 1] = cur ? `${cur} ${wd}` : wd;
      }
      rows.forEach((row, i) => outlined(ctx, row, w / 2, yy + 28 * s + i * 18 * s, '#d9c9a4'));
    }
    ctx.globalAlpha = 1;
  }

  // toast (above the interaction button)
  const t = G.toast;
  if (t) {
    ctx.globalAlpha = clamp((t.life - t.t) / 0.4, 0, 1);
    ctx.font = `600 ${Math.round(12.5 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(t.text).width + 24 * s, ty = h - 112 * s;
    ctx.fillStyle = 'rgba(10,8,7,0.8)'; ctx.fillRect(w / 2 - tw / 2, ty, tw, 24 * s);
    ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 1; ctx.strokeRect(w / 2 - tw / 2, ty, tw, 24 * s);
    ctx.fillStyle = '#f2e9d8'; ctx.fillText(t.text, w / 2, ty + 12 * s);
    ctx.globalAlpha = 1;
  }
}
