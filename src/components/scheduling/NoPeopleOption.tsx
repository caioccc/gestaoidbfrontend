import React from 'react';
import { IconBuilding } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import StatusBadge from './StatusBadge';
import type { StatusKey } from './statusVisuals';
import type { SchedulingDepartmentAssignmentStatus } from '../../types/scheduling';

interface NoPeopleOptionProps {
  departmentName: string;
  active: boolean;
  status?: SchedulingDepartmentAssignmentStatus | null;
  onActivate: () => void;
  onRemove: () => void;
}

function unitStatusKey(status?: SchedulingDepartmentAssignmentStatus | null): StatusKey {
  if (status === 'CONFIRMED') return 'CONFIRMED';
  if (status === 'ABSENCE_NOTICED') return 'ABSENCE_NOTICED';
  return 'PENDING';
}

/**
 * Seção "Escalar sem nomear pessoas": departamento como unidade,
 * coexistindo com vagas nominais no mesmo culto.
 */
export default function NoPeopleOption({
  departmentName,
  active,
  status,
  onActivate,
  onRemove,
}: NoPeopleOptionProps) {
  const { t } = useLanguage();

  return (
    <div className="sched-no-people" data-testid="no-people-option">
      <span className="sched-no-people-title">
        {t.scheduling.noPeopleOptionTitle}
      </span>
      <div className="sched-no-people-row">
        <span className="sched-icon-box" aria-hidden="true">
          <IconBuilding size={15} />
        </span>
        <span className="sched-unit-info">
          <span className="sched-unit-note">
            {t.scheduling.departmentUnitNote}
          </span>
        </span>
        {active ? (
          <>
            <StatusBadge status={unitStatusKey(status)} />
            <button
              type="button"
              className="sched-btn sched-btn--ghost sched-btn--sm"
              onClick={onRemove}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.removeAction}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="sched-btn sched-btn--secondary sched-btn--sm"
            onClick={onActivate}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.scaleWholeDepartment}
          </button>
        )}
      </div>
    </div>
  );
}
