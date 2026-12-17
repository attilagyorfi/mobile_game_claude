// Cave guardians: six bosses with their own silhouettes and ability sets.
// boneguard (catacomb), riftwarden (rift cave), sanctumguard (hidden sanctum),
// cryptlord (drowned crypt), archivist (archive of the order), forgelord (void forge).
import { G, banner, shake } from '../engine/state.js';
import { TAU, rand, clamp } from '../engine/utils.js';
import { burst, emit, drawGlow } from '../engine/particles.js';
import { freeSpot, pointBlocked } from '../world/world.js';
import { addHazard } from '../elites/elites.js';
import { sfx } from '../audio/audio.js';

export const TYPES3 = {
  boneguard: {
    name: 'Csontőr, a Katakomba Őre', hp: 580, speed: 64, dmg: 18, r: 30, h: 128, xp: 260, mass: 8, ai: 'boneguard', boss: true, gore: 'bone',
    quote: '„Ezer éve őrzöm a holtak álmát. A tiédet is őrizni fogom.”',
  },
  riftwarden: {
    name: 'Xal’Thur, a Hasadék Őrzője', hp: 600, speed: 86, dmg: 19, r: 28, h: 120, xp: 260, mass: 8, ai: 'riftwarden', boss: true, gore: 'dark', float: true,
    quote: '„Látlak. Minden hasadékon át látlak.”',
  },
  sanctumguard: {
    name: 'A Szentély Megszállt Őre', hp: 640, speed: 92, dmg: 20, r: 30, h: 118, xp: 260, mass: 9, ai: 'sanctumguard', boss: true, gore: 'bone',
    quote: '„A rend elesett… a fogadalmam megmaradt. Ide senki sem léphet be!”',
  },
  cryptlord: {
    name: 'Morvath, a Vízbefúlt Sírőr', hp: 700, speed: 60, dmg: 21, r: 34, h: 110, xp: 260, mass: 10, ai: 'cryptlord', boss: true, gore: 'poison',
    quote: '„Lejöttél hozzám a vízbe? Innen lentről még senki sem ment haza.”',
  },
  archivist: {
    name: 'Az Utolsó Levéltáros', hp: 600, speed: 80, dmg: 20, r: 28, h: 130, xp: 260, mass: 8, ai: 'archivist', boss: true, gore: 'dark', float: true,
    quote: '„Csendet! A holtak olvasnak.”',
  },
  forgelord: {
    name: 'Kharzul, a Kohó Mestere', hp: 680, speed: 66, dmg: 22, r: 34, h: 124, xp: 260, mass: 10, ai: 'forgelord', boss: true, gore: 'fire',
    quote: '„Én kovácsoltam minden pengét, amely valaha istent ölt. Te csak salak vagy az üllőmön.”',
  },
};

const ORBIT = 78; // radius of the boneguard's bone ring
const ORB_R = 74; // radius of the riftwarden's orb ring
const DASH = 880; // sanctum guard dash speed
const SIDES = [-1, 1];
const at = { x: 0, y: 0 }; // scratch point shared by the helpers below

const face = (e, ux) => { if (Math.abs(ux) > 0.1) e.face = ux > 0 ? 1 : -1; };
/** True while the second phase is active (a boss that healed to full after a leash starts over). */
const hot = (e) => !!e.p2 && e.hp < e.maxHp;
/** Angle of the i-th riftwarden orb; orbs 3..5 are the mirrored set of phase 2. */
const orbAngle = (e, i) => (i < 3 ? (e.orb || 0) + (i / 3) * TAU : -(e.orb || 0) + ((i - 3) / 3) * TAU + Math.PI / 3);
/** Centre of a cell of the archivist's 4x3 chapter grid, written to `at`. */
const chapterCell = (e, c) => { at.x = e.hx + ((c % 4) - 1.5) * 180; at.y = e.hy + (Math.floor(c / 4) - 1) * 160; };

/** kit: { move, hit, shoot, slamBlast, spawn } supplied by enemies.js */
export function makeAI3({ move, hit, shoot, slamBlast, spawn }) {
  const bolt = (x, y, a, speed, dmg, r, kind, turn = 0, life = 0) => {
    const b = shoot(x, y, a, speed, dmg, r);
    if (!b) return;
    b.kind = kind;
    if (turn) b.turn = turn;
    if (life) b.life = life;
  };
  const ring = (e, x, y, n, speed, mult, r, kind) => {
    const off = Math.random() * TAU;
    for (let i = 0; i < n; i++) bolt(x, y, off + (i / n) * TAU, speed, e.dmg * mult, r, kind);
    sfx('shoot');
  };
  const kids = (e) => {
    let n = 0;
    for (const o of G.enemies) if (o.owner === e && !o.dead) n++;
    return n;
  };
  const minions = (e, type, n, spread, kind) => {
    for (let i = 0; i < n; i++) {
      const [sx, sy] = freeSpot(e.x, e.y, spread, 14);
      const s = spawn(type, sx, sy, Math.max(1, e.L - 1), { summoned: true });
      s.mode = 'aggro'; s.hx = e.hx; s.hy = e.hy; s.owner = e;
      burst(kind, sx, sy - 16, 10, 110, 0.5, 8);
    }
    sfx('wave');
  };
  const floatMove = (e, dt, sp, ux, uy, d, far, near) => {
    if (d > far) move(e, ux, uy, sp, dt);
    else if (d < near) move(e, -ux, -uy, sp * 0.8, dt);
    else move(e, -uy * e.strafe, ux * e.strafe, sp * 0.5, dt);
  };
  /** Staggers the opening cooldowns so the first abilities do not land together. */
  const wake = (e, cd2, cd3, cdm) => {
    if (e.woke) return;
    e.woke = true; e.cd2 = cd2; e.cd3 = cd3; e.cdm = cdm;
  };
  /** Starts a ground telegraph; the caller pushes the circles into e.tele. */
  const telegraph = (e, sub, t) => { e.state = 'slam'; e.sub = sub; e.t = e.teleT = t; e.tele.length = 0; };
  const cast = (e, sub, t) => { e.state = 'cast'; e.sub = sub; e.t = t; };
  /** Detonates every telegraph circle; the target is struck at most once. */
  const blast = (e, p, mult, kind, n, pad = 0) => {
    let struck = false;
    for (const c of e.tele) {
      if (!struck && Math.hypot(p.x - c.x, p.y - c.y) < c.r + p.r * 0.5 + pad) { hit(p, e.dmg * mult, c.x, c.y); struck = true; }
      burst(kind, c.x, c.y - 8, n, 300, 0.7, 12, 12, 2.5);
      emit('white', c.x, c.y - 8, 0, 0, 0.2, c.r * 0.7, 0);
    }
    e.tele.length = 0;
    shake(8); sfx('slam');
  };
  /** Handles the 50% phase change. Returns true on the frame the boss transforms. */
  const enterP2 = (e, text, sub, color, kind) => {
    if (e.p2 && e.hp >= e.maxHp) e.p2 = false;
    if (e.p2 || e.hp >= e.maxHp * 0.5) return false;
    e.p2 = true; e.state = 'roar'; e.t = 1.3; e.tele.length = 0;
    banner(text, sub, 3.2, color);
    sfx('boss'); shake(12); G.flash = 0.4;
    if (G.hooks.haptic) G.hooks.haptic('phase');
    burst(kind, e.x, e.y - e.h * 0.5, 40, 360, 1, 14);
    return true;
  };
  /** Transformation pause after enterP2. Returns true while it lasts. */
  const roaring = (e, dt, kind) => {
    if (e.state !== 'roar') return false;
    e.t -= dt;
    if (Math.random() < dt * 40) emit(kind, e.x + rand(-40, 40), e.y - rand(0, e.h), 0, -rand(40, 120), 0.6, 9);
    if (e.t <= 0) { e.state = 'chase'; e.cd = 0.8; }
    return true;
  };
  /** Picks a free spot around the target that stays inside the boss room. */
  const spotNear = (e, p, rmin, rmax) => {
    at.x = e.hx; at.y = e.hy;
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * TAU, r = rand(rmin, rmax);
      const tx = p.x + Math.cos(a) * r, ty = p.y + Math.sin(a) * r;
      if (Math.hypot(tx - e.hx, ty - e.hy) < 330 && !pointBlocked(tx, ty, 30)) { at.x = tx; at.y = ty; break; }
    }
  };

  // ----- boneguard -----
  const spinBones = (e, dt, p) => {
    e.orb = (e.orb || 0) + dt * 1.7;
    e.orbCd -= dt;
    if (e.bones < 6) {
      e.boneT += dt;
      if (e.boneT > 0.5) { e.boneT = 0; e.bones++; }
    }
    if (e.orbCd > 0) return;
    for (let i = 0; i < e.bones; i++) {
      const a = e.orb + (i / 6) * TAU, bx = e.x + Math.cos(a) * ORBIT, by = e.y + Math.sin(a) * ORBIT;
      if (Math.hypot(p.x - bx, p.y - by) < 15 + p.r) { hit(p, e.dmg * 0.5, bx, by); e.orbCd = 0.9; break; }
    }
  };

  // ----- riftwarden -----
  const fissure = (e, x, y, ax, ay) => {
    for (let i = 0; i < 6; i++) addHazard(x + ax * (60 + i * 62), y + ay * (60 + i * 62), 48, 0.75 + i * 0.16, e.dmg * 1.5, 'dark');
  };

  // ----- sanctumguard -----
  const aimDash = (e, ux, uy, d, t) => {
    const len = clamp(d + 110, 200, 340);
    telegraph(e, 'dash', t);
    e.dirx = ux; e.diry = uy; e.dashT = len / DASH; face(e, ux);
    for (let s = 44; s <= len; s += 58) e.tele.push({ x: e.x + ux * s, y: e.y + uy * s, r: 44 });
    sfx('boss');
  };

  // ----- cryptlord -----
  const tickPools = (e, dt) => {
    const a = e.pools;
    if (!a) return;
    for (let i = a.length - 1; i >= 0; i--) {
      const q = a[i];
      q.t -= dt;
      if (Math.random() < dt * 6) emit('poison', q.x + rand(-40, 40), q.y + rand(-30, 30), 0, -30, 0.7, 7, 4);
      if (q.t > 0) continue;
      if (q.n-- > 0) { addHazard(q.x, q.y, 64, 0.85, e.dmg * 0.6, 'poison'); q.t = 1.5; } else a.splice(i, 1);
    }
  };
  const addPool = (e, x, y, t) => {
    const a = e.pools || (e.pools = []);
    if (a.length < 5) a.push({ x, y, n: 3, t });
  };
  /** One row of the tide: a wall across the room with a gap around e.tideG. */
  const tideRow = (e) => {
    const pos = (-220 + e.tideK * 110) * e.tideS;
    for (let m = 0; m < 3; m++) for (const s of SIDES) {
      const w = e.tideG + s * (150 + m * 100);
      e.tele.push(e.tideAx ? { x: e.hx + w, y: e.hy + pos, r: 58 } : { x: e.hx + pos, y: e.hy + w, r: 58 });
    }
  };
  const rain = (e, dt, p) => {
    e.rainT -= dt;
    if (e.rainT > 0) return;
    e.rainT = 0.9; e.rainK = !e.rainK;
    const x = e.rainK ? p.x + rand(-70, 70) : e.hx + rand(-280, 280), y = e.rainK ? p.y + rand(-70, 70) : e.hy + rand(-200, 200);
    addHazard(x, y, 54, 1.0, e.dmg * 0.6, 'frost');
    emit('frost', x, y - 160, 0, 170, 0.9, 9);
  };

  // ----- archivist -----
  /** Teleports to the reading spot that is farthest from the target. */
  const lectern = (e, p) => {
    let best = -1;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2, x = e.hx + Math.cos(a) * 200, y = e.hy + Math.sin(a) * 170;
      if (pointBlocked(x, y, 30) || Math.hypot(x - e.x, y - e.y) < 80) continue;
      const q = Math.hypot(x - p.x, y - p.y) + rand(0, 120);
      if (q > best) { best = q; at.x = x; at.y = y; }
    }
    if (best < 0) { at.x = e.hx; at.y = e.hy; }
    e.x = at.x; e.y = at.y;
  };
  /** Forbidden chapter: the whole room is marked except one or two safe seals. */
  const chapter = (e) => {
    telegraph(e, 'chapter', 2.7);
    const safe = e.safe || (e.safe = [{ x: 0, y: 0 }, { x: 0, y: 0 }]);
    let a = -1, b = -1;
    for (let i = 0; i < 16 && b < 0; i++) {
      const c = Math.floor(Math.random() * 12);
      chapterCell(e, c);
      if (c === a || pointBlocked(at.x, at.y, 24)) continue;
      // the first seal is always in the two middle columns, next to the home spot
      if (a < 0) { if (c % 4 === 1 || c % 4 === 2) a = c; } else b = c;
    }
    if (a < 0) a = 5;
    for (let c = 0; c < 12; c++) {
      chapterCell(e, c);
      if (c === a) { safe[0].x = at.x; safe[0].y = at.y; }
      else if (c === b) { safe[1].x = at.x; safe[1].y = at.y; }
      else e.tele.push({ x: at.x, y: at.y, r: 118 });
    }
    e.safeN = b < 0 ? 1 : 2;
    banner('TILTOTT FEJEZET', 'Állj egy aranypecsétre, mielőtt a lap betelik!', 2.4, '#c64cff');
    sfx('boss');
  };

  // ----- forgelord -----
  /** Phase 2: burning ground is left behind every stretch of distance walked. */
  const scorch = (e) => {
    const step = Math.hypot(e.x - e.lx, e.y - e.ly);
    e.lx = e.x; e.ly = e.y;
    if (step > 120) return;
    e.trail += step;
    if (e.trail >= 76) { e.trail = 0; addHazard(e.x, e.y, 42, 1.0, e.dmg * 0.6, 'fire'); }
  };

  return {
    // Catacomb warden. Phase 1: scythe sweep, bone spike line, raised skeletons.
    // Phase 2: a ring of orbiting bones that hurts on touch and is flung outward; spikes fan out in three lines.
    boneguard(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 44;
      wake(e, 4, 9, 0);
      if (enterP2(e, '„A HOLTAK NEM FEKSZENEK VISSZA!”', 'Csontvihar kél a Csontőr körül', '#9fe8c0', 'bone')) { e.bones = 0; e.boneT = 0; e.orbCd = 0; e.cdm = 5; return; }
      if (roaring(e, dt, 'bone')) return;
      if (e.p2) spinBones(e, dt, p);
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t > 0) return;
        if (e.sub === 'sweep') { blast(e, p, 1, 'dust', 8); e.cd = rand(1.4, 1.9); }
        else if (e.sub === 'spikes') { blast(e, p, 1.5, 'bone', 9); e.cd2 = rand(6.5, 8.5); e.cd = Math.max(e.cd, 0.8); }
        else {
          for (let i = 0; i < 6; i++) {
            const a = e.orb + (i / 6) * TAU;
            bolt(e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, a, 210, e.dmg * 0.55, 10, 'bone');
            bolt(e.x, e.y, a + TAU / 12, 150, e.dmg * 0.55, 9, 'bone');
          }
          e.bones = 0; e.boneT = -2.5; e.cdm = rand(8, 10);
          sfx('shoot'); shake(5);
        }
        e.state = 'chase';
        return;
      }
      if (e.state === 'summon') {
        e.t -= dt;
        if (Math.random() < dt * 30) emit('jade', e.x + rand(-60, 60), e.y - rand(0, 20), 0, -rand(30, 80), 0.6, 7);
        if (e.t <= 0) { minions(e, 'skeleton', 2, 130, 'bone'); e.state = 'chase'; e.cd3 = rand(13, 16); }
        return;
      }
      face(e, ux);
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
      if (e.p2 && e.cdm <= 0 && e.bones >= 6) { telegraph(e, 'fling', 0.85); sfx('boss'); return; }
      if (e.cd2 <= 0 && d > 110 && d < 520) {
        telegraph(e, 'spikes', 1.0);
        const b = Math.atan2(uy, ux), side = e.p2 ? 1 : 0;
        for (let k = -side; k <= side; k++) {
          const a = b + k * 0.55, n = k ? 4 : 5;
          for (let i = 0; i < n; i++) { const r = e.r + 42 + i * 62; e.tele.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, r: 42 }); }
        }
        sfx('boss');
        return;
      }
      if (e.cd3 <= 0 && d < 560) {
        if (kids(e) < 2) { e.state = 'summon'; e.t = 1.0; return; }
        e.cd3 = 4;
      }
      if (d < reach && e.cd <= 0) {
        telegraph(e, 'sweep', 0.8);
        const b = Math.atan2(uy, ux);
        for (let k = -1; k <= 1; k++) e.tele.push({ x: e.x + Math.cos(b + k * 0.8) * (e.r + 40), y: e.y + Math.sin(b + k * 0.8) * (e.r + 40), r: 56 });
        return;
      }
      if (d > reach - 14) move(e, ux, uy, sp, dt);
    },

    // Rift cave eye. Phase 1: orb volleys, a slow seeker orb, a fissure of chained blasts, blinks that leave a rift behind.
    // Phase 2: every attack comes as a mirrored pair (second orb set, two seekers, a fissure from both sides).
    riftwarden(e, dt, sp, p, ux, uy, d) {
      face(e, ux);
      wake(e, 5, 6, 9);
      e.orb = (e.orb || 0) + dt * 1.3;
      if (enterP2(e, '„AMIT EGY SZEM LÁT, KETTŐ ELPUSZTÍT.”', 'A Hasadék megkettőződik', '#ff4ad0', 'dark')) return;
      if (roaring(e, dt, 'dark')) return;
      const n = e.p2 ? 6 : 3;
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t > 0) return;
        if (e.sub === 'volley') {
          for (let i = 0; i < n; i++) {
            const a = orbAngle(e, i), ox = e.x + Math.cos(a) * ORB_R, oy = e.y + Math.sin(a) * ORB_R;
            bolt(ox, oy, Math.atan2(p.y - oy, p.x - ox), 205, e.dmg * 0.5, 8, i < 3 ? 'dark' : 'ember');
          }
          e.cd = rand(2.4, 3.2);
        } else if (e.sub === 'seeker') {
          const b = Math.atan2(uy, ux);
          if (e.p2) for (const s of SIDES) bolt(e.x, e.y, b + s * 1.3, 105, e.dmg * 0.65, 12, 'violet', 1.5, 6);
          else bolt(e.x + ux * 20, e.y + uy * 20, b, 105, e.dmg * 0.7, 13, 'violet', 1.5, 6);
          e.cd2 = rand(6.5, 8.5);
        } else {
          fissure(e, e.x, e.y, ux, uy);
          if (e.p2) fissure(e, p.x + ux * d, p.y + uy * d, -ux, -uy);
          e.cdm = rand(8, 10);
        }
        sfx('shoot');
        e.state = 'chase';
        return;
      }
      if (e.state === 'blink') {
        e.t -= dt;
        if (e.t <= 0) {
          addHazard(e.x, e.y, 92, 0.75, e.dmg * 1.5, 'dark');
          burst('dark', e.x, e.y - 60, 24, 240, 0.6, 12);
          spotNear(e, p, 220, 300);
          e.x = at.x; e.y = at.y;
          burst('dark', e.x, e.y - 60, 24, 240, 0.6, 12);
          sfx('lightning');
          if (e.p2) for (let i = 0; i < 6; i++) { const a = orbAngle(e, i); bolt(e.x + Math.cos(a) * ORB_R, e.y + Math.sin(a) * ORB_R, a, 170, e.dmg * 0.45, 8, 'ember'); }
          e.state = 'chase'; e.cd3 = rand(7, 9); e.cd = Math.max(e.cd, 0.9);
        }
        return;
      }
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
      if (e.cd3 <= 0 && (d < 190 || e.cd3 < -4)) { e.state = 'blink'; e.t = 0.45; return; }
      if (e.cdm <= 0 && d < 520) { cast(e, 'fissure', 0.7); return; }
      if (e.cd2 <= 0 && d < 560) { cast(e, 'seeker', 0.65); return; }
      if (e.cd <= 0 && d < 520) { cast(e, 'volley', 0.6); return; }
      floatMove(e, dt, sp, ux, uy, d, 290, 170);
    },

    // Possessed knight of the order. Phase 1: sword dash through the target, cross-shaped bolt volleys, silver flame pillars.
    // Phase 2: purple fire; the dash chains twice, the cross turns a third time, pillars erupt again on the diagonals.
    sanctumguard(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 24;
      wake(e, 8, 3.5, 12);
      if (enterP2(e, '„AZ EZÜSTLÁNG KIHUNYT. MOST ÉN ÉGEK A HELYÉN!”', 'A megszállás eluralkodik az Őrön', '#c64cff', 'violet')) return;
      if (roaring(e, dt, 'violet')) return;
      const fire = e.p2 ? 'violet' : 'moon';
      if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) {
          if (d < reach + 28) hit(p, e.dmg, e.x, e.y);
          burst(fire, e.x + e.face * 40, e.y - 40, 8, 120, 0.4, 8);
          shake(4); sfx('slam');
          e.state = 'chase'; e.cd = rand(1.1, 1.5);
        }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t > 0) return;
        if (e.sub === 'dash') { e.tele.length = 0; e.state = 'charge'; e.t = e.dashT; e.hitDone = false; sfx('dash'); return; }
        blast(e, p, 1.6, fire, 12);
        if (e.p2) for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; addHazard(e.px + Math.cos(a) * 135, e.py + Math.sin(a) * 135, 58, 0.85, e.dmg * 1.5, 'violet'); }
        e.state = 'chase'; e.cd2 = rand(7, 9);
        return;
      }
      if (e.state === 'charge') {
        e.t -= dt;
        move(e, e.dirx, e.diry, DASH, dt);
        if (Math.random() < dt * 60) emit(fire, e.x, e.y - 40, 0, 0, 0.35, 12, -10);
        if (!e.hitDone && d < e.r + p.r + 12) e.hitDone = hit(p, e.dmg * 1.5, e.x, e.y) || p.dashT > 0;
        if (e.t <= 0) {
          if (e.chain > 0) { e.chain--; aimDash(e, ux, uy, d, 0.6); }
          else { e.state = 'chase'; e.cd3 = rand(6.5, 8.5); e.cd = Math.max(e.cd, 0.7); }
        }
        return;
      }
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) { e.state = 'volley'; e.vol = e.p2 ? 3 : 2; e.sp = 0; e.spA = Math.atan2(uy, ux); }
        return;
      }
      if (e.state === 'volley') {
        e.sp -= dt;
        if (e.sp <= 0) {
          for (let i = 0; i < 4; i++) {
            const a = e.spA + (i * Math.PI) / 2;
            bolt(e.x, e.y, a, 235, e.dmg * 0.5, 8, fire);
            bolt(e.x, e.y, a, 165, e.dmg * 0.5, 8, fire);
          }
          sfx('shoot');
          e.spA += e.p2 ? Math.PI / 6 : Math.PI / 4; e.sp = 0.5;
          if (--e.vol <= 0) { e.state = 'chase'; e.cdm = rand(7, 9); }
        }
        return;
      }
      face(e, ux);
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
      if (e.cd3 <= 0 && d > 130 && d < 520) { e.chain = e.p2 ? 1 : 0; aimDash(e, ux, uy, d, 0.8); return; }
      if (e.cd2 <= 0 && d < 560) {
        telegraph(e, 'pillars', 1.15);
        e.px = p.x; e.py = p.y;
        e.tele.push({ x: p.x, y: p.y, r: 66 });
        for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; e.tele.push({ x: p.x + Math.cos(a) * 135, y: p.y + Math.sin(a) * 135, r: 58 }); }
        sfx('boss');
        return;
      }
      if (e.cdm <= 0 && d < 520) { e.state = 'cast'; e.t = 0.55; return; }
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.5; return; }
      if (d > reach - 8) move(e, ux, uy, sp, dt);
    },

    // Drowned grave-keeper. Phase 1: anchor swing, vomited poison pools that keep erupting, a tide wall with a moving gap, bog horrors.
    // Phase 2: the crypt floods and water keeps crashing down on random spots and near the target.
    cryptlord(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 34;
      wake(e, 3.5, 14, 8);
      if (enterP2(e, '„FULLADJ MEG VELEM EGYÜTT!”', 'A kripta megtelik vízzel', '#7fd8ff', 'frost')) { e.rainT = 1.5; return; }
      tickPools(e, dt);
      if (roaring(e, dt, 'frost')) return;
      if (e.p2 && e.state !== 'slam') rain(e, dt, p);
      if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) {
          if (d < reach + 36) hit(p, e.dmg, e.x, e.y);
          burst('dust', e.x + e.face * 52, e.y, 12, 130, 0.5, 12, 14, 2);
          shake(6); sfx('slam');
          e.state = 'chase'; e.cd = rand(1.4, 1.9);
        }
        return;
      }
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) {
          const k = Math.min(d, 380);
          addPool(e, e.x + ux * k, e.y + uy * k, 0.05);
          addPool(e, e.x + ux * k * 0.5, e.y + uy * k * 0.5, 0.3);
          if (e.p2) addPool(e, e.x + ux * (k + 120), e.y + uy * (k + 120), 0.55);
          burst('poison', e.x + ux * 30, e.y - 80, 16, 220, 0.6, 10);
          sfx('shoot');
          e.state = 'chase'; e.cd2 = rand(6.5, 8.5);
        }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t > 0) return;
        blast(e, p, 1.5, 'frost', 7);
        if (++e.tideK < 5) {
          e.tideG = clamp(e.tideG + rand(-70, 70), -90, 90);
          tideRow(e);
          e.t = e.teleT = 0.62;
        } else { e.state = 'chase'; e.cdm = rand(11, 14); e.cd = Math.max(e.cd, 0.8); }
        return;
      }
      if (e.state === 'summon') {
        e.t -= dt;
        if (Math.random() < dt * 30) emit('poison', e.x + rand(-60, 60), e.y - rand(0, 20), 0, -rand(30, 80), 0.6, 7);
        if (e.t <= 0) { minions(e, 'bog', 2, 140, 'poison'); e.state = 'chase'; e.cd3 = rand(15, 18); }
        return;
      }
      face(e, ux);
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
      if (e.cdm <= 0 && Math.hypot(p.x - e.hx, p.y - e.hy) < 420) {
        // the wall starts on the far side of the room and rolls towards the target
        telegraph(e, 'tide', 0.9);
        e.tideK = 0; e.tideAx = Math.random() < 0.5 ? 1 : 0;
        e.tideS = (e.tideAx ? p.y - e.hy : p.x - e.hx) >= 0 ? 1 : -1;
        e.tideG = rand(-80, 80);
        tideRow(e);
        sfx('boss');
        return;
      }
      if (e.cd2 <= 0 && d > 90 && d < 480) { cast(e, 'vomit', 0.75); return; }
      if (e.cd3 <= 0 && d < 560) {
        if (kids(e) === 0) { e.state = 'summon'; e.t = 1.0; return; }
        e.cd3 = 4;
      }
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.7; return; }
      if (d > reach - 10) move(e, ux, uy, sp, dt);
    },

    // Spectral librarian. Phase 1: homing books, a rotating spiral of pages, teleports between reading spots, shades.
    // Phase 2: the forbidden chapter marks the whole room except the golden seals; more books and a third spiral arm.
    archivist(e, dt, sp, p, ux, uy, d) {
      face(e, ux);
      wake(e, 7, 5, 11);
      if (enterP2(e, '„EZT A FEJEZETET MÉG SENKI SEM ÉLTE TÚL.”', 'Felnyílik a Tiltott Fejezet', '#c64cff', 'violet')) { e.chT = 3; e.safeN = 0; return; }
      if (roaring(e, dt, 'violet')) return;
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) {
          if (e.sub === 'books') {
            const b = Math.atan2(uy, ux), n = e.p2 ? 3 : 2;
            for (let i = 0; i < n; i++) bolt(e.x, e.y, b + (i - (n - 1) / 2) * 0.9, 115, e.dmg * 0.6, 11, 'amber', 1.5, 5.5);
            sfx('shoot');
            e.cd = rand(3.2, 4.2);
          } else { minions(e, 'shade', 2, 150, 'dark'); e.cdm = rand(13, 16); }
          e.state = 'chase';
        }
        return;
      }
      if (e.state === 'spiral') {
        e.t -= dt; e.sp += dt;
        const arms = e.p2 ? 3 : 2;
        while (e.sp > 0.14) {
          e.sp -= 0.14; e.spA += 0.34 * e.strafe;
          for (let k = 0; k < arms; k++) bolt(e.x, e.y, e.spA + (k / arms) * TAU, 150, e.dmg * 0.45, 7, 'bone');
        }
        if (e.t <= 0) { e.state = 'chase'; e.cd2 = rand(9, 11.5); }
        return;
      }
      if (e.state === 'blink') {
        e.t -= dt;
        if (e.t <= 0) {
          burst('amber', e.x, e.y - 70, 20, 220, 0.6, 10);
          if (e.sub === 'home') { e.x = e.hx; e.y = e.hy; } else lectern(e, p);
          burst('amber', e.x, e.y - 70, 20, 220, 0.6, 10);
          sfx('lightning');
          if (e.sub === 'home') chapter(e);
          else { e.state = 'chase'; e.cd3 = rand(5.5, 7.5); e.cd = Math.min(e.cd, 0.6); }
        }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (Math.random() < dt * 30) emit('violet', e.x + rand(-30, 30), e.y - rand(40, 130), 0, -60, 0.5, 8);
        if (e.t <= 0) {
          blast(e, p, 1.7, 'violet', 8, -6);
          G.flash = 0.25;
          e.safeN = 0; e.state = 'chase'; e.chT = rand(13, 16); e.cd = 1.2;
        }
        return;
      }
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
      if (e.p2) {
        e.chT -= dt;
        if (e.chT <= 0) { e.state = 'blink'; e.sub = 'home'; e.t = 0.5; return; }
      }
      if (e.cd3 <= 0 && (d < 200 || e.cd3 < -3)) { e.state = 'blink'; e.sub = 'spot'; e.t = 0.5; return; }
      if (e.cd2 <= 0 && d < 520) { e.state = 'spiral'; e.t = 2.9; e.sp = -0.5; e.spA = Math.atan2(uy, ux); sfx('boss'); return; }
      if (e.cdm <= 0 && d < 560) {
        if (kids(e) < 2) { cast(e, 'summon', 0.9); return; }
        e.cdm = 4;
      }
      if (e.cd <= 0 && d < 540) { cast(e, 'books', 0.6); return; }
      floatMove(e, dt, sp, ux, uy, d, 300, 190);
    },

    // Molten smith. Phase 1: hammer slam with an expanding ring of fire bolts, lava vents chasing the target, a charge that leaves him winded.
    // Phase 2: overheated; burning ground trails behind him, the slam lands twice and a fifth vent opens.
    forgelord(e, dt, sp, p, ux, uy, d) {
      const reach = e.r + p.r + 30;
      wake(e, 3, 7, 11);
      if (enterP2(e, '„IZZIK A VAS – ÉS IZZOK VELE ÉN IS!”', 'Kharzul túlhevül', '#ff9a3a', 'fire')) { e.lx = e.x; e.ly = e.y; e.trail = 0; return; }
      if (e.vents > 0) {
        e.ventT -= dt;
        if (e.ventT <= 0) { e.ventT = 0.6; e.vents--; addHazard(p.x, p.y, 58, 0.85, e.dmg * 1.2, 'fire'); }
      }
      if (roaring(e, dt, 'fire')) return;
      if (e.p2) scorch(e);
      if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) {
          if (d < reach + 34) hit(p, e.dmg, e.x, e.y);
          burst('ember', e.x + e.face * 50, e.y - 6, 12, 160, 0.5, 8, 0, 2, 200);
          shake(6); sfx('slam');
          e.state = 'chase'; e.cd = rand(1.2, 1.7);
        }
        return;
      }
      if (e.state === 'slam') {
        e.t -= dt;
        if (e.t > 0) return;
        if (e.sub === 'charge') { e.tele.length = 0; e.state = 'charge'; e.t = 0.55; e.hitDone = false; sfx('dash'); return; }
        const cx = e.tele[0].x, cy = e.tele[0].y;
        slamBlast(e, p, 1.6);
        burst('fire', cx, cy - 8, 18, 300, 0.7, 12, 10, 2.5);
        ring(e, cx, cy, 12, 150, 0.5, 9, 'fire');
        if (e.p2 && e.sub === 'hammer') { telegraph(e, 'hammer2', 0.8); e.tele.push({ x: p.x, y: p.y, r: 105 }); return; }
        e.state = 'chase'; e.cd2 = rand(6, 8); e.cd = Math.max(e.cd, 0.8);
        return;
      }
      if (e.state === 'charge') {
        e.t -= dt;
        move(e, e.dirx, e.diry, 600, dt);
        if (Math.random() < dt * 50) emit('fire', e.x, e.y - 6, 0, -30, 0.5, 12, 10);
        if (!e.hitDone && d < e.r + p.r + 14) e.hitDone = hit(p, e.dmg * 1.5, e.x, e.y) || p.dashT > 0;
        if (e.t <= 0) {
          burst('ember', e.x + e.dirx * 30, e.y - 10, 18, 240, 0.7, 8, 0, 2, 200);
          shake(7); sfx('slam');
          e.state = 'recover'; e.t = 0.9;
        }
        return;
      }
      if (e.state === 'recover') {
        e.t -= dt;
        if (e.t <= 0) { e.state = 'chase'; e.cd3 = rand(8, 10); e.cd = Math.max(e.cd, 0.5); }
        return;
      }
      if (e.state === 'cast') {
        e.t -= dt;
        if (e.t <= 0) { e.vents = e.p2 ? 5 : 4; e.ventT = 0; e.cdm = rand(9, 11.5); sfx('hellcast'); e.state = 'chase'; }
        return;
      }
      face(e, ux);
      e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.cdm -= dt;
      if (e.cd3 <= 0 && d > 200 && d < 600) {
        telegraph(e, 'charge', 0.9);
        e.dirx = ux; e.diry = uy;
        for (let i = 1; i <= 5; i++) e.tele.push({ x: e.x + ux * i * 70, y: e.y + uy * i * 70, r: 56 });
        sfx('boss');
        return;
      }
      if (e.cd2 <= 0 && d < 420) {
        const k = Math.min(d, 150);
        telegraph(e, 'hammer', 1.05);
        e.tele.push({ x: e.x + ux * k, y: e.y + uy * k, r: 122 });
        sfx('boss');
        return;
      }
      if (e.cdm <= 0 && d < 560 && !(e.vents > 0)) { cast(e, 'vents', 0.6); return; }
      if (d < reach && e.cd <= 0) { e.state = 'windup'; e.t = 0.6; return; }
      if (d > reach - 8) move(e, ux, uy, sp, dt);
    },
  };
}

// ---------- drawing (local space: feet at 0,0; after the facing flip +x is the facing direction) ----------

const INK = '#0b0809';
const BONE = '#d9d1b8';
const TOME = ['#5a2430', '#2a3a5a', '#3a4a2a'];
const CHAIN = [4, 3], SOLID = [];

const stride = (e, k = 0.7) => (e.state === 'chase' && e.freezeT <= 0 && (e.mode !== 'idle' || e.walking) ? Math.sin(e.ph * k) : 0);
/** Progress of the running telegraph, 0..1. */
const tk = (e) => 1 - clamp(e.t / (e.teleT || 1), 0, 1);
const lit = (ctx, on) => { ctx.globalCompositeOperation = on ? 'lighter' : 'source-over'; };

/** Inked limb through two or three points. */
function limb(ctx, col, w, x0, y0, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  if (x2 !== undefined) ctx.lineTo(x2, y2);
  ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
}

function drawOrbitBones(ctx, e, time, front) {
  const n = e.bones || 0, pull = e.state === 'slam' && e.sub === 'fling' ? 0.55 + 0.45 * (e.t / e.teleT) : 1;
  for (let i = 0; i < n; i++) {
    const a = (e.orb || 0) + (i / 6) * TAU, s = Math.sin(a);
    if ((s > 0) !== front) continue;
    ctx.save();
    ctx.translate(Math.cos(a) * ORBIT * pull, s * ORBIT * pull - 24); ctx.rotate(a * 2 + time * 3);
    limb(ctx, BONE, 3, -8, 0, 8, 0);
    ctx.restore();
  }
}

function drawBoneguard(ctx, e, time) {
  const p2 = hot(e), sw = stride(e), slam = e.state === 'slam', k = slam ? tk(e) : 0;
  const summon = e.state === 'summon', glow = p2 ? 'poison' : 'jade', br = Math.sin(e.ph * 0.3) * 1.5;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (p2) drawOrbitBones(ctx, e, time, false);
  ctx.save();
  ctx.scale(e.face, 1);
  // tattered shroud hanging behind the legs
  ctx.fillStyle = '#231f29'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-14, -98); ctx.quadraticCurveTo(-34, -60, -30 - sw * 3, -10);
  ctx.lineTo(-22, -20); ctx.lineTo(-17, -6); ctx.lineTo(-10, -22); ctx.lineTo(-4, -10); ctx.lineTo(2, -26); ctx.lineTo(8, -96); ctx.closePath(); ctx.fill(); ctx.stroke();
  // long bone legs, pelvis, spine
  limb(ctx, BONE, 4.5, -6, -54, -9 + sw * 7, -28, -7 + sw * 11, -2);
  limb(ctx, BONE, 4.5, 6, -54, 10 - sw * 7, -28, 7 - sw * 11, -2);
  ctx.fillStyle = BONE; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-11, -58); ctx.lineTo(11, -58); ctx.lineTo(6, -48); ctx.lineTo(-6, -48); ctx.closePath(); ctx.fill(); ctx.stroke();
  limb(ctx, BONE, 4, 0, -58, 1, -74, 0, -96 + br);
  // back arm: hangs, or is raised to call the dead
  if (summon) limb(ctx, BONE, 3.5, -13, -96 + br, -26, -104, -30, -122);
  else limb(ctx, BONE, 3.5, -13, -96 + br, -20, -76, -16, -60 + sw * 3);
  // ribcage
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { const y = -92 + i * 6 + br; ctx.moveTo(-13 + i, y); ctx.quadraticCurveTo(0, y + 5, 13 - i, y); }
  ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.stroke();
  ctx.strokeStyle = BONE; ctx.lineWidth = 2.6; ctx.stroke();
  // great scythe: resting upright, pulled back for the sweep, driven into the floor for the spikes
  let hx = 16, hy = -74, ang = -1.35 + sw * 0.04;
  if (slam && e.sub === 'sweep') { hx = 10; hy = -84; ang = -2.7 - 0.3 * k + Math.sin(time * 30) * 0.03 * k; }
  else if (slam && e.sub === 'spikes') { hx = 20; hy = -66 + k * 8; ang = 1.2; }
  else if (slam) { hx = 14; hy = -94; ang = -1.57; }
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(ang);
  limb(ctx, '#3b2a1c', 3.5, -70, 0, 56, 0);
  ctx.fillStyle = '#b9bcc6'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(50, -3); ctx.lineTo(58, -5); ctx.quadraticCurveTo(66, 24, 40, 52); ctx.quadraticCurveTo(52, 24, 46, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  limb(ctx, BONE, 3.5, 13, -96 + br, (13 + hx) / 2 + 8, (hy - 96) / 2, hx, hy);
  // mantle over the shoulders
  ctx.fillStyle = '#35303c'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-18, -100 + br); ctx.quadraticCurveTo(0, -110 + br, 18, -100 + br);
  ctx.lineTo(22, -84); ctx.lineTo(14, -88); ctx.lineTo(8, -78); ctx.lineTo(0, -86); ctx.lineTo(-8, -78); ctx.lineTo(-14, -88); ctx.lineTo(-22, -84); ctx.closePath(); ctx.fill(); ctx.stroke();
  // hooded skull with an iron crown
  ctx.fillStyle = '#231f29';
  ctx.beginPath(); ctx.ellipse(1, -113 + br, 15, 16, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = BONE; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(5, -113 + br, 10.5, 12, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(0, -105 + br, 11, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(3, -114 + br, 3, 4, 0, 0, TAU); ctx.ellipse(10, -114 + br, 3, 4, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 4; i++) ctx.fillRect(1.5 + i * 2.6, -104 + br, 1, 5);
  ctx.fillStyle = '#4a4650'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-5, -122 + br); ctx.lineTo(-6, -132 + br); ctx.lineTo(-1, -125 + br); ctx.lineTo(4, -134 + br); ctx.lineTo(8, -125 + br); ctx.lineTo(13, -132 + br); ctx.lineTo(14, -122 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
  lit(ctx, true);
  drawGlow(ctx, glow, 3, -114 + br, 6, 1); drawGlow(ctx, glow, 10, -114 + br, 6, 1);
  drawGlow(ctx, glow, 0, -82 + br, 16 + Math.sin(time * 4) * 3, 0.6);
  if (slam) drawGlow(ctx, glow, hx + Math.cos(ang) * 50, hy + Math.sin(ang) * 50, 14 + k * 16, 0.8);
  if (summon) { drawGlow(ctx, glow, -30, -124, 14, 0.9); drawGlow(ctx, glow, 0, -6, 60, 0.35 + Math.sin(time * 20) * 0.12); }
  if (p2) drawGlow(ctx, 'poison', 0, -60, 80, 0.14 + Math.sin(time * 5) * 0.05);
  if (e.state === 'roar') drawGlow(ctx, glow, 0, -60, 110, 0.45);
  lit(ctx, false);
  ctx.restore();
  if (p2) drawOrbitBones(ctx, e, time, true);
}

function drawRiftwarden(ctx, e, time) {
  const p2 = hot(e), casting = e.state === 'cast', n = p2 ? 6 : 3;
  const hover = -8 + Math.sin(time * 2) * 4, edge = p2 ? '#ff7ad8' : '#8a6ae0';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (e.state === 'blink') ctx.globalAlpha *= Math.max(0.12, e.t / 0.45);
  // cores of the orbiting void orbs (world-aligned, so drawn before the facing flip)
  ctx.fillStyle = '#14081f';
  for (let i = 0; i < n; i++) { const a = orbAngle(e, i); ctx.beginPath(); ctx.arc(Math.cos(a) * ORB_R, Math.sin(a) * ORB_R - 22, 6.5, 0, TAU); ctx.fill(); }
  ctx.save();
  ctx.scale(e.face, 1); ctx.translate(0, hover);
  // hanging shards instead of legs
  ctx.fillStyle = '#1c1230'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  for (let i = -1; i <= 1; i++) {
    const w = Math.sin(time * 2.6 + i * 1.7) * 3, x = i * 13, y = -22 + Math.abs(i) * 6 + w;
    ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.lineTo(x + w * 0.5, y + 24 - Math.abs(i) * 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // floating side blades
  for (const s of SIDES) {
    const y = Math.sin(time * 2.2 + s) * 3;
    ctx.beginPath(); ctx.moveTo(s * 36, -80 + y); ctx.lineTo(s * 42, -58 + y); ctx.lineTo(s * 36, -34 + y); ctx.lineTo(s * 31, -58 + y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // crystal body
  const gr = ctx.createLinearGradient(-27, -92, 27, -22);
  gr.addColorStop(0, p2 ? '#5a2a6a' : '#3a2a6e'); gr.addColorStop(1, '#0c0716');
  ctx.fillStyle = gr; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(27, -58); ctx.lineTo(8, -22); ctx.lineTo(-8, -22); ctx.lineTo(-27, -58); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(-13, -58); ctx.lineTo(-8, -22); ctx.moveTo(0, -92); ctx.lineTo(15, -58); ctx.lineTo(8, -22); ctx.stroke();
  // crown of shards
  ctx.fillStyle = '#2c2050'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++) {
    const x = i * 11, y = -96 + Math.abs(i) * 7 + Math.sin(time * 3 + i * 1.3) * 2, hgt = 20 - Math.abs(i) * 4;
    ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + i * 2, y - hgt); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // the eye: narrows while blinking away, widens while casting
  const open = e.state === 'blink' ? 0.3 : casting ? 1.15 : 0.85 + Math.sin(time * 0.9) * 0.1, lid = Math.min(1, open);
  ctx.fillStyle = '#e6def2'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-17, -58); ctx.quadraticCurveTo(1, -58 - 15 * open, 19, -58); ctx.quadraticCurveTo(1, -58 + 15 * open, -17, -58); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = p2 ? '#ff4ad0' : '#9a4cff';
  ctx.beginPath(); ctx.ellipse(4, -58, 7, 7 * lid, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(5, -58, 2, 6 * lid, 0, 0, TAU); ctx.fill();
  if (p2) {
    // a second eye tears open above the first
    ctx.fillStyle = '#e6def2'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-8, -78); ctx.quadraticCurveTo(1, -85, 10, -78); ctx.quadraticCurveTo(1, -71, -8, -78); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff4ad0'; ctx.beginPath(); ctx.arc(2, -78, 3, 0, TAU); ctx.fill();
  }
  lit(ctx, true);
  drawGlow(ctx, p2 ? 'violet' : 'dark', 4, -58, casting ? 22 : 13, 0.9);
  drawGlow(ctx, 'dark', 0, -56, 70, 0.2 + Math.sin(time * 5) * 0.06);
  if (e.state === 'roar') drawGlow(ctx, 'violet', 0, -56, 110, 0.45);
  ctx.restore();
  lit(ctx, true);
  for (let i = 0; i < n; i++) {
    const a = orbAngle(e, i);
    drawGlow(ctx, i < 3 ? 'dark' : 'ember', Math.cos(a) * ORB_R, Math.sin(a) * ORB_R - 22, casting && e.sub === 'volley' ? 20 : 13, 0.9);
  }
  lit(ctx, false);
}

function drawSword(ctx, x, y, ang, len, blade) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  ctx.strokeStyle = '#1a1412'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(3, 0); ctx.moveTo(3, -7); ctx.lineTo(3, 7); ctx.stroke();
  ctx.fillStyle = blade; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(4, -3.5); ctx.lineTo(len - 6, -2.5); ctx.lineTo(len, 0); ctx.lineTo(len - 6, 2.5); ctx.lineTo(4, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

const arm = (ctx, col, sx, sy, hx, hy) => limb(ctx, col, 6, sx, sy, (sx + hx) / 2, (sy + hy) / 2 + 7, hx, hy);

function drawSanctumguard(ctx, e, time) {
  const p2 = hot(e), sw = stride(e), slam = e.state === 'slam', k = slam ? tk(e) : 0;
  const dash = slam && e.sub === 'dash', pillars = slam && e.sub === 'pillars', charge = e.state === 'charge', wind = e.state === 'windup';
  const casting = e.state === 'cast' || e.state === 'volley' || e.state === 'roar';
  const fire = p2 ? 'violet' : 'moon', crack = p2 ? '#d86cff' : '#bfe4ff';
  const plate = p2 ? '#5d5568' : '#6b7684', plateL = p2 ? '#b9a8c8' : '#d3dbe4', blade = p2 ? '#d9c2ee' : '#dfe6ee';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.scale(e.face, 1);
  if (charge) ctx.rotate(0.22);
  else if (dash) { ctx.translate(-4 * k, 0); ctx.rotate(-0.1 * k); }
  // poses of the two sword hands (front, rear) and the two casting hands
  let fx = 30, fy = -70 + sw * 2, fa = -0.9, rx = -28, ry = -66 - sw * 2, ra = -1.9;
  if (wind) { fx = 28; fy = -82; fa = -2.2 + (1 - e.t / 0.5) * 2.7; }
  else if (dash) { fx = 26 - 10 * k; fy = -78; fa = 0; rx = 20 - 8 * k; ry = -62; ra = 0.05; }
  else if (charge) { fx = 38; fy = -74; fa = 0; rx = 30; ry = -62; ra = 0.05; }
  else if (pillars) { fx = 10; fy = -104; fa = -1.45; rx = -6; ry = -104; ra = -1.7; }
  const lift = casting ? 1 : 0;
  // legs
  limb(ctx, plate, 9, -9, -46, -11 + sw * 7, -24, -10 + sw * 9, -3);
  limb(ctx, plate, 9, 9, -46, 11 - sw * 7, -24, 10 - sw * 9, -3);
  // torn cloak of the order
  ctx.fillStyle = p2 ? '#2e1238' : '#1e2836'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-14, -92); ctx.lineTo(-30 - sw * 3, -16); ctx.lineTo(-22, -24); ctx.lineTo(-16, -10); ctx.lineTo(-9, -26); ctx.lineTo(-2, -88); ctx.closePath(); ctx.fill(); ctx.stroke();
  // rear arms
  drawSword(ctx, rx, ry, ra, 46, blade);
  arm(ctx, plate, -17, -88, rx, ry);
  arm(ctx, plate, -15, -72, -22 - lift * 8, -50 - lift * 20);
  // cracked cuirass
  const gr = ctx.createLinearGradient(-22, 0, 22, 0);
  gr.addColorStop(0, plateL); gr.addColorStop(1, plate);
  ctx.fillStyle = gr; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-15, -44); ctx.lineTo(-22, -88); ctx.quadraticCurveTo(0, -98, 22, -88); ctx.lineTo(15, -44); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = p2 ? '#3a1848' : '#27405a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-8, -60); ctx.lineTo(8, -60); ctx.lineTo(10, -30); ctx.lineTo(0, -36); ctx.lineTo(-10, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = crack; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-12, -90); ctx.lineTo(-5, -78); ctx.lineTo(-10, -68); ctx.lineTo(2, -60); ctx.moveTo(14, -84); ctx.lineTo(8, -74); ctx.lineTo(12, -66);
  ctx.moveTo(0, -54); ctx.quadraticCurveTo(-5, -46, 0, -40); ctx.quadraticCurveTo(5, -46, 0, -54); ctx.stroke();
  for (const s of SIDES) {
    ctx.fillStyle = plateL; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(s * 13, -95); ctx.lineTo(s * 30, -91); ctx.lineTo(s * 28, -78); ctx.lineTo(s * 15, -81); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // front casting arm
  arm(ctx, plate, 15, -72, 22 + lift * 12, -50 - lift * 16);
  // great helm with a cross visor and a flame crest
  ctx.fillStyle = plateL; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -92); ctx.lineTo(-9, -108); ctx.quadraticCurveTo(1, -118, 11, -108); ctx.lineTo(11, -92); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = crack; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(1, -115); ctx.quadraticCurveTo(-9, -126 + Math.sin(time * 9) * 2, -17, -112); ctx.lineTo(-7, -110); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.fillRect(3, -107, 2.4, 12); ctx.fillRect(-2, -103, 12, 2.6);
  // front sword arm
  drawSword(ctx, fx, fy, fa, 50, blade);
  arm(ctx, plate, 17, -88, fx, fy);
  lit(ctx, true);
  drawGlow(ctx, fire, 4, -102, 8, 1);
  drawGlow(ctx, fire, 0, -72, 20, 0.45 + Math.sin(time * 6) * 0.1);
  if (wind || dash || charge || pillars) {
    drawGlow(ctx, fire, fx + Math.cos(fa) * 32, fy + Math.sin(fa) * 32, 14 + k * 10, 0.9);
    drawGlow(ctx, fire, rx + Math.cos(ra) * 30, ry + Math.sin(ra) * 30, 12 + k * 8, 0.8);
  }
  if (casting) { drawGlow(ctx, fire, 34, -66, 14, 1); drawGlow(ctx, fire, -30, -70, 12, 0.9); }
  if (p2) { for (const s of SIDES) drawGlow(ctx, 'violet', s * 22, -96 + Math.sin(time * 11 + s) * 3, 13, 0.7); drawGlow(ctx, 'violet', 0, -60, 80, 0.16 + Math.sin(time * 7) * 0.06); }
  if (e.state === 'roar') drawGlow(ctx, 'violet', 0, -60, 110, 0.45);
  lit(ctx, false);
}

function drawAnchor(ctx, x, y, ang) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, 0); ctx.moveTo(8, -8); ctx.lineTo(8, 8);
  ctx.moveTo(18, -16); ctx.quadraticCurveTo(36, -12, 30, 0); ctx.quadraticCurveTo(36, 12, 18, 16);
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = '#59616a'; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(-4, 0, 4.5, 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawCryptlord(ctx, e, time) {
  const p2 = hot(e), sw = stride(e, 0.6), wind = e.state === 'windup', slam = e.state === 'slam', vomit = e.state === 'cast';
  const summon = e.state === 'summon', skin = '#7f9a8a', skinD = '#3c5650', br = Math.sin(e.ph * 0.25) * 2;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.scale(e.face, 1);
  if (p2) { ctx.fillStyle = 'rgba(90,170,210,0.22)'; ctx.beginPath(); ctx.ellipse(0, 0, 46 + Math.sin(time * 3) * 3, 13, 0, 0, TAU); ctx.fill(); }
  // anchor: dragged behind, swung overhead for the blow, planted in front to call the tide
  let ax = -40 - sw * 3, ay = -8, aa = Math.PI - 0.15, hx = -26, hy = -50;
  if (wind) { const q = 1 - e.t / 0.7; ax = -34 + q * 86; ay = -118 + q * q * 104; aa = 2.6 - q * 1.6; hx = -10 + q * 30; hy = -84 + q * 30; }
  else if (slam) { ax = 38; ay = -42; aa = Math.PI / 2; hx = 28; hy = -58; }
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ax, ay); ctx.stroke();
  ctx.strokeStyle = '#8a9098'; ctx.lineWidth = 2; ctx.setLineDash(CHAIN); ctx.stroke(); ctx.setLineDash(SOLID);
  if (!wind) drawAnchor(ctx, ax, ay, aa);
  // stumpy legs and the back arm
  limb(ctx, skinD, 13, -13, -28, -15 + sw * 5, -3);
  limb(ctx, skinD, 13, 13, -28, 15 - sw * 5, -3);
  limb(ctx, skinD, 8, -24, -76, (hx - 24) / 2 - 6, (hy - 76) / 2, hx, hy);
  // bloated body
  const gr = ctx.createRadialGradient(8, -62, 6, 0, -52, 44);
  gr.addColorStop(0, '#9db8a4'); gr.addColorStop(1, skinD);
  ctx.fillStyle = gr; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-20, -86); ctx.quadraticCurveTo(-42 - br, -66, -36 - br, -36); ctx.quadraticCurveTo(-20, -16, 4, -18);
  ctx.quadraticCurveTo(34 + br, -18, 38 + br, -46); ctx.quadraticCurveTo(40, -72, 20, -88); ctx.closePath(); ctx.fill(); ctx.stroke();
  // barnacles, burial rags, seaweed
  ctx.fillStyle = '#c9cfbf';
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(((i * 23) % 44) - 20, -28 - ((i * 17) % 26), 2.5, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#2a2630'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-22, -84); ctx.lineTo(22, -86); ctx.lineTo(30, -70); ctx.lineTo(12, -74); ctx.lineTo(4, -62); ctx.lineTo(-8, -74); ctx.lineTo(-30, -68); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#2f5a3a'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) { const x = i * 16 - 4; ctx.moveTo(x, -76); ctx.quadraticCurveTo(x + Math.sin(time * 2 + i) * 5, -60, x - 2, -44 - Math.abs(i) * 6); }
  ctx.stroke();
  // lantern arm
  const lx = slam || summon ? 44 : 40, ly = slam || summon ? -88 : -54 + br;
  limb(ctx, skin, 8, 24, -76, 36, (ly - 76) / 2 - 4, lx, ly);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.fillStyle = '#1c2420';
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 8); ctx.stroke();
  ctx.beginPath(); ctx.rect(lx - 5, ly + 8, 10, 13); ctx.fill(); ctx.stroke();
  // sunken head under a gravekeeper's hat
  ctx.fillStyle = skin; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(8, -95 + br * 0.5, 13, 12, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(14, -90 + br * 0.5, 5, vomit ? 7 : 2.5, 0, 0, TAU); ctx.ellipse(9, -98 + br * 0.5, 2, 2.4, 0, 0, TAU); ctx.ellipse(16, -98 + br * 0.5, 2, 2.4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#221d26'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-4, -104); ctx.quadraticCurveTo(6, -124, 18, -104); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(7, -104, 20, 5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (wind) drawAnchor(ctx, ax, ay, aa);
  if (p2) {
    // water streaming off the body
    ctx.strokeStyle = 'rgba(140,210,240,0.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { const x = -28 + i * 14, y = -80 + ((time * 60 + i * 37) % 70); ctx.moveTo(x, y); ctx.lineTo(x, y + 6); }
    ctx.stroke();
  }
  lit(ctx, true);
  drawGlow(ctx, 'frost', 9, -98 + br * 0.5, 4.5, 1); drawGlow(ctx, 'frost', 16, -98 + br * 0.5, 4.5, 1);
  drawGlow(ctx, p2 ? 'frost' : 'jade', lx, ly + 14, (slam || summon ? 26 : 15) + Math.sin(time * 5) * 2, 0.9);
  if (vomit) drawGlow(ctx, 'poison', 16, -90, 12 + (1 - e.t / 0.75) * 14, 0.9);
  if (slam) drawGlow(ctx, 'frost', 38, -14, 30 + tk(e) * 20, 0.6);
  if (p2) drawGlow(ctx, 'frost', 0, -50, 80, 0.14 + Math.sin(time * 4) * 0.05);
  if (e.state === 'roar') drawGlow(ctx, 'frost', 0, -50, 110, 0.45);
  lit(ctx, false);
}

function drawTomes(ctx, time, front, fan) {
  for (let i = 0; i < 6; i++) {
    const a = time * 0.9 + (i / 6) * TAU, s = Math.sin(a);
    if ((s > 0) !== front) continue;
    ctx.save();
    ctx.translate(Math.cos(a) * (40 + fan * 14), -62 + s * 11 + Math.sin(time * 3 + i) * 2); ctx.rotate(Math.cos(a) * 0.4);
    ctx.fillStyle = TOME[i % 3]; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.fillRect(-6, -5, 12, 10); ctx.strokeRect(-6, -5, 12, 10);
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-5, 2.5, 10, 1.8);
    ctx.restore();
  }
}

/** Three long fingers fanned around a direction. */
function drawFingers(ctx, x, y, ang) {
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) { ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang + i * 0.45) * 8, y + Math.sin(ang + i * 0.45) * 8); }
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.strokeStyle = '#c4bfd6'; ctx.lineWidth = 1.5; ctx.stroke();
}

function drawArchivist(ctx, e, time) {
  const p2 = hot(e), casting = e.state === 'cast', spiral = e.state === 'spiral', chapter = e.state === 'slam';
  const hover = -6 + Math.sin(time * 1.7) * 4, sway = Math.sin(time * 1.3) * 3, glow = p2 ? 'violet' : 'amber', pale = '#c4bfd6';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (chapter && e.safeN) {
    // golden seals on the ground mark where the forbidden chapter cannot reach (world-aligned)
    for (let i = 0; i < e.safeN; i++) {
      ctx.save();
      ctx.translate(e.safe[i].x - e.x, e.safe[i].y - e.y); ctx.scale(1, 0.55);
      ctx.strokeStyle = 'rgba(255,224,130,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.moveTo(0, -22); ctx.lineTo(0, 22); ctx.stroke();
      lit(ctx, true); drawGlow(ctx, 'gold', 0, 0, 56 + Math.sin(time * 8) * 6, 0.7); lit(ctx, false);
      ctx.restore();
    }
  }
  if (e.state === 'blink') ctx.globalAlpha *= Math.max(0.12, e.t / 0.5);
  ctx.scale(e.face, 1); ctx.translate(0, hover);
  const fan = chapter || spiral ? 1 : 0;
  drawTomes(ctx, time, false, fan);
  // arm poses: hanging far below the robe, pointing, spread wide, or lifting the great book
  let bx1 = -24, by1 = -74, bx2 = -22, by2 = -28 + sway, fx1 = 34, fy1 = -76, fx2 = 30, fy2 = -26 - sway;
  if (chapter) { bx1 = -14; by1 = -118; bx2 = 2; by2 = -134; fx1 = 28; fy1 = -116; fx2 = 14; fy2 = -134; }
  else if (spiral) { bx1 = -24; by1 = -102; bx2 = -44; by2 = -112; fx1 = 36; fy1 = -98; fx2 = 56; fy2 = -110; }
  else if (casting) { fx1 = 34; fy1 = -94; fx2 = 54; fy2 = -82; }
  limb(ctx, pale, 3, -2, -100, bx1, by1, bx2, by2);
  drawFingers(ctx, bx2, by2, Math.atan2(by2 - by1, bx2 - bx1));
  // narrow robe dissolving into wisps
  const gr = ctx.createLinearGradient(0, -106, 0, 6);
  gr.addColorStop(0, p2 ? '#3a2046' : '#3b3a52'); gr.addColorStop(0.7, '#1c1a2a'); gr.addColorStop(1, 'rgba(28,26,42,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.moveTo(-4, -104); ctx.quadraticCurveTo(-18, -66, -13, -10);
  for (let i = 0; i <= 5; i++) ctx.lineTo(-13 + i * 5.4, (i % 2 ? -12 : 4) + Math.sin(time * 4 + i) * 3);
  ctx.quadraticCurveTo(22, -66, 16, -100); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-13, -30); ctx.quadraticCurveTo(-17, -70, -4, -104); ctx.lineTo(16, -100); ctx.quadraticCurveTo(21, -68, 15, -30); ctx.stroke();
  ctx.strokeStyle = p2 ? '#c64cff' : '#d8b45a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(5, -98); ctx.lineTo(3, -40); ctx.stroke();
  // elongated head: skullcap, spectacles, wisps of beard
  ctx.fillStyle = '#cfcadb'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(13, -112, 9, 12, 0.25, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2a2638';
  ctx.beginPath(); ctx.moveTo(3, -115); ctx.quadraticCurveTo(10, -130, 22, -119); ctx.quadraticCurveTo(12, -122, 3, -115); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#a8a3b8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(15, -101); ctx.quadraticCurveTo(17 + Math.sin(time * 2) * 2, -90, 13, -80); ctx.moveTo(19, -102); ctx.quadraticCurveTo(23, -92, 20, -85); ctx.stroke();
  ctx.strokeStyle = '#d8b45a'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(12, -113, 3.2, 0, TAU); ctx.moveTo(22.2, -113); ctx.arc(19, -113, 3.2, 0, TAU); ctx.stroke();
  limb(ctx, pale, 3, 14, -98, fx1, fy1, fx2, fy2);
  drawFingers(ctx, fx2, fy2, Math.atan2(fy2 - fy1, fx2 - fx1));
  if (chapter) {
    // the forbidden tome, held open overhead
    ctx.fillStyle = '#e8dcc0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    for (const s of SIDES) { ctx.beginPath(); ctx.moveTo(8, -136); ctx.lineTo(8 + s * 19, -144); ctx.lineTo(8 + s * 19, -131); ctx.lineTo(8, -125); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  }
  drawTomes(ctx, time, true, fan);
  lit(ctx, true);
  drawGlow(ctx, glow, 12, -113, 5, 1); drawGlow(ctx, glow, 19, -113, 5, 1);
  if (casting || spiral) { drawGlow(ctx, glow, fx2, fy2, 14, 1); drawGlow(ctx, glow, bx2, by2, spiral ? 14 : 6, 0.9); }
  if (chapter) drawGlow(ctx, 'violet', 8, -136, 30 + tk(e) * 30, 0.8);
  drawGlow(ctx, glow, 4, -62, 66, (fan ? 0.3 : 0.14) + Math.sin(time * 5) * 0.05);
  if (e.state === 'roar') drawGlow(ctx, 'violet', 4, -62, 110, 0.45);
  lit(ctx, false);
}

function drawForgelord(ctx, e, time) {
  const p2 = hot(e), sw = stride(e, 0.6), wind = e.state === 'windup', aim = e.state === 'slam' && e.sub === 'charge';
  const slam = e.state === 'slam' && !aim, charge = e.state === 'charge', rec = e.state === 'recover', k = e.state === 'slam' ? tk(e) : 0;
  const lava = p2 ? '#ffd24a' : '#ff7a22', heat = 0.6 + Math.sin(time * (p2 ? 9 : 4)) * 0.3, iron = '#33251f';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.scale(e.face, 1);
  if (charge) ctx.rotate(0.2);
  else if (aim) ctx.rotate(-0.08 * k);
  else if (rec) ctx.translate(0, 3);
  // legs and back arm
  limb(ctx, iron, 13, -13, -34, -15 + sw * 6, -3);
  limb(ctx, iron, 13, 13, -34, 15 - sw * 6, -3);
  limb(ctx, iron, 11, -24, -80, -36, -60, -30, -42 + sw * 3);
  // basalt torso split by lava cracks
  ctx.fillStyle = '#2b1d18'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-22, -32); ctx.lineTo(-30, -86); ctx.lineTo(30, -86); ctx.lineTo(22, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = lava; ctx.lineWidth = p2 ? 2.8 : 1.8;
  ctx.beginPath(); ctx.moveTo(-22, -80); ctx.lineTo(-13, -66); ctx.lineTo(-19, -52); ctx.lineTo(-12, -42); ctx.moveTo(21, -78); ctx.lineTo(13, -64); ctx.lineTo(19, -48); ctx.moveTo(-2, -84); ctx.lineTo(2, -72); ctx.stroke();
  // furnace grate in the belly
  ctx.fillStyle = '#120a08'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.rect(-9, -64, 18, 20); ctx.fill(); ctx.stroke();
  ctx.fillStyle = `rgba(255,${p2 ? 200 : 120},${p2 ? 80 : 30},${heat})`; ctx.fillRect(-7, -62, 14, 16);
  ctx.fillStyle = INK; ctx.fillRect(-3.5, -63, 2, 18); ctx.fillRect(1.5, -63, 2, 18);
  // leather apron
  ctx.fillStyle = '#4a2f1c';
  ctx.beginPath(); ctx.moveTo(-16, -42); ctx.lineTo(16, -42); ctx.lineTo(19, -16); ctx.lineTo(-19, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
  // chimney with drifting smoke
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.8 + i / 3) % 1;
    ctx.fillStyle = `rgba(40,36,34,${(1 - t) * 0.6})`;
    ctx.beginPath(); ctx.arc(-6 - t * 10, -126 - t * 26, 4 + t * 6, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#1c1a18'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.rect(-11, -124, 9, 16); ctx.fill(); ctx.stroke();
  // anvil carapace fused across the shoulders, its horn pointing back
  ctx.fillStyle = '#2a2826'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-52, -98); ctx.lineTo(-22, -110); ctx.lineTo(30, -110); ctx.lineTo(34, -98); ctx.lineTo(18, -92); ctx.lineTo(16, -84); ctx.lineTo(-18, -84); ctx.lineTo(-20, -92); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = p2 ? lava : '#6a6660'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-20, -107); ctx.lineTo(28, -107); ctx.stroke();
  // slag mask sunk between the shoulders
  ctx.fillStyle = '#3a2c26'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(4, -84); ctx.lineTo(5, -100); ctx.quadraticCurveTo(15, -106, 24, -98); ctx.lineTo(24, -84); ctx.quadraticCurveTo(14, -78, 4, -84); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.fillRect(11, -96, 11, 3.4);
  for (let i = 0; i < 3; i++) ctx.fillRect(11 + i * 4, -89, 1.6, 6);
  // great hammer: resting on the floor, raised for the slam, levelled for the charge
  let hx = 32, hy = -52 + sw * 2, ang = 0.95 + sw * 0.1;
  if (wind) { hx = 30; hy = -70; ang = -2.3 + (1 - e.t / 0.6) * 3.1; }
  else if (slam) { hx = 26; hy = -80; ang = -2.2 - 0.3 * k + Math.sin(time * 30) * 0.04; }
  else if (aim || charge) { hx = aim ? 30 : 36; hy = -56; ang = aim ? 0.2 : 0.1; }
  else if (rec) { hx = 30; hy = -46; ang = 1.2; }
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(ang);
  limb(ctx, '#3b2a1c', 4.5, -10, 0, 56, 0);
  ctx.fillStyle = '#4a4642'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.rect(48, -17, 26, 34); ctx.fill(); ctx.stroke();
  ctx.fillStyle = lava; ctx.fillRect(69, -13, 3.5, 26);
  ctx.restore();
  limb(ctx, iron, 11, 26, -80, (26 + hx) / 2 + 6, (hy - 80) / 2, hx, hy);
  lit(ctx, true);
  drawGlow(ctx, 'fire', 14, -94, 6, 1); drawGlow(ctx, 'fire', 20, -94, 6, 1);
  drawGlow(ctx, 'fire', 0, -54, 22 + heat * 8, 0.8);
  drawGlow(ctx, p2 ? 'fire' : 'ember', hx + Math.cos(ang) * 62, hy + Math.sin(ang) * 62, slam || wind ? 22 + k * 16 : p2 ? 18 : 10, 0.85);
  if (e.state === 'cast') drawGlow(ctx, 'fire', 0, -4, 60, 0.4 + Math.sin(time * 20) * 0.12);
  if (p2) drawGlow(ctx, 'fire', 0, -60, 90, 0.2 + Math.sin(time * 8) * 0.07);
  if (e.state === 'roar') drawGlow(ctx, 'fire', 0, -60, 120, 0.45);
  lit(ctx, false);
}

const DRAW3 = { boneguard: drawBoneguard, riftwarden: drawRiftwarden, sanctumguard: drawSanctumguard, cryptlord: drawCryptlord, archivist: drawArchivist, forgelord: drawForgelord };

/** Returns true when the type was drawn here. Each drawer applies the facing flip itself. */
export function drawType3(ctx, e, time) {
  const fn = DRAW3[e.type];
  if (!fn) return false;
  fn(ctx, e, time);
  return true;
}
