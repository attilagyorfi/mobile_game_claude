// Procedural props for the later chapters: tinted ground tiles, towers,
// bastion walls, dimension anchors, waypoint stones, columns and statues.
import { TAU, makeCanvas } from '../engine/utils.js';
import { spr } from './sprites.js';

/**
 * Seamless ground tile. o: { base, patches: ['r,g,b', ...], dark, light, slabs }
 * `slabs` draws a flagstone grid (city pavement) instead of soil cracks.
 */
export function makeTintGround(rng, o) {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = o.base;
  g.fillRect(0, 0, S, S);
  const wrap = (fn) => {
    for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) { g.save(); g.translate(ox, oy); fn(); g.restore(); }
  };
  for (let i = 0; i < 28; i++) {
    const x = rng() * S, y = rng() * S, r = 40 + rng() * 95;
    const col = o.patches[Math.floor(rng() * o.patches.length)];
    wrap(() => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},0.3)`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = rng() < 0.5 ? `rgba(${o.dark},${0.1 + rng() * 0.25})` : `rgba(${o.light},${0.05 + rng() * 0.13})`;
    g.fillRect(rng() * S, rng() * S, 1 + rng() * 2, 1 + rng() * 2);
  }
  if (o.slabs) {
    // worn flagstones: offset rows, a few missing or cracked slabs
    const sw = 64, sh = 64;
    for (let row = 0; row < S / sh; row++) {
      for (let col = 0; col < S / sw; col++) {
        const x = col * sw + (row % 2 ? sw / 2 : 0), y = row * sh;
        const tone = rng();
        wrap(() => {
          g.fillStyle = tone < 0.18 ? `rgba(${o.dark},0.28)` : tone > 0.85 ? `rgba(${o.light},0.1)` : 'rgba(0,0,0,0)';
          g.fillRect(x + 2, y + 2, sw - 4, sh - 4);
          g.strokeStyle = `rgba(${o.dark},0.6)`; g.lineWidth = 2;
          g.strokeRect(x + 1, y + 1, sw - 2, sh - 2);
          g.strokeStyle = `rgba(${o.light},0.1)`; g.lineWidth = 1;
          g.beginPath(); g.moveTo(x + 3, y + sh - 3); g.lineTo(x + 3, y + 3); g.lineTo(x + sw - 3, y + 3); g.stroke();
        });
      }
    }
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < (o.slabs ? 9 : 16); i++) {
    let x = rng() * S, y = rng() * S, a = rng() * TAU;
    const pts = [[x, y]];
    for (let k = 0; k < 6; k++) { a += (rng() - 0.5) * 1.1; x += Math.cos(a) * 24; y += Math.sin(a) * 24; pts.push([x, y]); }
    wrap(() => {
      g.strokeStyle = `rgba(${o.dark},0.75)`; g.lineWidth = 1.2 + rng();
      g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    });
  }
  return c;
}

const stone = (g, x0, x1, c0 = '#6d6862', c1 = '#26221f') => {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  return gr;
};

/** Round stone watchtower with a brazier on top. */
export function makeTower() {
  return spr(150, 300, 75, 280, (g, bx, by) => {
    g.fillStyle = stone(g, bx - 42, bx + 42); g.strokeStyle = '#0c0a09'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 42, by); g.lineTo(bx - 34, by - 200); g.lineTo(bx + 34, by - 200); g.lineTo(bx + 42, by); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(12,10,9,0.5)'; g.lineWidth = 1;
    for (let y = 20; y < 200; y += 22) { g.beginPath(); g.moveTo(bx - 41 + y * 0.04, by - y); g.lineTo(bx + 41 - y * 0.04, by - y); g.stroke(); }
    // battlements
    g.fillStyle = stone(g, bx - 46, bx + 46, '#7a746d', '#2c2824'); g.strokeStyle = '#0c0a09'; g.lineWidth = 2;
    g.fillRect(bx - 46, by - 222, 92, 24); g.strokeRect(bx - 46, by - 222, 92, 24);
    for (let i = -2; i <= 2; i++) { g.fillRect(bx + i * 20 - 7, by - 238, 14, 18); g.strokeRect(bx + i * 20 - 7, by - 238, 14, 18); }
    // door and arrow slits
    g.fillStyle = '#0b0807';
    g.beginPath(); g.moveTo(bx - 13, by); g.lineTo(bx - 13, by - 30); g.arc(bx, by - 30, 13, Math.PI, 0); g.lineTo(bx + 13, by); g.closePath(); g.fill();
    g.fillRect(bx - 3, by - 120, 6, 22); g.fillRect(bx - 3, by - 170, 6, 18);
    // brazier
    g.fillStyle = '#2a2420'; g.fillRect(bx - 10, by - 250, 20, 10);
  });
}

/** Bastion wall segment; broken ones crumble on one side. */
export function makeWall(rng, broken) {
  return spr(190, 170, 95, 150, (g, bx, by) => {
    const top = broken ? [[-80, -96], [-50, -104], [-20, -70], [8, -84], [34, -40], [64, -52], [80, -18]] : [[-80, -100], [80, -100]];
    g.fillStyle = stone(g, bx - 80, bx + 80, '#5f5a57', '#221f1e'); g.strokeStyle = '#0c0a09'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 80, by);
    for (const [x, y] of top) g.lineTo(bx + x, by + y);
    g.lineTo(bx + 80, by); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(12,10,9,0.5)'; g.lineWidth = 1;
    for (let y = 18; y < 96; y += 20) { g.beginPath(); g.moveTo(bx - 79, by - y); g.lineTo(bx + (broken ? 20 + (96 - y) * 0.5 : 79), by - y); g.stroke(); }
    if (!broken) for (let i = -3; i <= 3; i += 2) { g.fillStyle = '#4d4946'; g.fillRect(bx + i * 22 - 9, by - 116, 18, 18); g.strokeStyle = '#0c0a09'; g.lineWidth = 2; g.strokeRect(bx + i * 22 - 9, by - 116, 18, 18); }
    else for (let i = 0; i < 5; i++) { g.fillStyle = '#3a3634'; g.fillRect(bx + 30 + rng() * 50, by - 8 - rng() * 10, 10 + rng() * 10, 8); }
  });
}

/** Dimension anchor: an obsidian pylon wrapped in chains with a glowing core. */
export function makeAnchor(glow = '#d05cff') {
  return spr(130, 230, 65, 212, (g, bx, by) => {
    g.fillStyle = stone(g, bx - 26, bx + 26, '#3a3340', '#0d0a10'); g.strokeStyle = '#050406'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 26, by); g.lineTo(bx - 18, by - 150); g.lineTo(bx, by - 196); g.lineTo(bx + 18, by - 150); g.lineTo(bx + 26, by); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = glow; g.lineWidth = 2.4; g.shadowColor = glow; g.shadowBlur = 12;
    g.beginPath(); g.moveTo(bx, by - 180); g.lineTo(bx - 6, by - 130); g.lineTo(bx + 5, by - 100); g.lineTo(bx - 4, by - 60); g.lineTo(bx + 3, by - 20); g.stroke();
    g.beginPath(); g.arc(bx, by - 110, 9, 0, TAU); g.stroke();
    g.shadowBlur = 0;
    // chains to the ground
    g.strokeStyle = '#1b181c'; g.lineWidth = 4;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(bx + s * 14, by - 140); g.quadraticCurveTo(bx + s * 44, by - 70, bx + s * 56, by + 2); g.stroke(); }
    g.strokeStyle = 'rgba(160,150,170,0.35)'; g.lineWidth = 1; g.setLineDash([5, 5]);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(bx + s * 14, by - 140); g.quadraticCurveTo(bx + s * 44, by - 70, bx + s * 56, by + 2); g.stroke(); }
    g.setLineDash([]);
  });
}

/** Waypoint: a low rune dais with two leaning stones. */
export function makeWaypoint() {
  return spr(170, 150, 85, 112, (g, bx, by) => {
    g.fillStyle = '#3c3a40'; g.strokeStyle = '#0c0a0d'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(bx, by, 70, 28, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#4e4b54';
    g.beginPath(); g.ellipse(bx, by - 6, 62, 23, 0, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = '#8fd8ff'; g.lineWidth = 2; g.shadowColor = '#8fd8ff'; g.shadowBlur = 10;
    g.beginPath(); g.ellipse(bx, by - 6, 46, 16, 0, 0, TAU); g.stroke();
    g.beginPath();
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; g.moveTo(bx + Math.cos(a) * 46, by - 6 + Math.sin(a) * 16); g.lineTo(bx + Math.cos(a + Math.PI) * 46, by - 6 + Math.sin(a + Math.PI) * 16); }
    g.stroke();
    g.shadowBlur = 0;
    for (const s of [-1, 1]) {
      g.fillStyle = stone(g, bx + s * 62 - 12, bx + s * 62 + 12, '#5c5961', '#1d1b20'); g.strokeStyle = '#0c0a0d'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(bx + s * 62 - 11, by + 4); g.lineTo(bx + s * 58 - 8, by - 84); g.lineTo(bx + s * 56, by - 100); g.lineTo(bx + s * 60 + 9, by - 80); g.lineTo(bx + s * 62 + 11, by + 4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#8fd8ff'; g.fillRect(bx + s * 59 - 2, by - 62, 4, 14);
    }
  });
}

/** Marble column; broken ones end in a jagged stump. */
export function makeColumn(rng, broken) {
  const H = broken ? 70 + rng() * 40 : 170;
  return spr(80, 210, 40, 196, (g, bx, by) => {
    g.fillStyle = stone(g, bx - 16, bx + 16, '#a8a296', '#3e3a34'); g.strokeStyle = '#0f0d0b'; g.lineWidth = 2;
    g.fillRect(bx - 22, by - 12, 44, 12); g.strokeRect(bx - 22, by - 12, 44, 12);
    g.beginPath(); g.moveTo(bx - 15, by - 12); g.lineTo(bx - 14, by - H);
    if (broken) { g.lineTo(bx - 6, by - H - 10); g.lineTo(bx + 2, by - H + 6); g.lineTo(bx + 9, by - H - 4); }
    g.lineTo(bx + 14, by - H); g.lineTo(bx + 15, by - 12); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(15,13,11,0.35)'; g.lineWidth = 1;
    for (const o of [-8, -2, 5]) { g.beginPath(); g.moveTo(bx + o, by - 14); g.lineTo(bx + o, by - H + 4); g.stroke(); }
    if (!broken) { g.fillStyle = '#9a9488'; g.strokeStyle = '#0f0d0b'; g.lineWidth = 2; g.fillRect(bx - 22, by - H - 12, 44, 12); g.strokeRect(bx - 22, by - H - 12, 44, 12); }
  });
}

/** Weathered statue of a four-armed mage of the order. */
export function makeStatue() {
  return spr(120, 230, 60, 214, (g, bx, by) => {
    g.fillStyle = stone(g, bx - 30, bx + 30, '#8d8a84', '#34322e'); g.strokeStyle = '#0f0d0b'; g.lineWidth = 2;
    g.fillRect(bx - 30, by - 40, 60, 40); g.strokeRect(bx - 30, by - 40, 60, 40);
    g.beginPath(); g.moveTo(bx - 20, by - 40); g.lineTo(bx - 14, by - 130); g.quadraticCurveTo(bx, by - 142, bx + 14, by - 130); g.lineTo(bx + 20, by - 40); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.arc(bx, by - 150, 12, 0, TAU); g.fill(); g.stroke();
    g.lineWidth = 7; g.strokeStyle = '#6b6862'; g.lineCap = 'round';
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(bx + s * 14, by - 124); g.lineTo(bx + s * 34, by - 150); g.lineTo(bx + s * 38, by - 176); g.stroke();
      g.beginPath(); g.moveTo(bx + s * 14, by - 112); g.lineTo(bx + s * 36, by - 104); g.lineTo(bx + s * 46, by - 118); g.stroke();
    }
    g.strokeStyle = 'rgba(15,13,11,0.6)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(bx - 4, by - 132); g.lineTo(bx + 3, by - 100); g.lineTo(bx - 6, by - 70); g.stroke();
  });
}

/** Swamp reeds. */
export function makeReeds(rng) {
  return spr(70, 90, 35, 82, (g, bx, by) => {
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x = bx + (rng() - 0.5) * 44, h = 36 + rng() * 40, lean = (rng() - 0.5) * 18;
      g.strokeStyle = rng() < 0.5 ? '#3d4a2a' : '#55603a'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, by); g.quadraticCurveTo(x + lean * 0.3, by - h * 0.6, x + lean, by - h); g.stroke();
      if (rng() < 0.4) { g.strokeStyle = '#2a1d12'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x + lean * 0.8, by - h * 0.86); g.lineTo(x + lean, by - h); g.stroke(); }
    }
  });
}

/** A hanging banner on a pole. */
export function makeBanner(color) {
  return spr(70, 170, 35, 160, (g, bx, by) => {
    g.strokeStyle = '#2c1d12'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx - 14, by); g.lineTo(bx - 14, by - 150); g.lineTo(bx + 20, by - 150); g.stroke();
    g.fillStyle = color; g.strokeStyle = '#0c0807'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(bx - 8, by - 148); g.lineTo(bx + 20, by - 148); g.lineTo(bx + 20, by - 74); g.lineTo(bx + 6, by - 88); g.lineTo(bx - 8, by - 74); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,235,190,0.6)'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(bx + 6, by - 118, 8, 0, TAU); g.moveTo(bx + 6, by - 130); g.lineTo(bx + 6, by - 106); g.stroke();
  });
}

/** Obsidian throne of the final arena. */
export function makeThrone() {
  return spr(220, 300, 110, 270, (g, bx, by) => {
    g.fillStyle = stone(g, bx - 70, bx + 70, '#3b3442', '#0b090d'); g.strokeStyle = '#050406'; g.lineWidth = 2;
    g.fillRect(bx - 80, by - 26, 160, 26); g.strokeRect(bx - 80, by - 26, 160, 26);
    g.fillRect(bx - 56, by - 80, 112, 56); g.strokeRect(bx - 56, by - 80, 112, 56);
    g.beginPath(); g.moveTo(bx - 50, by - 80); g.lineTo(bx - 60, by - 210); g.lineTo(bx - 30, by - 180); g.lineTo(bx, by - 250); g.lineTo(bx + 30, by - 180); g.lineTo(bx + 60, by - 210); g.lineTo(bx + 50, by - 80); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#ff4a7a'; g.lineWidth = 2; g.shadowColor = '#ff4a7a'; g.shadowBlur = 12;
    g.beginPath(); g.moveTo(bx, by - 236); g.lineTo(bx, by - 96); g.moveTo(bx - 30, by - 170); g.lineTo(bx + 30, by - 170); g.stroke();
    g.shadowBlur = 0;
  });
}

// ---------- camp props (chapter camps: refugee palisade, marsh outpost, city courtyard) ----------

const INK = '#120b07';
const wood = (g, x0, x1, c0 = '#6a4c30', c1 = '#2c1d12') => stone(g, x0, x1, c0, c1);
const box = (g, x, y, w, h) => { g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); };
const line = (g, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const blob = (g, x, y, rx, ry, fill, outline = true) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); if (outline) g.stroke(); };

/** A stack of supply crates with a grain sack. */
export function makeCrates(rng) {
  return spr(100, 86, 48, 76, (g, bx, by) => {
    const crate = (x, s) => {
      const y = by - (x.y || 0);
      g.fillStyle = wood(g, x.x, x.x + s, '#7a5a38', '#3a2816'); g.strokeStyle = INK; g.lineWidth = 1.6;
      box(g, x.x, y - s, s, s);
      g.strokeStyle = 'rgba(18,11,7,0.65)'; g.lineWidth = 1.2;
      g.strokeRect(x.x + 3, y - s + 3, s - 6, s - 6);
      line(g, x.x + 3, y - s + 3, x.x + s - 3, y - 3);
    };
    crate({ x: bx - 36 }, 30); crate({ x: bx - 4 }, 34); crate({ x: bx - 22 + rng() * 10, y: 31 }, 24);
    g.strokeStyle = INK; g.lineWidth = 1.5;
    blob(g, bx + 40, by - 9, 9, 10, '#8f7f58');
    g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; line(g, bx + 36, by - 18, bx + 44, by - 18);
  });
}

/** Iron-bound barrel. */
export function makeBarrel() {
  return spr(44, 60, 22, 52, (g, bx, by) => {
    g.fillStyle = wood(g, bx - 15, bx + 15, '#7a5634', '#33210f'); g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx - 12, by); g.quadraticCurveTo(bx - 18, by - 21, bx - 12, by - 42); g.lineTo(bx + 12, by - 42); g.quadraticCurveTo(bx + 18, by - 21, bx + 12, by); g.closePath(); g.fill(); g.stroke();
    blob(g, bx, by - 42, 12, 4, '#4a3520');
    g.strokeStyle = '#2a2a2e'; g.lineWidth = 3;
    for (const y of [10, 32]) { g.beginPath(); g.moveTo(bx - 15, by - y); g.quadraticCurveTo(bx, by - y + 4, bx + 15, by - y); g.stroke(); }
  });
}

/** Stacked firewood with a chopping block and an axe. */
export function makeWoodpile(rng) {
  return spr(120, 80, 50, 70, (g, bx, by) => {
    g.strokeStyle = INK; g.lineWidth = 1.4;
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 5 - row; i++) {
        const x = bx - 36 + i * 15 + row * 7.5, y = by - 8 - row * 13;
        blob(g, x, y, 7.6, 7.2, rng() < 0.5 ? '#7a5a36' : '#5f4428');
        g.fillStyle = 'rgba(230,200,150,0.35)'; g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill();
      }
    }
    g.fillStyle = wood(g, bx + 38, bx + 62, '#6a4c30', '#2c1d12'); box(g, bx + 40, by - 18, 22, 18);
    blob(g, bx + 51, by - 18, 11, 4, '#8a6a44');
    g.strokeStyle = '#4a3320'; g.lineWidth = 3; line(g, bx + 50, by - 20, bx + 64, by - 48);
    g.fillStyle = '#8a8d92'; g.strokeStyle = INK; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(bx + 46, by - 18); g.lineTo(bx + 43, by - 30); g.lineTo(bx + 53, by - 27); g.closePath(); g.fill(); g.stroke();
  });
}

/** Drying rack: two poles and a bar hung with 'herb' bunches, 'fish' or a 'net'. */
export function makeRack(rng, kind) {
  return spr(110, 96, 55, 86, (g, bx, by) => {
    g.strokeStyle = '#3a2818'; g.lineWidth = 4;
    line(g, bx - 42, by, bx - 40, by - 70); line(g, bx + 42, by, bx + 40, by - 70);
    g.lineWidth = 3; line(g, bx - 48, by - 64, bx + 48, by - 66);
    if (kind === 'net') {
      g.strokeStyle = 'rgba(170,160,120,0.75)'; g.lineWidth = 1;
      for (let i = -5; i <= 5; i++) { line(g, bx + i * 8, by - 64, bx + i * 8 + 14, by - 14); line(g, bx + i * 8, by - 64, bx + i * 8 - 14, by - 14); }
      g.strokeStyle = '#3a2818'; g.lineWidth = 2; line(g, bx - 44, by - 14, bx + 44, by - 14);
      g.strokeStyle = INK; g.lineWidth = 1;
      for (let i = -2; i <= 2; i++) blob(g, bx + i * 20, by - 13, 3.4, 3.4, '#8a6a44');
      return;
    }
    for (let i = 0; i < 6; i++) {
      const x = bx - 33 + i * 13.2, y = by - 62;
      g.strokeStyle = '#2a1d12'; g.lineWidth = 1.2; line(g, x, y - 2, x, y + 6);
      g.strokeStyle = INK; g.lineWidth = 1;
      if (kind === 'fish') {
        const h = 20 + rng() * 8;
        g.fillStyle = i % 2 ? '#9aa6a0' : '#7f8c8a';
        g.beginPath(); g.moveTo(x, y + 6); g.quadraticCurveTo(x + 6, y + 6 + h * 0.5, x, y + 6 + h); g.lineTo(x + 4, y + 12 + h); g.lineTo(x - 4, y + 12 + h); g.lineTo(x, y + 6 + h); g.quadraticCurveTo(x - 6, y + 6 + h * 0.5, x, y + 6); g.closePath(); g.fill(); g.stroke();
      } else {
        const h = 18 + rng() * 10, col = ['#5d7a3a', '#7a8a44', '#6a4a6e', '#8a7a3a'][Math.floor(rng() * 4)];
        g.fillStyle = col;
        g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x + 5.5, y + 5 + h); g.quadraticCurveTo(x, y + 9 + h, x - 5.5, y + 5 + h); g.closePath(); g.fill(); g.stroke();
      }
    }
  });
}

/** Herbalist's table: bottles of red and blue brew, mortar, bundle of herbs. `tone` tints the wood. */
export function makeHerbTable(tone = '#6a4c30') {
  return spr(90, 70, 45, 60, (g, bx, by) => {
    g.strokeStyle = INK; g.lineWidth = 1.6;
    g.fillStyle = '#2c1d12'; box(g, bx - 34, by - 26, 5, 26); box(g, bx + 29, by - 26, 5, 26);
    g.fillStyle = wood(g, bx - 40, bx + 40, tone, '#2c1d12'); box(g, bx - 40, by - 32, 80, 8);
    g.lineWidth = 1.2;
    const bottle = (x, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - 2, by - 46); g.lineTo(x + 2, by - 46); g.lineTo(x + 2, by - 42); g.lineTo(x + 5, by - 38); g.lineTo(x + 5, by - 32); g.lineTo(x - 5, by - 32); g.lineTo(x - 5, by - 38); g.lineTo(x - 2, by - 42); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x - 3, by - 38, 1.6, 4); };
    bottle(bx - 28, '#c8443c'); bottle(bx - 15, '#3f7fd0'); bottle(bx - 2, '#c8443c');
    g.fillStyle = '#7c7872'; g.beginPath(); g.moveTo(bx + 9, by - 41); g.lineTo(bx + 25, by - 41); g.lineTo(bx + 22, by - 32); g.lineTo(bx + 12, by - 32); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#3a2818'; g.lineWidth = 2.4; line(g, bx + 18, by - 38, bx + 26, by - 50);
    g.strokeStyle = '#5d7a3a'; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) line(g, bx + 30, by - 33, bx + 28 + i * 4, by - 44 - (i % 2) * 3);
  });
}

/** Watch platform on stilts with a ladder and a plank roof. */
export function makeWatchPlatform() {
  return spr(120, 200, 60, 186, (g, bx, by) => {
    g.strokeStyle = '#2c1d12'; g.lineWidth = 6;
    line(g, bx - 34, by, bx - 30, by - 150); line(g, bx + 34, by, bx + 30, by - 150);
    g.lineWidth = 3; g.strokeStyle = '#3a2818';
    line(g, bx - 33, by - 20, bx + 31, by - 86); line(g, bx + 33, by - 20, bx - 31, by - 86);
    // ladder
    g.strokeStyle = '#4a3320'; g.lineWidth = 2.5;
    line(g, bx - 8, by, bx - 6, by - 100); line(g, bx + 8, by, bx + 6, by - 100);
    g.lineWidth = 2; for (let y = 10; y < 100; y += 13) line(g, bx - 8, by - y, bx + 8, by - y);
    // deck and railing
    g.fillStyle = wood(g, bx - 44, bx + 44, '#7a5a38', '#33210f'); g.strokeStyle = INK; g.lineWidth = 1.8;
    box(g, bx - 44, by - 106, 88, 10);
    g.fillStyle = wood(g, bx - 40, bx + 40, '#6a4c30', '#2c1d12'); box(g, bx - 40, by - 128, 80, 22);
    g.strokeStyle = 'rgba(18,11,7,0.6)'; g.lineWidth = 1.2; for (let x = -30; x <= 30; x += 12) line(g, bx + x, by - 127, bx + x, by - 107);
    // roof
    g.fillStyle = wood(g, bx - 52, bx + 52, '#5a4630', '#221810'); g.strokeStyle = INK; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(bx - 54, by - 150); g.lineTo(bx - 6, by - 178); g.lineTo(bx + 6, by - 178); g.lineTo(bx + 54, by - 150); g.closePath(); g.fill(); g.stroke();
    // warning horn hanging under the roof
    g.strokeStyle = '#c9b48a'; g.lineWidth = 3.5; g.beginPath(); g.arc(bx + 16, by - 142, 7, 0.3, Math.PI * 0.9); g.stroke();
  });
}

/** Notice board with pinned bounty sheets under a small roof. */
export function makeNoticeBoard() {
  return spr(76, 96, 38, 86, (g, bx, by) => {
    g.strokeStyle = '#2c1d12'; g.lineWidth = 5;
    line(g, bx - 24, by, bx - 24, by - 66); line(g, bx + 24, by, bx + 24, by - 66);
    g.fillStyle = wood(g, bx - 30, bx + 30, '#6a4c30', '#33210f'); g.strokeStyle = INK; g.lineWidth = 1.6;
    box(g, bx - 30, by - 62, 60, 38);
    g.beginPath(); g.moveTo(bx - 36, by - 62); g.lineTo(bx, by - 78); g.lineTo(bx + 36, by - 62); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 1;
    const sheet = (x, y, w, h, rot) => {
      g.save(); g.translate(bx + x, by + y); g.rotate(rot);
      g.fillStyle = '#d9c9a0'; box(g, -w / 2, 0, w, h);
      g.fillStyle = '#3a2a1c'; g.beginPath(); g.arc(0, h * 0.36, w * 0.2, 0, TAU); g.fill();
      g.fillRect(-w * 0.3, h * 0.66, w * 0.6, 1.4); g.fillRect(-w * 0.3, h * 0.8, w * 0.4, 1.4);
      g.fillStyle = '#b03a30'; g.beginPath(); g.arc(0, 1.5, 1.8, 0, TAU); g.fill();
      g.restore();
    };
    sheet(-17, -58, 15, 21, -0.08); sheet(1, -59, 16, 23, 0.05); sheet(19, -56, 13, 18, 0.12);
  });
}

/** A felled log used as a bench by the fire. */
export function makeLogBench() {
  return spr(84, 34, 42, 26, (g, bx, by) => {
    g.fillStyle = stone(g, bx - 36, bx + 36, '#6a4c30', '#3a2616'); g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx - 34, by - 16); g.lineTo(bx + 30, by - 18); g.lineTo(bx + 30, by - 2); g.lineTo(bx - 34, by); g.closePath(); g.fill(); g.stroke();
    blob(g, bx + 30, by - 10, 5, 8, '#9a7a50'); blob(g, bx - 34, by - 8, 4.5, 8, '#5a4028');
    g.strokeStyle = 'rgba(18,11,7,0.5)'; g.lineWidth = 1; line(g, bx - 26, by - 11, bx - 4, by - 12); line(g, bx + 4, by - 6, bx + 22, by - 7);
  });
}

/** Marsh fence segment: woven reeds between thin posts, patched with moss. */
export function makeWicker(rng) {
  return spr(68, 84, 34, 76, (g, bx, by) => {
    const top = 44 + rng() * 8;
    g.fillStyle = '#4c4a2c'; g.strokeStyle = INK; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(bx - 30, by); g.lineTo(bx - 30, by - top + 4); g.quadraticCurveTo(bx, by - top - 5, bx + 30, by - top + 3); g.lineTo(bx + 30, by); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 1.6;
    for (let row = 0; row < 6; row++) {
      const y = by - 5 - row * (top - 8) / 5.4;
      g.strokeStyle = row % 2 ? '#7c7444' : '#63602f';
      g.beginPath(); g.moveTo(bx - 29, y);
      for (let k = 0; k < 4; k++) g.quadraticCurveTo(bx - 29 + k * 15 + 7, y + ((k + row) % 2 ? -3.5 : 3.5), bx - 29 + (k + 1) * 14.5, y);
      g.stroke();
    }
    g.strokeStyle = '#2f2416'; g.lineWidth = 4.5;
    for (const o of [-22, 0, 22]) line(g, bx + o, by, bx + o + (rng() - 0.5) * 3, by - top - 8 - rng() * 12);
    for (let i = 0; i < 3; i++) { g.strokeStyle = INK; g.lineWidth = 0.8; blob(g, bx - 22 + rng() * 44, by - 6 - rng() * (top - 10), 5 + rng() * 4, 3 + rng() * 2, 'rgba(70,104,52,0.9)', false); }
  });
}

/** Mossy log post of the marsh fence. */
export function makeMossPost() {
  return spr(40, 100, 20, 92, (g, bx, by) => {
    g.fillStyle = stone(g, bx - 10, bx + 10, '#5a4a30', '#231a10'); g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx - 10, by); g.lineTo(bx - 9, by - 74); g.lineTo(bx, by - 84); g.lineTo(bx + 9, by - 74); g.lineTo(bx + 10, by); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(70,104,52,0.95)';
    g.beginPath(); g.moveTo(bx - 10, by - 30); g.quadraticCurveTo(bx - 2, by - 44, bx + 10, by - 36); g.lineTo(bx + 10, by - 22); g.quadraticCurveTo(bx, by - 30, bx - 10, by - 16); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(bx - 2, by - 70, 8, 5, -0.3, 0, TAU); g.fill();
    g.strokeStyle = '#a08a5a'; g.lineWidth = 2.2; line(g, bx - 11, by - 54, bx + 11, by - 56);
  });
}

/** Lantern hanging from a crooked pole (the flame itself is a 'torch' light, 78 px above the foot). */
export function makeLanternPole() {
  return spr(60, 120, 22, 110, (g, bx, by) => {
    g.strokeStyle = '#2f2416'; g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - 1, by - 92); g.quadraticCurveTo(bx, by - 104, bx + 20, by - 100); g.stroke();
    g.strokeStyle = '#1b1a1c'; g.lineWidth = 1.4; line(g, bx + 18, by - 100, bx + 18, by - 90);
    g.fillStyle = '#2a2a2e'; g.strokeStyle = INK; g.lineWidth = 1.2;
    box(g, bx + 12, by - 91, 12, 3); box(g, bx + 12, by - 70, 12, 3);
    g.fillStyle = 'rgba(255,196,110,0.92)'; box(g, bx + 13, by - 88, 10, 18);
    g.strokeStyle = '#2a2a2e'; g.lineWidth = 1.2; line(g, bx + 18, by - 88, bx + 18, by - 70);
    g.fillStyle = 'rgba(70,104,52,0.95)'; g.beginPath(); g.ellipse(bx, by - 30, 5, 8, 0, 0, TAU); g.fill();
  });
}

/** Plank walkway patch (ground decal): the planks lie across the walking direction (local x). */
export function makePlank(rng) {
  const c = makeCanvas(76, 60);
  const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 18, off = (rng() - 0.5) * 6, h = 46 + rng() * 6;
    const gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, '#6d5a3c'); gr.addColorStop(1, '#4a3c28');
    g.fillStyle = gr; g.strokeStyle = 'rgba(18,11,7,0.85)'; g.lineWidth = 1.4;
    g.fillRect(x, 30 - h / 2 + off, 16, h); g.strokeRect(x, 30 - h / 2 + off, 16, h);
    g.strokeStyle = 'rgba(18,11,7,0.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + 5 + rng() * 6, 30 - h / 2 + off + 5); g.lineTo(x + 5 + rng() * 6, 30 + h / 2 + off - 5); g.stroke();
    g.fillStyle = 'rgba(20,14,10,0.8)'; g.fillRect(x + 7, 30 - h / 2 + off + 3, 2, 2); g.fillRect(x + 7, 30 + h / 2 + off - 5, 2, 2);
  }
  return c;
}

/** Flat-bottomed marsh boat pulled ashore, with its punt pole. */
export function makeBoat() {
  return spr(170, 80, 85, 62, (g, bx, by) => {
    g.strokeStyle = '#4a3a22'; g.lineWidth = 3; line(g, bx - 78, by - 44, bx + 70, by - 10);
    g.fillStyle = wood(g, bx - 70, bx + 70, '#5f4a30', '#2a1d12'); g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 72, by - 30); g.lineTo(bx + 60, by - 34); g.lineTo(bx + 76, by - 40); g.lineTo(bx + 58, by - 4); g.lineTo(bx - 54, by); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1c140d'; g.beginPath(); g.moveTo(bx - 62, by - 26); g.lineTo(bx + 56, by - 30); g.lineTo(bx + 50, by - 18); g.lineTo(bx - 52, by - 14); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#6a5436'; g.lineWidth = 4; line(g, bx - 22, by - 27, bx - 20, by - 15); line(g, bx + 22, by - 28, bx + 22, by - 17);
    g.strokeStyle = 'rgba(18,11,7,0.55)'; g.lineWidth = 1.2; line(g, bx - 60, by - 8, bx + 58, by - 12);
    g.fillStyle = 'rgba(70,104,52,0.9)'; g.beginPath(); g.ellipse(bx - 40, by - 3, 14, 3.5, 0, 0, TAU); g.fill();
  });
}

/** Reed-thatched hut on stilts with a ladder. */
export function makeStiltHut(rng, thatch = '#8a7a44') {
  return spr(190, 200, 95, 184, (g, bx, by) => {
    g.strokeStyle = '#2f2416'; g.lineWidth = 6;
    for (const o of [-62, -22, 24, 62]) line(g, bx + o, by, bx + o, by - 44);
    g.lineWidth = 3; line(g, bx - 60, by - 8, bx - 24, by - 40); line(g, bx + 60, by - 8, bx + 26, by - 40);
    // ladder
    g.strokeStyle = '#4a3a22'; g.lineWidth = 2.5; line(g, bx - 6, by, bx - 2, by - 44); line(g, bx + 14, by, bx + 14, by - 44);
    g.lineWidth = 2; for (let y = 9; y < 44; y += 11) line(g, bx - 5, by - y, bx + 14, by - y);
    // deck and wicker walls
    g.fillStyle = wood(g, bx - 74, bx + 74, '#6d5a3c', '#2c2014'); g.strokeStyle = INK; g.lineWidth = 2;
    box(g, bx - 74, by - 52, 148, 9);
    g.fillStyle = stone(g, bx - 60, bx + 60, '#6a6238', '#2e2a18'); box(g, bx - 60, by - 108, 120, 56);
    g.strokeStyle = 'rgba(18,11,7,0.45)'; g.lineWidth = 1.2;
    for (let y = 60; y < 108; y += 8) { g.beginPath(); g.moveTo(bx - 59, by - y); for (let k = 0; k < 8; k++) g.quadraticCurveTo(bx - 59 + k * 15 + 7, by - y + (k % 2 ? -3 : 3), bx - 59 + (k + 1) * 14.8, by - y); g.stroke(); }
    g.fillStyle = '#0b0807'; g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx - 8, by - 52); g.lineTo(bx - 8, by - 88); g.quadraticCurveTo(bx + 4, by - 98, bx + 16, by - 88); g.lineTo(bx + 16, by - 52); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,190,110,0.5)'; g.fillRect(bx + 34, by - 90, 12, 12);
    // steep thatched roof
    g.fillStyle = stone(g, bx - 84, bx + 84, thatch, '#3a321c'); g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 84, by - 100); g.lineTo(bx - 12, by - 170); g.lineTo(bx + 14, by - 170); g.lineTo(bx + 84, by - 100); g.lineTo(bx + 66, by - 96); g.lineTo(bx - 68, by - 96); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(18,11,7,0.4)'; g.lineWidth = 1.2;
    for (let i = 0; i < 16; i++) { const x = bx - 74 + i * 10 + rng() * 4; line(g, x, by - 98, bx + (x - bx) * 0.2, by - 164 + rng() * 10); }
    g.strokeStyle = '#2f2416'; g.lineWidth = 3; line(g, bx - 12, by - 176, bx + 8, by - 160); line(g, bx + 14, by - 176, bx - 6, by - 160);
  });
}

/** Lean-to of reed mats over a bedroll. */
export function makeLeanTo() {
  return spr(170, 120, 85, 104, (g, bx, by) => {
    g.strokeStyle = '#2f2416'; g.lineWidth = 5; line(g, bx - 60, by, bx - 58, by - 86); line(g, bx + 52, by, bx + 54, by - 86);
    g.fillStyle = '#1a140e'; g.beginPath(); g.moveTo(bx - 58, by - 4); g.lineTo(bx - 58, by - 78); g.lineTo(bx + 54, by - 78); g.lineTo(bx + 54, by - 4); g.closePath(); g.fill();
    g.fillStyle = '#6a4a3a'; g.strokeStyle = INK; g.lineWidth = 1.4; box(g, bx - 40, by - 14, 70, 10); blob(g, bx - 40, by - 12, 7, 8, '#8a6a4a');
    g.fillStyle = stone(g, bx - 76, bx + 76, '#857a48', '#3a341e'); g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 72, by - 92); g.lineTo(bx + 66, by - 92); g.lineTo(bx + 78, by - 40); g.lineTo(bx - 80, by - 40); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(18,11,7,0.4)'; g.lineWidth = 1.2; for (let x = -66; x <= 66; x += 11) line(g, bx + x, by - 90, bx + x * 1.12, by - 42);
    g.strokeStyle = '#2f2416'; g.lineWidth = 3; line(g, bx - 76, by - 66, bx + 72, by - 66);
  });
}

/** Tripod with a cooking kettle; stands over the campfire. */
export function makeTripod() {
  return spr(80, 96, 40, 84, (g, bx, by) => {
    g.strokeStyle = '#2a2a2e'; g.lineWidth = 3;
    line(g, bx - 30, by, bx, by - 76); line(g, bx + 30, by, bx, by - 76); line(g, bx + 4, by - 12, bx, by - 76);
    g.strokeStyle = '#1b1a1c'; g.lineWidth = 1.6; line(g, bx, by - 74, bx, by - 46);
    g.fillStyle = '#26262a'; g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx - 13, by - 46); g.lineTo(bx + 13, by - 46); g.quadraticCurveTo(bx + 15, by - 26, bx, by - 25); g.quadraticCurveTo(bx - 15, by - 26, bx - 13, by - 46); g.closePath(); g.fill(); g.stroke();
    blob(g, bx, by - 46, 13, 3.5, '#5a6a3a');
  });
}

/** Dry, cracked fountain basin turned into a fire bowl (courtyard hearth). */
export function makeFountainFire() {
  return spr(140, 96, 70, 74, (g, bx, by) => {
    g.strokeStyle = '#0f0d0b'; g.lineWidth = 2;
    blob(g, bx, by - 8, 60, 22, '#5a5650');
    g.fillStyle = stone(g, bx - 60, bx + 60, '#8a857c', '#3a3632');
    g.beginPath(); g.moveTo(bx - 60, by - 8); g.lineTo(bx - 60, by - 20); g.ellipse(bx, by - 20, 60, 22, 0, Math.PI, 0, true); g.lineTo(bx + 60, by - 8); g.ellipse(bx, by - 8, 60, 22, 0, 0, Math.PI); g.closePath(); g.fill(); g.stroke();
    blob(g, bx, by - 20, 60, 22, '#77726a'); blob(g, bx, by - 20, 50, 17, '#231f1d');
    g.strokeStyle = 'rgba(15,13,11,0.8)'; g.lineWidth = 1.4; line(g, bx - 44, by - 4, bx - 36, by + 6, bx - 40, by + 12); line(g, bx + 30, by + 1, bx + 36, by + 10);
    // pedestal and fire bowl
    g.fillStyle = stone(g, bx - 12, bx + 12, '#8d8a84', '#34322e'); g.strokeStyle = '#0f0d0b'; g.lineWidth = 2;
    box(g, bx - 9, by - 46, 18, 28);
    g.fillStyle = stone(g, bx - 26, bx + 26, '#6d6862', '#26221f');
    g.beginPath(); g.moveTo(bx - 28, by - 58); g.lineTo(bx + 28, by - 58); g.quadraticCurveTo(bx + 22, by - 42, bx, by - 42); g.quadraticCurveTo(bx - 22, by - 42, bx - 28, by - 58); g.closePath(); g.fill(); g.stroke();
    blob(g, bx, by - 58, 28, 7, '#1a1210');
    g.fillStyle = '#ff7a2a'; g.beginPath(); g.ellipse(bx, by - 58, 18, 4, 0, 0, TAU); g.fill();
  });
}

/** Low, crumbling piece of city wall (the courtyard perimeter). */
export function makeCourtWall(rng) {
  return spr(76, 84, 38, 74, (g, bx, by) => {
    const h = 38 + rng() * 14;
    g.fillStyle = stone(g, bx - 34, bx + 34, '#6a6562', '#262321'); g.strokeStyle = '#0c0a09'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 34, by); g.lineTo(bx - 34, by - h);
    for (let x = -22; x <= 34; x += 14) g.lineTo(bx + x, by - h + (rng() - 0.5) * 16 - (rng() < 0.3 ? 10 : 0));
    g.lineTo(bx + 34, by); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(12,10,9,0.55)'; g.lineWidth = 1;
    for (let y = 12; y < h - 6; y += 13) { line(g, bx - 33, by - y, bx + 33, by - y); for (let x = -22 + ((y / 13) % 2) * 9; x < 30; x += 20) line(g, bx + x, by - y, bx + x, by - y + 13); }
    g.fillStyle = '#3a3634'; for (let i = 0; i < 3; i++) g.fillRect(bx - 30 + rng() * 56, by - 5 - rng() * 4, 6 + rng() * 6, 5);
  });
}

/** Market stall: plank counter with goods under a striped awning. */
export function makeStall(c0, c1) {
  return spr(170, 150, 85, 134, (g, bx, by) => {
    g.strokeStyle = '#2c1d12'; g.lineWidth = 5;
    line(g, bx - 62, by, bx - 62, by - 104); line(g, bx + 62, by, bx + 62, by - 104);
    g.fillStyle = '#15100c'; g.fillRect(bx - 60, by - 96, 120, 60);
    g.fillStyle = wood(g, bx - 68, bx + 68, '#7a5a38', '#33210f'); g.strokeStyle = INK; g.lineWidth = 1.8;
    box(g, bx - 68, by - 44, 136, 10); g.fillStyle = wood(g, bx - 64, bx + 64, '#5a4028', '#241710'); box(g, bx - 64, by - 34, 128, 34);
    g.strokeStyle = 'rgba(18,11,7,0.55)'; g.lineWidth = 1.2; for (let x = -44; x <= 44; x += 22) line(g, bx + x, by - 33, bx + x, by - 1);
    // goods: loaves, jars, a folded cloth
    g.strokeStyle = INK; g.lineWidth = 1.1;
    blob(g, bx - 46, by - 48, 8, 5, '#b98a4a'); blob(g, bx - 30, by - 48, 8, 5, '#a87a3e');
    g.fillStyle = '#7c7872'; box(g, bx - 10, by - 58, 9, 14); g.fillStyle = '#8a5a3a'; box(g, bx + 4, by - 54, 9, 10);
    g.fillStyle = c0; box(g, bx + 24, by - 50, 28, 6);
    // awning
    g.strokeStyle = INK; g.lineWidth = 1.8;
    for (let i = 0; i < 6; i++) {
      const x0 = bx - 78 + i * 26;
      g.fillStyle = i % 2 ? c1 : c0;
      g.beginPath(); g.moveTo(bx - 60 + i * 20, by - 126); g.lineTo(bx - 40 + i * 20, by - 126); g.lineTo(x0 + 26, by - 92); g.quadraticCurveTo(x0 + 13, by - 82, x0, by - 92); g.closePath(); g.fill(); g.stroke();
    }
  });
}

/** Refugee bedroll with a bundle (flat, walkable). */
export function makeBedroll(color) {
  return spr(90, 44, 45, 32, (g, bx, by) => {
    g.fillStyle = color; g.strokeStyle = INK; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(bx - 36, by - 14); g.lineTo(bx + 24, by - 18); g.lineTo(bx + 30, by - 2); g.lineTo(bx - 30, by + 2); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(18,11,7,0.4)'; g.lineWidth = 1.2; line(g, bx - 14, by - 15, bx - 8, by); line(g, bx + 6, by - 16, bx + 12, by - 1);
    g.strokeStyle = INK; g.lineWidth = 1.5;
    blob(g, bx - 30, by - 10, 8, 10, '#8f7f58'); blob(g, bx + 36, by - 10, 8, 8, '#6a5a44');
    g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; line(g, bx + 32, by - 17, bx + 40, by - 17);
  });
}

/** Chronicler's writing desk: open book, stacked tomes, scrolls and a candle. */
export function makeLectern() {
  return spr(90, 90, 40, 78, (g, bx, by) => {
    g.strokeStyle = INK; g.lineWidth = 1.6;
    g.fillStyle = '#2c1d12'; box(g, bx - 20, by - 34, 5, 34); box(g, bx + 15, by - 34, 5, 34);
    g.fillStyle = wood(g, bx - 26, bx + 26, '#6a4c30', '#2c1d12');
    g.beginPath(); g.moveTo(bx - 26, by - 34); g.lineTo(bx + 26, by - 34); g.lineTo(bx + 26, by - 50); g.lineTo(bx - 26, by - 42); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e0d2aa'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(bx - 20, by - 45); g.lineTo(bx + 1, by - 52); g.lineTo(bx + 22, by - 53); g.lineTo(bx + 22, by - 49); g.lineTo(bx + 1, by - 47); g.lineTo(bx - 20, by - 41); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(40,28,18,0.7)'; g.lineWidth = 1; line(g, bx - 15, by - 44, bx - 3, by - 48); line(g, bx + 5, by - 50, bx + 18, by - 51);
    // candle
    g.fillStyle = '#e8dcc0'; g.strokeStyle = INK; g.lineWidth = 1; box(g, bx - 26, by - 56, 4, 12);
    g.fillStyle = '#ffc870'; g.beginPath(); g.ellipse(bx - 24, by - 60, 2.2, 4, 0, 0, TAU); g.fill();
    // tomes and a basket of scrolls beside the desk
    g.lineWidth = 1.3; g.strokeStyle = INK;
    [['#6a2a30', 0], ['#2c3f6a', 7], ['#4a5a34', 14]].forEach(([c, y], i) => { g.fillStyle = c; box(g, bx + 26 + (i % 2) * 2, by - 7 - y, 22, 7); });
    g.fillStyle = '#6a5436'; box(g, bx + 28, by - 36, 18, 15);
    g.fillStyle = '#e0d2aa';
    for (const [x, r] of [[31, -0.25], [37, 0.05], [43, 0.3]]) { g.save(); g.translate(bx + x, by - 34); g.rotate(r); box(g, -2.5, -16, 5, 18); g.restore(); }
  });
}

/** Mercenary weapon rack: spears, a halberd and a kite shield. */
export function makeWeaponRack() {
  return spr(90, 100, 45, 90, (g, bx, by) => {
    g.strokeStyle = '#2c1d12'; g.lineWidth = 5; line(g, bx - 32, by, bx - 30, by - 50); line(g, bx + 32, by, bx + 30, by - 50);
    g.lineWidth = 4; line(g, bx - 36, by - 44, bx + 36, by - 44); line(g, bx - 34, by - 14, bx + 34, by - 14);
    for (const [x, tip] of [[-18, 0], [-4, 1], [24, 0]]) {
      g.strokeStyle = '#5a4028'; g.lineWidth = 2.6; line(g, bx + x, by - 2, bx + x + 3, by - 78);
      g.fillStyle = '#9a9da2'; g.strokeStyle = INK; g.lineWidth = 1.1;
      g.beginPath();
      if (tip) { g.moveTo(bx + x + 3, by - 86); g.lineTo(bx + x + 12, by - 76); g.lineTo(bx + x + 5, by - 68); g.lineTo(bx + x, by - 72); }
      else { g.moveTo(bx + x + 3.4, by - 88); g.lineTo(bx + x + 7, by - 76); g.lineTo(bx + x - 1, by - 76); }
      g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = '#7a2430'; g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx - 2, by - 40); g.lineTo(bx + 20, by - 40); g.lineTo(bx + 20, by - 22); g.quadraticCurveTo(bx + 18, by - 8, bx + 9, by - 2); g.quadraticCurveTo(bx, by - 8, bx - 2, by - 22); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,235,190,0.7)'; g.lineWidth = 1.6; line(g, bx + 9, by - 36, bx + 9, by - 8); line(g, bx + 1, by - 28, bx + 17, by - 28);
  });
}
