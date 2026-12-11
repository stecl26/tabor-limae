import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * `import … ?gz`: il file entra nel pacchetto compresso con gzip e scritto in base64 (l'anagrafe dei luoghi e il
 * riferimento del portale passano da 4 MB a poco più di 1 MB). Il Web Worker li decomprime all'avvio.
 */
function datiCompressi(): Plugin {
  return {
    name: 'dati-compressi',
    enforce: 'pre',
    load(id) {
      if (!id.endsWith('?gz')) return null;
      const file = id.slice(0, -3);
      this.addWatchFile(file);
      return `export default ${JSON.stringify(gzipSync(readFileSync(file), { level: 9 }).toString('base64'))};`;
    },
  };
}

/**
 * Un solo file `index.html` con script, stile, font e Web Worker dentro: si apre con un doppio clic (file://),
 * senza server né terminale. Gli script a modulo e i Worker da file separati non partono da file://.
 */
function fileSingolo(): Plugin {
  return {
    name: 'file-singolo',
    enforce: 'post',
    generateBundle(_opzioni, bundle) {
      const html = Object.values(bundle).find((f) => f.type === 'asset' && f.fileName === 'index.html');
      if (!html || html.type !== 'asset') return;
      let testo = String(html.source);
      for (const [nome, f] of Object.entries(bundle)) {
        if (f.type === 'chunk' && f.isEntry) {
          const codice = f.code.replace(/<\/script/gi, '<\\/script');
          testo = testo.replace(new RegExp(`\\s*<script[^>]*src="[^"]*${nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*></script>`), '');
          testo = testo.replace('</body>', () => `<script>${codice}</script>\n</body>`);
          delete bundle[nome];
        } else if (f.type === 'asset' && nome.endsWith('.css')) {
          testo = testo.replace(new RegExp(`\\s*<link[^>]*href="[^"]*${nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`), () => `<style>${String(f.source)}</style>`);
          delete bundle[nome];
        }
      }
      html.source = testo;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [fileSingolo()],
  worker: { format: 'iife', plugins: () => [datiCompressi()] },
  build: {
    outDir: 'dist',
    target: 'es2022',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { output: { format: 'iife', codeSplitting: false } },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120000,
    hookTimeout: 120000,
  },
});
