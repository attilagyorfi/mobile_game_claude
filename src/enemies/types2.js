// Enemies of the later chapters: stats, AI routines and procedural drawings.
// Chapter II: Lápi dögvész, Megszállott lovag, Árnyékidéző, Dimenzió-vadász + Vorgath.
// Chapter III: Űrszülött, Bukott paladin, Csillagfaló, Űrhasító + Xar'Thul.
import { G, banner, shake } from '../engine/state.js';
import { TAU, rand } from '../engine/utils.js';
import { burst, emit, drawGlow } from '../engine/particles.js';
import { freeSpot, pointBlocked } from '../world/world.js';
import { addHazard } from '../elites/elites.js';
import { sfx } from '../audio/audio.js';

export const TYPES2 = {
  bog: { name: 'Lápi dögvész', hp: 95, speed: 58, dmg: 15, r: 17, h: 40, xp: 30, mass: 1.6, ai: 'bog', gore: 'poison', deathBurst: true },
  knight: { name: 'Megszállott lovag', hp: 150, speed: 70, dmg: 21, r: 16, h: 54, xp: 42, mass: 2.4, ai: 'knight', gore: 'bone', slamR: 105 },
  summoner: { name: 'Árnyékidéző', hp: 70, speed: 74, dmg: 16, r: 13, h: 58, xp: 40, mass: 0.8, ai: 'summoner', gore: 'dark', float: true, minion: 'shade', volley: 1 },
  hunter: { name: 'Dimenzió-vadász', hp: 80, speed: 122, dmg: 18, r: 13, h: 38, xp: 44, mass: 0.9, ai: 'hunter', gore: 'dark' },
  shade: { name: 'Árnyék', hp: 22, speed: 126, dmg: 9, r: 10, h: 26, xp: 5, mass: 0.5, ai: 'hound', gore: 'dark' },
  voidling: { name: 'Űrszülött', hp: 46, speed: 134, dmg: 15, r: 11, h: 28, xp: 24, mass: 0.6, ai: 'hound', gore: 'dark' },
  paladin: { name: 'Bukott paladin', hp: 230, speed: 72, dmg: 28, r: 17, h: 60, xp: 70, mass: 3, ai: 'knight', gore: 'bone', slamR: 125 },
  devourer: { name: 'Csillagfaló', hp: 110, speed: 70, dmg: 22, r: 14, h: 62, xp: 66, mass: 1, ai: 'summoner', gore: 'dark', float: true, minion: 'voidling', volley: 3 },
  ripper: { name: 'Űrhasító', hp: 125, speed: 130, dmg: 26, r: 14, h: 42, xp: 70, mass: 1, ai: 'hunter', gore: 'dark' },
  vorgath: {
    name: 'Vorgath, a Hasadék Hadura', hp: 1500, speed: 88, dmg: 24, r: 34, h: 122, xp: 2400, mass: 12, ai: 'vorgath', boss: true, legend: true,
    quote: '„A horgonyaimat törted össze, féreg. Most én töröm össze a csontjaidat.”', fall: ['VORGATH ELBUKOTT', 'A hasadék bezárul a Hadúr fölött'], story: 'outro2',
  },
  xarthul: {
    name: "Xar'Thul, az Űr Ura", hp: 2300, speed: 90, dmg: 26, r: 34, h: 150, xp: 6000, mass: 14, ai: 'xarthul', boss: true, legend: true, float: true,
    quote: '„Négy kéz… ennyi maradt a rendből, amely egykor bezárt engem?”', fall: ["XAR'THUL ELPUSZTULT", 'Az űr csendje szétfoszlik'], story: 'epilogue',
  },
};

/** Toxic burst left behind by a dying bog horror. */
export function deathBurst(e) {
  addHazard(e.x, e.y, 92, 0.9, e.dmg * 1.1, 'poison');
}

const face = (e, ux) => { if (Math.abs(ux) > 0.1) e.face = ux > 0 ? 1 : -1; };

/** kit: { move, hit, shoot, slamBlast, spawn } supplied by enemies.js */
export function makeAI({ move, hit, shoot, slamBlast, spawn }) {
  const ring = (e, n, speed, mult, r = 9) => {
    const off = Math.random() * TAU;
    for (let i = 0; i < n; i++) shoot(e.x, e.y, off + (i / n) * TAU, speed, e.dmg * mult, r);
    sfx('shoot');
  };
  const minions = (e, type, n, spread = 150) => {
    for (let i = 0; i < n; i++) {
      const [sx, sy] = freeSpot(e.x, e.y, spread, 14);
      const s = spawn(type, sx, sy, Math.max(1, e.L - 1), { summoned: true });
      s.mode = 'aggro'; s.hx = e.hx; s.hy = e.hy; s.owner = e;
      burst('dark', sx, sy - 16, 10, 110, 0.5, 8);
    }
    sfx('wave');
  };
  const floatMove = (e, dt, sp, ux, uy, d, far, near) => {
    if (d > far) move(e, ux, uy, sp, dt);
    else if (d < near) move(e, -ux, -uy, sp * 0.8, dt);
    else move(e, -uy * e.strafe, ux * e.strafe, sp * 0.5, dt);
  };

  return {
    // slow brawler that spits poison and bursts when it dies
    bog(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 10;
      if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) {
          if (d < reach + 16) hit(p, e.dmg, e.x, e.y);
          burst('poison', e.x + ux * 20, e.y - 16, 8, 90, 0.4, 8);
          e.state = 'chase'; e.cd = rand(1.2, 1.8);
        }
        return;
      }
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) { shoot(e.x + ux * 14, e.y + uy * 14, Math.atan2(uy, ux), 150, e.dmg * 0.8, 10); sfx('shoot'); e.state = 'chase'; e.cd2 = rand(4.5, 6.5); }
        return;
      }
      e.cd -= dt; e.cd2 -= dt;
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.5; face(e, ux); return; }
      if (e.cd2 <= 0 && d > 140 && d < 420) { e.state = 'cast'; e.t = 0.6; face(e, ux); return; }
      if (d > reach - 6) move(e, ux, uy, sp, dt);
    },

    // armoured melee fighter with a telegraphed ground slam
    knight(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 16;
      if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) { if (d < reach + 22) hit(p, e.dmg, e.x, e.y); sfx('slam'); e.state = 'chase'; e.cd = rand(1.1, 1.6); }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t <= 0) { slamBlast(e, p, 1.5); e.state = 'chase'; e.cd2 = rand(6, 8.5); e.cd = 0.8; }
        return;
      }
      e.cd -= dt; e.cd2 -= dt;
      if (e.cd2 <= 0 && d < 200) {
        const k = Math.min(d, 90);
        e.state = 'slam'; e.t = e.teleT = 0.95; e.tele = [{ x: e.x + ux * k, y: e.y + uy * k, r: TYPES2[e.type].slamR }]; face(e, ux);
        return;
      }
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.5; face(e, ux); return; }
      if (d > reach - 6) move(e, ux, uy, sp, dt);
    },

    // floating caster: bolts from range and periodic summons
    summoner(e, dt, sp, p, ux, uy, d) {
      const T = TYPES2[e.type];
      face(e, ux);
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) {
          const base = Math.atan2(uy, ux), n = T.volley;
          for (let i = 0; i < n; i++) shoot(e.x + ux * 14, e.y + uy * 14, base + (i - (n - 1) / 2) * 0.22, 190, e.dmg * (n > 1 ? 0.75 : 1));
          sfx('shoot');
          e.state = 'chase'; e.cd = rand(2, 2.8);
        }
        return;
      }
      if (e.state === 'summon') {
        e.t -= dt;
        if (Math.random() < dt * 30) emit('dark', e.x + rand(-20, 20), e.y - rand(0, 60), 0, -40, 0.5, 7);
        if (e.t <= 0) { minions(e, T.minion, 2, 90); e.state = 'chase'; e.cd2 = rand(9, 12); }
        return;
      }
      e.cd -= dt; e.cd2 -= dt;
      if (e.cd2 <= 0 && d < 520) {
        let kids = 0;
        for (const o of G.enemies) if (o.owner === e && !o.dead) kids++;
        if (kids <= 2) { e.state = 'summon'; e.t = 0.9; return; }
        e.cd2 = 3;
      }
      if (d < 450 && e.cd <= 0) { e.state = 'cast'; e.t = 0.55; return; }
      floatMove(e, dt, sp, ux, uy, d, 320, 200);
    },

    // fast stalker that blinks past its prey and strikes from behind
    hunter(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 12;
      if (e.state === 'blink') {
        e.t -= dt;
        if (e.t <= 0) {
          burst('dark', e.x, e.y - 20, 14, 160, 0.4, 8);
          let nx = p.x + ux * 64, ny = p.y + uy * 64;
          if (pointBlocked(nx, ny, 12)) { nx = p.x - ux * 52; ny = p.y - uy * 52; }
          e.x = nx; e.y = ny;
          burst('dark', e.x, e.y - 20, 14, 160, 0.4, 8);
          sfx('dash');
          e.state = 'windup'; e.t = 0.42; e.blinked = true;
        }
        return;
      }
      if (e.state === 'windup') {
        e.t -= dt; face(e, ux);
        if (e.t <= 0) { if (d < reach + 20) hit(p, e.dmg * (e.blinked ? 1.3 : 1), e.x, e.y); e.blinked = false; e.state = 'chase'; e.cd = rand(0.9, 1.4); }
        return;
      }
      e.cd -= dt; e.cd2 -= dt;
      if (e.cd2 <= 0 && d > 130 && d < 460) { e.state = 'blink'; e.t = 0.35; e.cd2 = rand(5, 7.5); return; }
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.3; return; }
      if (d > reach - 6) move(e, ux, uy, sp, dt);
    },

    // Chapter II boss. Phase 1: cleave, ground slam, telegraphed charge.
    // Phase 2 (below 50%): faster, triple slams, bolt novas, two hunters.
    vorgath(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 26;
      if (!e.p2 && e.hp < e.maxHp * 0.5) {
        e.p2 = true; e.state = 'roar'; e.t = 1.4; e.tele.length = 0;
        banner('„A HASADÉK EREJE BENNEM ÉG!”', 'Vorgath második alakja', 3.2, '#ff4a7a');
        sfx('boss'); shake(12); G.flash = 0.4;
        burst('dark', e.x, e.y - 60, 50, 380, 1, 14);
        minions(e, 'hunter', 2);
        return;
      }
      if (e.state === 'roar') {
        e.t -= dt;
        if (Math.random() < dt * 40) emit('ember', e.x + rand(-40, 40), e.y - rand(0, 110), 0, -rand(40, 120), 0.6, 9);
        if (e.t <= 0) { ring(e, 18, 170, 0.55); e.state = 'chase'; e.cd = 0.8; }
        return;
      }
      if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) {
          if (d < reach + 40) hit(p, e.dmg, e.x, e.y);
          burst('dust', e.x + e.face * 50, e.y, 14, 140, 0.5, 12, 14, 2);
          if (e.p2) { const b = Math.atan2(uy, ux); for (let i = -1; i <= 1; i++) shoot(e.x, e.y, b + i * 0.28, 230, e.dmg * 0.55, 9); }
          shake(5); sfx('slam');
          e.state = 'chase'; e.cd = e.p2 ? 0.9 : 1.2;
        }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t <= 0) {
          if (e.sub === 'charge') { e.state = 'charge'; e.t = 0.55; e.hitDone = false; e.tele.length = 0; sfx('dash'); }
          else { slamBlast(e, p, 1.6); e.state = 'chase'; e.cd2 = rand(5, 7) * (e.p2 ? 0.75 : 1); }
        }
        return;
      }
      if (e.state === 'charge') {
        e.t -= dt;
        move(e, e.dirx, e.diry, 640, dt);
        if (Math.random() < dt * 50) emit('dust', e.x, e.y - 4, 0, 0, 0.5, 12, 14);
        if (!e.hitDone && d < e.r + p.r + 14) e.hitDone = hit(p, e.dmg * 1.4, e.x, e.y) || p.dashT > 0;
        if (e.t <= 0) { e.state = 'chase'; e.cd3 = rand(7, 9); e.cd = 0.6; if (e.p2) ring(e, 12, 160, 0.5); shake(6); }
        return;
      }
      face(e, ux);
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt;
      if (e.cd3 <= 0 && d > 200 && d < 700) {
        e.state = 'slam'; e.sub = 'charge'; e.t = e.teleT = 0.9; e.dirx = ux; e.diry = uy; e.tele = [];
        for (let i = 1; i <= 5; i++) e.tele.push({ x: e.x + ux * i * 72, y: e.y + uy * i * 72, r: 58 });
        sfx('boss');
        return;
      }
      if (e.cd2 <= 0 && d < 620) {
        e.state = 'slam'; e.sub = 'slam'; e.t = e.teleT = e.p2 ? 1.0 : 1.15;
        e.tele = [{ x: p.x, y: p.y, r: 140 }];
        if (e.p2) { const a0 = Math.random() * TAU; for (const s of [-1, 1]) e.tele.push({ x: p.x + Math.cos(a0) * 210 * s, y: p.y + Math.sin(a0) * 210 * s, r: 120 }); }
        sfx('boss');
        return;
      }
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.6; return; }
      if (d > reach - 8) move(e, ux, uy, sp * (e.p2 ? 1.18 : 1), dt);
    },

    // Final boss, three phases (100% / 66% / 33%).
    // 1: bolt fans + meteor rain. 2: adds blink novas, rings of fire and voidlings.
    // 3: everything faster plus a rotating bolt spiral.
    xarthul(e, dt, sp, p, ux, uy, d) {
      face(e, ux);
      const ph = e.hp < e.maxHp * 0.33 ? 3 : e.hp < e.maxHp * 0.66 ? 2 : 1;
      if (ph > (e.phase || 1)) {
        e.phase = ph; e.state = 'roar'; e.t = 1.6; e.tele.length = 0; G.projectiles.length = 0;
        if (G.hooks.haptic) G.hooks.haptic('phase');
        banner(ph === 2 ? '„LÁSD AZ ŰRT, AMELY MEGSZÜLT!”' : '„VELEM EGYÜTT HAL MEG A VILÁGOD!”', `Xar'Thul ${ph === 2 ? 'második' : 'végső'} alakja`, 3.4, '#ff4a7a');
        sfx('boss'); shake(14); G.flash = 0.5;
        burst('dark', e.x, e.y - 70, 60, 420, 1.1, 14);
        minions(e, ph === 2 ? 'voidling' : 'ripper', ph === 2 ? 4 : 2, 200);
        return;
      }
      const fast = ph === 3 ? 0.72 : 1;
      if (e.state === 'roar') {
        e.t -= dt;
        if (Math.random() < dt * 50) emit('dark', e.x + rand(-50, 50), e.y - rand(0, 130), 0, -rand(40, 140), 0.7, 10);
        if (e.t <= 0) { ring(e, 22, 175, 0.5); e.state = 'chase'; e.cd = 1; }
        return;
      }
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) {
          const b = Math.atan2(uy, ux), n = ph === 1 ? 2 : 3;
          for (let i = -n; i <= n; i++) shoot(e.x, e.y, b + i * 0.19, 245, e.dmg * 0.65, 9);
          sfx('shoot');
          e.state = 'chase'; e.cd = rand(1.7, 2.4) * fast;
        }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t <= 0) { slamBlast(e, p, 1.5); e.state = 'chase'; e.cd2 = rand(5, 7) * fast; }
        return;
      }
      if (e.state === 'blink') {
        e.t -= dt;
        if (e.t <= 0) {
          burst('dark', e.x, e.y - 70, 30, 260, 0.6, 12);
          let nx = e.hx, ny = e.hy;
          for (let i = 0; i < 10; i++) {
            const a = Math.random() * TAU, r = rand(220, 310);
            const tx = p.x + Math.cos(a) * r, ty = p.y + Math.sin(a) * r;
            if (Math.hypot(tx - e.hx, ty - e.hy) < 360 && !pointBlocked(tx, ty, 30)) { nx = tx; ny = ty; break; }
          }
          e.x = nx; e.y = ny;
          burst('dark', e.x, e.y - 70, 30, 260, 0.6, 12);
          ring(e, 16, 170, 0.5);
          sfx('lightning');
          e.state = 'chase'; e.cd3 = rand(8, 11) * fast;
        }
        return;
      }
      if (e.state === 'spiral') {
        e.t -= dt; e.sp = (e.sp || 0) + dt;
        while (e.sp > 0.1) {
          e.sp -= 0.1; e.spA = (e.spA || 0) + 0.42;
          for (let k = 0; k < 3; k++) shoot(e.x, e.y, e.spA + (k / 3) * TAU, 165, e.dmg * 0.45, 8);
        }
        if (e.t <= 0) { e.state = 'chase'; e.cdm = rand(10, 13); }
        return;
      }
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
      if (ph === 3 && e.cdm <= 0) { e.state = 'spiral'; e.t = 2.6; e.sp = 0; sfx('boss'); return; }
      if (ph >= 2 && e.cd3 <= 0) { e.state = 'blink'; e.t = 0.5; return; }
      if (e.cd2 <= 0 && d < 680) {
        e.state = 'slam'; e.t = e.teleT = 1.2 * (ph === 3 ? 0.85 : 1); e.tele = [];
        if (ph >= 2 && Math.random() < 0.5) {
          // ring of fire around the boss: step inside or far away
          for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; e.tele.push({ x: e.x + Math.cos(a) * 250, y: e.y + Math.sin(a) * 250, r: 105 }); }
        } else {
          // meteor rain around the target
          e.tele.push({ x: p.x, y: p.y, r: 125 });
          const n = ph + 2;
          for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = rand(150, 300); e.tele.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, r: 105 }); }
        }
        sfx('boss');
        return;
      }
      if (e.cd <= 0 && d < 560) { e.state = 'cast'; e.t = 0.55 * fast; return; }
      floatMove(e, dt, sp * (ph === 3 ? 1.2 : 1), ux, uy, d, 270, 150);
    },
  };
}

// ---------- drawing (local space: feet at 0,0; +x is the facing direction) ----------

const INK = '#0b0809';
const still = (e) => e.state === 'windup' || e.freezeT > 0 || (e.mode === 'idle' && !e.walking);

function drawBlob(ctx, e, time, c) {
  const wob = Math.sin(e.ph * 0.8) * 2, wind = e.state === 'windup' ? 5 : e.state === 'cast' ? -3 : 0;
  ctx.fillStyle = c.body; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-e.r - 3, 0);
  ctx.quadraticCurveTo(-e.r - 4 - wob, -e.h * 0.6, -6, -e.h + wob - wind);
  ctx.quadraticCurveTo(4 + wind, -e.h - 6 - wob, 10 + wind, -e.h * 0.8);
  ctx.quadraticCurveTo(e.r + 6 + wob, -e.h * 0.4, e.r + 3, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // darker belly, ribs poking out
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.ellipse(0, -8, e.r * 0.8, 7, 0, 0, TAU); ctx.fill();
  if (c.bones) {
    ctx.strokeStyle = '#cfc8b4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, -16); ctx.quadraticCurveTo(-13, -26, -6, -31); ctx.moveTo(-1, -15); ctx.quadraticCurveTo(-5, -27, 1, -32); ctx.stroke();
  }
  // maw and eyes
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(8 + wind, -e.h * 0.56, 6, e.state === 'cast' || e.state === 'windup' ? 6 : 3, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, c.glow, 5 + wind, -e.h * 0.8, 4.5, 1); drawGlow(ctx, c.glow, 12 + wind, -e.h * 0.78, 3.5, 1);
  if (e.state === 'cast') drawGlow(ctx, c.glow, 12, -e.h * 0.56, 12, 0.8);
  ctx.globalCompositeOperation = 'source-over';
}

function drawArmored(ctx, e, time, c) {
  const sw = still(e) ? 0 : Math.sin(e.ph);
  const slam = e.state === 'slam', wind = e.state === 'windup';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-5, -20); ctx.lineTo(-6 + sw * 6, -1); ctx.moveTo(5, -20); ctx.lineTo(6 - sw * 6, -1); ctx.stroke();
  ctx.strokeStyle = c.plate; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(-5, -20); ctx.lineTo(-6 + sw * 6, -2); ctx.moveTo(5, -20); ctx.lineTo(6 - sw * 6, -2); ctx.stroke();
  // tattered cape
  ctx.fillStyle = c.cape;
  ctx.beginPath(); ctx.moveTo(-8, -44); ctx.lineTo(-17 - sw * 2, -8); ctx.lineTo(-10, -12); ctx.lineTo(-6, -6); ctx.lineTo(-2, -40); ctx.closePath(); ctx.fill();
  // cuirass
  const gr = ctx.createLinearGradient(-11, 0, 11, 0);
  gr.addColorStop(0, c.plateL); gr.addColorStop(1, c.plate);
  ctx.fillStyle = gr; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-10, -18); ctx.lineTo(-12, -42); ctx.quadraticCurveTo(0, -50, 12, -42); ctx.lineTo(10, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = c.trim; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, -20); ctx.moveTo(-9, -32); ctx.lineTo(9, -32); ctx.stroke();
  // shield arm
  if (c.shield) {
    ctx.fillStyle = c.plate; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(6, -44); ctx.lineTo(20, -42); ctx.lineTo(20, -24); ctx.lineTo(13, -14); ctx.lineTo(6, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = c.trim; ctx.beginPath(); ctx.moveTo(13, -40); ctx.lineTo(13, -18); ctx.stroke();
  }
  // sword arm: raised for the swing, overhead for the slam
  let ang = 0.5 + sw * 0.25;
  if (wind) ang = -2.0 + (1 - e.t / 0.5) * 2.6;
  if (slam) ang = -2.3 + Math.sin(time * 30) * 0.05;
  ctx.save();
  ctx.translate(-9, -40); ctx.rotate(ang);
  ctx.strokeStyle = c.plate; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, 4); ctx.stroke();
  ctx.strokeStyle = '#1a1412'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(13, -1); ctx.lineTo(13, 9); ctx.stroke();
  ctx.fillStyle = c.blade; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(14, 1); ctx.lineTo(46, 0); ctx.lineTo(50, 4); ctx.lineTo(46, 8); ctx.lineTo(14, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (slam || wind) { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, c.glow, 34, 4, 16, 0.8); ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
  // helmet with a glowing visor slit
  ctx.fillStyle = c.plateL; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-7, -46); ctx.lineTo(-7, -56); ctx.quadraticCurveTo(0, -64, 8, -56); ctx.lineTo(9, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (c.crest) { ctx.fillStyle = c.crest; ctx.beginPath(); ctx.moveTo(-2, -60); ctx.quadraticCurveTo(-8, -72, -14, -62); ctx.lineTo(-6, -58); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = INK; ctx.fillRect(0, -54, 9, 3);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, c.glow, 5, -52.5, 5, 1);
  ctx.globalCompositeOperation = 'source-over';
}

function drawCaster(ctx, e, time, c) {
  const hover = Math.sin(time * 2.4 + e.ph * 0.05) * 3 - 8;
  const casting = e.state === 'cast' || e.state === 'summon';
  ctx.translate(0, hover);
  // ragged robe fading into wisps
  const gr = ctx.createLinearGradient(0, -60, 0, 4);
  gr.addColorStop(0, c.robe); gr.addColorStop(1, c.robeFade);
  ctx.fillStyle = gr; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, -50); ctx.quadraticCurveTo(-16, -24, -13, 2);
  ctx.lineTo(-7, -6); ctx.lineTo(-3, 4); ctx.lineTo(2, -5); ctx.lineTo(7, 3); ctx.lineTo(12, -4);
  ctx.quadraticCurveTo(15, -26, 9, -50); ctx.closePath(); ctx.fill(); ctx.stroke();
  // hood
  ctx.fillStyle = c.hood;
  ctx.beginPath(); ctx.moveTo(-9, -46); ctx.quadraticCurveTo(-12, -66, 1, -66); ctx.quadraticCurveTo(12, -65, 10, -48); ctx.quadraticCurveTo(0, -42, -9, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(3, -53, 5.5, 6, 0, 0, TAU); ctx.fill();
  // arms raised while casting
  ctx.strokeStyle = c.hood; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  const up = casting ? -18 : 0;
  ctx.beginPath(); ctx.moveTo(7, -40); ctx.lineTo(18, -34 + up); ctx.moveTo(-7, -40); ctx.lineTo(-15, -32 + up * 0.7); ctx.stroke();
  if (c.stars) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 6; i++) ctx.fillRect(-9 + ((i * 37) % 18), -40 + ((i * 53) % 34), 1.4, 1.4); }
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, c.glow, 1.5, -54, 3.2, 1); drawGlow(ctx, c.glow, 6, -54, 3.2, 1);
  drawGlow(ctx, c.glow, 18, -36 + up, casting ? 13 : 6, casting ? 1 : 0.6);
  if (e.state === 'summon') drawGlow(ctx, c.glow, 0, -30, 44, 0.35 + Math.sin(time * 20) * 0.15);
  ctx.globalCompositeOperation = 'source-over';
}

function drawStalker(ctx, e, time, c) {
  const run = still(e) ? 0 : Math.sin(e.ph * 1.6);
  if (e.state === 'blink') ctx.globalAlpha *= Math.max(0.15, e.t / 0.35);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // digitigrade legs
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-9 + run * 7, -8); ctx.lineTo(-5 + run * 7, 0); ctx.moveTo(4, -16); ctx.lineTo(1 - run * 7, -8); ctx.lineTo(6 - run * 7, 0); ctx.stroke();
  // lean, forward-hunched torso
  ctx.fillStyle = c.body; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(3, -24, 8, 12, 0.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = c.glowCol; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-1, -30); ctx.lineTo(5, -24); ctx.lineTo(1, -18); ctx.stroke();
  // blade arms
  const strike = e.state === 'windup' ? (1 - e.t / 0.42) * 16 - 8 : run * 3;
  for (const s of [-1, 1]) {
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(4, -30); ctx.lineTo(13 + strike, -26 + s * 5); ctx.stroke();
    ctx.fillStyle = c.blade; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(12 + strike, -28 + s * 5); ctx.lineTo(30 + strike, -30 + s * 9); ctx.lineTo(14 + strike, -23 + s * 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // narrow head with swept horns
  ctx.fillStyle = c.body; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(10, -37, 7, 5.5, 0.2, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = c.horn; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(6, -41); ctx.quadraticCurveTo(-2, -50, -8, -44); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, c.glow, 13, -38, 4, 1);
  if (e.state === 'blink' || e.blinked) drawGlow(ctx, c.glow, 3, -24, 30, 0.5);
  ctx.globalCompositeOperation = 'source-over';
}

function drawWisp(ctx, e, time, c) {
  const run = Math.sin(e.ph * 2), ch = e.state === 'charge';
  ctx.translate(0, -6 + Math.sin(time * 5 + e.ph) * 2);
  ctx.fillStyle = c.body; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-12 - (ch ? 10 : 0), -6); ctx.quadraticCurveTo(-8, -22, 4, -20); ctx.quadraticCurveTo(14, -18, 13, -8);
  ctx.quadraticCurveTo(10, 0, 0, -2); ctx.quadraticCurveTo(-6, -1 + run * 2, -12 - (ch ? 10 : 0), -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (c.claws) { ctx.strokeStyle = c.claws; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(17, -3 + run); ctx.moveTo(8, -3); ctx.lineTo(14, 1 - run); ctx.stroke(); }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(7, -8, 3.5, e.state === 'windup' || ch ? 3.5 : 1.5, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, c.glow, 6, -14, 4.5, 1);
  drawGlow(ctx, c.glow, 0, -10, 16, 0.3);
  ctx.globalCompositeOperation = 'source-over';
}

function drawVorgath(ctx, e, time) {
  const sw = e.state === 'chase' && e.freezeT <= 0 && (e.mode !== 'idle' || e.walking) ? Math.sin(e.ph * 0.7) : 0;
  const p2 = !!e.p2, wind = e.state === 'windup', slam = e.state === 'slam', charge = e.state === 'charge';
  const plate = p2 ? '#3a1c2a' : '#2f2b33', plateL = p2 ? '#8a3a54' : '#6c6674', glow = p2 ? 'ember' : 'dark', line = p2 ? '#ff5a6e' : '#b04cff';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (charge) ctx.rotate(0.18);
  // legs
  ctx.strokeStyle = INK; ctx.lineWidth = 19;
  ctx.beginPath(); ctx.moveTo(-14, -34); ctx.lineTo(-16 + sw * 8, -3); ctx.moveTo(14, -34); ctx.lineTo(16 - sw * 8, -3); ctx.stroke();
  ctx.strokeStyle = plate; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(-14, -34); ctx.lineTo(-16 + sw * 8, -4); ctx.moveTo(14, -34); ctx.lineTo(16 - sw * 8, -4); ctx.stroke();
  // war cape
  ctx.fillStyle = p2 ? '#3a0f18' : '#1f1826';
  ctx.beginPath(); ctx.moveTo(-22, -96); ctx.lineTo(-40 - sw * 3, -12); ctx.lineTo(-26, -20); ctx.lineTo(-18, -8); ctx.lineTo(-6, -90); ctx.closePath(); ctx.fill();
  // torso
  const gr = ctx.createLinearGradient(-30, 0, 30, 0);
  gr.addColorStop(0, plateL); gr.addColorStop(1, plate);
  ctx.fillStyle = gr; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-22, -32); ctx.lineTo(-30, -92); ctx.quadraticCurveTo(0, -108, 30, -92); ctx.lineTo(22, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
  // rift scar across the chest
  ctx.strokeStyle = line; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-14, -90); ctx.lineTo(-4, -72); ctx.lineTo(-10, -60); ctx.lineTo(6, -44); ctx.stroke();
  // spiked pauldrons
  for (const s of [-1, 1]) {
    ctx.fillStyle = plateL; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s * 18, -98); ctx.lineTo(s * 44, -92); ctx.lineTo(s * 40, -76); ctx.lineTo(s * 20, -80); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 34, -94); ctx.lineTo(s * 42, -116); ctx.lineTo(s * 42, -92); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // off hand
  ctx.strokeStyle = INK; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(30, -86); ctx.lineTo(40, -56 + sw * 4); ctx.stroke();
  ctx.strokeStyle = plate; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(30, -86); ctx.lineTo(40, -56 + sw * 4); ctx.stroke();
  // great axe
  let ang = 0.9 + sw * 0.15;
  if (wind) ang = -2.1 + (1 - e.t / 0.6) * 3.0;
  if (slam) ang = -2.5 + Math.sin(time * 28) * 0.05;
  if (charge) ang = 0.2;
  ctx.save();
  ctx.translate(-30, -86); ctx.rotate(ang);
  ctx.strokeStyle = INK; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 6); ctx.stroke();
  ctx.strokeStyle = plate; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 6); ctx.stroke();
  ctx.strokeStyle = '#2a1c14'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(14, 4); ctx.lineTo(96, 4); ctx.stroke();
  ctx.fillStyle = '#9a9aa6'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(72, 2); ctx.quadraticCurveTo(84, -34, 108, -22); ctx.quadraticCurveTo(98, 4, 108, 30); ctx.quadraticCurveTo(84, 42, 72, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, glow, 94, 4, slam || wind ? 30 : 16, 0.8);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  // horned helm
  ctx.fillStyle = plateL; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-13, -98); ctx.lineTo(-14, -116); ctx.quadraticCurveTo(0, -130, 15, -116); ctx.lineTo(15, -98); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#d8d2c2'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-12, -118); ctx.quadraticCurveTo(-30, -124, -30, -142); ctx.moveTo(13, -118); ctx.quadraticCurveTo(31, -124, 31, -142); ctx.stroke();
  ctx.fillStyle = INK; ctx.fillRect(-3, -112, 17, 5);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, glow, 3, -110, 6, 1); drawGlow(ctx, glow, 11, -110, 6, 1);
  if (p2) drawGlow(ctx, 'ember', 0, -64, 70, 0.22 + Math.sin(time * 6) * 0.08);
  if (e.state === 'roar') drawGlow(ctx, 'ember', 0, -64, 110, 0.5);
  ctx.globalCompositeOperation = 'source-over';
}

function drawXarthul(ctx, e, time) {
  const ph = e.phase || 1;
  const glow = ph === 3 ? 'ember' : 'dark', line = ph === 1 ? '#b04cff' : ph === 2 ? '#ff4ad0' : '#ff5a5a';
  const hover = Math.sin(time * 1.8) * 5 - 14;
  const casting = e.state === 'cast' || e.state === 'slam' || e.state === 'spiral' || e.state === 'roar';
  if (e.state === 'blink') ctx.globalAlpha *= Math.max(0.1, e.t / 0.5);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.translate(0, hover);
  // tendrils instead of legs
  ctx.strokeStyle = '#120a1a'; ctx.lineWidth = 7;
  for (let i = -2; i <= 2; i++) {
    const w = Math.sin(time * 3 + i * 1.3) * 8;
    ctx.beginPath(); ctx.moveTo(i * 8, -40); ctx.quadraticCurveTo(i * 14 + w, -16, i * 11 - w, 10); ctx.stroke();
  }
  // robe of the void
  const gr = ctx.createLinearGradient(0, -130, 0, -20);
  gr.addColorStop(0, ph === 3 ? '#4a1420' : '#2a1640'); gr.addColorStop(1, '#07040b');
  ctx.fillStyle = gr; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-26, -118); ctx.quadraticCurveTo(-40, -70, -30, -22); ctx.lineTo(-14, -34); ctx.lineTo(0, -18); ctx.lineTo(14, -34); ctx.lineTo(30, -22); ctx.quadraticCurveTo(40, -70, 26, -118); ctx.closePath(); ctx.fill(); ctx.stroke();
  // stars drifting in the robe
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 12; i++) { const sx = -22 + ((i * 41) % 44), sy = -108 + ((i * 67 + Math.floor(time * 8)) % 78); ctx.fillRect(sx, sy, 1.6, 1.6); }
  ctx.strokeStyle = line; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -112); ctx.lineTo(-6, -90); ctx.lineTo(5, -70); ctx.lineTo(-3, -46); ctx.stroke();
  // four arms: a dark mirror of the hero
  const up = casting ? -26 : 0;
  ctx.strokeStyle = INK; ctx.lineWidth = 9;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 24, -110); ctx.lineTo(s * 48, -100 + up); ctx.lineTo(s * 60, -124 + up); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 26, -94); ctx.lineTo(s * 50, -74 + up * 0.4); ctx.lineTo(s * 62, -84 + up * 0.6); ctx.stroke();
  }
  ctx.strokeStyle = '#3a2452'; ctx.lineWidth = 5;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 24, -110); ctx.lineTo(s * 48, -100 + up); ctx.lineTo(s * 60, -124 + up); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 26, -94); ctx.lineTo(s * 50, -74 + up * 0.4); ctx.lineTo(s * 62, -84 + up * 0.6); ctx.stroke();
  }
  // crowned skull
  ctx.fillStyle = '#d9d2c4'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -132, 14, 16, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(-5, -134, 4, 5, 0, 0, TAU); ctx.ellipse(6, -134, 4, 5, 0, 0, TAU); ctx.fill();
  ctx.fillRect(-5, -124, 11, 3);
  ctx.fillStyle = '#1a1024'; ctx.strokeStyle = line; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-16, -142); ctx.lineTo(-18, -164); ctx.lineTo(-9, -150); ctx.lineTo(-4, -170); ctx.lineTo(1, -150); ctx.lineTo(8, -168); ctx.lineTo(11, -150); ctx.lineTo(19, -162); ctx.lineTo(16, -142); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, glow, -5, -134, 6, 1); drawGlow(ctx, glow, 6, -134, 6, 1);
  for (const s of [-1, 1]) { drawGlow(ctx, glow, s * 60, -124 + up, casting ? 20 : 9, 0.9); drawGlow(ctx, glow, s * 62, -84 + up * 0.6, casting ? 16 : 7, 0.8); }
  drawGlow(ctx, glow, 0, -76, 90 + ph * 12, 0.16 + ph * 0.05 + Math.sin(time * 5) * 0.05);
  if (e.state === 'roar' || e.state === 'spiral') drawGlow(ctx, glow, 0, -76, 150, 0.45);
  ctx.globalCompositeOperation = 'source-over';
}

const STYLE = {
  bog: { body: '#4a5a32', dark: '#27321c', glow: 'poison', bones: true },
  knight: { plate: '#3a3a44', plateL: '#7c7c8a', trim: '#b04cff', cape: '#2a1a34', blade: '#aab0bc', glow: 'dark' },
  paladin: { plate: '#5a4a2a', plateL: '#c2a45a', trim: '#ff5a6e', cape: '#3a1418', blade: '#d8d2c0', glow: 'ember', shield: true, crest: '#7a2430' },
  summoner: { robe: '#3a2450', robeFade: 'rgba(30,16,44,0.2)', hood: '#22142e', glow: 'dark' },
  devourer: { robe: '#101428', robeFade: 'rgba(8,10,24,0.15)', hood: '#080a16', glow: 'frost', stars: true },
  hunter: { body: '#2c2238', blade: '#c9a8ff', horn: '#8a7a9a', glow: 'dark', glowCol: '#b04cff' },
  ripper: { body: '#1a1420', blade: '#ff9aa8', horn: '#d8d2c2', glow: 'ember', glowCol: '#ff5a6e' },
  shade: { body: '#1c1426', glow: 'dark' },
  voidling: { body: '#0e0a18', glow: 'ember', claws: '#d8c8e8' },
};
const DRAWER = { bog: drawBlob, knight: drawArmored, paladin: drawArmored, summoner: drawCaster, devourer: drawCaster, hunter: drawStalker, ripper: drawStalker, shade: drawWisp, voidling: drawWisp };

/** Returns true when the type was drawn here. */
export function drawType2(ctx, e, time) {
  if (e.type === 'vorgath') { ctx.scale(e.face, 1); drawVorgath(ctx, e, time); return true; }
  if (e.type === 'xarthul') { ctx.scale(e.face, 1); drawXarthul(ctx, e, time); return true; }
  const fn = DRAWER[e.type];
  if (!fn) return false;
  ctx.scale(e.face, 1);
  fn(ctx, e, time, STYLE[e.type]);
  return true;
}
