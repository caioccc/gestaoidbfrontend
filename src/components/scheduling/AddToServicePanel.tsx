import React, { useEffect, useRef, useState } from 'react';
import { TextInput } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { SchedulingDepartment } from '../../types/scheduling';
import type { ServiceRoleDraft } from './serviceRoleDrafts';

interface AddToServicePanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: ServiceRoleDraft[];
  departments: SchedulingDepartment[];
  inScaleDepartmentIds: Set<number>;
  canManageRoles: boolean;
  canManageScale: boolean;
  onAddSuggestion: (name: string) => void;
  onAddRole: (name: string) => void;
  onAddDepartment: (departmentId: number) => void;
}

/**
 * Painel único "Adicionar ao culto": sugestões (Dirigente, Preletor,
 * Ofertório), outra função de culto (com validação inline) e departamento
 * (marcado "Na escala"; pode adicionar vários sem fechar). Fecha com
 * "Concluir" e devolve o foco ao gatilho.
 */
export default function AddToServicePanel({
  open,
  onOpenChange,
  roles,
  departments,
  inScaleDepartmentIds,
  canManageRoles,
  canManageScale,
  onAddSuggestion,
  onAddRole,
  onAddDepartment,
}: AddToServicePanelProps) {
  const { t } = useLanguage();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleError, setNewRoleError] = useState('');
  const [departmentSearch, setDepartmentSearch] = useState('');

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      triggerRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  const existingNames = new Set(
    roles.map((role) => role.name.trim().toLowerCase()).filter(Boolean),
  );
  const suggestions = [
    t.scheduling.serviceRoleDirigenteName,
    t.scheduling.serviceRolePreletorName,
    t.scheduling.serviceRoleOfertorioName,
  ];
  const normalizedSearch = departmentSearch.trim().toLowerCase();
  const visibleDepartments = departments.filter((department) => (
    !normalizedSearch
    || department.name.toLowerCase().includes(normalizedSearch)
  ));

  const submitNewRole = () => {
    const name = newRoleName.trim();
    if (!name) {
      setNewRoleError(t.scheduling.serviceRoleNameRequired);
      return;
    }
    if (existingNames.has(name.toLowerCase())) {
      setNewRoleError(t.scheduling.serviceRoleNameDuplicate);
      return;
    }
    setNewRoleError('');
    setNewRoleName('');
    onAddRole(name);
  };

  const close = () => {
    onOpenChange(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="sched-add-to-service" data-testid="add-to-service">
      <button
        ref={triggerRef}
        type="button"
        className="sched-btn sched-btn--secondary sched-add-to-service-trigger"
        aria-expanded={open}
        aria-controls="add-to-service-panel"
        onClick={() => onOpenChange(!open)}
        style={{ minHeight: 48 }}
      >
        <IconPlus size={16} aria-hidden="true" />
        {t.scheduling.addToServiceTitle}
      </button>

      {open ? (
        <div
          id="add-to-service-panel"
          className="sched-add-to-service-panel"
          data-testid="add-to-service-panel"
        >
          <div className="sched-add-to-service-head">
            <span className="sched-role-title" style={{ margin: 0 }}>
              {t.scheduling.addToServiceTitle}
            </span>
            <button
              type="button"
              className="sched-btn sched-btn--ghost sched-btn--sm"
              onClick={close}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.addToServiceDoneAction}
            </button>
          </div>

          {canManageRoles ? (
            <>
              <div className="sched-add-to-service-section">
                <span className="sched-field-label">
                  {t.scheduling.addToServiceSuggestions}
                </span>
                <div className="sched-chip-row">
                  {suggestions.map((name) => {
                    const present = existingNames.has(name.toLowerCase());
                    return (
                      <button
                        key={name}
                        type="button"
                        className="sched-btn sched-btn--ghost sched-btn--sm"
                        disabled={present}
                        onClick={() => onAddSuggestion(name)}
                        style={{ minHeight: 48 }}
                      >
                        {present
                          ? `${name} · ${t.scheduling.addToServiceAlreadyInService}`
                          : t.scheduling.addToServiceAddSuggestionAction
                            .replace('{name}', name)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sched-add-to-service-section">
                <span className="sched-field-label">
                  {t.scheduling.addToServiceOtherRole}
                </span>
                <div className="sched-add-to-service-row">
                  <TextInput
                    label={t.scheduling.serviceRoleName}
                    value={newRoleName}
                    onChange={(event) => {
                      setNewRoleName(event.currentTarget.value);
                      if (newRoleError) setNewRoleError('');
                    }}
                    maxLength={100}
                    size="md"
                    classNames={{
                      label: 'sched-field-label',
                      input: 'sched-input',
                    }}
                    aria-invalid={newRoleError ? true : undefined}
                    aria-describedby={
                      newRoleError ? 'add-to-service-role-error' : undefined
                    }
                  />
                  <button
                    type="button"
                    className="sched-btn sched-btn--secondary"
                    onClick={submitNewRole}
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.addToServiceAddAction}
                  </button>
                </div>
                {newRoleError ? (
                  <p
                    id="add-to-service-role-error"
                    className="sched-field-error"
                    role="alert"
                  >
                    {newRoleError}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}

          {canManageScale ? (
            <div className="sched-add-to-service-section">
              <span className="sched-field-label">
                {t.scheduling.addToServiceDepartment}
              </span>
              <TextInput
                label={t.scheduling.addToServiceDepartmentSearch}
                value={departmentSearch}
                onChange={(event) => {
                  setDepartmentSearch(event.currentTarget.value);
                }}
                size="md"
                classNames={{
                  label: 'sched-field-label',
                  input: 'sched-input',
                }}
              />
              <div className="sched-add-to-service-departments">
                {visibleDepartments.map((department) => {
                  const inScale = inScaleDepartmentIds.has(department.id);
                  return (
                    <button
                      key={department.id}
                      type="button"
                      className="sched-add-to-service-dept"
                      disabled={inScale}
                      onClick={() => onAddDepartment(department.id)}
                      style={{ minHeight: 48 }}
                    >
                      <span>{department.name}</span>
                      {inScale ? (
                        <span className="sched-tag sched-tag--soft">
                          {t.scheduling.addToServiceInScale}
                        </span>
                      ) : (
                        <IconPlus size={14} aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
