import { describe, expect, it } from 'vitest';
import { translations } from './translations';

const pt = translations['pt-br'].scheduling;
const en = translations.en.scheduling;
const es = translations.es.scheduling;

describe('textos do redesign de Escalas', () => {
  it('mantém os rótulos aprovados em pt-BR', () => {
    expect(pt.churchAgenda).toBe('Agenda da igreja');
    expect(pt.structureTab).toBe('Estrutura');
    expect(pt.missingOnePerson).toBe('Falta 1 pessoa');
    expect(pt.missingPeople).toBe('Faltam {count} pessoas');
    expect(pt.statusPendingConfirmation).toBe('Aguardando confirmação');
    expect(pt.positionOpenSlot).toBe('Vaga aberta');
    expect(pt.presentationOrder).toBe('Ordem de apresentação');
    expect(pt.groupWhole).toBe('Grupo');
    expect(pt.scaleWholeGroup).toBe('Escalar grupo');
    expect(pt.scaleWithoutNames).toBe('Escalar sem nomear pessoas');
  });

  it('traduz as chaves novas em inglês e espanhol (sem cair no texto pt)', () => {
    const keys = [
      'churchAgenda',
      'structureTab',
      'presentationOrder',
      'worshipOrder',
      'orderAccessible',
      'orderAccessibleNamed',
      'scaleWholeGroup',
      'scaleWithoutNames',
      'scaleWholeDepartment',
      'missingOnePerson',
      'missingPeople',
      'missingOneConfirmation',
      'missingConfirmations',
      'statusAssigned',
      'statusAbsenceNoticed',
      'statusDeclined',
      'statusSubstituted',
      'addVacancy',
      'addVacancyIn',
      'newFunction',
      'searchNoResults',
      'searchPersonChurch',
      'functionsThisGroup',
      'groupHasNoFunctionsHint',
      'offeringWordNote',
      'openActivityNamed',
      'churchPendingLine',
      'pendingMoreOne',
      'pendingMoreMany',
      'statusServiceRoleOpen',
      'breadcrumbLabel',
      'departmentStructureEmpty',
      'pickerSearchPlaceholder',
      'removePersonAria',
      'removeOpenSlotAria',
      'groupNoFunctionsDescription',
      'noPeopleToPick',
      'functionPersonAdded',
      'groupNoFunctionsShort',
    ] as const;

    keys.forEach((key) => {
      expect(en[key], `en.${key}`).not.toBe(pt[key]);
      expect(es[key], `es.${key}`).not.toBe(pt[key]);
    });
  });

  it('não fala em servidor na ajuda da ordem de apresentação', () => {
    [pt, en, es].forEach((locale) => {
      expect(String(locale.orderStripHelpReadOnly))
        .not.toMatch(/servidor|server/i);
      expect(String(locale.orderStripHelpEditable))
        .not.toMatch(/servidor|server/i);
    });
  });

  it('não usa caixa alta nos rótulos novos', () => {
    const keys = [
      'churchAgenda',
      'structureTab',
      'presentationOrder',
      'groupWhole',
      'scaleWholeGroup',
      'scaleWithoutNames',
      'missingOnePerson',
      'missingOneConfirmation',
      'addVacancy',
      'newFunction',
    ] as const;

    keys.forEach((key) => {
      const value = String(pt[key]);
      expect(value, key).not.toBe(value.toLocaleUpperCase('pt-BR'));
    });
  });
});
