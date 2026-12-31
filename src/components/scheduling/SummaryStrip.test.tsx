import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import SummaryStrip from './SummaryStrip';

describe('SummaryStrip', () => {
  it('mostra uma frase de atenção, o link principal e as pendências clicáveis', () => {
    const { container } = renderWithProviders(
      <SummaryStrip
        variant="warn"
        message={(
          <>
            <strong>1 atividade precisa de atenção.</strong>
            {' '}
            Falta 1 pessoa em Louvor: Vocal (Frutos do Espírito).
          </>
        )}
        link={{ label: 'Ver escala', href: '/escalas/atividade/101' }}
        items={[
          {
            label: 'Culto da Manhã — Falta 1 pessoa',
            href: '/escalas/atividade/101',
          },
          {
            label: 'Culto da Noite — Falta 1 confirmação',
            href: '/escalas/atividade/102',
          },
        ]}
      />,
    );

    expect(
      screen.getByText('1 atividade precisa de atenção.'),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Ver escala' }).getAttribute('href'),
    ).toBe('/escalas/atividade/101');
    expect(
      screen.getByRole('link', {
        name: 'Culto da Noite — Falta 1 confirmação',
      }).getAttribute('href'),
    ).toBe('/escalas/atividade/102');
    expect(container.querySelector('.sched-summary--warn')).toBeTruthy();
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('renderiza as variantes good, info e neutral com tom e ícone', () => {
    (['good', 'info', 'neutral'] as const).forEach((variant) => {
      const { container, unmount } = renderWithProviders(
        <SummaryStrip variant={variant} message="Mensagem calma." />,
      );
      expect(container.querySelector(`.sched-summary--${variant}`)).toBeTruthy();
      expect(container.querySelector('svg')).toBeTruthy();
      unmount();
    });
  });

  it('nunca usa a variante good quando há pendências nomeadas', () => {
    const { container } = renderWithProviders(
      <SummaryStrip
        variant="good"
        message="Escala completa"
        items={[{ label: 'Culto da Manhã — Falta 1 pessoa' }]}
      />,
    );

    expect(container.querySelector('.sched-summary--warn')).toBeTruthy();
    expect(container.querySelector('.sched-summary--good')).toBeNull();
    expect(container.querySelector('svg.tabler-icon-alert-triangle'))
      .toBeTruthy();
  });

  it('compacta a faixa quando solicitado', () => {
    const { container } = renderWithProviders(
      <SummaryStrip variant="good" compact message="Nada pendente." />,
    );

    expect(container.querySelector('.sched-summary--compact')).toBeTruthy();
  });

  it('torna pendências sem href acionáveis por botão', () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <SummaryStrip
        variant="warn"
        message="1 pendência."
        items={[{ label: 'Ver pendência', onClick: onSelect }]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ver pendência' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('mostra o botão de mais pendências quando há ação', () => {
    const onShowMore = vi.fn();
    renderWithProviders(
      <SummaryStrip
        variant="warn"
        message="6 pendências."
        moreLabel="e mais 1 atividade — ver pendências"
        onShowMore={onShowMore}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'e mais 1 atividade — ver pendências',
      }),
    );
    expect(onShowMore).toHaveBeenCalledTimes(1);
  });

  it('aceita uma ação à direita da frase', () => {
    renderWithProviders(
      <SummaryStrip
        variant="info"
        message="Segue com as pendências."
        action={<button type="button">Desfazer registro</button>}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Desfazer registro' }),
    ).toBeTruthy();
  });

  it('mantém caixa de frase e não usa termos proibidos', () => {
    const { container } = renderWithProviders(
      <SummaryStrip
        variant="warn"
        message="Falta 1 pessoa em Louvor: Vocal (Frutos do Espírito)."
        link={{ label: 'Ver escala', href: '/escalas/atividade/101' }}
      />,
    );

    const text = container.textContent ?? '';
    expect(text).not.toBe(text.toLocaleUpperCase('pt-BR'));
    expect(text).not.toMatch(/\d+\s*\/\s*\d+/);
    expect(text).not.toMatch(/equipe incompleta/i);
    expect(text).not.toMatch(/à frente/i);
  });

  it('usa o alvo interno e rola até o elemento quando ele existe', () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <>
        <div id="alvo-rolagem">Alvo</div>
        <SummaryStrip
          message="Resumo"
          items={[{
            label: 'Ir para o alvo',
            targetId: 'alvo-rolagem',
            onClick: onSelect,
          }]}
          link={{
            label: 'Link com alvo',
            targetId: 'alvo-rolagem',
          }}
        />
      </>,
    );
    const alvo = document.getElementById('alvo-rolagem') as HTMLElement;
    const scrollIntoView = vi.fn();
    alvo.scrollIntoView = scrollIntoView;
    const link = screen.getByRole('link', { name: 'Link com alvo' });
    expect(link.getAttribute('href')).toBe('#alvo-rolagem');
    expect(fireEvent.click(link)).toBe(false);
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    });

    fireEvent.click(screen.getByRole('link', { name: 'Ir para o alvo' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it('trata alvo ausente ou sem scrollIntoView e mantém href externo', () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <SummaryStrip
        message="Resumo"
        items={[
          { label: 'Sem alvo', targetId: 'nao-existe' },
          {
            label: 'Com href e alvo',
            href: '/escalas',
            targetId: 'nao-existe',
            onClick: onSelect,
          },
          { label: 'Sem ação' },
        ]}
      />,
    );

    expect(fireEvent.click(
      screen.getByRole('link', { name: 'Sem alvo' }),
    )).toBe(false);
    expect(fireEvent.click(
      screen.getByRole('link', { name: 'Com href e alvo' }),
    )).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Sem ação')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Sem ação' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sem ação' })).toBeNull();
  });

  it('cai para texto no moreLabel sem ação e aceita classe/rótulo/neutro padrão', () => {
    const { container } = renderWithProviders(
      <SummaryStrip
        message="Resumo neutro"
        moreLabel="mais itens"
        className="classe-extra"
        ariaLabel="Resumo da agenda"
      />,
    );
    expect(screen.getByRole('status', { name: 'Resumo da agenda' }))
      .toBeTruthy();
    expect(container.querySelector('.sched-summary--neutral')).toBeTruthy();
    expect(container.querySelector('.classe-extra')).toBeTruthy();
    expect(screen.getByText('mais itens')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'mais itens' }),
    ).toBeNull();
  });
});
