import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { CardConfig } from '../types';

export function memberCardFileName(name: string): string {
  const safe = name
    .trim()
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '_');
  return `carteirinha_${safe || 'membro'}`;
}

export function memberQrFileName(name: string): string {
  const safe = name
    .trim()
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '_');
  return `qr_${safe || 'membro'}`;
}

export function cardValidityDate(config?: CardConfig): Date {
  const until = config?.card_valid_until;
  if (until) {
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(until);
    if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(until);
    if (br) return new Date(Number(br[3]), Number(br[2]) - 1, Number(br[1]));
  }
  return new Date(new Date().getFullYear(), 11, 31);
}

export function formatCardDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${date.getFullYear()}`;
}

export function memberQrValidationUrl(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/validar/${encodeURIComponent(code)}`;
}

export function parseQrCode(value: string): string {
  const text = (value || '').trim();
  if (!text) return '';
  try {
    const url = new URL(text);
    const parts = url.pathname.split('/').filter(Boolean);
    return decodeURIComponent(parts[parts.length - 1] || '')
      .replace(/\s+/g, '')
      .toUpperCase();
  } catch {
    return text
      .replace(/^.*\//, '')
      .replace(/\s+/g, '')
      .toUpperCase();
  }
}

export interface VcfMemberData {
  name: string;
  phone?: string | null;
  photo?: string | null;
  note?: string;
}

function vcfEscape(value: string): string {
  return (value || '')
    .replace(/\\/g, '\\\\')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
    .replace(/\r?\n/g, '\\n');
}

export function buildVcf(member: VcfMemberData, photoDataUrl?: string | null): string {
  const lines: string[] = ['BEGIN:VCARD', 'VERSION:3.0'];
  lines.push(`N:${vcfEscape(member.name)}`);
  lines.push(`FN:${vcfEscape(member.name)}`);
  if (member.phone) {
    const digits = (member.phone || '').replace(/\D/g, '');
    if (digits) lines.push(`TEL;TYPE=CELL:${digits}`);
  }
  if (photoDataUrl && photoDataUrl.startsWith('data:')) {
    const [header, b64] = photoDataUrl.split(',');
    const photoType = (header.match(/image\/([a-zA-Z0-9+]+)/) || [])[1];
    if (b64) lines.push(`PHOTO;ENCODING=b;TYPE=${(photoType || 'JPEG').toUpperCase()}:${b64}`);
  }
  if (member.note) lines.push(`NOTE:${vcfEscape(member.note)}`);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

function readAsDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export const IMAGE_WAIT_TIMEOUT_MS = 15000;

function captureImages(node: HTMLElement): HTMLImageElement[] {
  return Array.from(node.querySelectorAll('img')).filter((img) =>
    Boolean(img.getAttribute('src'))
  );
}

function settleImage(
  img: HTMLImageElement,
  timeoutMs: number
): Promise<void> {
  const decode = () =>
    img.decode ? img.decode().catch(() => undefined) : Promise.resolve();
  const failed = () => {
    img.dataset.captureFailed = '1';
    return Promise.resolve();
  };
  if (img.complete) {
    if (img.naturalWidth > 0) return decode();
    return failed();
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    let timer: number | undefined;
    function finish(ok: boolean) {
      if (settled) return;
      settled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      if (!ok) img.dataset.captureFailed = '1';
      resolve();
    }
    function onLoad() {
      finish(true);
    }
    function onError() {
      finish(false);
    }
    timer = window.setTimeout(() => finish(false), timeoutMs);
    img.addEventListener('load', onLoad);
    img.addEventListener('error', onError);
  }).then(decode);
}

/** Aguarda todas as imagens do nó estarem carregadas e decodificadas. */
export async function waitForImages(
  node: HTMLElement,
  timeoutMs: number = IMAGE_WAIT_TIMEOUT_MS
): Promise<void> {
  const images = captureImages(node);
  await Promise.all(images.map((img) => settleImage(img, timeoutMs)));
}

/** Força uma nova tentativa de carregamento das imagens do nó. */
export function reloadNodeImages(node: HTMLElement): void {
  for (const img of captureImages(node)) {
    const current = img.getAttribute('src') || '';
    if (!current || current.startsWith('data:')) continue;
    try {
      const url = new URL(current, window.location.href);
      url.searchParams.set('retry', String(Date.now()));
      img.setAttribute('src', url.toString());
    } catch {
      img.setAttribute('src', current);
    }
  }
}

async function imageSrcToDataUrl(src: string): Promise<string> {
  if (src.startsWith('data:')) return src;
  const response = await fetch(src, { cache: 'force-cache' });
  if (!response.ok) throw new Error('image-fetch');
  const dataUrl = await readAsDataUrl(await response.blob());
  if (!dataUrl) throw new Error('image-read');
  return dataUrl;
}

/**
 * Pré-carrega as imagens do nó e as troca por data URLs durante a captura.
 *
 * Devolve a função de restauração. Assim o html-to-image não precisa buscar
 * a foto no exato momento do clique, eliminando a corrida que gerava PDF
 * vazio em conexões lentas.
 */
export async function prepareImagesForCapture(
  node: HTMLElement,
  timeoutMs: number = IMAGE_WAIT_TIMEOUT_MS
): Promise<() => void> {
  await waitForImages(node, timeoutMs);
  const restores: (() => void)[] = [];
  const restore = () => {
    while (restores.length) restores.pop()?.();
  };
  let needsRerender = false;
  for (const img of captureImages(node)) {
    const original = img.getAttribute('src') || '';
    if (!original || original.startsWith('data:')) continue;
    if (img.dataset.captureFailed === '1' || img.naturalWidth === 0) {
      img.dataset.captureFailed = '1';
      img.dispatchEvent(new Event('error'));
      needsRerender = true;
      continue;
    }
    try {
      const dataUrl = await imageSrcToDataUrl(original);
      restores.push(() => img.setAttribute('src', original));
      img.setAttribute('src', dataUrl);
    } catch {
      img.dataset.captureFailed = '1';
      img.dispatchEvent(new Event('error'));
      needsRerender = true;
    }
  }
  if (needsRerender) {
    await new Promise((resolve) =>
      window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))
    );
  }
  return restore;
}

async function captureNodeToPng(
  node: HTMLElement,
  pixelRatio: number
): Promise<string> {
  await awaitCaptureReady();
  const restore = await prepareImagesForCapture(node);
  try {
    return await toPng(node, { pixelRatio });
  } finally {
    restore();
  }
}

export async function downloadVcf(member: VcfMemberData): Promise<void> {
  let photoDataUrl: string | null = null;
  try {
    if (member.photo) {
      const res = await fetch(member.photo);
      if (res.ok) photoDataUrl = await readAsDataUrl(await res.blob());
    }
  } catch {
    photoDataUrl = null;
  }
  const text = buildVcf(member, photoDataUrl);
  const blob = new Blob([text], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const baseName = (member.name || 'contato')
    .trim()
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '_');
  const link = document.createElement('a');
  link.href = url;
  link.download = `${baseName || 'contato'}.vcf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadElementPng(
  node: HTMLElement,
  filename: string
): Promise<void> {
  const dataUrl = await captureNodeToPng(node, 3);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function downloadMemberCardPairPng(
  node: HTMLElement,
  name: string
): Promise<void> {
  const dataUrl = await captureNodeToPng(node, 2);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${memberCardFileName(name)}.png`;
  link.click();
}

export async function downloadMemberCardPairPdf(
  node: HTMLElement,
  name: string
): Promise<void> {
  const dataUrl = await captureNodeToPng(node, 2);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const imgWidth = 120;
  const aspect = node.offsetHeight / node.offsetWidth || 514 / 400;
  const imgHeight = imgWidth * aspect;
  pdf.addImage(dataUrl, 'PNG', (210 - imgWidth) / 2, (297 - imgHeight) / 2, imgWidth, imgHeight);
  pdf.save(`${memberCardFileName(name)}.pdf`);
}

export async function printMemberCardPair(
  node: HTMLElement,
  title: string
): Promise<void> {
  const dataUrl = await captureNodeToPng(node, 2);
  const printWindow = window.open('', '_blank', 'width=700,height=900');
  if (!printWindow) return;
  printWindow.document.write(
    `<html><head><title>${title}</title>` +
      '<style>@page{margin:0}html,body{margin:0;padding:0}' +
      'body{display:flex;align-items:center;justify-content:center;min-height:100vh;background:#e9ecef}' +
      'img{width:100%;max-width:420px;height:auto;box-shadow:0 4px 12px rgba(0,0,0,.3)}' +
      '</style></head><body onload="window.print()"><img src="' +
      dataUrl +
      '" /></body></html>'
  );
  printWindow.document.close();
}

const asElements = (nodes: (HTMLElement | null)[]): HTMLElement[] =>
  nodes.filter((n): n is HTMLElement => !!n);

async function awaitCaptureReady(): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await new Promise((resolve) =>
    window.requestAnimationFrame(() => resolve(null))
  );
}

export async function exportMemberCardPairsPdf(
  nodes: (HTMLElement | null)[],
  fileName: string
): Promise<void> {
  const list = asElements(nodes);
  if (!list.length) throw new Error('Nenhuma carteirinha disponível para captura');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let added = 0;
  for (let i = 0; i < list.length; i++) {
    const node = list[i];
    try {
      const dataUrl = await captureNodeToPng(node, 2);
      if (added > 0) pdf.addPage();
      const imgWidth = 150;
      const aspect = node.offsetHeight / node.offsetWidth || 514 / 400;
      const imgHeight = imgWidth * aspect;
      pdf.addImage(dataUrl, 'PNG', (210 - imgWidth) / 2, (297 - imgHeight) / 2, imgWidth, imgHeight);
      added += 1;
    } catch {
      // pula carteirinha com falha de captura para não abortar o lote
    }
  }
  if (!added) throw new Error('Nenhuma carteirinha disponível para captura');
  pdf.save(`${fileName}.pdf`);
}

const GRID_COLS = 3;
const GRID_ROWS = 4;
const FACE_ASPECT = 250 / 400;

async function drawFacesPages(pdf: jsPDF, nodes: HTMLElement[]): Promise<number> {
  const margin = 10;
  const gap = 3;
  const cellW = (210 - margin * 2 - gap * (GRID_COLS - 1)) / GRID_COLS;
  const cellH = cellW * FACE_ASPECT;
  let col = 0;
  let row = 0;
  let count = 0;
  let pageSlots = 0;
  for (let i = 0; i < nodes.length; i++) {
    try {
      const dataUrl = await captureNodeToPng(nodes[i], 2);
      if (count > 0 && pageSlots % (GRID_COLS * GRID_ROWS) === 0) {
        pdf.addPage();
        col = 0;
        row = 0;
      }
      pdf.addImage(
        dataUrl,
        'PNG',
        margin + col * (cellW + gap),
        margin + row * (cellH + gap),
        cellW,
        cellH
      );
      count += 1;
      pageSlots += 1;
      col += 1;
      if (col === GRID_COLS) {
        col = 0;
        row += 1;
      }
    } catch {
      // pula carteirinha com falha de captura para não abortar o lote
    }
  }
  return count;
}

export async function exportMemberCardFacesGridPdf(
  frontNodes: (HTMLElement | null)[],
  backNodes: (HTMLElement | null)[],
  fileName: string
): Promise<void> {
  const fronts = asElements(frontNodes);
  const backs = asElements(backNodes);
  if (!fronts.length && !backs.length) {
    throw new Error('Nenhuma carteirinha disponível para captura');
  }
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const frontCount = await drawFacesPages(pdf, fronts);
  if (backs.length) {
    if (frontCount > 0) pdf.addPage();
    const backCount = await drawFacesPages(pdf, backs);
    if (frontCount === 0 && backCount === 0) {
      throw new Error('Nenhuma carteirinha disponível para captura');
    }
  } else if (frontCount === 0) {
    throw new Error('Nenhuma carteirinha disponível para captura');
  }
  pdf.save(`${fileName}.pdf`);
}

export async function printMemberCards(
  nodes: (HTMLElement | null)[],
  title: string
): Promise<void> {
  const list = asElements(nodes);
  if (!list.length) throw new Error('Nenhuma carteirinha disponível para captura');
  const urls: string[] = [];
  for (const node of list) {
    try {
      urls.push(await captureNodeToPng(node, 2));
    } catch {
      // pula carteirinha com falha de captura para não abortar o lote
    }
  }
  if (!urls.length) throw new Error('Nenhuma carteirinha disponível para captura');
  const printWindow = window.open('', '_blank', 'width=700,height=900');
  if (!printWindow) return;
  const sheets = urls
    .map((u) => `<div class="sheet"><img src="${u}" alt="" /></div>`)
    .join('');
  printWindow.document.write(
    `<html><head><title>${title}</title>` +
      '<style>@page{margin:6mm}html,body{margin:0;padding:0;background:#e9ecef}' +
      '.sheet{text-align:center;page-break-after:always}' +
      '.sheet:last-child{page-break-after:auto}' +
      'img{width:65mm;box-shadow:0 3px 10px rgba(0,0,0,.3)}' +
      '</style></head><body onload="window.print()">' +
      sheets +
      '</body></html>'
  );
  printWindow.document.close();
}