import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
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
  const failed = (reason = 'image-error') => {
    img.dataset.captureFailed = '1';
    return Promise.reject(new Error(reason));
  };
  if (img.complete) {
    if (img.naturalWidth > 0) {
      delete img.dataset.captureFailed;
      return decode();
    }
    return failed();
  }
  return new Promise<void>((resolve, reject) => {
    let settled = false;
    let timer: number | undefined;
    function finish(ok: boolean, reason = 'image-error') {
      if (settled) return;
      settled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      if (ok) {
        delete img.dataset.captureFailed;
        resolve();
      } else {
        img.dataset.captureFailed = '1';
        reject(new Error(reason));
      }
    }
    function onLoad() {
      finish(true);
    }
    function onError() {
      finish(false);
    }
    timer = window.setTimeout(() => finish(false, 'image-timeout'), timeoutMs);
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
  const results = await Promise.allSettled(
    images.map((img) => settleImage(img, timeoutMs))
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (failure?.status === 'rejected') throw failure.reason;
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
  const restores: (() => void)[] = [];
  const restore = () => {
    while (restores.length) restores.pop()?.();
  };
  try {
    await waitForImages(node, timeoutMs);
    for (const img of captureImages(node)) {
      const original = img.getAttribute('src') || '';
      if (!original || original.startsWith('data:')) continue;
      if (img.dataset.captureFailed === '1' || img.naturalWidth === 0) {
        throw new Error('image-error');
      }
      const dataUrl = await imageSrcToDataUrl(original);
      restores.push(() => img.setAttribute('src', original));
      img.setAttribute('src', dataUrl);
    }
    return restore;
  } catch (error) {
    restore();
    throw error;
  }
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
  const dataUrl = await captureNodeToPng(node, 3);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${memberCardFileName(name)}.png`;
  link.click();
}

export async function downloadMemberCardPairPdf(
  frontNode: HTMLElement,
  backNode: HTMLElement | null,
  name: string
): Promise<void> {
  const frontUrl = await captureFace(frontNode);
  const backUrl = await captureFace(backNode);
  if (!frontUrl && !backUrl) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CARD_MM_W, CARD_MM_H] });
  let added = 0;
  if (frontUrl) {
    pdf.addImage(frontUrl, 'PNG', 0, 0, CARD_MM_W, CARD_MM_H);
    added += 1;
  }
  if (backUrl) {
    if (added > 0) pdf.addPage([CARD_MM_W, CARD_MM_H], 'landscape');
    pdf.addImage(backUrl, 'PNG', 0, 0, CARD_MM_W, CARD_MM_H);
    added += 1;
  }
  pdf.save(`${memberCardFileName(name)}.pdf`);
}

export async function printMemberCardPair(
  frontNode: HTMLElement,
  backNode: HTMLElement | null,
  title: string
): Promise<void> {
  const frontUrl = await captureFace(frontNode);
  const backUrl = await captureFace(backNode);
  const urls = [frontUrl, backUrl].filter((u): u is string => !!u);
  if (!urls.length) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const printWindow = window.open('', '_blank', 'width=500,height=400');
  if (!printWindow) return;
  const sheets = urls
    .map((u) => `<div class="sheet"><img src="${u}" alt="" /></div>`)
    .join('');
  printWindow.document.write(
    `<!doctype html><html><head><meta charset="utf-8" /><title>${title}</title>` +
      '<style>' +
      `@page{size:${CARD_MM_W}mm ${CARD_MM_H}mm;margin:0}` +
      'html,body{margin:0;padding:0;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}' +
      `body{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}` +
      `.sheet{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm;page-break-after:always;break-after:page;break-inside:avoid;overflow:hidden}` +
      `@media print{html,body{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}.sheet{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}}` +
      '.sheet:last-child{page-break-after:auto;break-after:auto}' +
      `img{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm;display:block;object-fit:contain;print-color-adjust:exact;-webkit-print-color-adjust:exact}` +
      '</style></head><body onload="window.print()">' +
      sheets +
      '</body></html>'
  );
  printWindow.document.close();
}

const asElements = (nodes: (HTMLElement | null)[]): HTMLElement[] =>
  nodes.filter((n): n is HTMLElement => !!n);

function safeFilePart(value: string, fallback: string): string {
  const safe = (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return safe || fallback;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const CARD_MM_W = 88;
export const CARD_MM_H = 54;

async function awaitCaptureReady(): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await new Promise((resolve) =>
    window.requestAnimationFrame(() => resolve(null))
  );
}

async function captureFace(node: HTMLElement | null | undefined): Promise<string | null> {
  if (!node) return null;
  try {
    return await captureNodeToPng(node, 3);
  } catch {
    return null;
  }
}

export async function exportMemberCardPairsPdf(
  frontNodes: (HTMLElement | null)[],
  backNodesOrFileName: (HTMLElement | null)[] | string,
  fileNameMaybe?: string
): Promise<void> {
  // Compat: (pairNodes, fileName) legacy call -> render each pair node as a single 88x54-ish face is not correct;
  // instead treat as fronts-only when second arg is a string.
  let fronts: (HTMLElement | null)[] = frontNodes;
  let backs: (HTMLElement | null)[] = [];
  let fileName = '';
  if (typeof backNodesOrFileName === 'string') {
    fileName = backNodesOrFileName;
    backs = [];
  } else {
    backs = backNodesOrFileName;
    fileName = fileNameMaybe || 'carteirinhas';
  }
  const total = Math.max(fronts.length, backs.length);
  if (total === 0) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CARD_MM_W, CARD_MM_H] });
  let added = 0;
  for (let i = 0; i < total; i++) {
    const frontUrl = await captureFace(fronts[i]);
    const backUrl = await captureFace(backs[i]);
    if (!frontUrl && !backUrl) continue;
    if (frontUrl) {
      if (added > 0) pdf.addPage([CARD_MM_W, CARD_MM_H], 'landscape');
      pdf.addImage(frontUrl, 'PNG', 0, 0, CARD_MM_W, CARD_MM_H);
      added += 1;
    }
    if (backUrl) {
      if (added > 0) pdf.addPage([CARD_MM_W, CARD_MM_H], 'landscape');
      pdf.addImage(backUrl, 'PNG', 0, 0, CARD_MM_W, CARD_MM_H);
      added += 1;
    }
  }
  if (!added) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  pdf.save(`${fileName}.pdf`);
}

const GRID_COLS = 2;
const GRID_ROWS = 4;

async function drawFacesPages(pdf: jsPDF, nodes: HTMLElement[]): Promise<number> {
  const gap = 4;
  const cellW = CARD_MM_W;
  const cellH = CARD_MM_H;
  const gridW = GRID_COLS * cellW + gap * (GRID_COLS - 1);
  const gridH = GRID_ROWS * cellH + gap * (GRID_ROWS - 1);
  const offsetX = (210 - gridW) / 2;
  const offsetY = (297 - gridH) / 2;
  let col = 0;
  let row = 0;
  let count = 0;
  let pageSlots = 0;
  for (let i = 0; i < nodes.length; i++) {
    try {
      const dataUrl = await captureNodeToPng(nodes[i], 3);
      if (count > 0 && pageSlots % (GRID_COLS * GRID_ROWS) === 0) {
        pdf.addPage();
        col = 0;
        row = 0;
      }
      pdf.addImage(
        dataUrl,
        'PNG',
        offsetX + col * (cellW + gap),
        offsetY + row * (cellH + gap),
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
      // pula carteirinha com falha de captura para n?o abortar o lote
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
    throw new Error('Nenhuma carteirinha dispon?vel para captura');
  }
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const frontCount = await drawFacesPages(pdf, fronts);
  if (backs.length) {
    if (frontCount > 0) pdf.addPage();
    const backCount = await drawFacesPages(pdf, backs);
    if (frontCount === 0 && backCount === 0) {
      throw new Error('Nenhuma carteirinha dispon?vel para captura');
    }
  } else if (frontCount === 0) {
    throw new Error('Nenhuma carteirinha dispon?vel para captura');
  }
  pdf.save(`${fileName}.pdf`);
}

export async function printMemberCards(
  frontNodes: (HTMLElement | null)[],
  backNodes: (HTMLElement | null)[],
  title: string
): Promise<void> {
  const total = Math.max(frontNodes.length, backNodes.length);
  if (total === 0) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const urls: string[] = [];
  for (let i = 0; i < total; i++) {
    const frontUrl = await captureFace(frontNodes[i]);
    const backUrl = await captureFace(backNodes[i]);
    if (frontUrl) urls.push(frontUrl);
    if (backUrl) urls.push(backUrl);
  }
  if (!urls.length) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const printWindow = window.open('', '_blank', 'width=500,height=400');
  if (!printWindow) return;
  const sheets = urls
    .map((u) => `<div class="sheet"><img src="${u}" alt="" /></div>`)
    .join('');
  printWindow.document.write(
    `<!doctype html><html><head><meta charset="utf-8" /><title>${title}</title>` +
      '<style>' +
      `@page{size:${CARD_MM_W}mm ${CARD_MM_H}mm;margin:0}` +
      'html,body{margin:0;padding:0;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}' +
      `body{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}` +
      `.sheet{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm;page-break-after:always;break-after:page;break-inside:avoid;overflow:hidden}` +
      `@media print{html,body{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}.sheet{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}}` +
      '.sheet:last-child{page-break-after:auto;break-after:auto}' +
      `img{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm;display:block;object-fit:contain;print-color-adjust:exact;-webkit-print-color-adjust:exact}` +
      '</style></head><body onload="window.print()">' +
      sheets +
      '</body></html>'
  );
  printWindow.document.close();
}

export async function exportMemberCardFrontsSingleBackPdf(
  frontNodes: (HTMLElement | null)[],
  backNode: HTMLElement | null,
  fileName: string
): Promise<void> {
  const fronts = asElements(frontNodes);
  if (!fronts.length) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CARD_MM_W, CARD_MM_H] });
  let added = 0;
  for (const node of fronts) {
    const url = await captureFace(node);
    if (!url) continue;
    if (added > 0) pdf.addPage([CARD_MM_W, CARD_MM_H], 'landscape');
    pdf.addImage(url, 'PNG', 0, 0, CARD_MM_W, CARD_MM_H);
    added += 1;
  }
  const backUrl = await captureFace(backNode);
  if (backUrl) {
    if (added > 0) pdf.addPage([CARD_MM_W, CARD_MM_H], 'landscape');
    pdf.addImage(backUrl, 'PNG', 0, 0, CARD_MM_W, CARD_MM_H);
    added += 1;
  }
  if (!added) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  pdf.save(`${fileName}.pdf`);
}

export async function exportMemberCardFrontsGridSingleBackPdf(
  frontNodes: (HTMLElement | null)[],
  backNode: HTMLElement | null,
  fileName: string
): Promise<void> {
  const fronts = asElements(frontNodes);
  if (!fronts.length && !backNode) {
    throw new Error('Nenhuma carteirinha dispon?vel para captura');
  }
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const frontCount = await drawFacesPages(pdf, fronts);
  const backUrl = await captureFace(backNode);
  if (backUrl) {
    if (frontCount > 0) pdf.addPage();
    const gap = 4;
    const gridW = GRID_COLS * CARD_MM_W + gap * (GRID_COLS - 1);
    const gridH = GRID_ROWS * CARD_MM_H + gap * (GRID_ROWS - 1);
    const offsetX = (210 - gridW) / 2;
    const offsetY = (297 - gridH) / 2;
    pdf.addImage(backUrl, 'PNG', offsetX, offsetY, CARD_MM_W, CARD_MM_H);
  } else if (frontCount === 0) {
    throw new Error('Nenhuma carteirinha dispon?vel para captura');
  }
  pdf.save(`${fileName}.pdf`);
}

export async function printMemberCardFrontsSingleBack(
  frontNodes: (HTMLElement | null)[],
  backNode: HTMLElement | null,
  title: string
): Promise<void> {
  const fronts = asElements(frontNodes);
  if (!fronts.length) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const urls: string[] = [];
  for (const node of fronts) {
    const url = await captureFace(node);
    if (url) urls.push(url);
  }
  const backUrl = await captureFace(backNode);
  if (backUrl) urls.push(backUrl);
  if (!urls.length) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const printWindow = window.open('', '_blank', 'width=500,height=400');
  if (!printWindow) return;
  const sheets = urls
    .map((u) => `<div class="sheet"><img src="${u}" alt="" /></div>`)
    .join('');
  printWindow.document.write(
    `<!doctype html><html><head><meta charset="utf-8" /><title>${title}</title>` +
      '<style>' +
      `@page{size:${CARD_MM_W}mm ${CARD_MM_H}mm;margin:0}` +
      'html,body{margin:0;padding:0;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}' +
      `body{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}` +
      `.sheet{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm;page-break-after:always;break-after:page;break-inside:avoid;overflow:hidden}` +
      `@media print{html,body{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}.sheet{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm}}` +
      '.sheet:last-child{page-break-after:auto;break-after:auto}' +
      `img{width:${CARD_MM_W}mm;height:${CARD_MM_H}mm;display:block;object-fit:contain;print-color-adjust:exact;-webkit-print-color-adjust:exact}` +
      '</style></head><body onload="window.print()">' +
      sheets +
      '</body></html>'
  );
  printWindow.document.close();
}

export type MemberCardZipItem = {
  node: HTMLElement | null;
  name: string;
  cardNumber?: string | number | null;
  id?: number | string;
};

export async function exportMemberCardImagesZip(
  items: MemberCardZipItem[],
  backNode: HTMLElement | null,
  fileName: string
): Promise<void> {
  if (!items.length) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const zip = new JSZip();
  const fronts = zip.folder('frentes');
  if (!fronts) throw new Error('Falha ao criar arquivo ZIP');
  let added = 0;
  const used = new Set<string>();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const url = await captureFace(item.node);
    if (!url) continue;
    const idPart = safeFilePart(
      item.cardNumber != null && String(item.cardNumber).trim() !== ''
        ? String(item.cardNumber)
        : String(item.id ?? i + 1),
      String(i + 1)
    );
    const namePart = safeFilePart(item.name, 'membro');
    let base = `${idPart}_${namePart}_frente`;
    let entry = base;
    let n = 2;
    while (used.has(entry)) {
      entry = `${base}_${n}`;
      n += 1;
    }
    used.add(entry);
    fronts.file(`${entry}.png`, dataUrlToUint8Array(url));
    added += 1;
  }
  const backUrl = await captureFace(backNode);
  if (backUrl) {
    zip.file('verso.png', dataUrlToUint8Array(backUrl));
    added += 1;
  }
  if (!added) throw new Error('Nenhuma carteirinha dispon?vel para captura');
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `${fileName}.zip`);
}
