// Champions ("bajnokok"): named mini-bosses between an elite and a guardian.
// A champion keeps the AI of its monster type and layers a small kit of
// telegraphed abilities on top of it, so each one fights differently.
import { G, addText } from '../engine/state.js';
import { TAU } from '../engine/utils.js';
import { burst } from '../engine/particles.js';
import { addHazard } from '../elites/elites.js';
import { freeSpot, pointBlocked } from '../world/world.js';
import { sfx } from '../audio/audio.js';
import { CHAMPIONS4 } from '../chapters/peak.js';

export const ABILITIES = {
  quake: 'Földindulás', mortar: 'Záporozó csapás', volley: 'Sortűz', ring: 'Körkörös átok',
  summon: 'Hívás', leap: 'Ugrás', cross: 'Keresztcsapás', frenzy: 'Tombolás',
};

// Hand-placed champions of the open regions: { type, x, y, L, name, tag, kit, elem, minion }
export const CHAMPIONS = {
  waste: [
    { type: 'scout', x: 1840, y: 3420, L: 3, name: 'Hamuszájú, a Gyújtogató', tag: 'mb_ash', kit: ['mortar', 'volley'], elem: 'ember' },
    { type: 'hound', x: 1180, y: 2060, L: 5, name: 'Vérfogú, a Falkavezér', tag: 'mb_fang', kit: ['leap', 'summon', 'frenzy'], elem: 'blood', minion: 'hound' },
    { type: 'wraith', x: 3520, y: 2520, L: 7, name: 'A Kráter Suttogója', tag: 'mb_whisper', kit: ['ring', 'cross', 'summon'], elem: 'dark', minion: 'wraith' },
  ],
  marsh: [
    { type: 'bog', x: 2720, y: 3320, L: 11, name: 'Iszapanya', tag: 'mb_mud', kit: ['quake', 'summon', 'mortar'], elem: 'poison', minion: 'bog' },
    { type: 'knight', x: 1000, y: 1920, L: 13, name: 'Ser Aldemar, a Hitszegő', tag: 'mb_oath', kit: ['leap', 'cross', 'frenzy'], elem: 'dust' },
    { type: 'summoner', x: 4060, y: 2300, L: 14, name: 'A Horgonyok Kántora', tag: 'mb_cantor', kit: ['ring', 'volley', 'summon'], elem: 'dark', minion: 'shade' },
  ],
  capital: [
    { type: 'paladin', x: 2960, y: 4120, L: 18, name: 'A Piactér Hóhéra', tag: 'mb_hangman', kit: ['quake', 'leap', 'frenzy'], elem: 'dust' },
    { type: 'devourer', x: 880, y: 2980, L: 19, name: 'Vespera, a Hamvak Apátnője', tag: 'mb_abbess', kit: ['ring', 'mortar', 'summon'], elem: 'ember', minion: 'voidling' },
    { type: 'ripper', x: 4720, y: 2440, L: 20, name: 'Az Éjszárnyú', tag: 'mb_night', kit: ['leap', 'volley', 'cross', 'frenzy'], elem: 'dark' },
  ],
  peak: CHAMPIONS4,
};

// One champion waits half-way through every cave (placed by the dungeon builder).
export const CAVE_CHAMPIONS = {
  catacomb: { type: 'skeleton', L: 4, name: 'A Sírrabló Kapitány', tag: 'mb_robber', kit: ['quake', 'summon'], elem: 'bone', minion: 'skeleton' },
  rift: { type: 'wraith', L: 8, name: 'A Hasadék Matrónája', tag: 'mb_matron', kit: ['ring', 'mortar'], elem: 'dark' },
  sanctum: { type: 'summoner', L: 12, name: 'Az Eskütörő Novícius', tag: 'mb_novice', kit: ['volley', 'cross', 'summon'], elem: 'frost', minion: 'shade' },
  drowned: { type: 'bog', L: 13, name: 'A Dagályhozó', tag: 'mb_tide', kit: ['mortar', 'quake', 'frenzy'], elem: 'poison' },
  archive: { type: 'paladin', L: 19, name: 'A Cenzor', tag: 'mb_censor', kit: ['cross', 'leap', 'frenzy'], elem: 'gold' },
  voidforge: { type: 'ripper', L: 20, name: 'A Salakfaló', tag: 'mb_slag', kit: ['leap', 'ring', 'mortar'], elem: 'ember' },
  endless: { type: 'ripper', L: 20, name: 'A Mélység Bajnoka', tag: 'mb_endless', kit: ['leap', 'ring'], elem: 'dark' },
};

/** Region id -> every champion whose head is worth a bounty there. */
export const BOUNTIES = {
  waste: [...CHAMPIONS.waste, CAVE_CHAMPIONS.catacomb, CAVE_CHAMPIONS.rift],
  marsh: [...CHAMPIONS.marsh, CAVE_CHAMPIONS.sanctum, CAVE_CHAMPIONS.drowned],
  capital: [...CHAMPIONS.capital, CAVE_CHAMPIONS.archive, CAVE_CHAMPIONS.voidforge],
  peak: [...CHAMPIONS.peak],
};
export const bountyGold = (c) => 120 + c.L * 30;

/** kit: { shoot, spawn } from enemies.js. Returns the per-frame routine of an aggroed champion. */
export function makeChampionAI({ shoot, spawn }) {
  const cast = {
    // shockwave around the champion itself
    quake(e) { addHazard(e.x, e.y, 185, 1.1, e.dmg * 1.5, e.elem); },
    // three delayed blasts walking across the target
    mortar(e, p) {
      const a = Math.random() * TAU;
      addHazard(p.x, p.y, 98, 1.0, e.dmg * 1.2, e.elem);
      addHazard(p.x + Math.cos(a) * 150, p.y + Math.sin(a) * 150, 98, 1.25, e.dmg * 1.2, e.elem);
      addHazard(p.x - Math.cos(a) * 150, p.y - Math.sin(a) * 150, 98, 1.5, e.dmg * 1.2, e.elem);
    },
    volley(e, p, ux, uy) {
      const base = Math.atan2(uy, ux);
      for (let i = -2; i <= 2; i++) shoot(e.x, e.y, base + i * 0.17, 235, e.dmg * 0.6, 9).kind = e.elem;
      sfx('shoot');
    },
    ring(e) {
      const off = Math.random() * TAU;
      for (let i = 0; i < 14; i++) shoot(e.x, e.y, off + (i / 14) * TAU, 160, e.dmg * 0.5, 9).kind = e.elem;
      sfx('shoot');
    },
    summon(e) {
      let kids = 0;
      for (const o of G.enemies) if (o.owner === e && !o.dead) kids++;
      for (let i = kids; i < Math.min(4, kids + 2); i++) {
        const [sx, sy] = freeSpot(e.x, e.y, 120, 14);
        const s = spawn(e.minion, sx, sy, Math.max(1, e.L - 2), { summoned: true });
        s.mode = 'aggro'; s.hx = e.hx; s.hy = e.hy; s.owner = e;
        burst(e.elem, sx, sy - 16, 10, 110, 0.5, 8);
      }
      sfx('wave');
    },
    // marks the target's position, then lands on it
    leap(e, p) {
      e.leap = { x: p.x, y: p.y, t: 0.95 };
      addHazard(p.x, p.y, 128, 0.95, e.dmg * 1.5, e.elem);
    },
    // four arms of blasts running outward from the champion
    cross(e) {
      const a0 = Math.random() < 0.5 ? 0 : Math.PI / 4;
      for (let k = 0; k < 4; k++) {
        const a = a0 + k * (Math.PI / 2);
        for (let i = 1; i <= 3; i++) addHazard(e.x + Math.cos(a) * i * 104, e.y + Math.sin(a) * i * 104, 62, 0.75 + i * 0.16, e.dmg * 1.2, e.elem);
      }
    },
  };

  return function updateChampion(e, dt, p, ux, uy, d) {
    if (e.leap) {
      e.leap.t -= dt;
      if (e.leap.t <= 0) {
        if (!pointBlocked(e.leap.x, e.leap.y, e.r)) {
          burst(e.elem, e.x, e.y - e.h * 0.4, 14, 180, 0.4, 9);
          e.x = e.leap.x; e.y = e.leap.y;
        }
        e.leap = null;
      }
    }
    if (!e.frenzied && e.kit.includes('frenzy') && e.hp < e.maxHp * 0.4) {
      e.frenzied = true; e.haste = 1.3; e.speed *= 1.2;
      addText(e.x, e.y - e.h - 26, `${ABILITIES.frenzy}!`, '#ff6a4a', 15, true);
      burst('ember', e.x, e.y - e.h * 0.5, 24, 240, 0.6, 9);
      sfx('boss');
    }
    e.kcd -= dt;
    if (e.kcd > 0 || d > 540 || e.leap) return;
    // next ability of the rotation (the passive frenzy is skipped)
    let id = e.kit[e.ki++ % e.kit.length];
    if (id === 'frenzy') id = e.kit[e.ki++ % e.kit.length];
    cast[id](e, p, ux, uy);
    addText(e.x, e.y - e.h - 26, ABILITIES[id], '#ffb070', 13);
    e.kcd = (id === 'summon' ? 7 : 5) * (e.frenzied ? 0.75 : 1);
  };
}
