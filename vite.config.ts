import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const builtAt = new Date().toISOString();
const stamp = builtAt.replace(/[-:TZ.]/g, '').slice(0, 12);
const appVersion = `2.4.0-${stamp}`;

const VERSION_PAYLOAD = {
  version: appVersion,
  builtAt,
  highlightsEs: [
    'Escenario 3D interactivo (Three.js / R3F) con avatar estilizado, rotación 360°, auras y animación de habilidad',
    'Carrusel 3D espacial de módulos y botones táctiles con física 3D',
    'Pedestal 3D integrado en Personajes, Mi Inventario e invocaciones épicas del Simulador Gacha',
    'Selector de calidad gráfica (✨ Ultra 3D / ⚡ Rendimiento Fluido) 100% offline',
  ],
  highlightsEn: [
    'Interactive 3D Stage (Three.js / R3F) with stylized hero avatar, 360° OrbitControls, auras & skill VFX',
    'Spatial 3D orbiting module carousel & tactile 3D physics buttons',
    '3D Pedestal integrated in Character Menu, My Inventory & epic Gacha 3D pulls',
    'Graphics Quality toggle (✨ Ultra 3D / ⚡ Smooth Performance) 100% offline',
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
