import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Testes de componentes e utilitários de interface (Vitest + RTL).
// Os arquivos *.test.mts existentes continuam rodando com `node --test`.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    exclude: ['node_modules', '.next'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'src/pages/validar.tsx',
        'src/pages/validar/**/*.tsx',
        'src/pages/cartao/**/*.tsx',
        'src/pages/escalas/**/*.tsx',
        'src/api/cardLinks.ts',
        'src/api/scheduling.ts',
        'src/components/ShareMemberCardModal.tsx',
        'src/components/NotificationBell.tsx',
        'src/components/cartao/**/*.tsx',
        'src/components/scheduling/**/*.tsx',
        'src/pages/api/seo/robots.ts',
      ],
      exclude: [
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        'src/test/**',
        'src/tests/**',
      ],
      thresholds: {
        statements: 80,
        branches: 80,
        functions: 80,
        lines: 80,
      },
    },
  },
});
