import { describe, expect, it } from 'vitest';
import { resolveActivityStatus } from './statusVisuals';

describe('resolveActivityStatus', () => {
  it('mantém os status que não são OPEN_SLOTS', () => {
    expect(resolveActivityStatus({ status: 'READY' })).toBe('READY');
    expect(resolveActivityStatus({ status: 'NO_SCALE' })).toBe('NO_SCALE');
    expect(resolveActivityStatus({ status: 'PENDING_CONFIRMATION' }))
      .toBe('PENDING_CONFIRMATION');
  });

  it('mantém Falta N pessoas quando há pessoas em falta', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 3, filled: 1, pending_confirmation: 0 },
      departments: [{
        positions: [{ state: 'OPEN' }],
        group_assignments: [],
        department_assignments: [],
      }],
    })).toBe('OPEN_SLOTS');
  });

  it('vira escala não montada quando não há estrutura na escala', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 0, filled: 0, pending_confirmation: 0 },
      departments: [{
        positions: [],
        group_assignments: [],
        department_assignments: [],
      }],
    })).toBe('SCALE_NOT_MOUNTED');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 0, filled: 0, pending_confirmation: 0 },
      departments: [],
    })).toBe('SCALE_NOT_MOUNTED');
  });

  it('função de culto conta como escala montada', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 0, filled: 0, pending_confirmation: 0 },
      departments: [],
      service_roles: [{ person: 'Pessoa Fictícia', has_responsible: true }],
    })).toBe('READY');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 0, filled: 0, pending_confirmation: 0 },
      departments: [],
      service_roles: [{ person: '', has_responsible: false }],
    })).toBe('SERVICE_ROLE_OPEN');
  });

  it('vira função de culto sem responsável quando ninguém falta e nada está pendente', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 2, filled: 2, pending_confirmation: 0 },
      departments: [{
        positions: [{ state: 'CONFIRMED' }],
        group_assignments: [],
        department_assignments: [],
      }],
    })).toBe('SERVICE_ROLE_OPEN');
  });

  it('mostra a pendência de confirmação quando é o que resta', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 2, filled: 2, pending_confirmation: 1 },
      departments: [{
        positions: [{ state: 'PENDING' }],
        group_assignments: [],
        department_assignments: [],
      }],
    })).toBe('PENDING_CONFIRMATION');
  });

  it('na exportação (sem coverage) distingue vaga aberta de função sem responsável', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      departments: [{
        positions: [{ state: 'CONFIRMED' }],
        group_assignments: [],
        department_assignments: [],
      }],
    })).toBe('SERVICE_ROLE_OPEN');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      departments: [{
        positions: [{ state: 'OPEN' }],
        group_assignments: [],
        department_assignments: [],
      }],
    })).toBe('OPEN_SLOTS');
  });

  it('em visão recortada pronta não mostra função sem responsável quando o global tem outra pendência', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 4, filled: 4, pending_confirmation: 0 },
      departments: [{
        status: 'READY',
        positions: [{ state: 'CONFIRMED' }],
        group_assignments: [],
        department_assignments: [],
      }],
      service_roles: [
        { person: 'Departamento · Mídia (Pessoa Fictícia 1)', has_responsible: true },
        { person: 'Pessoa Visitante Fictícia', has_responsible: true },
        { person: 'Diáconos', has_responsible: true },
      ],
    })).toBe('READY');
    expect(resolveActivityStatus({
      status: 'PENDING_CONFIRMATION',
      requires_scale: true,
      coverage: { required: 4, filled: 4, pending_confirmation: 0 },
      departments: [{
        status: 'READY',
        positions: [{ state: 'CONFIRMED' }],
        group_assignments: [],
        department_assignments: [],
      }],
      service_roles: [],
    })).toBe('READY');
  });

  it('só mostra função de culto sem responsável quando alguma função realmente não tem responsável', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 2, filled: 2, pending_confirmation: 0 },
      departments: [{
        status: 'READY',
        positions: [{ state: 'CONFIRMED' }],
        group_assignments: [],
        department_assignments: [],
      }],
      service_roles: [
        { person: 'Pessoa Fictícia 1', has_responsible: true },
        { person: '', has_responsible: false },
      ],
    })).toBe('SERVICE_ROLE_OPEN');
  });

  it('no recorte com departamento pendente mantém a pendência do departamento', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      requires_scale: true,
      coverage: { required: 3, filled: 2, pending_confirmation: 0 },
      departments: [{
        status: 'OPEN_SLOTS',
        positions: [{ state: 'OPEN' }],
        group_assignments: [],
        department_assignments: [],
      }],
      service_roles: [{ person: 'Pessoa', has_responsible: true }],
    })).toBe('OPEN_SLOTS');
  });
});
