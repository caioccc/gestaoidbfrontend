import type { Member } from '../types';
import { formatDate, isValidCpf } from './format';

export function cpfDigits(cpf?: string | null): string {
  return (cpf || '').replace(/\D/g, '');
}

/** Mascara apenas CPF completo; incompleto volta como foi cadastrado. */
export function cpfMasked(cpf?: string | null): string {
  const digits = cpfDigits(cpf);
  return digits.length === 11
    ? digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
    : (cpf || '').trim();
}

/** Idade em anos completos a partir de `AAAA-MM-DD`; `null` sem data válida. */
export function ageFrom(birth?: string | null, today = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(birth || '');
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const before = today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  const age = today.getFullYear() - year - (before ? 1 : 0);
  return age >= 0 ? age : null;
}

type Source = Pick<
  Member,
  'name' | 'cpf' | 'rg' | 'birth_date' | 'mother_name' | 'father_name'
>;

/** Junta `Rótulo: valor`, omitindo o que não está cadastrado (nada é inferido). */
function block(pairs: [string, string][]): string {
  return pairs
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`)
    .join(' | ');
}

export function verificationData(member: Source) {
  const name = (member.name || '').trim();
  const cpf = cpfMasked(member.cpf);
  const birth = member.birth_date ? formatDate(member.birth_date) : '';
  const mother = (member.mother_name || '').trim();
  const father = (member.father_name || '').trim();
  const rg = (member.rg || '').trim();
  return {
    name,
    upperName: name.toLocaleUpperCase('pt-BR'),
    cpf,
    cpfDigits: cpfDigits(member.cpf),
    cpfInvalid: !!cpf && !isValidCpf(cpf),
    birth,
    mother,
    father,
    summary: block([['Nome', name], ['CPF', cpf], ['Nasc.', birth], ['Mãe', mother]]),
    filiation: block([
      ['Nome', name], ['Nasc.', birth], ['Mãe', mother], ['Pai', father], ['RG', rg], ['CPF', cpf],
    ]),
    missing: (
      [['cpf', cpf], ['birth', birth], ['mother', mother]] as const
    ).filter(([, value]) => !value).map(([key]) => key),
  };
}
