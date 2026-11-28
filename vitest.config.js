import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Unit tests only (no dev server, no SSL, no proxy): the build config in vite.config.js is not involved.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx,js,jsx}'],
    restoreMocks: false,
    env: { VITE_API_BASE_URL: 'http://localhost/api' },
  },
})
