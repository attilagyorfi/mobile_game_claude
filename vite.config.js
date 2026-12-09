import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/** After the build, write the list of emitted files into dist/sw.js so the
 *  service worker can precache the whole game for 100% offline play. */
function pwaPrecache() {
  let outDir = 'dist';
  return {
    name: 'pwa-precache',
    apply: 'build',
    configResolved(config) { outDir = config.build.outDir; },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;
      const files = [];
      const walk = (dir, rel) => {
        for (const name of fs.readdirSync(dir)) {
          const full = path.join(dir, name), r = rel ? `${rel}/${name}` : name;
          if (fs.statSync(full).isDirectory()) walk(full, r);
          else if (r !== 'sw.js') files.push(`./${r}`);
        }
      };
      walk(outDir, '');
      const src = fs.readFileSync(swPath, 'utf8')
        .replace('/*__PRECACHE__*/[]', JSON.stringify(['./', ...files]))
        .replace('__BUILD_ID__', Date.now().toString(36));
      fs.writeFileSync(swPath, src);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [pwaPrecache()],
  build: { target: 'es2019' },
  server: { host: true },
  preview: { host: true },
});
