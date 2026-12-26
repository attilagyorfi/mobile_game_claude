// Graphics quality presets and optional haptic feedback (v6).
// Purely presentational: nothing in here touches gameplay values.
import { G } from './state.js';
import { setParticleLimit } from './particles.js';

export const QUALITY_IDS = ['low', 'medium', 'high'];
export const QUALITY_NAMES = { low: 'Alacsony', medium: 'Közepes', high: 'Magas' };

const PRESETS = {
  // particles: pool size, ambient: multiplier for ambient emitters, light: lightmap scale
  low: { id: 'low', particles: 360, ambient: 0.4, light: 0.25, dynLights: false, flicker: false, decals: false, fog: 0, motes: 10, shadows: false, sway: false, trails: false },
  medium: { id: 'medium', particles: 720, ambient: 1, light: 0.5, dynLights: true, flicker: true, decals: true, fog: 1, motes: 22, shadows: true, sway: true, trails: true },
  high: { id: 'high', particles: 1100, ambient: 1.6, light: 0.5, dynLights: true, flicker: true, decals: true, fog: 2, motes: 38, shadows: true, sway: true, trails: true },
};

let current = PRESETS.medium;
export const Q = () => current;

/** Apply a preset; unknown values fall back to "medium" (also used for old saves). */
export function setQuality(id) {
  current = PRESETS[id] || PRESETS.medium;
  G.settings.graphicsQuality = current.id;
  setParticleLimit(current.particles);
  if (G.hooks.onQuality) G.hooks.onQuality();
}

// ---------- automatic quality (v16) ----------
// While enabled the game watches its own frame rate: two slow three-second windows in a row step the
// preset down; a long smooth stretch steps it back up, but never above where the session started and
// at most once, so a phone that cannot hold a preset does not bounce between two.
const auto = { t: 0, n: 0, slow: 0, fast: 0, ceil: 'medium', climbs: 0, cool: 0 };

/** Feed one rendered frame (seconds since the previous one) while the hero is playing. */
export function watchFrame(dt) {
  if (!G.settings.autoQuality || dt <= 0 || dt > 0.25) return; // long gaps are tab switches, not slow frames
  auto.t += dt; auto.n++;
  if (auto.cool > 0) auto.cool -= dt;
  if (auto.t < 3) return;
  const fps = auto.n / auto.t, i = QUALITY_IDS.indexOf(current.id);
  auto.t = 0; auto.n = 0;
  if (fps < 42) { auto.fast = 0; auto.slow++; } else if (fps > 56) { auto.slow = 0; auto.fast++; } else { auto.slow = 0; auto.fast = 0; }
  if (auto.slow >= 2 && i > 0) {
    auto.slow = 0; auto.cool = 30;
    setQuality(QUALITY_IDS[i - 1]); savePrefs();
    if (G.hooks.onAutoQuality) G.hooks.onAutoQuality(current.id, false);
  } else if (auto.fast >= 8 && auto.cool <= 0 && auto.climbs < 1 && i < QUALITY_IDS.indexOf(auto.ceil)) {
    auto.fast = 0; auto.climbs++;
    setQuality(QUALITY_IDS[i + 1]); savePrefs();
    if (G.hooks.onAutoQuality) G.hooks.onAutoQuality(current.id, true);
  }
}

/** Turn the watcher on or off; picking a preset by hand turns it off. */
export function setAutoQuality(on) {
  G.settings.autoQuality = !!on;
  Object.assign(auto, { t: 0, n: 0, slow: 0, fast: 0, ceil: current.id, climbs: 0, cool: 0 });
}

const PREFS_KEY = 'kiesPuszta.prefs.v1';

/** The optional device settings live in their own key, so they also work before the first save. */
export function loadPrefs() {
  let o = {};
  try { o = JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch (e) { o = {}; }
  G.settings.hapticsEnabled = o.hapticsEnabled !== false;
  G.settings.music = o.music !== false; // v15 generated music
  G.settings.lootMin = o.lootMin === 1 || o.lootMin === 2 ? o.lootMin : 0; // v14 loot filter: 0 all, 1 magic and better, 2 rare and better
  setQuality(QUALITY_IDS.includes(o.graphicsQuality) ? o.graphicsQuality : 'medium');
  // on for new installs; a preset saved before v16 was chosen by hand and is respected
  setAutoQuality(o.autoQuality === undefined ? !QUALITY_IDS.includes(o.graphicsQuality) : !!o.autoQuality);
  if (G.settings.autoQuality) auto.ceil = 'high';
}

export function savePrefs() {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify({ graphicsQuality: G.settings.graphicsQuality, hapticsEnabled: G.settings.hapticsEnabled, lootMin: G.settings.lootMin || 0, music: G.settings.music !== false, autoQuality: !!G.settings.autoQuality })); } catch (e) { /* storage full or blocked */ }
}

// short, discreet vibration patterns (ms)
const PATTERNS = { crit: 12, combo: [18, 30, 18], level: [20, 40, 30], legend: [30, 50, 30, 50, 60], phase: [60, 40, 90], ultimate: [25, 30, 45], hurt: 16 };
let lastBuzz = 0;

export function haptic(kind) {
  if (!G.settings.hapticsEnabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
  const now = performance.now();
  if (kind === 'crit' && now - lastBuzz < 180) return; // crits can come in bursts
  lastBuzz = now;
  try { navigator.vibrate(PATTERNS[kind] || 15); } catch (e) { /* not allowed before a user gesture */ }
}
