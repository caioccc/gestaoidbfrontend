export const STUDENT_CHURCH_OPTIONS = [
  { value: 'MALVINAS', label: 'IDB Malvinas' },
  { value: 'ALUIZIO_CAMPOS', label: 'IDB Aluizio Campos' },
  { value: 'BODOCONGO_3', label: 'IDB Bodocongó 3' },
  { value: 'QUEIMADAS', label: 'IDB Queimadas' },
  { value: 'MULUNGU', label: 'IDB Mulungu' },
];

export function studentChurchLabel(value?: string | null): string {
  return STUDENT_CHURCH_OPTIONS.find((item) => item.value === value)?.label ?? '';
}
