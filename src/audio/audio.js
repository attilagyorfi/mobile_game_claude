// All sound is synthesised with the Web Audio API - no audio files needed.
let ac = null;
let master = null;
let noiseBuf = null;
let fire = null;
let wind = null;
let muted = false; // sound effects off
let sfxBus = null, ambBus = null, caveBus = null, musBus = null, musEcho = null;
let musicOn = true, mood = 'none', beatT = 0, step = 0, noteI = 4;
let ambientOn = true;
let ambience = 'none'; // 'surface' | 'cave' | 'none'
let drone = null, caveDrone = null;
let gustT = 0, dripT = 2;
const last = {};

function loopNoise(type, freq, q, dest) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.value = 0;
  src.connect(f);
  f.connect(g);
  g.connect(dest || sfxBus);
  src.start();
  return { src, f, g };
}

/** Must be called from a user gesture (click / tap). */
export function initAudio() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.6;
    master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = muted ? 0 : 1; sfxBus.connect(master);
    ambBus = ac.createGain(); ambBus.gain.value = ambientOn ? 1 : 0; ambBus.connect(master);
    // cave ambience runs through a feedback delay for a hollow, echoing space
    caveBus = ac.createGain(); caveBus.connect(ambBus);
    const delay = ac.createDelay(1); delay.delayTime.value = 0.31;
    const fb = ac.createGain(); fb.gain.value = 0.45;
    caveBus.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(ambBus);
    // music: its own bus with a long, soft echo
    musBus = ac.createGain(); musBus.gain.value = musicOn ? 0.55 : 0; musBus.connect(master);
    musEcho = ac.createGain(); musEcho.gain.value = 0.5;
    const md = ac.createDelay(1.5); md.delayTime.value = 0.47;
    const mfb = ac.createGain(); mfb.gain.value = 0.38;
    const mlp = ac.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 1500;
    musEcho.connect(md); md.connect(mlp); mlp.connect(mfb); mfb.connect(md); mlp.connect(musBus);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    fire = loopNoise('bandpass', 850, 0.7);
    wind = loopNoise('bandpass', 320, 0.6, ambBus);
    drone = makeDrone([55, 55.6, 82.4], 190, ambBus);
    caveDrone = makeDrone([41.2, 41.5, 61.7], 130, caveBus);
    applyAmbience();
  } catch (e) {
    ac = null;
  }
}

/** A soft chord of detuned saws behind a low-pass: the gothic drone. */
function makeDrone(freqs, cutoff, dest) {
  const g = ac.createGain(); g.gain.value = 0;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
  f.connect(g); g.connect(dest);
  for (const fr of freqs) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); }
  return { g, f };
}

function applyAmbience() {
  if (!ac) return;
  const t = ac.currentTime;
  // marsh: muffled wind over the low drone; city: both drones under a hollow wind
  const A = { surface: [0.05, 0, 0.1, 320], cave: [0, 0.07, 0.025, 140], marsh: [0.03, 0.035, 0.05, 180], city: [0.045, 0.05, 0.07, 240], rift: [0, 0.08, 0.05, 420], peak: [0.03, 0.02, 0.13, 520] }[ambience] || [0, 0, 0, 320];
  drone.g.gain.setTargetAtTime(A[0], t, 0.8);
  caveDrone.g.gain.setTargetAtTime(A[1], t, 0.8);
  wind.g.gain.setTargetAtTime(A[2], t, 0.8);
  wind.f.frequency.setTargetAtTime(A[3], t, 0.8);
}

/** Switch the background atmosphere: 'surface', 'cave' or 'none'. */
export function setAmbience(kind) {
  if (ambience === kind) return;
  ambience = kind;
  applyAmbience();
}

export function setAmbientOn(on) {
  ambientOn = !!on;
  if (ambBus) ambBus.gain.setTargetAtTime(ambientOn ? 1 : 0, ac.currentTime, 0.05);
}

// The hero's spells sound in the pitch of the chosen guild (deep stone, bright moon...).
const SPELL_SFX = { lightning: 1, frost: 1, hellcast: 1, boom: 1, rift: 1, combo: 1 };
let spellPitch = 1, pm = 1;
export function setSpellPitch(v) { spellPitch = v; }

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = 0, delay = 0) {
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq * pm, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo * pm), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(sfxBus);
  o.start(t);
  o.stop(t + dur + 0.03);
}

function noise(dur, vol, type = 'lowpass', f0 = 1000, f1 = 0, delay = 0) {
  const t = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loopStart = Math.random();
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0 * pm, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1 * pm), t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.03);
}

const MIN_GAP = { petHit: 0.08, hit: 0.05, crit: 0.08, gold: 0.06, hurt: 0.15, enemyDie: 0.05, boom: 0.06 };

export function sfx(name) {
  if (!ac || muted) return;
  const now = ac.currentTime;
  if (last[name] !== undefined && now - last[name] < (MIN_GAP[name] || 0.03)) return;
  last[name] = now;
  pm = SPELL_SFX[name] ? spellPitch : 1;
  switch (name) {
    case 'hit': noise(0.07, 0.22, 'bandpass', 1400, 500); break;
    case 'crit': noise(0.12, 0.3, 'bandpass', 2400, 600); tone(880, 0.12, 'triangle', 0.12, 440); break;
    case 'enemyDie': noise(0.22, 0.22, 'lowpass', 900, 120); tone(160, 0.2, 'sawtooth', 0.07, 60); break;
    case 'hurt': tone(150, 0.2, 'sawtooth', 0.2, 70); noise(0.1, 0.2, 'lowpass', 600); break;
    case 'lightning': noise(0.3, 0.4, 'highpass', 3000, 700); tone(1400, 0.16, 'sawtooth', 0.1, 120); break;
    case 'frost': tone(1800, 0.5, 'sine', 0.12, 300); tone(2400, 0.4, 'triangle', 0.06, 500, 0.03); noise(0.5, 0.2, 'highpass', 5000, 1500); break;
    case 'hellcast': tone(70, 0.9, 'sawtooth', 0.2, 180); noise(0.8, 0.16, 'lowpass', 300, 1200); break;
    case 'boom': noise(0.5, 0.55, 'lowpass', 700, 60); tone(90, 0.4, 'sine', 0.4, 35); break;
    case 'dash': noise(0.18, 0.22, 'bandpass', 700, 2600); break;
    case 'potion': tone(420, 0.1, 'sine', 0.16, 620); tone(620, 0.14, 'sine', 0.14, 840, 0.09); break;
    case 'orb': tone(660, 0.12, 'sine', 0.12, 990); break;
    case 'gold': tone(1650, 0.07, 'square', 0.05); tone(2200, 0.1, 'square', 0.04, 0, 0.05); break;
    case 'item': tone(520, 0.1, 'triangle', 0.16); tone(780, 0.1, 'triangle', 0.16, 0, 0.08); tone(1040, 0.2, 'triangle', 0.16, 0, 0.16); break;
    case 'level':
      [392, 494, 587, 784, 988].forEach((f, i) => tone(f, 0.35, 'triangle', 0.18, 0, i * 0.09));
      tone(196, 0.9, 'sine', 0.2);
      break;
    case 'chest': noise(0.25, 0.25, 'bandpass', 500, 1400); tone(180, 0.2, 'square', 0.06, 90); [1320, 1760, 2090].forEach((f, i) => tone(f, 0.12, 'square', 0.05, 0, 0.18 + i * 0.06)); break;
    case 'quest': [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, 0, i * 0.11)); break;
    case 'rift': tone(900, 0.8, 'sawtooth', 0.12, 60); noise(0.8, 0.3, 'bandpass', 2400, 200); break;
    case 'portal': tone(220, 0.7, 'sine', 0.2, 660); noise(0.6, 0.12, 'highpass', 1500, 5000); break;
    case 'petHit': noise(0.05, 0.12, 'bandpass', 900, 400); break;
    case 'combo': tone(180, 0.35, 'sawtooth', 0.16, 720); tone(1320, 0.2, 'triangle', 0.14, 660, 0.03); noise(0.3, 0.3, 'bandpass', 1800, 300); break;
    case 'legend': [784, 988, 1175, 1568, 1976].forEach((f, i) => { tone(f, 0.7, 'sine', 0.15, 0, i * 0.08); tone(f * 2, 0.5, 'triangle', 0.05, 0, i * 0.08); }); break;
    case 'forge': noise(0.08, 0.35, 'bandpass', 2600, 900); tone(1900, 0.3, 'triangle', 0.12, 1500); tone(950, 0.25, 'square', 0.04, 0, 0.02); break;
    case 'rune': tone(660, 0.25, 'sine', 0.14, 990); tone(1320, 0.3, 'triangle', 0.08, 0, 0.1); break;
    case 'click': tone(700, 0.04, 'square', 0.05); break;
    case 'deny': tone(180, 0.1, 'square', 0.07, 120); break;
    case 'wave': tone(110, 0.7, 'sawtooth', 0.1, 82); tone(165, 0.7, 'sawtooth', 0.07, 123); break;
    case 'boss': tone(55, 1.4, 'sawtooth', 0.28, 40); noise(1.2, 0.25, 'lowpass', 200, 900); break;
    case 'slam': noise(0.6, 0.6, 'lowpass', 500, 50); tone(60, 0.5, 'sine', 0.45, 30); break;
    case 'shoot': tone(320, 0.22, 'sine', 0.1, 110); break;
    case 'death': tone(220, 1.2, 'sawtooth', 0.2, 40); tone(110, 1.5, 'sine', 0.25, 30); break;
    default: break;
  }
}

/** Called every frame: drives the crackling fire loop of the Flame spell. */
export function updateAudio(dt, flameOn) {
  if (!ac) return;
  updateMusic(dt);
  if (ambientOn && (ambience === 'surface' || ambience === 'peak')) {
    // slow random gusts sweep the wind filter
    gustT -= dt;
    if (gustT <= 0) {
      gustT = 2.5 + Math.random() * 4;
      const t = ac.currentTime;
      wind.f.frequency.setTargetAtTime((ambience === 'peak' ? 420 : 220) + Math.random() * 520, t, 1.2);
      wind.g.gain.setTargetAtTime(0.06 + Math.random() * 0.1, t, 1.2);
    }
  } else if (ambientOn && (ambience === 'marsh' || ambience === 'city' || ambience === 'rift')) {
    gustT -= dt;
    if (gustT <= 0) {
      gustT = 3 + Math.random() * 4;
      const t = ac.currentTime, base = ambience === 'marsh' ? 140 : 200;
      wind.f.frequency.setTargetAtTime(base + Math.random() * 260, t, 1.5);
      wind.g.gain.setTargetAtTime(0.035 + Math.random() * 0.05, t, 1.5);
    }
    dripT -= dt;
    if (dripT <= 0) {
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      if (ambience === 'marsh') {
        // swamp bubbles: short rising blips
        dripT = 1.2 + Math.random() * 3.5;
        const f = 140 + Math.random() * 160;
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.1);
        g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        o.connect(g); g.connect(ambBus); o.start(t); o.stop(t + 0.16);
      } else {
        // a distant, cracked bell / void hum through the echo line
        dripT = 6 + Math.random() * 9;
        const f = ambience === 'city' ? 196 + Math.random() * 30 : 90 + Math.random() * 40;
        o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
        o.connect(g); g.connect(caveBus); o.start(t); o.stop(t + 2.5);
      }
    }
  } else if (ambientOn && ambience === 'cave') {
    // distant drips echoing through the delay line
    dripT -= dt;
    if (dripT <= 0) {
      dripT = 1.5 + Math.random() * 5;
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      const f = 900 + Math.random() * 900;
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.09);
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g); g.connect(caveBus); o.start(t); o.stop(t + 0.15);
    }
  }
  const target = flameOn && !muted ? 0.14 + Math.random() * 0.16 : 0;
  fire.g.gain.setTargetAtTime(target, ac.currentTime, 0.05);
  if (flameOn && !muted && Math.random() < dt * 16) noise(0.03, 0.1 + Math.random() * 0.1, 'highpass', 2200 + Math.random() * 2500);
}

// ---------- generated music (v15) ----------
// Each region has a mode, a root and a tempo; a slow random walk on the scale is plucked over a
// held bass note, so the tune never loops. Guardians and champions switch to a driving pulse.
const MOODS = {
  camp: { root: 130.8, scale: [0, 2, 4, 7, 9], bpm: 58, dens: 0.5, wave: 'triangle' },
  surface: { root: 110, scale: [0, 2, 3, 7, 8, 10], bpm: 52, dens: 0.42, wave: 'triangle' },
  marsh: { root: 98, scale: [0, 1, 3, 5, 7, 8], bpm: 44, dens: 0.36, wave: 'sine' },
  city: { root: 92.5, scale: [0, 1, 4, 5, 7, 8], bpm: 50, dens: 0.4, wave: 'triangle' },
  peak: { root: 123.5, scale: [0, 2, 3, 7, 9, 10], bpm: 46, dens: 0.34, wave: 'sine' },
  cave: { root: 82.4, scale: [0, 3, 5, 6, 7, 10], bpm: 40, dens: 0.3, wave: 'sine' },
  rift: { root: 73.4, scale: [0, 1, 3, 6, 7, 9], bpm: 62, dens: 0.45, wave: 'triangle' },
  boss: { root: 82.4, scale: [0, 1, 3, 5, 6, 8], bpm: 104, dens: 0.62, wave: 'sawtooth', drive: true },
};

function mnote(freq, dur, vol, type, echo = 0.6) {
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(musBus);
  if (echo) { const e = ac.createGain(); e.gain.value = echo; g.connect(e); e.connect(musEcho); }
  o.start(t); o.stop(t + dur + 0.05);
}

/** Region of the music: one of the MOODS keys, or 'none'. */
export function setMusic(kind) { if (mood !== kind) { mood = kind; beatT = 0.6; step = 0; } }

export function setMusicOn(on) {
  musicOn = !!on;
  if (musBus) musBus.gain.setTargetAtTime(musicOn ? 0.55 : 0, ac.currentTime, 0.2);
}

function updateMusic(dt) {
  const M = MOODS[mood];
  if (!M || !musicOn) return;
  beatT -= dt;
  if (beatT > 0) return;
  beatT += 30 / M.bpm; // eighth notes
  const s = step++ % 16, deg = (i) => M.root * Math.pow(2, (M.scale[i % M.scale.length] + 12 * Math.floor(i / M.scale.length)) / 12);
  if (s === 0 || s === 8) {
    // bass: root, then the fourth or fifth of the mode
    const f = s === 0 ? M.root / 2 : deg(Math.random() < 0.5 ? 3 : 2) / 2;
    mnote(f, M.drive ? 1.1 : 3.2, M.drive ? 0.11 : 0.085, 'sine', 0);
    if (!M.drive) mnote(f * 1.5, 3, 0.03, 'triangle', 0.3);
  }
  if (M.drive && (s % 4 === 0 || s % 8 === 6)) {
    // war drum
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.25);
  }
  if (Math.random() < M.dens * (s % 2 ? 0.6 : 1)) {
    // melody: a small step most of the time, now and then a leap; stays inside two octaves
    noteI += Math.random() < 0.8 ? (Math.random() < 0.5 ? -1 : 1) : (Math.random() < 0.5 ? -3 : 3);
    const top = M.scale.length * 2;
    if (noteI < 2) noteI = 3; else if (noteI > top) noteI = top - 2;
    mnote(deg(noteI), M.drive ? 0.5 : 1.5, M.drive ? 0.035 : 0.05, M.wave);
  }
}

/** Distant thunder for the rain of the marsh. */
export function thunder() {
  if (!ac || muted) return;
  noise(1.8, 0.3, 'lowpass', 260, 50, 0.12);
  noise(0.9, 0.16, 'lowpass', 140, 40, 0.7);
}

export function setMuted(m) {
  muted = !!m;
  if (sfxBus) sfxBus.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.02);
}

export function isMuted() {
  return muted;
}
