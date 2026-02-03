import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/openclaw-plugin.ts', 'src/tools/*.ts'],
  format: ['esm'],
  dts: false,
  sourcemap: true,
  clean: true,
  splitting: false,
  treeshake: true,
});
