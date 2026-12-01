/**
 * Marcador local (não contém token nem PII) para reexibir a confirmação se a
 * pessoa atualizar `/cartao` depois da troca e antes de confirmar. A
 * credencial real continua sendo o cookie HttpOnly de pré-confirmação.
 */
const KEY = 'idb_card_pending_confirmation';

export function markPendingConfirmation(): void {
  try {
    window.sessionStorage.setItem(KEY, '1');
  } catch {
    // armazenamento indisponível: a confirmação segue apenas na página atual
  }
}

export function clearPendingConfirmation(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // nada a fazer
  }
}

export function hasPendingConfirmation(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
