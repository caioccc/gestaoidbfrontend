import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import ParticipationStatusIcon from './ParticipationStatusIcon';

describe('ParticipationStatusIcon', () => {
  it.each([
    ['CONFIRMED', 'good', 'tabler-icon-check'],
    ['PENDING', 'warn', 'tabler-icon-clock'],
    ['ASSIGNED', 'neutral', 'tabler-icon-user'],
    ['ABSENCE_NOTICED', 'warn', 'tabler-icon-alert-triangle'],
    ['DECLINED', 'bad', 'tabler-icon-ban'],
    ['SUBSTITUTED', 'neutral', 'tabler-icon-arrow-left'],
  ])(
    'usa o ícone e o tom semântico para %s',
    (state, tone, iconClass) => {
      const { container } = render(<ParticipationStatusIcon state={state} />);

      const wrapper = container.querySelector(`[data-tone="${tone}"]`);
      expect(wrapper).toBeTruthy();
      expect(container.querySelector(`svg.${iconClass}`)).toBeTruthy();
      expect(
        container.querySelector('svg')?.getAttribute('aria-hidden'),
      ).toBe('true');
    },
  );

  it('não renderiza nada para estado desconhecido', () => {
    const { container } = render(
      <ParticipationStatusIcon state="ESTADO_INEXISTENTE" />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('aceita cor customizada mantendo o ícone', () => {
    const { container } = render(
      <ParticipationStatusIcon state="CONFIRMED" color="rgb(1, 2, 3)" />,
    );

    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.style.color).toBe('rgb(1, 2, 3)');
  });
});
