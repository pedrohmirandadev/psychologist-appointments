import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // Pure logic runs in Node; component tests opt into jsdom with a `@vitest-environment jsdom` docblock.
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx,mjs}'],
    setupFiles: ['./tests/setup.ts'],
    css: false,
    restoreMocks: true,
    env: { TZ: 'America/Sao_Paulo' },
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'html', 'lcov'],
      include: ['src/lib/**/*.ts', 'src/features/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
      exclude: ['src/**/actions.ts', 'src/**/queries.ts', 'src/lib/supabase/**', 'src/lib/auth.ts', 'src/lib/request-locale.ts'],
    },
  },
});
