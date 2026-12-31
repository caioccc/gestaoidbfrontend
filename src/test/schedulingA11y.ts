// Helpers de acessibilidade para os testes do módulo de escalas.
// Excluídos da cobertura por serem utilitários de teste.

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((element) => element.getAttribute('aria-hidden') !== 'true');
}

export function hasAccessibleName(element: HTMLElement): boolean {
  if (element.getAttribute('aria-label')?.trim()) return true;
  if (element.textContent?.trim()) return true;
  const labelledBy = element.getAttribute('aria-labelledby');
  if (!labelledBy) return false;
  return labelledBy
    .split(/\s+/)
    .every((id) => Boolean(document.getElementById(id)?.textContent?.trim()));
}

export function hasMinimumTouchTarget(
  element: HTMLElement,
  minimumPx = 48,
): boolean {
  const value = element.style.minHeight || element.style.height;
  return Number.parseInt(value, 10) >= minimumPx;
}
