// Entry point: boots the game and (in production builds) the offline service worker.
import { initGame } from './engine/game.js';

initGame();

document.getElementById('rotate-ok').addEventListener('click', () => {
  document.getElementById('rotate').classList.add('dismissed');
});

// The service worker only exists in the Vite production build (see vite.config.js).
const isProd = typeof import.meta.env !== 'undefined' && import.meta.env && import.meta.env.PROD;
if (isProd && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support unavailable (e.g. plain http) */ });
  });
}
