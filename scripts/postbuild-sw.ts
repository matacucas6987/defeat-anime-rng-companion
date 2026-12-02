import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(DIST, 'assets');
const SW_PATH = path.join(DIST, 'sw.js');

if (!fs.existsSync(SW_PATH)) {
  console.error('dist/sw.js no existe. Ejecuta vite build primero.');
  process.exit(1);
}

const assetFiles: string[] = [];
if (fs.existsSync(ASSETS_DIR)) {
  for (const name of fs.readdirSync(ASSETS_DIR)) {
    const full = path.join(ASSETS_DIR, name);
    if (fs.statSync(full).isFile()) {
      assetFiles.push(`./assets/${name}`);
    }
  }
}

const hash = crypto
  .createHash('sha1')
  .update(assetFiles.sort().join('|'))
  .digest('hex')
  .slice(0, 8);

let sw = fs.readFileSync(SW_PATH, 'utf8');
sw = sw.replace(/const CACHE_NAME = '[^']+';/, `const CACHE_NAME = 'dar-companion-${hash}';`);
sw = sw.replace(
  /const EXTRA_ASSETS = \/\*__PRECACHE_ASSETS__\*\/ \[\];/,
  `const EXTRA_ASSETS = ${JSON.stringify(assetFiles)};`,
);
fs.writeFileSync(SW_PATH, sw, 'utf8');

// Ensure GitHub Pages serves everything cleanly without Jekyll interference
fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');

console.log(`SW precache actualizado (cache dar-companion-${hash}, ${assetFiles.length} assets).`);
