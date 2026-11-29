import { describe, expect, it } from 'vitest';
import { ROLE_OPTIONS } from '../pages/register';

describe('cadastro público', () => {
  it('oferece apenas Pastor(a) e Tesoureiro(a)', () => {
    expect(ROLE_OPTIONS.map((option) => option.value)).toEqual([
      'PASTOR',
      'TESOUREIRO',
    ]);
  });

  it('não oferece o papel Administrador(a) Técnico(a)', () => {
    const values = ROLE_OPTIONS.map((option) => option.value);
    const labels = ROLE_OPTIONS.map((option) => option.label);

    expect(values).not.toContain('ADMIN_TECNICO');
    expect(labels.join(' ')).not.toContain('Administrador');
  });
});
