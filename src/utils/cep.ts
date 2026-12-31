import { onlyDigits } from './format';

export interface CepAddress {
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

export async function lookupCep(value: string): Promise<CepAddress | null> {
  const digits = onlyDigits(value);
  if (digits.length !== 8) return null;
  const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
  if (!response.ok) return null;
  const data = await response.json();
  if (data.erro) return null;
  return {
    street: data.logradouro ?? '',
    neighborhood: data.bairro ?? '',
    city: data.localidade ?? '',
    state: data.uf ?? '',
  };
}
