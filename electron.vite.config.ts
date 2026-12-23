import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {
    build: {
      // Tudo dentro do bundle (inclusive o ws): a atualização automática troca só a pasta out/.
      externalizeDeps: { exclude: ['ws'] },
      rollupOptions: {
        input: { main: resolve(__dirname, 'electron/main.ts') },
        external: ['bufferutil', 'utf-8-validate'],
      },
    },
  },
  preload: {
    build: {
      rollupOptions: {
        input: { preload: resolve(__dirname, 'electron/preload.ts') },
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src'),
    build: {
      rollupOptions: { input: { index: resolve(__dirname, 'src/index.html') } },
    },
    plugins: [react(), tailwindcss()],
  },
})
