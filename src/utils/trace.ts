/** Correlação W3C `traceparent` + `X-Request-ID` no cliente HTTP. */

function randomHex(byteLength: number): string {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject?.getRandomValues) {
    const bytes = new Uint8Array(byteLength);
    cryptoObject.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  let fallback = '';
  for (let index = 0; index < byteLength * 2; index += 1) {
    fallback += Math.floor(Math.random() * 16).toString(16);
  }
  return fallback;
}

export function generateRequestId(): string {
  return randomHex(16);
}

export function generateTraceparent(): string {
  // version 00, trace-id (16 bytes), span-id (8 bytes), flags amostradas.
  return `00-${randomHex(16)}-${randomHex(8)}-01`;
}

/** Preenche os cabeçalhos de correlação sem sobrescrever valores existentes. */
export function withCorrelationHeaders(
  headers: Record<string, unknown> = {},
): Record<string, unknown> {
  if (!headers['X-Request-ID']) {
    headers['X-Request-ID'] = generateRequestId();
  }
  if (!headers.traceparent) {
    headers.traceparent = generateTraceparent();
  }
  return headers;
}
