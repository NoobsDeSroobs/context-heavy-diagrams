import { resolve } from 'path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Renderer tests: the same aliases and React plugin as the renderer build.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@renderer': resolve('src/renderer/src'),
      '@shared': resolve('src/shared')
    }
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // The largest example opens in about a second on a quiet machine and has timed out at 5 s on a
    // busy one (a CI runner, or a full run beside a build).
    testTimeout: 20000,
    setupFiles: ['src/renderer/src/testSetup.ts']
  }
})
