import { describe, expect, it } from 'vitest';
import {
  isCfoLeaderRestricted,
  isCfoProfessorRestricted,
  isCfoSidebarHrefAllowed,
} from './cfoRoleScope';

describe('cfoRoleScope', () => {
  it('restringe professor pelo papel da igreja (user.role) mesmo sem cfo_roles', () => {
    const user = { is_staff: false, role: 'PROFESSOR_CFO' };
    expect(isCfoProfessorRestricted(user)).toBe(true);
    expect(isCfoLeaderRestricted(user)).toBe(false);
  });

  it('restringe professor vinculado apenas na Equipe do CFO (cfo_roles)', () => {
    const user = { is_staff: false, role: 'MEMBRO', cfo_roles: ['PROFESSOR_CFO'] };
    expect(isCfoProfessorRestricted(user)).toBe(true);
    expect(isCfoLeaderRestricted(user)).toBe(false);
  });

  it('prioriza regra de líder quando a pessoa também é professora', () => {
    const byRoles = {
      is_staff: false,
      role: 'MEMBRO',
      cfo_roles: ['LIDER_CFO', 'PROFESSOR_CFO'],
    };
    expect(isCfoProfessorRestricted(byRoles)).toBe(false);
    expect(isCfoLeaderRestricted(byRoles)).toBe(true);

    const leaderMembershipTeacherChurch = {
      is_staff: false,
      role: 'PROFESSOR_CFO',
      cfo_roles: ['LIDER_CFO'],
    };
    expect(isCfoProfessorRestricted(leaderMembershipTeacherChurch)).toBe(false);
    expect(isCfoLeaderRestricted(leaderMembershipTeacherChurch)).toBe(true);
  });

  it('restringe líder tanto por user.role quanto por cfo_roles', () => {
    expect(isCfoLeaderRestricted({ is_staff: false, role: 'LIDER_CFO' })).toBe(true);
    expect(
      isCfoLeaderRestricted({
        is_staff: false,
        role: 'MEMBRO',
        cfo_roles: ['LIDER_CFO'],
      }),
    ).toBe(true);
  });

  it('não restringe admin global, gestão da igreja ou Diretor do CFO', () => {
    const exemptUsers = [
      { is_staff: true, role: 'PROFESSOR_CFO', cfo_roles: ['PROFESSOR_CFO'] },
      { is_staff: true, role: null, cfo_roles: ['LIDER_CFO'] },
      { is_staff: false, role: 'PASTOR', cfo_roles: ['LIDER_CFO'] },
      {
        is_staff: false,
        role: 'SECRETARIA',
        cfo_roles: ['PROFESSOR_CFO', 'LIDER_CFO'],
      },
      { is_staff: false, role: 'ADMIN_TECNICO', cfo_roles: ['PROFESSOR_CFO'] },
      {
        is_staff: false,
        role: 'MEMBRO',
        cfo_roles: ['DIRETOR_CFO', 'PROFESSOR_CFO'],
      },
      {
        is_staff: false,
        role: 'LIDER_CFO',
        cfo_roles: ['DIRETOR_CFO', 'LIDER_CFO'],
      },
    ];
    for (const user of exemptUsers) {
      expect(isCfoProfessorRestricted(user)).toBe(false);
      expect(isCfoLeaderRestricted(user)).toBe(false);
    }
  });

  it('trata usuário nulo/indefinido e não-CFO como não restrito', () => {
    expect(isCfoProfessorRestricted(null)).toBe(false);
    expect(isCfoLeaderRestricted(null)).toBe(false);
    expect(isCfoProfessorRestricted(undefined)).toBe(false);
    expect(isCfoLeaderRestricted(undefined)).toBe(false);
    const alunoOnly = { is_staff: false, role: 'MEMBRO', cfo_roles: ['ALUNO_CFO'] };
    expect(isCfoProfessorRestricted(alunoOnly)).toBe(false);
    expect(isCfoLeaderRestricted(alunoOnly)).toBe(false);
  });

  it('menu do professor restrito permite apenas CFO, Chamada, Avaliações e Materiais', () => {
    const professor = { is_staff: false, role: 'PROFESSOR_CFO' };
    const allowed = ['/cfo', '/cfo/chamada', '/cfo/avaliacoes', '/cfo/materiais'];
    const denied = [
      '/dashboard',
      '/calendar',
      '/settings',
      '/cfo/academico',
      '/cfo/matriculas',
      '/cfo/avisos',
      '/cfo/relatorios',
      '/cfo/equipe',
      '/cfo/aluno',
      '/cfo/certificados',
    ];
    for (const href of allowed) {
      expect(isCfoSidebarHrefAllowed(professor, href)).toBe(true);
    }
    for (const href of denied) {
      expect(isCfoSidebarHrefAllowed(professor, href)).toBe(false);
    }
  });

  it('menu do líder restrito permite todos os menus do CFO mais Calendário, sem Dashboard nem Configurações', () => {
    const leader = { is_staff: false, role: 'LIDER_CFO', cfo_roles: ['LIDER_CFO'] };
    const allowed = [
      '/calendar',
      '/cfo',
      '/cfo/academico',
      '/cfo/matriculas',
      '/cfo/chamada',
      '/cfo/avaliacoes',
      '/cfo/materiais',
      '/cfo/avisos',
      '/cfo/relatorios',
      '/cfo/equipe',
      '/cfo/aluno',
    ];
    const denied = ['/dashboard', '/settings', '/cfo/certificados', '/members'];
    for (const href of allowed) {
      expect(isCfoSidebarHrefAllowed(leader, href)).toBe(true);
    }
    for (const href of denied) {
      expect(isCfoSidebarHrefAllowed(leader, href)).toBe(false);
    }
  });

  it('usuários isentos mantêm todos os hrefs permitidos pelo filtro', () => {
    expect(isCfoSidebarHrefAllowed({ is_staff: false, role: 'PASTOR' }, '/dashboard')).toBe(true);
    expect(
      isCfoSidebarHrefAllowed(
        { is_staff: false, role: 'MEMBRO', cfo_roles: ['DIRETOR_CFO'] },
        '/cfo/academico',
      ),
    ).toBe(true);
  });
});
