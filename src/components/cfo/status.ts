const ENROLLMENT_STATUS_COLORS: Record<string, string> = {
  PENDENTE: 'yellow',
  DEFERIDO: 'teal',
  INDEFERIDO: 'red',
  TRANCADO: 'orange',
  CONCLUIDO: 'blue',
  CANCELADO: 'gray',
};

export function enrollmentStatusColor(status?: string | null): string {
  return ENROLLMENT_STATUS_COLORS[status ?? ''] ?? 'gray';
}

export function enrollmentStatusLabel(status?: string | null): string {
  return (status ?? '').replaceAll('_', ' ');
}
