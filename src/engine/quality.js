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

const PREFS_KEY = 'kiesPuszta.prefs.v1';

/** The optional device settings live in their own key, so they also work before the first save. */
export function loadPrefs() {
  let o = {};
  try { o = JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch (e) { o = {}; }
  G.settings.hapticsEnabled = o.hapticsEnabled !== false;
  G.settings.lootMin = o.lootMin === 1 || o.lootMin === 2 ? o.lootMin : 0; // v14 loot filter: 0 all, 1 magic and better, 2 rare and better
  setQuality(QUALITY_IDS.includes(o.graphicsQuality) ? o.graphicsQuality : 'medium');
}

export function savePrefs() {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify({ graphicsQuality: G.settings.graphicsQuality, hapticsEnabled: G.settings.hapticsEnabled, lootMin: G.settings.lootMin || 0 })); } catch (e) { /* storage full or blocked */ }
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
