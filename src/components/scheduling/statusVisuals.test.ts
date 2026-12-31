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

import {
  STATUS_VISUALS,
  StatusIcon,
  participationNeedsReplacement,
  serviceRoleMissing,
  statusLabel,
  statusTone,
} from './statusVisuals';
import { renderToStaticMarkup } from 'react-dom/server';
import { translations } from '../../i18n/translations';

describe('statusVisuals auxiliares', () => {
  it('reconhece participações que precisam de substituição', () => {
    expect(participationNeedsReplacement('ABSENCE_NOTICED')).toBe(true);
    expect(participationNeedsReplacement('DECLINED')).toBe(true);
    expect(participationNeedsReplacement('CONFIRMED')).toBe(false);
  });

  it('detecta função sem responsável com e sem o campo explícito', () => {
    expect(serviceRoleMissing({ status: 'READY' })).toBe(false);
    expect(serviceRoleMissing({
      status: 'READY',
      service_roles: [{ person: 'Pessoa' }],
    })).toBe(false);
    expect(serviceRoleMissing({
      status: 'READY',
      service_roles: [{ person: '   ' }],
    })).toBe(true);
    expect(serviceRoleMissing({
      status: 'READY',
      service_roles: [{ person: 'Pessoa', has_responsible: false }],
    })).toBe(true);
  });

  it('mantém CANCELADA e OPEN_SLOTS sem estrutura', () => {
    expect(resolveActivityStatus({ status: 'CANCELLED' })).toBe('CANCELLED');
    expect(resolveActivityStatus({ status: 'OPEN_SLOTS' })).toBe('OPEN_SLOTS');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      service_roles: [{ person: '', has_responsible: false }],
    })).toBe('SERVICE_ROLE_OPEN');
  });

  it('resolve status por departamentos com funções estruturadas', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      departments: [{ status: 'OPEN_SLOTS', positions: [] }],
      service_roles: [],
    })).toBe('OPEN_SLOTS');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      departments: [{ status: 'PENDING_CONFIRMATION', positions: [] }],
      service_roles: [],
    })).toBe('PENDING_CONFIRMATION');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      departments: [{ status: 'READY', positions: [] }],
      service_roles: [{ person: '', has_responsible: false }],
    })).toBe('SERVICE_ROLE_OPEN');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      departments: [{ status: 'READY', positions: [] }],
      service_roles: [{ person: 'Pessoa', has_responsible: true }],
    })).toBe('READY');
  });

  it('resolve status por cobertura, por itens sem service_roles e fallback', () => {
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      coverage: { required: 3, filled: 1, pending_confirmation: 0 },
    })).toBe('OPEN_SLOTS');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      coverage: { required: 2, filled: 2, pending_confirmation: 2 },
    })).toBe('PENDING_CONFIRMATION');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      coverage: { required: 2, filled: 2, pending_confirmation: 0 },
    })).toBe('SERVICE_ROLE_OPEN');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      departments: [{ group_assignments: [{ state: 'OPEN' }] }],
    })).toBe('OPEN_SLOTS');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      departments: [{ department_assignments: [{ state: 'PENDING' }] }],
    })).toBe('PENDING_CONFIRMATION');
    expect(resolveActivityStatus({
      status: 'OPEN_SLOTS',
      departments: [{ positions: [{ state: 'CONFIRMED' }] }],
    })).toBe('SERVICE_ROLE_OPEN');
    expect(resolveActivityStatus({
      status: 'PENDING_CONFIRMATION',
      departments: [{ positions: [{ state: 'CONFIRMED' }] }],
    })).toBe('SERVICE_ROLE_OPEN');
  });

  it('monta rótulos com contagens e fallbacks', () => {
    const t = translations['pt-br'].scheduling;
    expect(statusLabel('READY', t)).toBe(t.statusReady);
    expect(statusLabel('OPEN_SLOTS', t)).toBe(t.missingOnePerson);
    expect(statusLabel('OPEN_SLOTS', t, { missingCount: 3 }))
      .toBe('Faltam 3 pessoas');
    expect(statusLabel('PENDING_CONFIRMATION', t))
      .toBe(t.missingOneConfirmation);
    expect(statusLabel('PENDING_CONFIRMATION', t, { pendingCount: 2 }))
      .toBe(t.missingConfirmations.replace('{count}', '2'));
    expect(statusLabel('OPEN', t)).toBe(t.positionOpenSlot);
  });

  it('expõe tons, cores e ícones com fallback', () => {
    expect(statusTone('READY')).toBe('good');
    expect(statusTone('CANCELLED')).toBe('bad');
    expect(statusTone('UNKNOWN' as never)).toBe('neutral');
    expect(Object.keys(STATUS_VISUALS).length).toBeGreaterThan(0);
    expect(renderToStaticMarkup(StatusIcon({ status: 'READY' })))
      .toContain('svg');
    expect(renderToStaticMarkup(StatusIcon({ status: 'UNKNOWN' as never })))
      .toContain('svg');
  });
});
