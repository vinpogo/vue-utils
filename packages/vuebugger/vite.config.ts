import { resolve } from 'node:path'

import dts from 'unplugin-dts/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  define: {
    // Keep the expression in the output instead of baking in this build's
    // value, so the consumer's bundler decides whether vuebugger is active.
    'import.meta.env.DEV': 'import.meta.env.DEV',
  },
  plugins: [
    dts({
      tsconfigPath: './tsconfig.json',
      entryRoot: 'src',
      include: ['src'],
      exclude: ['src/**/*.test.ts'],
    }),
  ],
  build: {
    lib: {
      entry: {
        index: resolve(import.meta.dirname, 'src/index.ts'),
        vite: resolve(
          import.meta.dirname,
          'src/vite/index.ts',
        ),
      },
      formats: ['es'],
      fileName: (_, name) => `${name}.js`,
    },
    rolldownOptions: {
      external: ['vue', 'vite', /^node:/],
    },
  },
})
