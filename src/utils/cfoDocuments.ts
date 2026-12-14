import type { CFOEnrollmentDocumentType } from '../types';

export const CFO_DOC_KEYS: CFOEnrollmentDocumentType[] = [
  'rg',
  'cpf',
  'photo',
  'address',
  'baptism',
  'recommendation',
];

const LABEL_KEYS: Record<CFOEnrollmentDocumentType, string> = {
  rg: 'docRg',
  cpf: 'docCpf',
  photo: 'docPhoto',
  address: 'docAddress',
  baptism: 'docBaptism',
  recommendation: 'docRecommendation',
};

export function cfoDocLabel(
  docType: CFOEnrollmentDocumentType,
  translations: Record<string, string>,
): string {
  return translations[LABEL_KEYS[docType]] ?? docType;
}
