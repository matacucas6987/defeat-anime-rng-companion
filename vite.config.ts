import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const builtAt = new Date().toISOString();
const stamp = builtAt.replace(/[-:TZ.]/g, '').slice(0, 12);
const appVersion = `2.4.1-${stamp}`;

const VERSION_PAYLOAD = {
  version: appVersion,
  builtAt,
  highlightsEs: [
    'Modelo 3D PBR exclusivo de Guts (Armadura Berserker): Yelmo de la Bestia, placas escamadas, Dragonslayer biselada, capa desgarrada con viento y niebla carmesí',
    'Animación de tajo pesado Dragonslayer con estela rojo/negro, vibración de cámara e impacto metálico',
    'Soporte offline para importar modelos .glb propios en cualquier personaje',
    'Selector de calidad gráfica Ultra 3D / Fluido y Carrusel 3D espacial',
  ],
  highlightsEn: [
    'Exclusive PBR 3D Guts (Berserker Armor) model: Beast Helmet, layered scale plates, beveled Dragonslayer, wind-blown tattered cape & crimson mist',
    'Heavy Dragonslayer cleave animation with red/black slash trail, camera shake & metallic impact SFX',
    'Offline custom .glb model loader supported on any character stage',
    'Ultra 3D / Smooth Performance toggle & Spatial 3D module carousel',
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
