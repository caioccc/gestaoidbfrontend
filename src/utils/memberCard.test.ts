import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  prepareImagesForCapture,
  reloadNodeImages,
  waitForImages,
} from './memberCard';

function makeImage(src = 'https://example.invalid/photo.png') {
  const img = document.createElement('img');
  img.setAttribute('src', src);
  document.body.appendChild(img);
  return img;
}

function setImageState(
  img: HTMLImageElement,
  complete: boolean,
  naturalWidth: number
) {
  Object.defineProperty(img, 'complete', {
    configurable: true,
    value: complete,
  });
  Object.defineProperty(img, 'naturalWidth', {
    configurable: true,
    value: naturalWidth,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('waitForImages', () => {
  it('resolve imediatamente quando o nó não tem imagens', async () => {
    await expect(waitForImages(document.createElement('div'))).resolves.toBeUndefined();
  });

  it('resolve quando a imagem já está carregada', async () => {
    const host = document.createElement('div');
    const img = makeImage();
    setImageState(img, true, 120);
    host.appendChild(img);

    await expect(waitForImages(host)).resolves.toBeUndefined();
  });

  it('aguarda o evento de carregamento da imagem pendente', async () => {
    const host = document.createElement('div');
    const img = makeImage();
    setImageState(img, false, 0);
    host.appendChild(img);

    const pending = waitForImages(host, 1000);
    setImageState(img, true, 120);
    img.dispatchEvent(new Event('load'));

    await expect(pending).resolves.toBeUndefined();
  });

  it('rejeita quando a imagem falha', async () => {
    const host = document.createElement('div');
    const img = makeImage();
    setImageState(img, false, 0);
    host.appendChild(img);

    const pending = waitForImages(host, 1000);
    img.dispatchEvent(new Event('error'));

    await expect(pending).rejects.toThrow('image-error');
  });

  it('rejeita quando o carregamento estoura o tempo limite', async () => {
    const host = document.createElement('div');
    const img = makeImage();
    setImageState(img, false, 0);
    host.appendChild(img);

    await expect(waitForImages(host, 10)).rejects.toThrow('image-timeout');
  });
});

describe('prepareImagesForCapture', () => {
  it('troca a imagem por data URL e restaura a origem', async () => {
    const host = document.createElement('div');
    const img = makeImage('https://example.invalid/photo.png');
    setImageState(img, true, 120);
    host.appendChild(img);
    const blob = new Blob(['pixels'], { type: 'image/png' });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => blob,
    });
    vi.stubGlobal('fetch', fetchMock);

    const restore = await prepareImagesForCapture(host);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.invalid/photo.png',
      { cache: 'force-cache' }
    );
    expect(img.getAttribute('src')).toMatch(/^data:image\/png;base64,/);

    restore();
    expect(img.getAttribute('src')).toBe('https://example.invalid/photo.png');
  });

  it('não busca de novo imagens que já são data URLs', async () => {
    const host = document.createElement('div');
    const img = makeImage('data:image/png;base64,AAAA');
    setImageState(img, true, 120);
    host.appendChild(img);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const restore = await prepareImagesForCapture(host);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(img.getAttribute('src')).toBe('data:image/png;base64,AAAA');
    restore();
    expect(img.getAttribute('src')).toBe('data:image/png;base64,AAAA');
  });

  it('restaura a origem e falha quando a busca da imagem não funciona', async () => {
    const host = document.createElement('div');
    const img = makeImage('https://example.invalid/photo.png');
    setImageState(img, true, 120);
    host.appendChild(img);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, blob: async () => new Blob() })
    );

    await expect(prepareImagesForCapture(host)).rejects.toThrow('image-fetch');
    expect(img.getAttribute('src')).toBe('https://example.invalid/photo.png');
  });
});

describe('reloadNodeImages', () => {
  it('adiciona um parâmetro de nova tentativa às imagens externas', () => {
    const host = document.createElement('div');
    const img = makeImage('https://example.invalid/photo.png');
    host.appendChild(img);

    reloadNodeImages(host);

    expect(img.getAttribute('src')).toContain('retry=');
  });
});
