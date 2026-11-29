import { describe, expect, it } from 'vitest';
import {
  generateRequestId,
  generateTraceparent,
  withCorrelationHeaders,
} from './trace';

describe('trace', () => {
  it('gera request id de 32 caracteres hexadecimais', () => {
    expect(generateRequestId()).toMatch(/^[0-9a-f]{32}$/);
  });

  it('gera traceparent no formato W3C', () => {
    expect(generateTraceparent()).toMatch(
      /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/,
    );
  });

  it('gera identificadores distintos', () => {
    expect(generateRequestId()).not.toEqual(generateRequestId());
  });

  it('preenche os cabeçalhos de correlação', () => {
    const headers = withCorrelationHeaders({});

    expect(headers['X-Request-ID']).toMatch(/^[0-9a-f]{32}$/);
    expect(headers.traceparent).toMatch(
      /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/,
    );
  });

  it('preserva cabeçalhos já enviados pelo chamador', () => {
    const headers = withCorrelationHeaders({
      'X-Request-ID': 'meu-request-id',
      traceparent: '00-abc-def-01',
    });

    expect(headers['X-Request-ID']).toBe('meu-request-id');
    expect(headers.traceparent).toBe('00-abc-def-01');
  });
});
