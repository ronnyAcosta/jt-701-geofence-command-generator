import { createHash } from 'node:crypto';
import { build } from 'vite';

const SW_ENTRY = 'src/service-worker.js';
// Keep this name: installed PWAs look for updates at /service-worker.js
const SW_OUTPUT = 'service-worker.js';

const hash = (content) => createHash('sha256').update(content).digest('hex').slice(0, 16);

// Workbox precache list. File names in assets/ already contain a hash, so only
// the other files need an explicit revision.
export const createPrecacheManifest = (bundle) =>
  Object.values(bundle)
    .map((file) => ({
      url: `/${file.fileName}`,
      revision: file.fileName.startsWith('assets/') ? null : hash(file.code ?? file.source),
    }))
    .sort((a, b) => a.url.localeCompare(b.url));

// Bundles the service worker after the app, with the list of generated files
// injected as self.__WB_MANIFEST.
export const serviceWorkerPlugin = () => ({
  name: 'jt701-service-worker',
  apply: 'build',
  async writeBundle({ dir }, bundle) {
    await build({
      configFile: false,
      envDir: false,
      publicDir: false,
      logLevel: 'warn',
      define: { 'self.__WB_MANIFEST': JSON.stringify(createPrecacheManifest(bundle)) },
      build: {
        outDir: dir,
        emptyOutDir: false,
        sourcemap: false,
        rolldownOptions: {
          input: SW_ENTRY,
          output: { format: 'iife', entryFileNames: SW_OUTPUT },
        },
      },
    });
  },
});
