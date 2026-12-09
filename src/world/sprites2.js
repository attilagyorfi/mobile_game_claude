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
