import { defineConfig } from 'vite';

// Bundles the command line (cli/modeler.ts + the core) into one dependency-free Node script.
export default defineConfig({
  build: {
    outDir: 'dist-cli',
    target: 'node18',
    minify: false,
    lib: { entry: 'cli/modeler.ts', formats: ['es'], fileName: () => 'modeler.mjs' },
    rollupOptions: { external: [/^node:/, 'pg'] },
  },
});
