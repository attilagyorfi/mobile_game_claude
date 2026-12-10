// Central mutable game state. Every module reads/writes this single object,
// which keeps the module graph free of tangled cross-imports.
export const G = {
  mode: 'title', // title | play | menu | map | dying | dead
  time: 0,
  view: { w: 800, h: 400, zoom: 1, dpr: 1, ui: 1 },
  cam: { x: 0, y: 0, shake: 0, sx: 0, sy: 0 },
  player: null,
  // these three always point at the arrays of the current area
  enemies: [],
  projectiles: [],
  drops: [],
  texts: [],
  boss: null, // boss currently fighting the hero (drives the boss bar)
  banner: null,
  toast: null,
  run: { kills: 0, bossKills: 0, deaths: 0, elites: 0 },
  settings: { muted: false, debug: false, trackerHidden: false, sfx: true, ambient: true },
  flash: 0,
  // --- v2: chapter progress ---
  quests: {}, // id -> { s: 'active' | 'done', c: { counters } }
  flags: {}, // story flags: seal, hammer, catGuard, riftGuard, malakor, introSeen ...
  chestsOpened: {},
  riftsClosed: {},
  fog: {}, // area id -> Uint8Array of revealed cells
  pet: { active: null, owned: {}, auto: true },
  petEnt: null,
  compEnt: null, // the guild companion (pet.comp holds its upgrades)
  interact: null, // { label, run } - the contextual action currently in reach
  fade: null, // { t, dur, mid, done } area transition
  zone: '',
  pendingStory: null,
  hitStop: 0, // seconds of frozen gameplay after an elemental combo
  hooks: {}, // travel(to, x, y) and openMenu(id, arg), set by the game loop
};

/** Floating combat text in world space. */
export function addText(x, y, text, color = '#fff', size = 15, big = false) {
  if (G.texts.length > 80) G.texts.shift();
  G.texts.push({
    x: x + (Math.random() - 0.5) * 14,
    y,
    vy: big ? -70 : -52,
    text: String(text),
    color,
    size: big ? size * 1.5 : size,
    t: 0,
    life: big ? 1.0 : 0.8,
    big,
  });
}

export function shake(amount) {
  G.cam.shake = Math.min(14, Math.max(G.cam.shake, amount));
}

export function banner(text, sub = '', time = 2.8, color = '#e3c27a') {
  G.banner = { text, sub, t: 0, life: time, color };
}

export function toast(text, time = 1.8) {
  if (G.toast && G.toast.text === text && G.toast.t < 0.6) return;
  G.toast = { text, t: 0, life: time };
}
