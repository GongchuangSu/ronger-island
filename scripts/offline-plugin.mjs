import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export function offlinePlugin() {
  return {
    name: 'island-offline',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const shell = new Set(['index.html', 'favicon.svg', 'manifest.webmanifest',
        'images/island-map-800.webp', 'images/island-map-full.webp',
        'images/family-duo.webp', 'images/mascot-bunny.webp']);
      function addChunk(file) {
        if (shell.has(file)) return;
        shell.add(file);
        for (const imported of bundle[file]?.imports ?? []) addChunk(imported);
      }
      for (const asset of Object.values(bundle)) {
        if (asset.isEntry || asset.fileName.endsWith('.css') || ['ParentCenter','PracticePage','BrickGuide','audioManifest'].includes(asset.name)) addChunk(asset.fileName);
      }
      // Keep original artwork available without caching redundant sources on every device.
      const originals = new Set(['images/island-hero.jpg','images/island-map-full.jpg',
        'images/family-duo.jpg','images/mascot-bunny.jpg']);
      const files = [...Object.keys(bundle), ...readdirSync('public', { recursive: true, withFileTypes: true })
        .filter(f => f.isFile()).map(f => join(f.parentPath, f.name).replaceAll('\\','/').split('public/').pop())];
      const worker = readFileSync(new URL('./offline-worker.js', import.meta.url), 'utf8');
      const hash = createHash('sha256').update(worker);
      let bytes = 0;
      const extra = [];
      const sizes = [];
      for (const file of files.sort()) {
        if (originals.has(file)) continue;
        const body = readFileSync(join(dir, file));
        hash.update(file).update(body);
        if (!shell.has(file)) {
          extra.push(file);
          sizes.push(body.length);
          bytes += body.length;
        }
      }
      const manifest = { shell: [...shell], extra, sizes, bytes, version: hash.digest('hex').slice(0, 16) };
      writeFileSync(join(dir, 'sw.js'), 'const manifest = ' + JSON.stringify(manifest) + ';\n' + worker);
    },
  };
}
