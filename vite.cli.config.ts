import { defineConfig } from 'vite';

// Bundles the command line (cli/open-modeler.ts + the core) into one dependency-free Node script.
export default defineConfig({
  build: {
    outDir: 'dist-cli',
    target: 'node18',
    minify: false,
    lib: { entry: 'cli/open-modeler.ts', formats: ['es'], fileName: () => 'open-modeler.mjs' },
    rollupOptions: { external: [/^node:/, 'pg'] },
  },
});
