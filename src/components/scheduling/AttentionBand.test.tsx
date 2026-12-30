import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import AttentionBand from './AttentionBand';

describe('AttentionBand', () => {
  it('mostra até cinco pendências nomeadas e permite ver as restantes', () => {
    const onShowMore = vi.fn();
    renderWithProviders(
      <AttentionBand
        summary={{ activities: 6, attention: 6, ready: 0 }}
        onShowMore={onShowMore}
        attentionItems={[
          'Mídia Fictícia: Fotografia — vaga aberta.',
          'Louvor Fictício: Vocal — aguardando confirmação.',
          'Som Fictício: Mesa — vaga aberta (ausência avisada).',
          'Recepção Fictícia: Portaria — vaga aberta.',
          'Mocidade Fictícia: Apoio — aguardando confirmação.',
          'Missões Fictícias: Logística — vaga aberta.',
        ]}
      />,
    );

    expect(
      screen.getByText('6 atividades precisam de atenção'),
    ).toBeTruthy();
    expect(
      screen.getByText('Mídia Fictícia: Fotografia — vaga aberta.'),
    ).toBeTruthy();
    expect(
      screen.getByText('Mocidade Fictícia: Apoio — aguardando confirmação.'),
    ).toBeTruthy();
    expect(
      screen.queryByText('Missões Fictícias: Logística — vaga aberta.'),
    ).toBeNull();
    expect(screen.queryByText(/escala completa/i)).toBeNull();
    expect(
      screen.getByRole('status', { name: /atenção/i }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: /e mais 1 atividade — ver pendências/i,
      }),
    );
    expect(onShowMore).toHaveBeenCalledTimes(1);
  });

  it('torna cada pendência um link acionável', () => {
    renderWithProviders(
      <AttentionBand
        summary={{ activities: 1, attention: 1, ready: 0 }}
        attentionItems={[{
          label: 'Culto da Manhã — Mídia: vaga aberta.',
          href: '/escalas/atividade/102',
          targetId: 'service-card-102',
        }]}
      />,
    );

    const link = screen.getByRole('link', {
      name: 'Culto da Manhã — Mídia: vaga aberta.',
    });
    expect(link.getAttribute('href')).toBe('/escalas/atividade/102');
  });

  it('usa o singular quando há uma atividade pendente', () => {
    renderWithProviders(
      <AttentionBand
        summary={{ activities: 1, attention: 1, ready: 0 }}
        attentionItems={['Mídia Fictícia: Fotografia — vaga aberta.']}
      />,
    );

    expect(
      screen.getByText('1 atividade precisa de atenção'),
    ).toBeTruthy();
  });

  it('mostra uma faixa calma quando não há pendências', () => {
    renderWithProviders(
      <AttentionBand
        summary={{ activities: 2, attention: 0, ready: 2 }}
      />,
    );

    expect(screen.getByText('Nada pendente neste mês.')).toBeTruthy();
    expect(screen.queryByText(/precisam de atenção/i)).toBeNull();
  });

  it('não ocupa espaço quando o mês está vazio', () => {
    const { container } = renderWithProviders(
      <AttentionBand
        summary={{ activities: 0, attention: 0, ready: 0 }}
      />,
    );

    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it('nunca usa a variante boa quando há pendências nomeadas', () => {
    const { container } = renderWithProviders(
      <AttentionBand
        summary={{ activities: 1, attention: 0, ready: 1 }}
        attentionItems={['Culto da Manhã — Falta 1 pessoa.']}
      />,
    );

    expect(container.querySelector('.sched-summary--warn')).toBeTruthy();
    expect(container.querySelector('.sched-summary--good')).toBeNull();
    expect(screen.queryByText(/escala completa/i)).toBeNull();
    expect(
      screen.getByText('Culto da Manhã — Falta 1 pessoa.'),
    ).toBeTruthy();
  });
});
