// All sound is synthesised with the Web Audio API - no audio files needed.
let ac = null;
let master = null;
let noiseBuf = null;
let fire = null;
let wind = null;
let muted = false;
const last = {};

function loopNoise(type, freq, q) {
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
  g.connect(master);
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
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    fire = loopNoise('bandpass', 850, 0.7);
    wind = loopNoise('lowpass', 240, 0.4);
    wind.g.gain.value = 0.06;
  } catch (e) {
    ac = null;
  }
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = 0, delay = 0) {
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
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
  f.frequency.setValueAtTime(f0, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.03);
}

const MIN_GAP = { petHit: 0.08, hit: 0.05, crit: 0.08, gold: 0.06, hurt: 0.15, enemyDie: 0.05, boom: 0.06 };

export function sfx(name) {
  if (!ac || muted) return;
  const now = ac.currentTime;
  if (last[name] !== undefined && now - last[name] < (MIN_GAP[name] || 0.03)) return;
  last[name] = now;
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
  const target = flameOn && !muted ? 0.14 + Math.random() * 0.16 : 0;
  fire.g.gain.setTargetAtTime(target, ac.currentTime, 0.05);
  if (flameOn && !muted && Math.random() < dt * 16) noise(0.03, 0.1 + Math.random() * 0.1, 'highpass', 2200 + Math.random() * 2500);
}

export function setMuted(m) {
  muted = !!m;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.6, ac.currentTime, 0.02);
}

export function isMuted() {
  return muted;
}
