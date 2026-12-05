import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const builtAt = new Date().toISOString();
const stamp = builtAt.replace(/[-:TZ.]/g, '').slice(0, 12);
const appVersion = `2.3.0-${stamp}`;

const VERSION_PAYLOAD = {
  version: appVersion,
  builtAt,
  highlightsEs: [
    'Mi Inventario 3D + Armador Automático de Equipo por objetivo y elemento',
    'Planificador de Estrellas 3D (0★–5★ RB) y Calculadora de Trophy Shop',
    'Simulador 3D de Gacha, Climas (Weather) y Trait Shards con Auto-Roll',
    'Música Anime Lo-Fi/Synthwave 100% offline y detector seguro de actualizaciones',
  ],
  highlightsEn: [
    'My 3D Inventory + Smart Auto-Team Builder by goal & element',
    '3D Star Planner (0★–5★ RB) & Infinite Tower Trophy Shop Calculator',
    '3D Gacha, Weather & Trait Shards Simulator with Auto-Roll',
    '100% offline Anime Lo-Fi/Synthwave BGM & safe PWA offline updater',
  ],
};

function emitVersionManifestPlugin(): Plugin {
  return {
    name: 'dar-version-manifest',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(VERSION_PAYLOAD, null, 2));
      });
    },
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (fs.existsSync(distDir)) {
        fs.writeFileSync(
          path.join(distDir, 'version.json'),
          JSON.stringify(VERSION_PAYLOAD, null, 2),
          'utf8',
        );
      }
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_BUILT_AT__: JSON.stringify(builtAt),
  },
  plugins: [react(), tailwindcss(), emitVersionManifestPlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
