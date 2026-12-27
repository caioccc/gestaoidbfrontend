import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCHEDULING_TOKENS } from './schedulingTokens';

const cssPath = path.resolve(__dirname, 'scheduling-tokens.css');
const css = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';

function parseDeclarations(block: string): Record<string, string> {
  const declarations: Record<string, string> = {};
  const withoutComments = block.replace(/\/\*[\s\S]*?\*\//g, '');
  withoutComments.split(';').forEach((part) => {
    const separator = part.indexOf(':');
    if (separator === -1) return;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name.startsWith('--')) declarations[name] = value;
  });
  return declarations;
}

const lightBlock = css.match(/^\.scheduling-surface\s*\{([\s\S]*?)\}/m);
const darkBlock = css.match(
  /\[data-mantine-color-scheme="dark"\]\s+\.scheduling-surface[^{]*\{([\s\S]*?)\}/m,
);
const lightVars = parseDeclarations(lightBlock?.[1] ?? '');
const darkVars = parseDeclarations(darkBlock?.[1] ?? '');

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const channels = hexToRgb(hex).map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return (
    0.2126 * channels[0]
    + 0.7152 * channels[1]
    + 0.0722 * channels[2]
  );
}

function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

const CONTRAST_PAIRS: Array<[string, string]> = [
  ['ink', 'surface'],
  ['ink', 'canvas'],
  ['ink-2', 'surface'],
  ['muted', 'surface'],
  ['muted', 'canvas'],
  ['muted', 'surface-inset'],
  ['primary-ink', 'primary-soft'],
  ['primary-ink', 'surface'],
  ['on-primary', 'primary'],
  ['good', 'good-soft'],
  ['good', 'surface'],
  ['warn', 'warn-soft'],
  ['warn', 'surface'],
  ['bad', 'bad-soft'],
  ['bad', 'surface'],
  ['info', 'info-soft'],
  ['info', 'surface'],
  ['primary', 'surface'],
];

describe('tokens do sistema visual de Escalas', () => {
  it('existe e escopa o tema claro ao módulo (.scheduling-surface)', () => {
    expect(css).not.toBe('');
    expect(lightBlock).toBeTruthy();

    Object.entries(SCHEDULING_TOKENS.colors.light).forEach(
      ([name, value]) => {
        expect(lightVars[`--${name}`]).toBe(value);
      },
    );
  });

  it('define o tema escuro com o seletor do Mantine, não data-theme', () => {
    expect(darkBlock).toBeTruthy();
    const cssWithoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(cssWithoutComments).not.toMatch(/data-theme/);
    expect(cssWithoutComments).toMatch(/\[data-mantine-color-scheme="dark"\]/);

    Object.entries(SCHEDULING_TOKENS.colors.dark).forEach(
      ([name, value]) => {
        expect(darkVars[`--${name}`]).toBe(value);
      },
    );
  });

  it('define raios, alturas de controle e alvos móveis', () => {
    Object.entries(SCHEDULING_TOKENS.radii).forEach(([name, value]) => {
      expect(lightVars[`--r-${name}`]).toBe(`${value}px`);
    });
    expect(lightVars['--control-height'])
      .toBe(`${SCHEDULING_TOKENS.controlHeights.desktop}px`);
    expect(lightVars['--touch-target'])
      .toBe(`${SCHEDULING_TOKENS.controlHeights.touch}px`);
    expect(css).toMatch(
      new RegExp(
        `@media \\(max-width: 47\\.99em\\)[\\s\\S]*--control-height:\\s*${SCHEDULING_TOKENS.controlHeights.mobile}px`,
      ),
    );
  });

  it('expõe as variáveis de fonte do módulo e respeita acessibilidade', () => {
    expect(css).toMatch(/var\(--font-body/);
    expect(css).toMatch(/var\(--font-display/);
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/prefers-reduced-motion/);
    expect(css).not.toMatch(/text-transform\s*:\s*uppercase/i);
  });

  it.each([
    ['claro', SCHEDULING_TOKENS.colors.light],
    ['escuro', SCHEDULING_TOKENS.colors.dark],
  ] as const)(
    'mantém contraste AA (≥ 4,5:1) nos pares de texto e estado no tema %s',
    (_themeName, colors) => {
      const palette = colors as Record<string, string>;
      CONTRAST_PAIRS.forEach(([foreground, background]) => {
        const ratio = contrastRatio(palette[foreground], palette[background]);
        expect(ratio, `${foreground} sobre ${background}`)
          .toBeGreaterThanOrEqual(4.5);
      });
    },
  );
});
