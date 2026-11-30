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
  },
});
