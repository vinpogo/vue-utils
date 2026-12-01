import { resolve } from 'node:path'

import dts from 'unplugin-dts/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    dts({
      tsconfigPath: './tsconfig.json',
      entryRoot: 'src',
    }),
  ],
  build: {
    lib: {
      entry: resolve(import.meta.dirname, 'src/types.ts'),
      formats: ['es'],
      fileName: 'types',
    },
  },
})
