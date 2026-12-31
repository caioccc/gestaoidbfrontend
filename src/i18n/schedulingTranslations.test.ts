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
    expect(pt.editActivityAction).toBe('Precisa de escala?');
    expect(pt.editActivityTitle).toBe('Esta atividade precisa de escala?');
    expect(pt.outsideOrderSubtitle).toBe('Fora da ordem');
    expect(pt.otherServiceRolesSubtitle).toBe('Funções fora da ordem');
    expect(pt.noFunctionsDefinedYet).toBe('Nenhuma função definida ainda.');
    expect(pt.moreActionsLabel).toBe('Mais ações');
    expect(pt.copyNoPreviousScale).toBe(
      'Ainda não há uma escala anterior para repetir nesta atividade. Monte a primeira do zero.',
    );
    expect(pt.copyNoPreviousScaleDepartment).toBe(
      'Ainda não há uma escala anterior deste departamento para repetir. Monte a primeira do zero.',
    );
    expect(pt.confirmDismantleScaleTitle)
      .toBe('Remover a escala desta atividade?');
    expect(pt.confirmDismantleScaleDescription)
      .toBe('A atividade volta a “Escala não montada”.');
    expect(pt.dismantleScaleAction).toBe('Remover escala');
    expect(pt.scaleRemovedMessage).toBe('Escala removida desta atividade.');
    expect(pt.copyReviewScaleAction).toBe('Revisar escala');
    expect(pt.copyOpenActivityAction).toBe('Abrir atividade');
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

  it('traduz os textos de avisos e ciência em inglês e espanhol', () => {
    const keys = [
      'noticesDescription',
      'noticesEmptyTitle',
      'noticesEmptyDescription',
      'noticesDeniedTitle',
      'noticesDeniedDescription',
      'noticesLoadError',
      'noticeOpenActivityAction',
      'noticeRegisterAcknowledgmentAction',
      'noticeStatusOpen',
      'noticeStatusClosed',
      'pendingAckStateLabel',
      'pendingAckAction',
      'pendingAckUndoAction',
      'pendingAckModalTitle',
      'pendingAckModalDescription',
      'pendingAckReasonNoSubstitute',
      'pendingAckReasonTeamReorganized',
      'pendingAckSubmit',
      'pendingAckSaved',
      'pendingAckUndone',
      'pendingAckError',
      'pendingAckUndoError',
      'pendingAckInvalidatedNote',
      'activityOccurredNote',
      'attentionAcknowledgedOne',
      'attentionAcknowledgedMany',
    ] as const;

    keys.forEach((key) => {
      expect(en[key], `en.${key}`).not.toBe(pt[key]);
      expect(es[key], `es.${key}`).not.toBe(pt[key]);
    });
    // Em espanhol, “Motivo (opcional)” coincide com o português.
    expect(en.pendingAckReasonLabel).toBe('Reason (optional)');
    expect(es.pendingAckReasonLabel).toBe('Motivo (opcional)');
  });

  it('usa a tag Visitante nos três idiomas', () => {
    expect(pt.visitorTag).toBe('Visitante');
    expect(es.visitorTag).toBe('Visitante');
    expect(en.visitorTag).toBe('Visitor');
  });

  it('removeu os textos de aprovação de substituição e fala em repor ou ciência', () => {
    expect('substitutionApproval' in pt).toBe(false);
    expect('substitutionApprovalDescription' in pt).toBe(false);
    [pt, en, es].forEach((locale) => {
      expect(locale.absenceModalDescription).not.toMatch(/pastor/i);
      expect(locale.absenceModalDescription).not.toMatch(/cobertura|coverage/i);
      expect(locale.absenceReceiptNextStep)
        .toMatch(/repor|ciência|fill|acknowledgment|cubra|constancia/i);
    });
  });

  it('traduz os textos de repetir a última escala em pt, en e es', () => {
    const keys = [
      'repeatLastScaleAction',
      'chooseOtherActivityAction',
      'copyFromAnotherActivityAction',
      'copyPreviewHelp',
      'copyAlreadyInScale',
      'copyServiceRolesSection',
      'copyStructureOnlyLabel',
      'copyStructureOnlyHelp',
      'copySkippedTitle',
      'copySkippedNote',
      'copyNothingSelected',
      'copyEverythingPresent',
      'copyNoPreviousScale',
      'copySuccessDraft',
      'copySuccessMerge',
      'copyGenericError',
      'copyCandidatesEmptyMonth',
      'copyPreviousMonthAction',
      'copyVacanciesOne',
      'copyVacanciesOther',
      'copyPeopleOne',
      'copyPeopleOther',
      'copyUnassignedLabel',
      'copyDepartmentAssignmentLabel',
      'copySkippedPersonOne',
      'copySkippedFunctionOne',
      'copySkippedGroupOne',
      'copySkippedServiceRoleOne',
    ] as const;
    expect(pt.repeatLastScaleAction).toBe('Repetir a última escala');
    expect(pt.copyStructureOnlyLabel)
      .toBe('Copiar só a estrutura (sem pessoas)');
    expect(pt.copySkippedNote)
      .toBe('Respostas, ausências e motivos anteriores não são copiados.');
    keys.forEach((key) => {
      expect(en[key], `en.${key}`).not.toBe(pt[key]);
      expect(es[key], `es.${key}`).not.toBe(pt[key]);
    });
    // Em espanhol, “Última” coincide com o português.
    expect(es.copyLatestOriginBadge).toBe('Última');
  });

  it('traduz os textos de escala vazia, subtítulos e menu em pt, en e es', () => {
    const keys = [
      'editActivityAction',
      'editActivityTitle',
      'outsideOrderSubtitle',
      'otherServiceRolesSubtitle',
      'noFunctionsDefinedYet',
      'moreActionsLabel',
      'copyNoPreviousScale',
      'copyNoPreviousScaleDepartment',
      'copyOpenActivityAction',
      'confirmDismantleScaleTitle',
      'confirmDismantleScaleDescription',
      'dismantleScaleAction',
      'scaleRemovedMessage',
    ] as const;
    keys.forEach((key) => {
      expect(en[key], `en.${key}`).not.toBe(pt[key]);
      expect(es[key], `es.${key}`).not.toBe(pt[key]);
    });
    expect(pt.copyReviewScaleAction).toBe('Revisar escala');
    expect(en.copyReviewScaleAction).toBe('Review schedule');
    // Em espanhol, “Revisar escala” coincide com o português.
    expect(es.copyReviewScaleAction).toBe('Revisar escala');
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

  it('traduz a edição convergente (inline, adicionar ao culto, ordem) em pt, en e es', () => {
    const keys = [
      'finishEditingAction',
      'finishEditingTitle',
      'finishEditingDescription',
      'saveAndFinishAction',
      'continueEditingAction',
      'editorDeniedTitle',
      'editorDeniedDescription',
      'editorContextEditing',
      'serviceRolesReadOnlyNote',
      'scaleReadOnlyNote',
      'orderReadOnlyNote',
      'addToServiceTitle',
      'addToServiceDoneAction',
      'addToServiceSuggestions',
      'addToServiceAddSuggestionAction',
      'addToServiceAlreadyInService',
      'addToServiceOtherRole',
      'addToServiceAddAction',
      'addToServiceInScale',
      'serviceRoleNameRequired',
      'serviceRoleNameDuplicate',
      'serviceRoleTargetRequired',
      'serviceRoleWorshipOrderSwitch',
      'serviceRoleWorshipOrderSwitchHelp',
      'serviceRolePersonSearchLabel',
      'serviceRoleNotListedAction',
      'serviceRoleChooseFromRegistryAction',
      'serviceRolePersonNameLabel',
      'serviceRoleResponsibleHelp',
      'serviceRoleNotesLabel',
      'serviceRoleNotesPlaceholder',
      'serviceRoleDoneAction',
      'collapseAction',
      'dragHandleAria',
      'orderMovedAnnouncement',
      'orderNeedsScaleError',
      'registerFunctionsInDepartmentAction',
      'departmentActionsAria',
      'departmentStillNoVacancies',
      'departmentMenuRemove',
    ] as const;
    keys.forEach((key) => {
      expect(en[key], `en.${key}`).not.toBe(pt[key]);
      expect(es[key], `es.${key}`).not.toBe(pt[key]);
    });
    // Em espanhol, alguns rótulos coincidem com o português.
    expect(pt.serviceRoleGroupSearchLabel).toBe('Grupo · Departamento');
    expect(es.serviceRoleGroupSearchLabel).toBe('Grupo · Departamento');
    expect(en.serviceRoleGroupSearchLabel).toBe('Group · Department');
    expect(es.serviceRoleDepartmentLabel).toBe('Departamento');
    expect(es.addToServiceDepartment).toBe('Departamento');
    expect(es.addToServiceDepartmentSearch).toBe('Buscar departamento');
    expect(pt.useThisScaleChooseAction).toBe('Usar escala');
    expect(es.useThisScaleChooseAction).toBe('Usar escala');
    expect(pt.serviceRoleWorshipOrderSwitch)
      .toBe('Faz parte dos Momentos do culto');
    expect(pt.addToServiceTitle).toBe('Adicionar ao culto');
    expect(pt.orderMovedAnnouncement).toBe('{name} agora é o {order}º momento.');
    expect(pt.confirmRemoveServiceRoleDescription)
      .toBe('A função sai da escala ao salvar.');
    expect(pt.orderStripHelpEditable).toBe(
      'Use as setas para mudar a ordem dos Momentos do culto. A ordem aparece na agenda, no detalhe e na exportação.',
    );
  });

  it('traduz os textos do Card 3 (reuso e retorno) em pt, en e es', () => {
    const keys = [
      'useThisScaleAction',
      'useThisScaleEmpty',
      'useThisScaleLoadError',
      'useThisScaleListLabel',
      'copyAllMonthsAction',
      'copySearchPlaceholder',
      'copyCandidatesEmptySearch',
      'copyCandidatesEmptyGeneral',
      'returnToActivityEditing',
    ] as const;
    keys.forEach((key) => {
      expect(en[key], `en.${key}`).not.toBe(pt[key]);
      expect(es[key], `es.${key}`).not.toBe(pt[key]);
    });
    expect(pt.useThisScaleChooseAction).toBe('Usar escala');
    expect(es.useThisScaleChooseAction).toBe('Usar escala');
  });
});
