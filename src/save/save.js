// localStorage persistence. Storage can be unavailable (private mode,
// sandboxed frames), so every access is guarded.
// Format v2 adds chapter progress; v1 saves (hero only) are still accepted
// and every missing field falls back to a safe default.
import { G } from '../engine/state.js';
import { fogToSave } from '../minimap/minimap.js';

const KEY = 'kiesPuszta.save.v1'; // key kept from v1 so old saves are found

export function hasSave() {
  try {
    return !!localStorage.getItem(KEY);
  } catch (e) {
    return false;
  }
}

export function saveGame() {
  const p = G.player;
  if (!p || G.mode === 'title') return false;
  const data = {
    v: 2,
    savedAt: Date.now(),
    player: {
      level: p.level, xp: p.xp, base: p.base,
      statPoints: p.statPoints, skillPoints: p.skillPoints,
      skills: p.skills, talents: p.talents, equip: p.equip, bag: p.bag,
      gold: p.gold, potions: p.potions, manaPotions: p.manaPotions, scrolls: p.scrolls,
      mats: p.mats, runes: p.runes,
    },
    run: G.run,
    muted: !G.settings.sfx && !G.settings.ambient,
    settings: { debug: G.settings.debug, trackerHidden: G.settings.trackerHidden, sfx: G.settings.sfx, ambient: G.settings.ambient },
    quests: G.quests,
    flags: G.flags,
    chestsOpened: G.chestsOpened,
    riftsClosed: G.riftsClosed,
    pet: { active: G.pet.active, owned: G.pet.owned, auto: G.pet.auto, comp: G.pet.comp },
    fog: fogToSave(),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    return false;
  }
}

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** Returns a normalised save (all v2 fields present) or null. */
export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || (data.v !== 1 && data.v !== 2) || !data.player) return null;
    const old = data.v === 1;
    const pet = obj(data.pet);
    const owned = {};
    for (const id of ['wolf', 'owl', 'golem']) {
      const d = obj(pet.owned)[id];
      if (!d) continue;
      const up = obj(d.up);
      owned[id] = { lvl: d.lvl || 1, xp: d.xp || 0, pts: d.pts || 0, sp: d.sp || 0, up: { atk: up.atk || 0, hp: up.hp || 0, spd: up.spd || 0 }, aura: d.aura || 0, act: d.act || 0 };
    }
    // v7: the guild companion (older saves have none: it joins with fresh upgrade points)
    const cu = obj(obj(pet.comp).up);
    const cap = (v) => Math.max(0, Math.min(10, Math.floor(v) || 0));
    const comp = { up: { atk: cap(cu.atk), hp: cap(cu.hp), spd: cap(cu.spd) }, auto: obj(pet.comp).auto !== false };
    const quests = {};
    for (const id in obj(data.quests)) {
      const q = data.quests[id];
      if (q && (q.s === 'active' || q.s === 'done')) quests[id] = { s: q.s, c: obj(q.c), n: !!q.n };
    }
    const flags = { ...obj(data.flags) };
    if (old) flags.introSeen = true; // a hero from v1 already knows the wastes
    return {
      v: 2,
      player: data.player,
      run: { kills: 0, bossKills: 0, deaths: 0, elites: 0, minis: 0, ...obj(data.run) },
      muted: !!data.muted,
      // v3 splits the old single mute switch into effects + ambience
      settings: {
        debug: !!obj(data.settings).debug, trackerHidden: !!obj(data.settings).trackerHidden,
        sfx: obj(data.settings).sfx === undefined ? !data.muted : !!obj(data.settings).sfx,
        ambient: obj(data.settings).ambient === undefined ? !data.muted : !!obj(data.settings).ambient,
      },
      quests, flags,
      chestsOpened: { ...obj(data.chestsOpened) },
      riftsClosed: { ...obj(data.riftsClosed) },
      pet: { active: owned[pet.active] ? pet.active : null, owned, auto: pet.auto !== false, comp },
      fog: obj(data.fog),
      migrated: old,
    };
  } catch (e) {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) { /* ignore */ }
}
