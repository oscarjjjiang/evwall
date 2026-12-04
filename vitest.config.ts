import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    // Placeholders so modules that create the Supabase client can load in tests and CI.
    // Unit tests never call the network; the database tests use PGlite instead.
    env: { VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'test-placeholder' },
    testTimeout: 20_000,
  },
})
