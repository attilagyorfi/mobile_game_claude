// Enemies of Chapter IV (A Dermedt Orom): stats, AI routines and procedural drawings.
// Dérszülött (swarm), Jégszarvú (charger), Dérlátó (caster), Gleccserőr (tank)
// and the chapter boss: Ilvar, a Megfagyott Nagymester.
import { G, banner, shake } from '../engine/state.js';
import { TAU, rand } from '../engine/utils.js';
import { burst, emit, drawGlow } from '../engine/particles.js';
import { freeSpot, pointBlocked } from '../world/world.js';
import { addHazard } from '../elites/elites.js';
import { sfx } from '../audio/audio.js';

export const TYPES4 = {
  frostling: { name: 'Dérszülött', hp: 60, speed: 138, dmg: 17, r: 11, h: 28, xp: 34, mass: 0.6, ai: 'hound', gore: 'frost' },
  icehorn: { name: 'Jégszarvú', hp: 210, speed: 92, dmg: 30, r: 18, h: 46, xp: 92, mass: 3.2, ai: 'icehorn', gore: 'frost' },
  rimeseer: { name: 'Dérlátó', hp: 130, speed: 72, dmg: 25, r: 14, h: 64, xp: 88, mass: 1, ai: 'rimeseer', gore: 'frost', float: true },
  glacier: { name: 'Gleccserőr', hp: 340, speed: 56, dmg: 34, r: 20, h: 70, xp: 110, mass: 5, ai: 'glacier', gore: 'frost' },
  ilvar: {
    name: 'Ilvar, a Megfagyott Nagymester', hp: 3000, speed: 86, dmg: 29, r: 34, h: 150, xp: 9000, mass: 14, ai: 'ilvar', boss: true, legend: true, float: true,
    quote: '„Ezer éve őrzöm ezt a kaput. Te sem lépsz át rajta.”', fall: ['ILVAR MEGPIHEN', 'Az Első Seb bezárul'], story: 'outro4',
  },
};

export const RESIST4 = {
  frostling: { frost: 0.5, fire: -0.35 },
  icehorn: { frost: 0.4, shock: 0.2, fire: -0.3 },
  rimeseer: { frost: 0.5, shadow: 0.2, fire: -0.3 },
  glacier: { frost: 0.6, shock: 0.2, fire: -0.35 },
  ilvar: { frost: 0.6, fire: -0.2 },
};

const face = (e, ux) => { if (Math.abs(ux) > 0.1) e.face = ux > 0 ? 1 : -1; };

/** kit: { move, hit, shoot, slamBlast, spawn } supplied by enemies.js */
export function makeAI4({ move, hit, shoot, slamBlast, spawn }) {
  const bolt = (x, y, ang, speed, dmg, r = 9, turn = 0) => { const b = shoot(x, y, ang, speed, dmg, r); b.kind = 'frost'; b.turn = turn; return b; };
  const ring = (e, n, speed, mult) => {
    const off = Math.random() * TAU;
    for (let i = 0; i < n; i++) bolt(e.x, e.y, off + (i / n) * TAU, speed, e.dmg * mult);
    sfx('shoot');
  };
  const minions = (e, type, n, spread = 150) => {
    for (let i = 0; i < n; i++) {
      const [sx, sy] = freeSpot(e.x, e.y, spread, 14);
      const s = spawn(type, sx, sy, Math.max(1, e.L - 1), { summoned: true });
      s.mode = 'aggro'; s.hx = e.hx; s.hy = e.hy; s.owner = e;
      burst('frost', sx, sy - 16, 10, 110, 0.5, 8);
    }
    sfx('wave');
  };
  const floatMove = (e, dt, sp, ux, uy, d, far, near) => {
    if (d > far) move(e, ux, uy, sp, dt);
    else if (d < near) move(e, -ux, -uy, sp * 0.8, dt);
    else move(e, -uy * e.strafe, ux * e.strafe, sp * 0.5, dt);
  };
  /** A row of warning circles from (x, y) along the angle: the path of an ice lance. */
  const lance = (e, x, y, ang, n, r = 78, gap = 112) => {
    for (let i = 1; i <= n; i++) e.tele.push({ x: x + Math.cos(ang) * gap * i, y: y + Math.sin(ang) * gap * i, r });
  };

  return {
    // heavy beast: paws the snow, then thunders across the field in a straight line
    icehorn(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 12;
      if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) { if (d < reach + 18) hit(p, e.dmg, e.x, e.y); e.state = 'chase'; e.cd = rand(1.1, 1.6); }
        return;
      }
      if (e.state === 'aim') {
        e.t -= dt; face(e, ux);
        // the direction locks a moment before the charge, so a late sidestep works
        if (e.t > 0.22) { e.dirx = ux; e.diry = uy; }
        if (Math.random() < dt * 34) emit('frost', e.x - e.face * 14, e.y - 2, -e.face * rand(30, 90), -rand(10, 50), 0.4, rand(3, 6), 0, 1, 200, 0.8);
        if (e.t <= 0) { e.state = 'charge'; e.t = 0.8; e.hitDone = false; sfx('dash'); }
        return;
      }
      if (e.state === 'charge') {
        e.t -= dt;
        const v = sp * 3.6;
        if (pointBlocked(e.x + e.dirx * v * dt * 3, e.y + e.diry * v * dt * 3, e.r)) {
          // ran into something solid: dazed for a moment
          burst('frost', e.x + e.dirx * e.r, e.y - 20, 16, 200, 0.5, 7); shake(4); sfx('slam');
          e.state = 'recover'; e.t = 1.1;
          return;
        }
        move(e, e.dirx, e.diry, v, dt);
        if (Math.random() < dt * 50) emit('frost', e.x, e.y - 4, rand(-30, 30), -rand(10, 60), 0.45, rand(4, 8), 6, 1, 0, 0.7);
        if (!e.hitDone && d < reach + 4) e.hitDone = hit(p, e.dmg * 1.5, e.x, e.y) || p.dashT > 0;
        if (e.t <= 0) { e.state = 'recover'; e.t = 0.45; }
        return;
      }
      if (e.state === 'recover') { e.t -= dt; if (e.t <= 0) { e.state = 'chase'; e.cd = 0.5; e.cd2 = rand(5, 7.5); } return; }
      e.cd -= dt; e.cd2 -= dt;
      if (e.cd2 <= 0 && d > 150 && d < 500) { e.state = 'aim'; e.t = 0.85; e.dirx = ux; e.diry = uy; return; }
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.5; face(e, ux); return; }
      if (d > reach - 6) move(e, ux, uy, sp, dt);
    },

    // floating seer: slow homing shards and a ring of frost that closes on its prey
    rimeseer(e, dt, sp, p, ux, uy, d) {
      face(e, ux);
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) {
          const base = Math.atan2(uy, ux);
          for (const off of [-0.5, 0.5]) bolt(e.x + ux * 14, e.y + uy * 14, base + off, 150, e.dmg * 0.8, 9, 1.5);
          sfx('shoot');
          e.state = 'chase'; e.cd = rand(2.4, 3.2);
        }
        return;
      }
      if (e.state === 'rime') {
        e.t -= dt;
        if (Math.random() < dt * 30) emit('frost', e.x + rand(-20, 20), e.y - rand(0, 60), 0, -40, 0.5, 7);
        if (e.t <= 0) {
          // three patches: one under the target, two where it is likely to run
          addHazard(p.x, p.y, 92, 1.1, e.dmg * 1.1, 'frost');
          const a = Math.random() * TAU;
          for (const k of [0, Math.PI]) addHazard(p.x + Math.cos(a + k) * 170, p.y + Math.sin(a + k) * 170, 80, 1.35, e.dmg * 1.1, 'frost');
          sfx('frost');
          e.state = 'chase'; e.cd2 = rand(7, 9.5);
        }
        return;
      }
      e.cd -= dt; e.cd2 -= dt;
      if (e.cd2 <= 0 && d < 520) { e.state = 'rime'; e.t = 0.8; return; }
      if (d < 470 && e.cd <= 0) { e.state = 'cast'; e.t = 0.6; return; }
      floatMove(e, dt, sp, ux, uy, d, 330, 210);
    },

    // walking wall of ice: a crushing fist and a lance of frost that runs along the ground
    glacier(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 18;
      if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) {
          if (d < reach + 24) hit(p, e.dmg, e.x, e.y);
          burst('frost', e.x + ux * 26, e.y - 6, 12, 150, 0.45, 8); shake(3); sfx('slam');
          e.state = 'chase'; e.cd = rand(1.5, 2.1);
        }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t <= 0) { slamBlast(e, p, 1.4); e.state = 'chase'; e.cd2 = rand(6.5, 9); e.cd = 0.9; }
        return;
      }
      e.cd -= dt; e.cd2 -= dt;
      if (e.cd2 <= 0 && d > 110 && d < 430) {
        e.state = 'slam'; e.t = e.teleT = 1.05; e.tele = []; face(e, ux);
        lance(e, e.x, e.y, Math.atan2(uy, ux), 4, 70, 100);
        return;
      }
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.65; face(e, ux); return; }
      if (d > reach - 6) move(e, ux, uy, sp, dt);
    },

    // Chapter IV boss. Phase 1 (the master): fans of shards and a single ice lance.
    // Phase 2 (the storm, below 66%): blizzard spirals, three lances, a pack of rime-born.
    // Phase 3 (the ice, below 33%): four lances for four hands and a closing cage of frost.
    ilvar(e, dt, sp, p, ux, uy, d) {
      face(e, ux);
      const ph = e.hp < e.maxHp * 0.33 ? 3 : e.hp < e.maxHp * 0.66 ? 2 : 1;
      if (ph > (e.phase || 1)) {
        e.phase = ph; e.state = 'roar'; e.t = 1.6; e.tele.length = 0; G.projectiles.length = 0;
        if (G.hooks.haptic) G.hooks.haptic('phase');
        banner(ph === 2 ? '„A VIHAR AZ ÉN TÜRELMEM!”' : '„NÉGY KÉZ… TARTSÁTOK… A KAPUT…”', `Ilvar ${ph === 2 ? 'második' : 'végső'} alakja`, 3.4, '#8fd8ff');
        sfx('boss'); shake(14); G.flash = 0.5;
        burst('frost', e.x, e.y - 70, 60, 420, 1.1, 14);
        minions(e, ph === 2 ? 'frostling' : 'rimeseer', ph === 2 ? 5 : 2, 210);
        return;
      }
      const fast = ph === 3 ? 0.75 : 1;
      if (e.state === 'roar') {
        e.t -= dt;
        if (Math.random() < dt * 50) emit('frost', e.x + rand(-50, 50), e.y - rand(0, 130), 0, -rand(40, 140), 0.7, 10);
        if (e.t <= 0) { ring(e, 20, 170, 0.5); e.state = 'chase'; e.cd = 1; }
        return;
      }
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) {
          const b = Math.atan2(uy, ux), n = ph === 1 ? 2 : 3;
          for (let i = -n; i <= n; i++) bolt(e.x, e.y, b + i * 0.2, 235, e.dmg * 0.6);
          // one slow shard that follows: it has to be dodged with a dash
          if (ph >= 2) bolt(e.x, e.y, b + Math.PI, 135, e.dmg * 0.8, 12, 1.7);
          sfx('shoot');
          e.state = 'chase'; e.cd = rand(1.8, 2.5) * fast;
        }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t <= 0) { slamBlast(e, p, 1.5); burst('frost', e.x, e.y - 60, 20, 240, 0.6, 10); e.state = 'chase'; e.cd2 = rand(5.5, 7.5) * fast; }
        return;
      }
      if (e.state === 'blink') {
        e.t -= dt;
        if (e.t <= 0) {
          burst('frost', e.x, e.y - 70, 30, 260, 0.6, 12);
          let nx = e.hx, ny = e.hy;
          for (let i = 0; i < 10; i++) {
            const a = Math.random() * TAU, r = rand(230, 320);
            const tx = p.x + Math.cos(a) * r, ty = p.y + Math.sin(a) * r;
            if (Math.hypot(tx - e.hx, ty - e.hy) < 360 && !pointBlocked(tx, ty, 30)) { nx = tx; ny = ty; break; }
          }
          e.x = nx; e.y = ny;
          burst('frost', e.x, e.y - 70, 30, 260, 0.6, 12);
          sfx('frost');
          e.state = 'spiral'; e.t = 2.8; e.sp = 0;
        }
        return;
      }
      if (e.state === 'spiral') {
        // blizzard: rotating arms of shards; four arms once the last hand joins in
        e.t -= dt; e.sp = (e.sp || 0) + dt;
        const arms = ph === 3 ? 4 : 2;
        while (e.sp > 0.13) {
          e.sp -= 0.13; e.spA = (e.spA || 0) + 0.3;
          for (let k = 0; k < arms; k++) bolt(e.x, e.y, e.spA + (k / arms) * TAU, 160, e.dmg * 0.42, 8);
        }
        if (e.t <= 0) { e.state = 'chase'; e.cd3 = rand(10, 13) * fast; e.cd = 0.8; }
        return;
      }
      if (e.state === 'cage') {
        e.t -= dt;
        if (Math.random() < dt * 40) emit('frost', e.x + rand(-40, 40), e.y - rand(40, 140), 0, -rand(30, 90), 0.6, 9);
        if (e.t <= 0) { e.state = 'chase'; e.cdm = rand(11, 14); e.cd = 0.6; }
        return;
      }
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
      if (ph === 3 && e.cdm <= 0 && d < 620) {
        // a ring of frost closes around the hero, then the middle shatters: dash out through the wall
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; addHazard(p.x + Math.cos(a) * 190, p.y + Math.sin(a) * 190, 84, 1.25, e.dmg * 1.1, 'frost'); }
        addHazard(p.x, p.y, 130, 2.1, e.dmg * 1.4, 'frost');
        sfx('boss');
        e.state = 'cage'; e.t = 1.3;
        return;
      }
      if (ph >= 2 && e.cd3 <= 0) { e.state = 'blink'; e.t = 0.5; return; }
      if (e.cd2 <= 0 && d < 700) {
        e.state = 'slam'; e.t = e.teleT = 1.15 * (ph === 3 ? 0.88 : 1); e.tele = [];
        const a = Math.atan2(uy, ux);
        if (ph === 1) lance(e, e.x, e.y, a, 6);
        else if (ph === 2) for (const off of [-0.5, 0, 0.5]) lance(e, e.x, e.y, a + off, 6);
        else for (let k = 0; k < 4; k++) lance(e, e.x, e.y, a + k * (TAU / 4), 6);
        e.tele.push({ x: e.x, y: e.y, r: 120 });
        sfx('boss');
        return;
      }
      if (e.cd <= 0 && d < 580) { e.state = 'cast'; e.t = 0.55 * fast; return; }
      floatMove(e, dt, sp * (ph === 3 ? 1.15 : 1), ux, uy, d, 280, 160);
    },
  };
}

// ---------- drawing (local space: feet at 0,0; +x is the facing direction) ----------

const INK = '#081018';
const ICE = '#a8dcf2', ICE_D = '#4d86a6', ICE_L = '#e6f8ff';
const still = (e) => e.state === 'windup' || e.freezeT > 0 || (e.mode === 'idle' && !e.walking);
/** A faceted shard of ice: base at (x, y), pointing along the angle. */
function shard(ctx, x, y, ang, len, w, fill = ICE) {
  const c = Math.cos(ang), s = Math.sin(ang);
  ctx.fillStyle = fill; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x - s * w, y + c * w); ctx.lineTo(x + c * len, y + s * len); ctx.lineTo(x + s * w, y - c * w); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + c * len * 0.8, y + s * len * 0.8); ctx.stroke();
}

// a scuttling knot of ice splinters around a cold spark
function drawFrostling(ctx, e, time) {
  const run = still(e) ? 0 : Math.sin(e.ph * 2), ch = e.state === 'charge';
  ctx.translate(0, -4 + Math.abs(run) * -2);
  // legs: four thin spikes
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [lx, k] of [[-7, 1], [-2, -1], [4, 1], [9, -1]]) { ctx.moveTo(lx, -6); ctx.lineTo(lx + run * 3 * k - 1, 4); }
  ctx.stroke();
  // body: a fan of shards leaning back, flattening during the lunge
  const lean = ch ? 0.5 : 0;
  shard(ctx, -4, -8, -2.5 - lean, 15, 4, ICE_D);
  shard(ctx, -1, -10, -1.9 - lean, 18, 4.5);
  shard(ctx, 3, -10, -1.3 - lean * 0.6, 14, 4, ICE_L);
  ctx.fillStyle = ICE_D; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(-4, -14); ctx.lineTo(8, -13); ctx.lineTo(13, -7); ctx.lineTo(6, -2); ctx.lineTo(-5, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
  // jaw splinters
  shard(ctx, 10, -8, e.state === 'windup' || ch ? -0.5 : -0.15, 9, 2.2, ICE_L);
  shard(ctx, 10, -5, e.state === 'windup' || ch ? 0.6 : 0.2, 8, 2, ICE_L);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'frost', 6, -10, 4.5, 1);
  drawGlow(ctx, 'frost', 0, -8, 16, 0.3);
  ctx.globalCompositeOperation = 'source-over';
}

// a shaggy mountain beast, its horns and spine overgrown with ice
function drawIcehorn(ctx, e, time) {
  const sw = still(e) ? 0 : Math.sin(e.ph * 1.3), aim = e.state === 'aim', ch = e.state === 'charge';
  const dip = aim ? 6 : ch ? 4 : e.state === 'windup' ? -4 : 0; // the head drops before and during the charge
  ctx.lineCap = 'round';
  // legs
  ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-13, -16); ctx.lineTo(-14 - sw * 5, 0); ctx.moveTo(-6, -16); ctx.lineTo(-5 + sw * 5, 0);
  ctx.moveTo(8, -16); ctx.lineTo(8 + sw * 5 - (aim ? Math.sin(time * 18) * 4 : 0), 0); ctx.moveTo(14, -16); ctx.lineTo(15 - sw * 5, 0);
  ctx.stroke();
  ctx.strokeStyle = '#3c4854'; ctx.lineWidth = 4.5; ctx.stroke();
  // body: heavy shoulders, sloping back
  const fur = ctx.createLinearGradient(0, -e.h, 0, -8);
  fur.addColorStop(0, '#7d8fa0'); fur.addColorStop(1, '#2c3642');
  ctx.fillStyle = fur; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-20, -18); ctx.quadraticCurveTo(-24, -34, -10, -38); ctx.quadraticCurveTo(4, -e.h - 2, 16, -40 + dip * 0.4);
  ctx.quadraticCurveTo(24, -30, 20, -16); ctx.quadraticCurveTo(0, -8, -20, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
  // shaggy fringe
  ctx.strokeStyle = '#aab8c4'; ctx.lineWidth = 1.2;
  ctx.beginPath(); for (let i = -16; i <= 16; i += 5) { ctx.moveTo(i, -14 - Math.abs(i) * 0.2); ctx.lineTo(i - 1.5, -8 - Math.abs(i) * 0.15); } ctx.stroke();
  // ice along the spine
  for (const [x, y, l] of [[-12, -37, 10], [-4, -41, 14], [5, -43, 12]]) shard(ctx, x, y, -1.75, l, 3);
  // head
  ctx.save(); ctx.translate(20, -30 + dip);
  ctx.fillStyle = '#4a5866'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(6, -7); ctx.lineTo(11, 2); ctx.lineTo(7, 8); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  // horns of ice, sweeping forward
  shard(ctx, 0, -7, -0.75, 20, 3.6, ICE_L);
  shard(ctx, 4, -6, -0.35, 15, 3, ICE);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(4, -1, 1.8, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'frost', 4, -1, aim || ch ? 6 : 3.5, 1);
  if (aim || ch) drawGlow(ctx, 'frost', 12, 5, 9 + Math.sin(time * 20) * 2, 0.7); // steaming breath
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

// a hooded seer hanging in the air, crowned with frost; shards orbit the hands
function drawRimeseer(ctx, e, time) {
  const bob = Math.sin(time * 2.2 + e.ph) * 3, cast = e.state === 'cast' || e.state === 'rime';
  ctx.translate(0, -8 + bob);
  // robe fading into mist
  const robe = ctx.createLinearGradient(0, -e.h, 0, 4);
  robe.addColorStop(0, '#2c4a66'); robe.addColorStop(0.7, '#1a2c40'); robe.addColorStop(1, 'rgba(160,215,240,0.12)');
  ctx.fillStyle = robe; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-5, -e.h + 12); ctx.quadraticCurveTo(-15, -34, -12 + Math.sin(time * 3 + e.ph) * 2, 2);
  ctx.lineTo(-5, -3); ctx.lineTo(0, 4); ctx.lineTo(5, -3); ctx.lineTo(12 + Math.sin(time * 3.4 + e.ph) * 2, 2);
  ctx.quadraticCurveTo(15, -34, 5, -e.h + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
  // rime on the hem
  ctx.strokeStyle = 'rgba(210,240,255,0.7)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(-6, -8); ctx.lineTo(0, -3); ctx.lineTo(6, -8); ctx.lineTo(11, -4); ctx.stroke();
  // hood
  ctx.fillStyle = '#132232'; ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.moveTo(-8, -e.h + 16); ctx.quadraticCurveTo(-9, -e.h - 2, 1, -e.h - 3); ctx.quadraticCurveTo(10, -e.h, 8, -e.h + 16); ctx.quadraticCurveTo(0, -e.h + 20, -8, -e.h + 16); ctx.closePath(); ctx.fill(); ctx.stroke();
  // crown of frost
  for (const [x, a, l] of [[-5, -1.95, 9], [0, -1.57, 13], [5, -1.2, 9]]) shard(ctx, x, -e.h, a, l, 2.2, ICE_L);
  // arms raised while casting
  ctx.strokeStyle = '#1a2c40'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const ay = cast ? -e.h + 14 : -30, ax = cast ? 17 : 12;
  ctx.beginPath(); ctx.moveTo(6, -e.h + 22); ctx.lineTo(ax, ay); ctx.moveTo(-6, -e.h + 22); ctx.lineTo(-ax + 4, ay + 4); ctx.stroke();
  // orbiting shards
  for (let i = 0; i < 3; i++) {
    const a = time * (cast ? 5 : 1.8) + e.ph + (i / 3) * TAU, ox = Math.cos(a) * 19, oy = Math.sin(a) * 6 - 36;
    shard(ctx, ox, oy, -1.57, 8, 2, Math.sin(a) > 0 ? ICE_L : ICE_D);
  }
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'frost', 2, -e.h + 9, 4, 1); drawGlow(ctx, 'frost', 5, -e.h + 9, 3, 1);
  drawGlow(ctx, 'frost', ax, ay, cast ? 13 : 6, cast ? 0.9 : 0.5);
  ctx.globalCompositeOperation = 'source-over';
}

// a golem of glacier ice: boulder shoulders, a small head sunk between them, one huge fist
function drawGlacier(ctx, e, time) {
  const sw = still(e) ? 0 : Math.sin(e.ph * 0.9), wind = e.state === 'windup', slam = e.state === 'slam';
  const block = (pts, fill) => {
    ctx.fillStyle = fill; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  const grad = ctx.createLinearGradient(-20, 0, 20, 0);
  grad.addColorStop(0, '#d6f0fb'); grad.addColorStop(0.5, '#7fb4d0'); grad.addColorStop(1, '#335a78');
  // legs
  block([[-15, 0], [-17, -20 + sw * 2], [-5, -24], [-3, 0]], '#4d86a6');
  block([[3, 0], [4, -24], [16, -20 - sw * 2], [15, 0]], '#3f7494');
  // torso
  block([[-18, -22], [-24, -48], [-10, -e.h + 6], [12, -e.h + 4], [25, -46], [18, -22]], grad);
  // cracks glowing from inside
  ctx.strokeStyle = 'rgba(230,250,255,0.75)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-8, -58); ctx.lineTo(-2, -46); ctx.lineTo(-7, -36); ctx.moveTo(-2, -46); ctx.lineTo(8, -40); ctx.lineTo(6, -28); ctx.stroke();
  // head
  block([[-2, -e.h + 6], [0, -e.h - 4], [10, -e.h - 2], [12, -e.h + 6]], '#5a94b4');
  // back arm
  block([[-22, -50], [-30, -38 + sw * 3], [-27, -20 + sw * 3], [-18, -22], [-16, -44]], '#4d86a6');
  // the fist: raised for the blow, planted in the ground for the lance
  ctx.save();
  ctx.translate(22, -46); ctx.rotate(wind ? -1.5 : slam ? 0.55 : 0.15 - sw * 0.12);
  block([[-5, -4], [6, -5], [9, 16], [-4, 18]], '#7fb4d0');
  block([[-8, 14], [12, 12], [15, 30], [2, 36], [-10, 30]], grad);
  ctx.restore();
  // ice growing on the shoulders
  shard(ctx, -14, -e.h + 6, -2.0, 16, 4);
  shard(ctx, -6, -e.h + 3, -1.6, 12, 3.4, ICE_L);
  shard(ctx, 16, -e.h + 6, -1.1, 14, 3.6);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'frost', 4, -e.h + 1, 3.2, 1); drawGlow(ctx, 'frost', 8, -e.h + 1, 3.2, 1);
  drawGlow(ctx, 'frost', 0, -44, 16 + (slam ? Math.sin(time * 18) * 4 + 8 : 0), slam ? 0.8 : 0.35);
  ctx.globalCompositeOperation = 'source-over';
}

// the first Grand Master: a tall, four-armed mage half grown into a pillar of ice.
// Phase 2 cracks the ice and wakes the lower hands; in phase 3 the silver flame of the crown burns blue-white.
function drawIlvar(ctx, e, time) {
  const ph = e.phase || 1, bob = Math.sin(time * 1.6) * 4, cast = e.state === 'cast' || e.state === 'spiral' || e.state === 'cage';
  const slam = e.state === 'slam', roar = e.state === 'roar';
  ctx.translate(0, -14 + bob);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // trailing ice: the pillar he stood in for a thousand years, breaking off phase by phase
  const pil = ctx.createLinearGradient(0, -70, 0, 14);
  pil.addColorStop(0, 'rgba(170,220,245,0.85)'); pil.addColorStop(1, 'rgba(120,180,220,0.1)');
  ctx.fillStyle = pil; ctx.strokeStyle = 'rgba(8,16,24,0.7)'; ctx.lineWidth = 1.6;
  const wide = ph === 1 ? 34 : ph === 2 ? 26 : 18;
  ctx.beginPath(); ctx.moveTo(-wide, -52); ctx.lineTo(-wide - 4, -14); ctx.lineTo(-wide * 0.5, 8); ctx.lineTo(-4, -2); ctx.lineTo(3, 12); ctx.lineTo(wide * 0.5, 4); ctx.lineTo(wide + 4, -16); ctx.lineTo(wide, -52); ctx.closePath(); ctx.fill(); ctx.stroke();
  // robe of the order: silver-grey, rimed
  const robe = ctx.createLinearGradient(0, -e.h + 20, 0, -10);
  robe.addColorStop(0, '#c9d3dc'); robe.addColorStop(0.5, '#6c7c8c'); robe.addColorStop(1, '#27323e');
  ctx.fillStyle = robe; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, -e.h + 34); ctx.quadraticCurveTo(-30, -70, -24, -12); ctx.lineTo(-10, -20); ctx.lineTo(0, -8); ctx.lineTo(10, -20); ctx.lineTo(24, -12);
  ctx.quadraticCurveTo(30, -70, 12, -e.h + 34); ctx.closePath(); ctx.fill(); ctx.stroke();
  // the sigil of the Silver Flame on the chest
  ctx.strokeStyle = ph === 3 ? '#e6f8ff' : '#aab8c4'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, -e.h + 70); ctx.quadraticCurveTo(-8, -e.h + 58, 0, -e.h + 44); ctx.quadraticCurveTo(8, -e.h + 58, 0, -e.h + 70); ctx.stroke();
  // four arms: the upper pair always moves, the lower pair wakes in phase 2
  const arm = (side, sy, ang, alive) => {
    const sx = side * 13, ex = sx + Math.cos(ang) * 26 * side, ey = sy + Math.sin(ang) * 26;
    const hx = ex + Math.cos(ang - 0.5) * 22 * side, hy = ey + Math.sin(ang - 0.5) * 22;
    ctx.strokeStyle = INK; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = alive ? '#8fa0b0' : ICE_D; ctx.lineWidth = 6; ctx.stroke();
    if (!alive) { shard(ctx, ex, ey, -1.57, 10, 3); shard(ctx, hx, hy, -1.2 * side - (side < 0 ? 1.9 : 0), 12, 3, ICE_L); }
    ctx.fillStyle = alive ? '#d8dee4' : ICE; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(hx, hy, 5, 0, TAU); ctx.fill(); ctx.stroke();
    return [hx, hy];
  };
  const up = cast || roar ? -1.15 + Math.sin(time * 9) * 0.08 : slam ? -1.5 : -0.35 + Math.sin(time * 1.8) * 0.1;
  const low = ph >= 2 ? (cast || roar ? -0.5 + Math.sin(time * 9 + 1) * 0.1 : slam ? 0.9 : 0.5 + Math.sin(time * 1.5) * 0.08) : 1.05;
  const hands = [arm(-1, -e.h + 50, low, ph >= 2), arm(1, -e.h + 50, low, ph >= 2), arm(-1, -e.h + 40, up, true), arm(1, -e.h + 40, up, true)];
  // head: gaunt face under a frozen cowl, long beard of icicles
  ctx.fillStyle = '#b8c4cc'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(1, -e.h + 22, 10, 12, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a4856';
  ctx.beginPath(); ctx.moveTo(-12, -e.h + 22); ctx.quadraticCurveTo(-13, -e.h + 4, 1, -e.h + 4); ctx.quadraticCurveTo(14, -e.h + 6, 12, -e.h + 22); ctx.quadraticCurveTo(1, -e.h + 12, -12, -e.h + 22); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const [x, l] of [[-4, 12], [1, 17], [6, 11]]) shard(ctx, x, -e.h + 31, 1.57, l, 2.4, ICE_L);
  // crown: the Silver Flame, frozen in phase 1, flickering in phase 2, blazing in phase 3
  for (const [x, a, l] of [[-7, -1.9, 12], [-2, -1.65, 18], [4, -1.45, 20], [9, -1.2, 12]]) {
    const live = ph >= 2 ? Math.sin(time * (ph === 3 ? 14 : 7) + x) * (ph === 3 ? 4 : 2) : 0;
    shard(ctx, x, -e.h + 6, a, l + live, 3, ph === 3 ? '#ffffff' : ph === 2 ? ICE_L : '#c9d3dc');
  }
  ctx.globalCompositeOperation = 'lighter';
  const eye = ph === 3 ? 'white' : 'frost';
  drawGlow(ctx, eye, 3, -e.h + 21, 4.5, 1); drawGlow(ctx, eye, 8, -e.h + 21, 3.8, 1);
  drawGlow(ctx, 'frost', 2, -e.h + 2, 16 + ph * 6 + Math.sin(time * 8) * 3, 0.35 + ph * 0.15);
  for (let i = 0; i < 4; i++) {
    if (i < 2 && ph < 2) continue;
    const [hx, hy] = hands[i];
    drawGlow(ctx, 'frost', hx, hy, cast || slam || roar ? 16 + Math.sin(time * 16 + i) * 4 : 7, cast || slam || roar ? 0.95 : 0.45);
  }
  if (roar) drawGlow(ctx, 'white', 0, -e.h * 0.5, 90, 0.35);
  ctx.globalCompositeOperation = 'source-over';
}

const DRAWER = { frostling: drawFrostling, icehorn: drawIcehorn, rimeseer: drawRimeseer, glacier: drawGlacier, ilvar: drawIlvar };

/** Returns true when the type was drawn here. */
export function drawType4(ctx, e, time) {
  const fn = DRAWER[e.type];
  if (!fn) return false;
  ctx.scale(e.face, 1);
  fn(ctx, e, time);
  return true;
}
