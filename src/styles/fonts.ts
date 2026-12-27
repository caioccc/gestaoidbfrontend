import {
  Inter,
  Plus_Jakarta_Sans,
  Public_Sans,
  Source_Serif_4,
} from 'next/font/google';

export const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

// Sistema visual do módulo de Escalas (2026-12-21): títulos em Source Serif 4
// e interface em Public Sans. As variáveis só são aplicadas nas rotas do
// módulo (`_app.tsx`) para não alterar o restante do app nesta fatia.
export const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

export const publicSans = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});
