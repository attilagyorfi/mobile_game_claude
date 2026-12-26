// In-game HUD drawn on the canvas: HP / Mana orbs, XP bar, touch buttons with
// cooldown sweeps, joystick, boss bar, banners, floating combat text, plus the
// v2 widgets: minimap, quest tracker, interaction button and companion status.
import { resistTags } from '../skills/talents.js';
import { G } from '../engine/state.js';
import { TAU, clamp } from '../engine/utils.js';
import { input } from '../engine/input.js';
import { getLayout } from './layout.js';
import { SPELLS, manaCost } from '../spells/spells.js';
import { xpForLevel } from '../player/stats.js';
import { drawMinimap, drawBigMap } from '../minimap/minimap.js';
import { trackedQuest } from '../quests/quests.js';
import { PETS, REVIVE_TIME } from '../pet/pet.js';
import { COMPS, COMP_REVIVE, compLevel } from '../guild/companion.js';
import { world, zoneAt } from '../world/world.js';

// crisp sans-serif for numbers and labels, serif only for titles
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const BRONZE = '#9e7b42', GOLD = '#c8a25a', GOLD_HI = '#ecd29a';

/** Bronze ring with a lit upper edge: the shared metal frame of orbs and buttons. */
function metalRing(ctx, x, y, r, width, lit = false) {
  ctx.lineWidth = width + 2.5; ctx.strokeStyle = '#09070b';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  const g = ctx.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, lit ? '#fff0c0' : GOLD_HI); g.addColorStop(0.45, lit ? GOLD_HI : BRONZE); g.addColorStop(1, '#4a3820');
  ctx.lineWidth = width; ctx.strokeStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
}

function orb(ctx, o, frac, c0, c1, label, time, glow) {
  const { x, y, r } = o;
  const f = clamp(frac, 0, 1);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#08060a'; ctx.fill();
  ctx.clip();
  const top = y + r - 2 * r * f;
  const gr = ctx.createLinearGradient(0, y - r, 0, y + r);
  gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  // back wave (darker, out of phase) and front wave of the liquid
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? gr : c1;
    ctx.globalAlpha = layer ? 1 : 0.7;
    ctx.beginPath();
    ctx.moveTo(x - r, y + r);
    for (let i = 0; i <= 12; i++) {
      const wx = x - r + (i / 12) * 2 * r;
      ctx.lineTo(wx, top + (layer ? 0 : -2.5) + Math.sin(time * (layer ? 2.6 : -1.9) + i * 0.9 + layer * 2) * r * 0.045 + Math.sin(time * 4.1 + i * 1.7) * r * 0.02);
    }
    ctx.lineTo(x + r, y + r);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // bubbles rising through the liquid
  if (f > 0.08) {
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    for (let i = 0; i < 6; i++) {
      const ph = (time * (0.22 + i * 0.045) + i * 0.37) % 1;
      const by = y + r - ph * 2 * r * f, bx = x + Math.sin(i * 2.4 + time * 1.3 + ph * 4) * r * 0.5;
      ctx.globalAlpha = Math.min(1, (1 - ph) * 2.5) * 0.9;
      ctx.beginPath(); ctx.arc(bx, by, r * (0.035 + (i % 3) * 0.018), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // bright meniscus
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const wx = x - r + (i / 12) * 2 * r, wy = top + Math.sin(time * 2.6 + i * 0.9 + 2) * r * 0.045 + Math.sin(time * 4.1 + i * 1.7) * r * 0.02; if (i) ctx.lineTo(wx, wy); else ctx.moveTo(wx, wy); }
    ctx.stroke();
  }
  // glass: inner shade, a soft highlight and a sharp specular streak
  const sh = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  const hl = ctx.createRadialGradient(x - r * 0.35, y - r * 0.42, 0, x - r * 0.35, y - r * 0.42, r * 0.75);
  hl.addColorStop(0, 'rgba(255,255,255,0.42)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = r * 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r * 0.8, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(x, y, r * 0.84, Math.PI * 0.12, Math.PI * 0.36); ctx.stroke();
  ctx.restore();
  // ornate metal frame: ring, four claws and a crest
  if (glow) { ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = r * 0.5; metalRing(ctx, x, y, r + r * 0.04, r * 0.11); ctx.restore(); }
  else metalRing(ctx, x, y, r + r * 0.04, r * 0.11);
  for (let i = 0; i < 4; i++) {
    const a = i * (TAU / 4) + TAU / 8, cx = x + Math.cos(a) * (r + r * 0.04), cy = y + Math.sin(a) * (r + r * 0.04);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a + Math.PI / 4);
    ctx.fillStyle = '#09070b'; ctx.fillRect(-r * 0.115, -r * 0.115, r * 0.23, r * 0.23);
    ctx.fillStyle = GOLD; ctx.fillRect(-r * 0.08, -r * 0.08, r * 0.16, r * 0.16);
    ctx.fillStyle = '#fff0c0'; ctx.fillRect(-r * 0.08, -r * 0.08, r * 0.07, r * 0.07);
    ctx.restore();
  }
  ctx.fillStyle = '#09070b';
  ctx.beginPath(); ctx.moveTo(x, y - r * 1.34); ctx.lineTo(x + r * 0.2, y - r * 1.05); ctx.lineTo(x, y - r * 0.93); ctx.lineTo(x - r * 0.2, y - r * 1.05); ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD_HI;
  ctx.beginPath(); ctx.moveTo(x, y - r * 1.27); ctx.lineTo(x + r * 0.13, y - r * 1.05); ctx.lineTo(x, y - r * 0.98); ctx.lineTo(x - r * 0.13, y - r * 1.05); ctx.closePath(); ctx.fill();
  ctx.font = `700 ${Math.round(r * 0.38)}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineJoin = 'round';
  ctx.strokeText(label, x, y); ctx.fillStyle = '#ffffff'; ctx.fillText(label, x, y);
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
  } else if (id === 'scroll') {
    // rolled parchment with a seal
    ctx.save(); ctx.rotate(-0.4);
    ctx.fillRect(-11, -7, 22, 14);
    ctx.fillStyle = '#8a7650'; ctx.fillRect(-14, -9, 4, 18); ctx.fillRect(10, -9, 4, 18);
    ctx.restore();
    ctx.fillStyle = '#2a8fc8'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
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

const btnFx = {};

function button(ctx, b, time) {
  const p = G.player, s = G.view.ui;
  const isSpell = b.id in SPELLS && b.id !== 'attack';
  const spellId = b.id === 'attack' ? 'flame' : b.id;
  const locked = isSpell && p.skills[b.id] <= 0;
  const isPet = b.id === 'pet' || b.id === 'comp';
  const pe = b.id === 'comp' ? G.compEnt : G.petEnt;
  const cd = isPet ? (pe && pe.hp > 0 ? Math.max(0, pe.cd) : 1) : p.cd[b.id] || 0;
  const cdMax = isPet ? (pe && pe.hp > 0 ? pe.cdMax : 1) : p.cdMax[b.id] || 1;
  const cost = isSpell && !locked ? manaCost(b.id) : 0;
  const noMana = isSpell && !locked && p.mana < cost;
  const pressed = (input.pressed[b.id] || 0) > 0 || (b.id === 'attack' && p.flameOn);
  const color = b.id === 'dash' ? '#d9c9a4' : b.id === 'potion' ? '#c9282a' : b.id === 'manapotion' ? '#3a66e0' : b.id === 'scroll' ? '#d9c9a0' : b.id === 'comp' ? COMPS[pe.id].color : isPet ? PETS[G.pet.active].color : SPELLS[spellId].color;

  // gold flash at the moment a cooldown ends
  const st = btnFx[b.id] || (btnFx[b.id] = { cd: 0, ready: -9 });
  if (st.cd > 0.05 && cd <= 0 && !locked && G.mode === 'play') st.ready = time;
  st.cd = cd;
  const flash = clamp(1 - (time - st.ready) / 0.5, 0, 1);

  ctx.save();
  ctx.translate(b.x, b.y);
  const r = b.r * (pressed ? 0.9 : 1 + flash * 0.06);
  const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  gr.addColorStop(0, pressed ? '#4a3d52' : '#2e2634'); gr.addColorStop(1, '#0b090e');
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.globalAlpha = locked ? 0.55 : 1;
  metalRing(ctx, 0, 0, r, 2.6 * s, pressed || flash > 0);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(200,162,90,0.28)';
  ctx.beginPath(); ctx.arc(0, 0, r - 4 * s, 0, TAU); ctx.stroke();
  if (flash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,214,120,${flash})`; ctx.lineWidth = 3 * s * flash + 1;
    ctx.beginPath(); ctx.arc(0, 0, r + (1 - flash) * 14 * s, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(255,214,120,${flash * 0.3})`;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  if (locked) {
    padlock(ctx, b.r);
    ctx.font = `${Math.round(9.5 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b9a47a';
    ctx.fillText(p.level >= SPELLS[b.id].req ? 'Tanuld meg' : `${SPELLS[b.id].req}. szint`, 0, b.r * 0.62);
  } else {
    ctx.globalAlpha = noMana || cd > 0 ? 0.35 : 1;
    icon(ctx, isPet ? 'pet' : b.id, b.id === 'attack' ? b.r * 0.72 : b.r * 0.8, color);
    ctx.globalAlpha = 1;
    if (cd > 0) {
      // radial cooldown sweep + seconds
      const end = -Math.PI / 2 + TAU * (cd / cdMax);
      ctx.fillStyle = 'rgba(4,3,6,0.7)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r - 2.5 * s, -Math.PI / 2, end); ctx.closePath(); ctx.fill();
      // bright leading edge of the pie
      ctx.strokeStyle = 'rgba(236,210,154,0.85)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(end) * (r - 2.5 * s), Math.sin(end) * (r - 2.5 * s)); ctx.stroke();
      if (b.id !== 'potion' && b.id !== 'manapotion' && !(isPet && (!pe || pe.hp <= 0))) {
        ctx.font = `700 ${Math.round(b.r * 0.7)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineJoin = 'round';
        ctx.strokeText(cd >= 1 ? Math.ceil(cd) : cd.toFixed(1), 0, 1);
        ctx.fillStyle = '#ffffff';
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
    if (b.id === 'potion' || b.id === 'manapotion' || b.id === 'scroll') {
      const n = b.id === 'potion' ? p.potions : b.id === 'scroll' ? p.scrolls : p.manaPotions;
      ctx.font = `700 ${Math.round(12 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.strokeText(n, b.r * 0.7, b.r * 0.62);
      ctx.fillStyle = n > 0 ? '#f2e9d8' : '#ff6a6a';
      ctx.fillText(n, b.r * 0.7, b.r * 0.62);
    }
    if (b.id === 'attack' && p.flameOn && p.flameWeak) {
      ctx.font = `600 ${Math.round(10 * s)}px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillStyle = '#ff6a6a'; ctx.fillText('nincs mana', 0, b.r * 0.6);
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
  ctx.fillStyle = 'rgba(18,16,21,0.72)'; ctx.fillRect(T.x, T.y, bw, bh);
  ctx.strokeStyle = 'rgba(158,123,66,0.8)'; ctx.lineWidth = 1; ctx.strokeRect(T.x + 0.5, T.y + 0.5, bw, bh);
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
  const pulse = 0.5 + Math.sin(time * 4.5) * 0.5;
  const { w, h, zoom } = G.view;

  // highlight ring around the thing the button acts on
  const tx = (it.x - G.cam.x - G.cam.sx) * zoom + w / 2, ty = (it.y - G.cam.y - G.cam.sy) * zoom + h / 2;
  const rr = (30 + pulse * 5) * zoom;
  ctx.save();
  ctx.translate(tx, ty); ctx.scale(1, 0.55);
  ctx.strokeStyle = `rgba(236,210,154,${0.45 + pulse * 0.4})`; ctx.lineWidth = 2 * s;
  ctx.setLineDash([10 * zoom, 7 * zoom]); ctx.lineDashOffset = -time * 26;
  ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(236,210,154,${0.18 + pulse * 0.15})`; ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.arc(0, 0, rr + 5 * zoom, 0, TAU); ctx.stroke();
  ctx.restore();
  // small chevron bobbing above it
  const cy = ty - 74 * zoom + Math.sin(time * 4.5) * 4;
  ctx.fillStyle = `rgba(236,210,154,${0.7 + pulse * 0.3})`;
  ctx.beginPath(); ctx.moveTo(tx, cy + 8 * s); ctx.lineTo(tx - 7 * s, cy); ctx.lineTo(tx + 7 * s, cy); ctx.closePath(); ctx.fill();

  // floating rune-framed button: a plate with pointed ends
  const bob = pressed ? 0 : Math.sin(time * 2.4) * 2 * s;
  const x0 = R.x, y0 = R.y + bob, x1 = R.x + R.w, y1 = y0 + R.h, my = y0 + R.h / 2, c = R.h * 0.42;
  const plate = (g) => { ctx.beginPath(); ctx.moveTo(x0 + c - g, y0 - g); ctx.lineTo(x1 - c + g, y0 - g); ctx.lineTo(x1 + g, my); ctx.lineTo(x1 - c + g, y1 + g); ctx.lineTo(x0 + c - g, y1 + g); ctx.lineTo(x0 - g, my); ctx.closePath(); };
  ctx.save();
  ctx.shadowColor = `rgba(236,190,110,${0.35 + pulse * 0.35})`; ctx.shadowBlur = 14 * s;
  const pg = ctx.createLinearGradient(0, y0, 0, y1);
  pg.addColorStop(0, pressed ? '#43364a' : '#262029'); pg.addColorStop(1, '#0e0b11');
  ctx.fillStyle = pg; plate(0); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2 * s; ctx.strokeStyle = pressed ? '#fff0c0' : GOLD; plate(0); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(200,162,90,0.4)'; plate(-4 * s); ctx.stroke();
  // rune ticks on both tips
  ctx.fillStyle = GOLD_HI;
  for (const ex of [x0 + c * 0.55, x1 - c * 0.55]) { ctx.beginPath(); ctx.moveTo(ex, my - 4 * s); ctx.lineTo(ex + 4 * s, my); ctx.lineTo(ex, my + 4 * s); ctx.lineTo(ex - 4 * s, my); ctx.closePath(); ctx.fill(); }
  ctx.font = `700 ${Math.round(13.5 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(fit(ctx, it.label, R.w - c * 2.6), (x0 + x1) / 2, my + 1);
}

/** Status disc of a companion: health ring (or revive countdown), paw icon, name and level. */
function companionDisc(ctx, s, at, e, color, name, level, revive) {
  const { x, y, r } = at;
  const dead = e.hp <= 0;
  ctx.fillStyle = 'rgba(14,10,8,0.85)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.lineWidth = 2.6 * s; ctx.strokeStyle = '#2a1f17'; ctx.stroke();
  ctx.strokeStyle = dead ? '#8a8272' : '#5ad06a';
  const frac = dead ? 1 - e.deadT / revive : e.hp / e.maxHp;
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(frac, 0, 1)); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (dead) {
    ctx.font = `700 ${Math.round(11.5 * s)}px ${FONT}`;
    ctx.fillStyle = '#ff9a8a'; ctx.fillText(Math.ceil(e.deadT), x, y + 1);
  } else {
    ctx.save(); ctx.translate(x, y); icon(ctx, 'pet', r * 0.95, color); ctx.restore();
  }
  ctx.font = `600 ${Math.round(9.5 * s)}px ${FONT}`; ctx.textAlign = 'left';
  outlined(ctx, dead ? `${name} – visszatér…` : `${name} · ${level}.`, x + r + 5 * s, y, dead ? '#ff9a8a' : '#d9c9a4');
}

/** Both companions are always visible: the guild companion below, the one bought from Míra above it. */
function drawCompanions(ctx, L, s) {
  const c = G.compEnt, e = G.petEnt;
  if (c) companionDisc(ctx, s, L.compIcon, c, COMPS[c.id].color, COMPS[c.id].name, compLevel(), COMP_REVIVE);
  if (e) companionDisc(ctx, s, c ? L.petIcon : L.compIcon, e, PETS[e.id].color, PETS[e.id].name, G.pet.owned[e.id].lvl, REVIVE_TIME);
}

const joyFx = { a: 0, ox: 0, oy: 0, dx: 0, dy: 0 };

export function drawHUD(ctx, time) {
  const p = G.player;
  if (!p) return;
  const { w, h, ui: s, zoom } = G.view;
  const L = getLayout();

  // floating combat text (world space -> screen)
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const t of G.texts) {
    if (t.ax === undefined) t.ax = (Math.random() - 0.5) * 46; // each number arcs off to its own side
    const k = t.t / t.life;
    const isNum = t.text.charCodeAt(0) < 58; // digits, + and -
    const crit = t.big && isNum;
    const sx = (t.x + t.ax * (1 - (1 - k) * (1 - k)) - G.cam.x - G.cam.sx) * zoom + w / 2;
    const sy = (t.y + k * k * 22 - G.cam.y - G.cam.sy) * zoom + h / 2;
    // crits pop: overshoot, then settle
    const pop = t.big ? (t.t < 0.12 ? 0.6 + (t.t / 0.12) * 0.75 : 1 + Math.max(0, 0.3 - t.t) * 1.2) : (t.t < 0.08 ? 0.7 + (t.t / 0.08) * 0.3 : 1);
    ctx.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
    ctx.font = isNum ? `800 ${Math.round(t.size * s * pop)}px ${FONT}` : `italic 700 ${Math.round(t.size * s * pop)}px ${SERIF}`;
    if (crit) {
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(40,20,0,0.9)'; ctx.strokeText(t.text, sx, sy);
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffb02e'; ctx.strokeText(t.text, sx, sy);
      ctx.fillStyle = '#fff6c8'; ctx.fillText(t.text, sx, sy);
    } else {
      if (t.big) { ctx.save(); ctx.shadowColor = t.color; ctx.shadowBlur = 10; }
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      ctx.strokeText(t.text, sx, sy);
      ctx.fillStyle = t.color; ctx.fillText(t.text, sx, sy);
      if (t.big) ctx.restore();
    }
  }
  ctx.globalAlpha = 1;

  if (G.mode === 'map') { drawBigMap(ctx, time); return; }
  if (G.mode !== 'play' && G.mode !== 'menu' && G.mode !== 'dying') return;

  // XP bar
  const need = xpForLevel(p.level);
  const bx = L.hpOrb.x + L.hpOrb.r + 14 * s, bw = L.manaOrb.x - L.manaOrb.r - 14 * s - bx, by = h - 13 * s, bh = 6 * s;
  ctx.fillStyle = 'rgba(8,6,5,0.85)'; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
  ctx.strokeStyle = BRONZE; ctx.lineWidth = 1; ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
  const xg = ctx.createLinearGradient(0, by, 0, by + bh);
  xg.addColorStop(0, '#f6d77a'); xg.addColorStop(1, '#a8802a');
  ctx.fillStyle = xg; ctx.fillRect(bx, by, bw * clamp(p.xp / need, 0, 1), bh);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let i = 1; i < 10; i++) ctx.fillRect(bx + (bw * i) / 10, by, 1, bh);
  ctx.font = `600 ${Math.round(11 * s)}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  outlined(ctx, `${p.level}. szint`, bx, by - 6 * s, '#e3c27a');

  // orbs
  orb(ctx, L.hpOrb, p.hp / p.d.maxHp, '#ff5046', '#7a0c10', `${Math.ceil(p.hp)}`, time, p.hp < p.d.maxHp * 0.25 ? `rgba(255,40,40,${0.5 + Math.sin(time * 5) * 0.4})` : null);
  orb(ctx, L.manaOrb, p.mana / p.d.maxMana, '#5c8cff', '#0e1f7a', `${Math.floor(p.mana)}`, time + 2);

  for (const b of L.buttons) button(ctx, b, time);
  drawCompanions(ctx, L, s);

  // floating joystick: a translucent rune ring that fades away when released
  const j = input.joy, max = 54 * s;
  if (j.active) {
    let dx = j.x - j.ox, dy = j.y - j.oy;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    joyFx.ox = j.ox; joyFx.oy = j.oy; joyFx.dx = dx; joyFx.dy = dy;
    joyFx.a = Math.min(1, joyFx.a + 0.2);
  } else if (joyFx.a > 0) { joyFx.a = Math.max(0, joyFx.a - 0.07); joyFx.dx *= 0.75; joyFx.dy *= 0.75; }
  if (joyFx.a > 0) {
    const { ox, oy, dx, dy, a } = joyFx, d = Math.hypot(dx, dy);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(ox, oy);
    const R = max * (1.15 - a * 0.15);
    const jg = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
    jg.addColorStop(0, 'rgba(18,14,22,0.1)'); jg.addColorStop(1, 'rgba(18,14,22,0.42)');
    ctx.fillStyle = jg; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(200,162,90,0.62)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,162,90,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, TAU); ctx.stroke();
    // slowly turning rune marks between the two rings
    ctx.strokeStyle = 'rgba(236,210,154,0.6)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) {
      const an = (i / 12) * TAU + time * 0.25, c0 = Math.cos(an), s0 = Math.sin(an);
      ctx.beginPath();
      if (i % 3 === 0) { ctx.moveTo(c0 * R * 0.8, s0 * R * 0.8); ctx.lineTo(c0 * R * 0.98, s0 * R * 0.98); }
      else { const m = R * 0.89; ctx.moveTo(c0 * m - s0 * 3, s0 * m + c0 * 3); ctx.lineTo(c0 * (m + 3), s0 * (m + 3)); ctx.lineTo(c0 * m + s0 * 3, s0 * m - c0 * 3); }
      ctx.stroke();
    }
    // direction arrow on the rim
    if (d > 8 * s) {
      const an = Math.atan2(dy, dx);
      ctx.save(); ctx.rotate(an);
      ctx.fillStyle = `rgba(255,232,170,${0.5 + 0.5 * (d / max)})`;
      ctx.beginPath(); ctx.moveTo(R + 12 * s, 0); ctx.lineTo(R - 2 * s, -9 * s); ctx.lineTo(R + 2 * s, 0); ctx.lineTo(R - 2 * s, 9 * s); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // thumb knob
    const kg = ctx.createRadialGradient(dx - 6 * s, dy - 7 * s, 2, dx, dy, 24 * s);
    kg.addColorStop(0, 'rgba(236,210,154,0.75)'); kg.addColorStop(1, 'rgba(120,90,45,0.45)');
    ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(dx, dy, 23 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }

  // minimap (top right) with place name and gold underneath
  const M = L.minimap;
  drawMinimap(ctx, M, time);
  const z = zoneAt(p.x, p.y);
  const place = z ? z.name : world.name;
  ctx.font = `600 ${Math.round(10.5 * s)}px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  outlined(ctx, place, M.x - 7 * s, M.y + 1 * s, '#d9c9a4');
  if (G.flags.torment) outlined(ctx, `Kín ${['', 'I', 'II', 'III', 'IV', 'V', 'VI'][G.flags.torment] || ''}`, M.x - 7 * s, M.y + 29 * s, '#ff5a6e');
  outlined(ctx, `${p.gold} arany`, M.x - 7 * s, M.y + 15 * s, '#ffd84a');

  drawTracker(ctx, L, s);
  drawInteract(ctx, L, s, time);

  // boss bar, between the top bar and the minimap
  const boss = G.boss;
  if (boss && !boss.dead) {
    const left = (G.pet.active ? 300 : 252) + 10 * s, right = M.x - 96 * s;
    const bw2 = clamp(right - left, 120 * s, 340 * s), bx2 = Math.max(left, (left + right) / 2 - bw2 / 2), by2 = 24 * s, bh2 = 11 * s;
    ctx.font = `700 ${Math.round(13 * s)}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    outlined(ctx, fit(ctx, `${boss.name} · ${boss.L}. szint`, bw2 + 40 * s), bx2 + bw2 / 2, by2 - 5 * s, boss.mini ? '#ffb070' : '#e0a8ff');
    ctx.fillStyle = 'rgba(8,6,5,0.9)'; ctx.fillRect(bx2 - 3, by2 - 3, bw2 + 6, bh2 + 6);
    ctx.strokeStyle = '#8a6d3a'; ctx.lineWidth = 1.5; ctx.strokeRect(bx2 - 3, by2 - 3, bw2 + 6, bh2 + 6);
    const bg = ctx.createLinearGradient(0, by2, 0, by2 + bh2);
    bg.addColorStop(0, '#d0364a'); bg.addColorStop(1, '#5a0c1c');
    ctx.fillStyle = bg; ctx.fillRect(bx2, by2, bw2 * clamp(boss.hp / boss.maxHp, 0, 1), bh2);
    // resistances and weaknesses of the boss, so the fight can be planned
    const tags = resistTags(boss);
    if (tags.length) {
      ctx.font = `600 ${Math.round(10.5 * s)}px ${SERIF}`; ctx.textBaseline = 'top';
      const parts = tags.map((t) => ({ ...t, label: `${t.weak ? 'Gyenge' : 'Ellenáll'}: ${t.text}` }));
      const gap = 10 * s, total = parts.reduce((a, t) => a + ctx.measureText(t.label).width, 0) + gap * (parts.length - 1);
      let tx = bx2 + bw2 / 2 - total / 2;
      ctx.textAlign = 'left';
      for (const t of parts) { outlined(ctx, t.label, tx, by2 + bh2 + 6 * s, t.weak ? t.color : '#b9b4ad'); tx += ctx.measureText(t.label).width + gap; }
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    }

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
    ctx.font = `700 ${Math.round(28 * s)}px ${SERIF}`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    const yy = h * 0.3;
    ctx.strokeText(b.text, w / 2, yy); ctx.fillStyle = b.color; ctx.fillText(b.text, w / 2, yy);
    if (b.sub) {
      ctx.font = `500 ${Math.round(13.5 * s)}px ${FONT}`; ctx.lineWidth = 3;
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

  // toast (top centre)
  const t = G.toast;
  if (t) {
    ctx.globalAlpha = clamp((t.life - t.t) / 0.4, 0, 1);
    ctx.font = `600 ${Math.round(12.5 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(t.text).width + 24 * s, ty = L.toastY;
    ctx.fillStyle = 'rgba(18,16,21,0.86)'; ctx.fillRect(w / 2 - tw / 2, ty, tw, 24 * s);
    ctx.strokeStyle = BRONZE; ctx.lineWidth = 1; ctx.strokeRect(w / 2 - tw / 2, ty, tw, 24 * s);
    ctx.fillStyle = '#f2e9d8'; ctx.fillText(t.text, w / 2, ty + 12 * s);
    ctx.globalAlpha = 1;
  }
}
