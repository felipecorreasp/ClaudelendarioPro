import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const pwaAssets = ['manifest.webmanifest', 'icons/app-192.png', 'icons/app-512.png',
  'icons/apple-touch-icon.png', 'icons/app-maskable-512.png', 'icons/favicon-minerva.png', 'icons/minerva-blue.png'];

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'claudelendario-pwa',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const template = readFileSync(new URL('./scripts/pwa-worker.js', import.meta.url), 'utf8');
        const emitted = Object.keys(bundle).filter((file) => /\.(html|m?js|css)$/.test(file));
        const files = [...new Set(['index.html', ...emitted, ...pwaAssets])].sort();
        const version = createHash('sha256').update(template);
        for (const file of emitted.sort()) {
          const asset = bundle[file];
          version.update(file).update(asset.type === 'chunk' ? asset.code : asset.source);
        }
        for (const file of pwaAssets) version.update(readFileSync(new URL('./public/' + file, import.meta.url)));
        this.emitFile({
          type: 'asset',
          fileName: 'service-worker.js',
          source: template.replace('__CLAUDELENDARIO_CACHE__', 'claudelendario-app-' + version.digest('hex').slice(0, 16))
            .replace('/* __CLAUDELENDARIO_ASSETS__ */ []', JSON.stringify(files)),
        });
      },
    },
  }],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
