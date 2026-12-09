// Procedural sprite builders (Canvas 2D). Every prop in the game is drawn
// once into an offscreen canvas and then blitted, so no image files are needed.
import { TAU, makeCanvas } from '../engine/utils.js';

// ---------- sprite builders ----------

export function makeGroundTile(rng) {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#75654c';
  g.fillRect(0, 0, S, S);
  // wrapped drawing helper so the tile repeats seamlessly
  const wrap = (fn) => {
    for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) { g.save(); g.translate(ox, oy); fn(); g.restore(); }
  };
  // ochre / grey patches
  for (let i = 0; i < 26; i++) {
    const x = rng() * S, y = rng() * S, r = 40 + rng() * 90;
    const col = rng() < 0.5 ? '138,112,62' : rng() < 0.5 ? '84,78,70' : '60,50,38';
    wrap(() => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},0.28)`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  // grit
  for (let i = 0; i < 2600; i++) {
    const x = rng() * S, y = rng() * S;
    g.fillStyle = rng() < 0.5 ? `rgba(30,24,16,${0.1 + rng() * 0.25})` : `rgba(190,170,130,${0.05 + rng() * 0.14})`;
    g.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 2);
  }
  // cracks: jagged branching polylines
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const crack = (x, y, a, len, w, depth) => {
    const pts = [[x, y]];
    const segs = 4 + Math.floor(rng() * 5);
    for (let i = 0; i < segs; i++) {
      a += (rng() - 0.5) * 1.1;
      x += Math.cos(a) * len / segs;
      y += Math.sin(a) * len / segs;
      pts.push([x, y]);
      if (depth > 0 && rng() < 0.4) crack(x, y, a + (rng() < 0.5 ? 1 : -1) * (0.6 + rng() * 0.7), len * 0.55, w * 0.7, depth - 1);
    }
    wrap(() => {
      g.strokeStyle = 'rgba(28,21,14,0.8)';
      g.lineWidth = w;
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
      g.strokeStyle = 'rgba(170,150,110,0.16)';
      g.lineWidth = Math.max(0.6, w * 0.5);
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(p[0] + 1, p[1] + 1.2) : g.moveTo(p[0] + 1, p[1] + 1.2)));
      g.stroke();
    });
  };
  for (let i = 0; i < 20; i++) crack(rng() * S, rng() * S, rng() * TAU, 90 + rng() * 150, 1.2 + rng() * 1.4, 2);
  // pebbles
  for (let i = 0; i < 46; i++) {
    const x = rng() * S, y = rng() * S, r = 1.5 + rng() * 3;
    g.fillStyle = 'rgba(20,16,12,0.45)';
    g.beginPath(); g.ellipse(x + 1, y + 1.5, r, r * 0.7, 0, 0, TAU); g.fill();
    g.fillStyle = rng() < 0.5 ? '#8a8172' : '#6a6055';
    g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, TAU); g.fill();
  }
  return c;
}

export function makeTree(rng) {
  const W = 320, H = 300, bx = 160, by = 286;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.lineCap = 'round';
  const branch = (x, y, a, len, w, depth) => {
    const bend = (rng() - 0.5) * 0.9;
    const mx = x + Math.cos(a + bend) * len * 0.55, my = y + Math.sin(a + bend) * len * 0.55;
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    g.strokeStyle = '#17120e';
    g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
    // bark highlight on the left edge
    g.strokeStyle = 'rgba(125,104,82,0.5)';
    g.lineWidth = Math.max(0.8, w * 0.28);
    g.beginPath(); g.moveTo(x - w * 0.22, y); g.quadraticCurveTo(mx - w * 0.22, my, ex - w * 0.15, ey); g.stroke();
    if (depth <= 0 || w < 1.3) return;
    const n = depth > 3 ? 2 : rng() < 0.7 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const side = n === 2 ? (i ? 1 : -1) : i - 1;
      branch(ex, ey, a + side * (0.3 + rng() * 0.5) + (rng() - 0.5) * 0.3, len * (0.6 + rng() * 0.22), w * 0.62, depth - 1);
    }
  };
  // roots
  for (let i = -1; i <= 1; i += 2) {
    g.strokeStyle = '#17120e';
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(bx, by - 8); g.quadraticCurveTo(bx + i * 10, by - 2, bx + i * (16 + rng() * 8), by + 3); g.stroke();
  }
  const lean = (rng() - 0.5) * 0.35;
  branch(bx, by, -Math.PI / 2 + lean, 64 + rng() * 24, 15 + rng() * 4, 5);
  // knots on the trunk
  for (let i = 0; i < 3; i++) {
    g.fillStyle = 'rgba(8,6,5,0.85)';
    g.beginPath(); g.ellipse(bx + (rng() - 0.5) * 8 + lean * 30, by - 18 - rng() * 40, 2.4, 3.6, 0.3, 0, TAU); g.fill();
  }
  return { img: c, ox: bx, oy: by };
}

export function makeRuin(rng, type) {
  const W = 150, H = 170, bx = 75, by = 154;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const block = (x, y, w, h, tone) => {
    // front face
    const gr = g.createLinearGradient(x, y, x + w, y);
    gr.addColorStop(0, `rgb(${tone + 22},${tone + 18},${tone + 12})`);
    gr.addColorStop(1, `rgb(${tone - 12},${tone - 14},${tone - 16})`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x, y + 4 + rng() * 6);
    g.lineTo(x + w * 0.3, y + rng() * 5);
    g.lineTo(x + w * 0.6, y + 3 + rng() * 9);
    g.lineTo(x + w, y + rng() * 6);
    g.lineTo(x + w, y + h);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(12,10,9,0.8)';
    g.lineWidth = 1.5;
    g.stroke();
    // cracks + moss stains
    g.strokeStyle = 'rgba(14,11,9,0.7)';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      let cx = x + rng() * w, cy = y + 8 + rng() * (h - 12);
      g.beginPath(); g.moveTo(cx, cy);
      for (let k = 0; k < 3; k++) { cx += (rng() - 0.5) * 12; cy += 4 + rng() * 7; if (cy > y + h) break; g.lineTo(cx, cy); }
      g.stroke();
    }
    g.fillStyle = 'rgba(40,46,28,0.35)';
    g.fillRect(x + 1, y + h - 6, w - 2, 5);
  };
  if (type === 0) {
    // broken pillar
    block(bx - 16, by - 96 - rng() * 20, 32, 110, 82);
    block(bx - 22, by - 12, 44, 14, 70);
  } else if (type === 1) {
    // wall fragment
    block(bx - 48, by - 46, 34, 48, 76);
    block(bx - 14, by - 70, 36, 72, 84);
    block(bx + 22, by - 30, 30, 32, 70);
  } else if (type === 2) {
    // rubble heap
    block(bx - 30, by - 22, 26, 24, 74);
    block(bx - 6, by - 34, 30, 36, 82);
    block(bx + 20, by - 14, 20, 16, 66);
  } else {
    // menhir (ritual standing stone) with a carved rune
    g.fillStyle = '#3d3a38';
    g.beginPath();
    g.moveTo(bx - 17, by); g.lineTo(bx - 20, by - 60); g.lineTo(bx - 10, by - 112); g.lineTo(bx + 6, by - 122);
    g.lineTo(bx + 18, by - 80); g.lineTo(bx + 19, by); g.closePath();
    const gr = g.createLinearGradient(bx - 20, 0, bx + 20, 0);
    gr.addColorStop(0, '#5a5550'); gr.addColorStop(1, '#262321');
    g.fillStyle = gr; g.fill();
    g.strokeStyle = '#0e0c0b'; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = 'rgba(200,60,90,0.9)'; g.lineWidth = 2.2; g.shadowColor = '#ff3060'; g.shadowBlur = 8;
    g.beginPath();
    g.moveTo(bx - 6, by - 90); g.lineTo(bx + 4, by - 70); g.lineTo(bx - 6, by - 52); g.moveTo(bx + 4, by - 96); g.lineTo(bx + 4, by - 44);
    g.stroke();
    g.shadowBlur = 0;
  }
  return { img: c, ox: bx, oy: by };
}

export function makeDecal(rng, type) {
  const c = makeCanvas(56, 40);
  const g = c.getContext('2d');
  g.translate(28, 22);
  const bone = '#cfc5a8', dark = '#3a3226';
  if (type === 0) {
    // skull
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(1, 6, 12, 5, 0, 0, TAU); g.fill();
    g.fillStyle = bone; g.beginPath(); g.ellipse(0, -2, 9, 8, 0, 0, TAU); g.fill();
    g.fillRect(-5, 3, 10, 6);
    g.fillStyle = dark;
    g.beginPath(); g.ellipse(-3.5, -2, 2.4, 2.8, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(3.5, -2, 2.4, 2.8, 0, 0, TAU); g.fill();
    g.fillRect(-0.8, 2, 1.6, 2.4);
    g.fillRect(-3.4, 6, 1, 3); g.fillRect(-0.5, 6, 1, 3); g.fillRect(2.4, 6, 1, 3);
  } else if (type === 1) {
    // crossed bones
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-15, -4); g.lineTo(17, 10); g.stroke();
    g.strokeStyle = bone; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(-16, -6); g.lineTo(16, 7); g.moveTo(-14, 8); g.lineTo(15, -8); g.stroke();
    g.fillStyle = bone;
    [[-16, -6], [16, 7], [-14, 8], [15, -8]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 2.8, 0, TAU); g.fill(); });
  } else {
    // ribcage
    g.strokeStyle = bone; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-16, 4); g.lineTo(16, 4); g.stroke();
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 5, 4); g.quadraticCurveTo(i * 5 + 3, -10, i * 5 - 1, -12 + Math.abs(i)); g.stroke(); }
  }
  return c;
}


// ---------- v2 builders: camp, village, caves ----------

export const spr = (W, H, bx, by, fn) => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.lineJoin = 'round';
  g.lineCap = 'round';
  fn(g, bx, by);
  return { img: c, ox: bx, oy: by };
};

/** Simple seamless stone tile for caves (grit only, so it wraps cleanly). */
export function makeStoneTile(rng, base, light, dark) {
  const S = 256;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rng() < 0.5 ? `rgba(${dark},${0.12 + rng() * 0.3})` : `rgba(${light},${0.05 + rng() * 0.14})`;
    const r = 1 + rng() * 3;
    g.fillRect(4 + rng() * (S - 10), 4 + rng() * (S - 10), r, r);
  }
  g.strokeStyle = `rgba(${dark},0.55)`;
  g.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) {
    let x = 30 + rng() * (S - 60), y = 30 + rng() * (S - 60);
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (rng() - 0.5) * 26; y += (rng() - 0.5) * 26; g.lineTo(x, y); }
    g.stroke();
  }
  return c;
}

/** Palisade segment: three sharpened stakes bound with rope. */
export function makeStake(rng) {
  return spr(64, 96, 32, 88, (g, bx, by) => {
    for (let i = -1; i <= 1; i++) {
      const x = bx + i * 13, h = 56 + rng() * 16;
      const gr = g.createLinearGradient(x - 7, 0, x + 7, 0);
      gr.addColorStop(0, '#6a4c30'); gr.addColorStop(1, '#2c1d12');
      g.fillStyle = gr; g.strokeStyle = '#120b07'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x - 7, by); g.lineTo(x - 7, by - h + 9); g.lineTo(x, by - h); g.lineTo(x + 7, by - h + 9); g.lineTo(x + 7, by); g.closePath(); g.fill(); g.stroke();
    }
    g.strokeStyle = '#a08a5a'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(bx - 20, by - 30); g.lineTo(bx + 20, by - 33); g.stroke();
  });
}

export function makeTent(rng, c0, c1) {
  return spr(200, 160, 100, 142, (g, bx, by) => {
    const gr = g.createLinearGradient(bx - 80, 0, bx + 80, 0);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.fillStyle = gr; g.strokeStyle = '#140e0a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 84, by); g.lineTo(bx - 6, by - 108); g.lineTo(bx + 8, by - 108); g.lineTo(bx + 86, by); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#0b0807';
    g.beginPath(); g.moveTo(bx - 24, by); g.lineTo(bx + 1, by - 74); g.lineTo(bx + 26, by); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,14,10,0.6)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(bx - 50, by); g.lineTo(bx - 3, by - 100); g.moveTo(bx + 54, by); g.lineTo(bx + 5, by - 100); g.stroke();
    g.fillStyle = 'rgba(30,20,14,0.5)'; g.fillRect(bx + 36, by - 44, 14, 12);
    g.strokeStyle = '#3a2a1a'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(bx + 1, by - 104); g.lineTo(bx + 1, by - 124); g.stroke();
  });
}

export function makeCampfire() {
  return spr(90, 60, 45, 44, (g, bx, by) => {
    g.fillStyle = '#17110d';
    g.beginPath(); g.ellipse(bx, by - 4, 30, 14, 0, 0, TAU); g.fill();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      g.fillStyle = i % 2 ? '#6b655c' : '#4e4942'; g.strokeStyle = '#14100d'; g.lineWidth = 1;
      g.beginPath(); g.ellipse(bx + Math.cos(a) * 30, by - 4 + Math.sin(a) * 14, 6.5, 4.5, 0, 0, TAU); g.fill(); g.stroke();
    }
    g.strokeStyle = '#2b1a10'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(bx - 17, by - 2); g.lineTo(bx + 14, by - 12); g.moveTo(bx + 17, by - 2); g.lineTo(bx - 14, by - 12); g.stroke();
    g.strokeStyle = '#ff7a2a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 10, by - 5); g.lineTo(bx + 8, by - 10); g.stroke();
  });
}

/** Burnt-out house wall: charred stone base with broken timbers. */
export function makeHouse(rng) {
  return spr(250, 230, 125, 210, (g, bx, by) => {
    const w = 170 + rng() * 30, x0 = bx - w / 2;
    const gr = g.createLinearGradient(x0, 0, x0 + w, 0);
    gr.addColorStop(0, '#5a524a'); gr.addColorStop(1, '#2a2522');
    g.fillStyle = gr; g.strokeStyle = '#0c0a09'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x0, by);
    const n = 9;
    for (let i = 0; i <= n; i++) g.lineTo(x0 + (w * i) / n, by - 48 - rng() * 62 - (i === 0 || i === n ? 30 : 0));
    g.lineTo(x0 + w, by); g.closePath(); g.fill(); g.stroke();
    // doorway and window holes
    g.fillStyle = '#080605';
    const dx = x0 + w * (0.25 + rng() * 0.4);
    g.fillRect(dx, by - 46, 26, 46);
    g.fillRect(x0 + w * 0.72, by - 40, 18, 16);
    // stone courses + soot
    g.strokeStyle = 'rgba(12,10,9,0.5)'; g.lineWidth = 1;
    for (let y = by - 14; y > by - 70; y -= 14) { g.beginPath(); g.moveTo(x0 + 3, y); g.lineTo(x0 + w - 3, y); g.stroke(); }
    const soot = g.createLinearGradient(0, by - 120, 0, by - 30);
    soot.addColorStop(0, 'rgba(5,4,3,0.75)'); soot.addColorStop(1, 'rgba(5,4,3,0)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = soot; g.fillRect(x0, by - 130, w, 110); g.globalCompositeOperation = 'source-over';
    // charred beams
    g.strokeStyle = '#0f0b09'; g.lineWidth = 8;
    g.beginPath();
    g.moveTo(x0 + 8, by - 60); g.lineTo(x0 + 2 + rng() * 14, by - 150 - rng() * 30);
    g.moveTo(x0 + w - 8, by - 60); g.lineTo(x0 + w - 16 + rng() * 14, by - 130 - rng() * 40);
    g.moveTo(x0 + 6, by - 140); g.lineTo(x0 + w * 0.55, by - 96);
    g.stroke();
    g.strokeStyle = 'rgba(255,110,40,0.5)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x0 + 30, by - 132); g.lineTo(x0 + 60, by - 124); g.stroke();
  });
}

export function makeCart(rng) {
  return spr(160, 120, 80, 100, (g, bx, by) => {
    g.save(); g.translate(bx, by - 34); g.rotate(-0.12 + rng() * 0.2);
    g.fillStyle = '#4a3422'; g.strokeStyle = '#140d08'; g.lineWidth = 2;
    g.fillRect(-52, -16, 104, 28); g.strokeRect(-52, -16, 104, 28);
    g.strokeStyle = 'rgba(20,13,8,0.7)'; g.lineWidth = 1.2;
    for (let i = -40; i < 50; i += 17) { g.beginPath(); g.moveTo(i, -16); g.lineTo(i, 12); g.stroke(); }
    g.strokeStyle = '#3a2818'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(52, 4); g.lineTo(78, 18); g.stroke();
    g.restore();
    const wheel = (x, y, r, sq) => {
      g.strokeStyle = '#1a110b'; g.lineWidth = 6;
      g.beginPath(); g.ellipse(x, y, r, r * sq, 0, 0, TAU); g.stroke();
      g.strokeStyle = '#5a4028'; g.lineWidth = 3; g.stroke();
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r * sq); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * sq); g.stroke(); }
    };
    wheel(bx - 30, by - 20, 20, 1);
    wheel(bx + 46, by - 6, 19, 0.4);
  });
}

export function makeWell() {
  return spr(130, 150, 65, 126, (g, bx, by) => {
    g.strokeStyle = '#2b1c11'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(bx - 34, by - 14); g.lineTo(bx - 34, by - 96); g.moveTo(bx + 34, by - 14); g.lineTo(bx + 34, by - 80); g.moveTo(bx - 40, by - 92); g.lineTo(bx + 20, by - 100); g.stroke();
    g.strokeStyle = '#a08a5a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 6, by - 96); g.lineTo(bx - 6, by - 40); g.stroke();
    g.fillStyle = '#57504a'; g.strokeStyle = '#100d0b'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(bx, by - 14, 44, 20, 0, 0, TAU); g.fill(); g.stroke();
    g.fillRect(bx - 44, by - 14, 88, 14);
    g.beginPath(); g.ellipse(bx, by, 44, 20, 0, 0, Math.PI); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx - 44, by - 14); g.lineTo(bx - 44, by); g.moveTo(bx + 44, by - 14); g.lineTo(bx + 44, by); g.stroke();
    g.fillStyle = '#060505';
    g.beginPath(); g.ellipse(bx, by - 14, 32, 13, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(12,10,9,0.5)'; g.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(bx + i * 12, by - 2); g.lineTo(bx + i * 12, by + 12 - Math.abs(i) * 2); g.stroke(); }
  });
}

/** Jagged boulder / rock outcrop. tint adds a glow colour for crater spikes. */
export function makeRock(rng, tall = false, glow = null) {
  const H = tall ? 190 : 130;
  return spr(160, H, 80, H - 16, (g, bx, by) => {
    const top = tall ? 130 + rng() * 30 : 58 + rng() * 34, hw = tall ? 26 + rng() * 10 : 44 + rng() * 16;
    const pts = [[-hw, 0], [-hw * 0.85, -top * 0.45], [-hw * 0.3 + rng() * 10, -top * (0.8 + rng() * 0.2)], [hw * 0.2, -top], [hw * 0.8, -top * 0.5], [hw, 0]];
    const gr = g.createLinearGradient(bx - hw, 0, bx + hw, 0);
    gr.addColorStop(0, '#68615a'); gr.addColorStop(0.5, '#454039'); gr.addColorStop(1, '#201c19');
    g.fillStyle = gr; g.strokeStyle = '#0c0a09'; g.lineWidth = 2;
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(bx + p[0], by + p[1]) : g.moveTo(bx + p[0], by + p[1]))); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(12,10,9,0.6)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(bx + pts[2][0], by + pts[2][1]); g.lineTo(bx - hw * 0.1, by - top * 0.3); g.lineTo(bx + hw * 0.1, by); g.moveTo(bx - hw * 0.1, by - top * 0.3); g.lineTo(bx + pts[4][0], by + pts[4][1]); g.stroke();
    if (glow) {
      g.strokeStyle = glow; g.lineWidth = 2.2; g.shadowColor = glow; g.shadowBlur = 10;
      g.beginPath(); g.moveTo(bx - hw * 0.3, by - 6); g.lineTo(bx - hw * 0.1, by - top * 0.35); g.lineTo(bx + hw * 0.15, by - top * 0.6); g.lineTo(bx + hw * 0.05, by - top * 0.85); g.stroke();
      g.shadowBlur = 0;
    }
  });
}

/** Cave mouth: rock mound with a dark opening and two torch brackets. */
export function makeCaveMouth(rng, rift = false) {
  return spr(300, 240, 150, 212, (g, bx, by) => {
    const gr = g.createLinearGradient(bx - 130, 0, bx + 130, 0);
    gr.addColorStop(0, '#5d564e'); gr.addColorStop(0.5, '#3b3631'); gr.addColorStop(1, '#1b1816');
    g.fillStyle = gr; g.strokeStyle = '#0b0908'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(bx - 136, by);
    const pts = [[-120, -70], [-84, -128], [-40, -150], [0, -186], [44, -160], [86, -134], [122, -64], [136, 0]];
    pts.forEach((p) => g.lineTo(bx + p[0] + (rng() - 0.5) * 10, by + p[1] + (rng() - 0.5) * 10));
    g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(11,9,8,0.55)'; g.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) { const x = bx - 110 + rng() * 220, y = by - 30 - rng() * 100; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 40, y + 16 + rng() * 26); g.stroke(); }
    // opening
    g.fillStyle = '#030202';
    g.beginPath(); g.moveTo(bx - 46, by); g.lineTo(bx - 46, by - 56); g.bezierCurveTo(bx - 44, by - 104, bx + 44, by - 104, bx + 46, by - 56); g.lineTo(bx + 46, by); g.closePath(); g.fill();
    const ig = g.createRadialGradient(bx, by - 14, 4, bx, by - 30, 60);
    ig.addColorStop(0, rift ? 'rgba(190,70,255,0.55)' : 'rgba(255,140,50,0.3)'); ig.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ig; g.fill();
    g.strokeStyle = '#6f675e'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(bx - 50, by); g.lineTo(bx - 50, by - 56); g.bezierCurveTo(bx - 48, by - 110, bx + 48, by - 110, bx + 50, by - 56); g.lineTo(bx + 50, by); g.stroke();
    g.strokeStyle = '#0b0908'; g.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI; g.beginPath(); g.moveTo(bx + Math.cos(a) * 44, by - 58 + Math.sin(a) * 44); g.lineTo(bx + Math.cos(a) * 54, by - 58 + Math.sin(a) * 54); g.stroke(); }
    // torch brackets (flames are particles + dynamic lights)
    g.strokeStyle = '#3a2616'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(bx - 78, by - 40); g.lineTo(bx - 78, by - 76); g.moveTo(bx + 78, by - 40); g.lineTo(bx + 78, by - 76); g.stroke();
  });
}

/** Stone arch used as the exit portal inside caves. */
export function makeArch() {
  return spr(140, 170, 70, 152, (g, bx, by) => {
    g.fillStyle = '#4c463f'; g.strokeStyle = '#0c0a09'; g.lineWidth = 2;
    g.fillRect(bx - 50, by - 110, 22, 110); g.strokeRect(bx - 50, by - 110, 22, 110);
    g.fillRect(bx + 28, by - 110, 22, 110); g.strokeRect(bx + 28, by - 110, 22, 110);
    g.beginPath(); g.moveTo(bx - 58, by - 108); g.lineTo(bx - 40, by - 136); g.lineTo(bx + 40, by - 136); g.lineTo(bx + 58, by - 108); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(150,220,255,0.9)'; g.lineWidth = 2; g.shadowColor = '#7fd0ff'; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(bx - 39, by - 90); g.lineTo(bx - 39, by - 30); g.moveTo(bx + 39, by - 90); g.lineTo(bx + 39, by - 30); g.moveTo(bx - 10, by - 122); g.lineTo(bx, by - 114); g.lineTo(bx + 10, by - 122); g.stroke();
    g.shadowBlur = 0;
  });
}

export function makeCavePillar(rng, tone) {
  return spr(90, 190, 45, 174, (g, bx, by) => {
    const gr = g.createLinearGradient(bx - 22, 0, bx + 22, 0);
    gr.addColorStop(0, `rgb(${tone + 34},${tone + 30},${tone + 28})`); gr.addColorStop(1, `rgb(${tone - 20},${tone - 22},${tone - 20})`);
    g.fillStyle = gr; g.strokeStyle = '#090807'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 26, by); g.lineTo(bx - 20, by - 12); g.lineTo(bx - 18, by - 130 - rng() * 14); g.lineTo(bx - 6, by - 150 - rng() * 10); g.lineTo(bx + 12, by - 140); g.lineTo(bx + 18, by - 120); g.lineTo(bx + 20, by - 12); g.lineTo(bx + 26, by); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(9,8,7,0.5)'; g.lineWidth = 1;
    for (let y = by - 30; y > by - 130; y -= 24) { g.beginPath(); g.moveTo(bx - 18, y); g.lineTo(bx + 19, y + 2); g.stroke(); }
  });
}

export function makeSarcophagus() {
  return spr(110, 80, 55, 64, (g, bx, by) => {
    g.fillStyle = '#4a4640'; g.strokeStyle = '#0b0908'; g.lineWidth = 2;
    g.fillRect(bx - 44, by - 26, 88, 26); g.strokeRect(bx - 44, by - 26, 88, 26);
    g.fillStyle = '#625c54';
    g.beginPath(); g.moveTo(bx - 48, by - 26); g.lineTo(bx - 38, by - 44); g.lineTo(bx + 38, by - 44); g.lineTo(bx + 48, by - 26); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#2b2824'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx, by - 41); g.lineTo(bx, by - 29); g.moveTo(bx - 6, by - 37); g.lineTo(bx + 6, by - 37); g.stroke();
  });
}

/** Reliquary pedestal that holds the Broken Mage Seal. */
export function makePedestal() {
  return spr(80, 100, 40, 86, (g, bx, by) => {
    g.fillStyle = '#56504a'; g.strokeStyle = '#0b0908'; g.lineWidth = 2;
    g.fillRect(bx - 24, by - 12, 48, 12); g.strokeRect(bx - 24, by - 12, 48, 12);
    g.fillRect(bx - 14, by - 50, 28, 38); g.strokeRect(bx - 14, by - 50, 28, 38);
    g.fillRect(bx - 22, by - 60, 44, 10); g.strokeRect(bx - 22, by - 60, 44, 10);
  });
}

export function makeAnvil() {
  return spr(80, 70, 40, 56, (g, bx, by) => {
    g.fillStyle = '#3a2818'; g.strokeStyle = '#0b0908'; g.lineWidth = 2;
    g.fillRect(bx - 14, by - 20, 28, 20); g.strokeRect(bx - 14, by - 20, 28, 20);
    g.fillStyle = '#4b4f55';
    g.beginPath(); g.moveTo(bx - 30, by - 36); g.lineTo(bx + 20, by - 36); g.lineTo(bx + 32, by - 30); g.lineTo(bx + 14, by - 26); g.lineTo(bx + 10, by - 20); g.lineTo(bx - 12, by - 20); g.lineTo(bx - 16, by - 27); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(bx - 26, by - 35, 44, 2);
  });
}

/** Flat patch of cobblestones for the old road (ground decal). */
export function makeCobble(rng) {
  const c = makeCanvas(120, 90);
  const g = c.getContext('2d');
  for (let i = 0; i < 13; i++) {
    const x = 16 + rng() * 88, y = 14 + rng() * 62, rx = 8 + rng() * 9, ry = 6 + rng() * 6;
    g.fillStyle = 'rgba(18,14,10,0.5)';
    g.beginPath(); g.ellipse(x + 1, y + 2, rx, ry, rng(), 0, TAU); g.fill();
    const t = 70 + Math.floor(rng() * 34);
    g.fillStyle = `rgb(${t + 8},${t + 2},${t - 8})`;
    g.beginPath(); g.ellipse(x, y, rx, ry, rng(), 0, TAU); g.fill();
  }
  return c;
}
