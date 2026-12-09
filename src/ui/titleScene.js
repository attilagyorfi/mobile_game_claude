// Animated main-menu backdrop (v6): storm clouds, a pulsing rift glow on the
// horizon, rising embers and the four-armed silhouette of the hero.
import { makeCanvas, TAU } from '../engine/utils.js';
import { drawGlow } from '../engine/particles.js';
import { drawHeroSilhouette } from '../player/playerRender.js';
import { Q } from '../engine/quality.js';

let cloud = null;
function cloudSprite() {
  if (cloud) return cloud;
  cloud = makeCanvas(256, 128);
  const x = cloud.getContext('2d');
  // a lumpy bank built from overlapping soft blobs
  for (let i = 0; i < 26; i++) {
    const cx = 30 + Math.random() * 196, cy = 44 + Math.random() * 44, r = 22 + Math.random() * 34;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(26,20,30,0.55)'); g.addColorStop(1, 'rgba(26,20,30,0)');
    x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  return cloud;
}

const clouds = Array.from({ length: 9 }, (_, i) => ({ x: Math.random(), y: 0.02 + Math.random() * 0.42, s: 0.7 + Math.random() * 0.9, v: 0.004 + Math.random() * 0.01, layer: i % 3 }));
const embers = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), s: 0.8 + Math.random() * 2.2, v: 0.03 + Math.random() * 0.07, ph: Math.random() * TAU }));

export function drawTitleScene(ctx, w, h, time) {
  ctx.globalCompositeOperation = 'source-over';
  // night sky sinking into a blood-red horizon
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#07060b'); sky.addColorStop(0.55, '#1a0f17'); sky.addColorStop(0.78, '#3a1410'); sky.addColorStop(1, '#090607');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

  const hx = w * 0.72, hy = h * 0.8, s = Math.min(w, h) / 400;
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.75 + Math.sin(time * 0.9) * 0.12 + Math.sin(time * 2.3) * 0.05;
  drawGlow(ctx, 'fire', hx, hy - 40 * s, 300 * s, 0.34 * pulse);
  drawGlow(ctx, 'dark', hx - 30 * s, hy - 110 * s, 210 * s, 0.22 * pulse);
  ctx.globalCompositeOperation = 'source-over';

  // drifting clouds in three depth layers
  const img = cloudSprite();
  for (const c of clouds) {
    const cw = w * 0.62 * c.s, ch = cw * 0.5, span = w + cw;
    const x = ((c.x * span + time * c.v * (1 + c.layer * 0.6) * span) % span) - cw;
    ctx.globalAlpha = 0.55 + c.layer * 0.15;
    ctx.drawImage(img, x, c.y * h - ch * 0.4, cw, ch);
  }
  ctx.globalAlpha = 1;

  // jagged ruined skyline and the ground the hero stands on
  ctx.fillStyle = '#08060a';
  ctx.beginPath(); ctx.moveTo(0, h);
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const t = i / N, tower = i % 5 === 2 ? 0.1 : i % 7 === 3 ? 0.06 : 0;
    const y = h * (0.86 - tower - Math.abs(Math.sin(i * 12.9898) * 0.035));
    ctx.lineTo(t * w, y); ctx.lineTo((t + 0.6 / N) * w, y);
  }
  ctx.lineTo(w, h); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx, hy + 22 * s, 190 * s, 34 * s, 0, 0, TAU); ctx.fill();
  ctx.fillRect(0, hy + 22 * s, w, h);

  drawHeroSilhouette(ctx, hx, hy, 2.5 * s, time);

  // embers rising past the camera
  ctx.globalCompositeOperation = 'lighter';
  const n = Math.min(embers.length, 20 + Q().motes);
  for (let i = 0; i < n; i++) {
    const e = embers[i];
    const y = 1 - ((e.y + time * e.v) % 1), x = e.x + Math.sin(time * 0.7 + e.ph) * 0.02 + (1 - y) * 0.04;
    drawGlow(ctx, 'ember', x * w, y * h, e.s * 2.6 * s, (0.35 + Math.sin(time * 3 + e.ph) * 0.2) * Math.min(1, y * 3));
  }
  ctx.globalCompositeOperation = 'source-over';
  // darken the left side so the menu stays readable
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(5,4,7,0.72)'); g.addColorStop(0.55, 'rgba(5,4,7,0.15)'); g.addColorStop(1, 'rgba(5,4,7,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
