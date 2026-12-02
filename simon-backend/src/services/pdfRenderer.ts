/**
 * Mesin PDF sisi server: HTML laporan -> PDF teks vektor lewat Chromium headless.
 *
 * Kenapa ini ada: PDF lama dibuat di browser dengan cara "screenshot per halaman" (html2canvas + jsPDF),
 * sehingga tiap halaman berupa gambar besar. Di sini Chromium mencetak HTML langsung, hasilnya PDF
 * berisi teks asli (bisa diseleksi/dicari) dan ukurannya biasanya puluhan sampai ratusan KB.
 *
 * Keamanan: HTML datang dari klien, jadi dianggap TIDAK tepercaya. Lapisan pengamannya:
 *  1. CSP <meta> di <head>: script, koneksi, frame, dan form diblokir; hanya data: URI untuk gambar & font.
 *  2. Request interception: semua request selain data: dibatalkan (tak ada file://, http://, atau jaringan internal).
 *  3. Dokumen dibuat dengan page.setContent (bukan goto), sehingga tidak ada navigasi ke URL pilihan klien.
 *  4. Batas ukuran input, batas waktu render, antrean terbatas, dan maksimal 2 render bersamaan.
 */
import fs from 'fs';
import path from 'path';
import puppeteer, { Browser } from 'puppeteer-core';

export interface PdfRenderInput {
  orientation: 'portrait' | 'landscape';
  marginMm: number;
  /** CSS hasil salinan stylesheet aplikasi (Tailwind, dll.) + CSS khusus laporan. */
  css: string;
  /** Kop full-bleed: dirender selebar kertas di tepi atas halaman pertama. */
  headerHtml?: string;
  bodyHtml: string;
  /** Footer (mis. TTE) yang diulang di bawah SETIAP halaman. */
  footerHtml?: string;
  footerHeightMm?: number;
}

export class PdfEngineUnavailableError extends Error {}
export class PdfBusyError extends Error {}

// ---------------------------------------------------------------------------------------
// Lokasi Chromium
// ---------------------------------------------------------------------------------------

const CHROMIUM_CANDIDATES = [
  process.env.CHROMIUM_PATH,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

function findChromium(): string {
  for (const p of CHROMIUM_CANDIDATES) {
    if (p && fs.existsSync(p)) return p;
  }
  throw new PdfEngineUnavailableError(
    'Chromium tidak ditemukan di server. Pasang chromium atau set env CHROMIUM_PATH.'
  );
}

// ---------------------------------------------------------------------------------------
// Font tertanam (Inter & Poppins, dibaca dari paket @fontsource) supaya tampilan PDF sama dengan
// aplikasi tanpa perlu internet / Google Fonts di server.
// ---------------------------------------------------------------------------------------

let fontCssCache: string | null = null;

function buildFontCss(): string {
  if (fontCssCache !== null) return fontCssCache;
  const specs: Array<[pkg: string, family: string, weights: number[]]> = [
    ['inter', 'Inter', [400, 500, 600, 700]],
    ['poppins', 'Poppins', [500, 600, 700, 800]],
  ];
  const parts: string[] = [];
  for (const [pkg, family, weights] of specs) {
    for (const w of weights) {
      const file = path.join(process.cwd(), 'node_modules', '@fontsource', pkg, 'files', `${pkg}-latin-${w}-normal.woff2`);
      try {
        const b64 = fs.readFileSync(file).toString('base64');
        parts.push(
          `@font-face{font-family:'${family}';font-style:normal;font-weight:${w};src:url(data:font/woff2;base64,${b64}) format('woff2');}`
        );
      } catch {
        // Font tidak ada -> pakai font sistem (Liberation/DejaVu). Tidak fatal.
      }
    }
  }
  fontCssCache = parts.join('\n');
  return fontCssCache;
}

// ---------------------------------------------------------------------------------------
// Browser tunggal (dipakai ulang) + antrean
// ---------------------------------------------------------------------------------------

const MAX_CONCURRENT = 2;
const MAX_QUEUE = 8;
const RENDER_TIMEOUT_MS = 60_000;
const BROWSER_IDLE_MS = 5 * 60_000;

let browserPromise: Promise<Browser> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let active = 0;
const waiters: Array<() => void> = [];

async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    try {
      const b = await browserPromise;
      if (b.connected) return b;
    } catch {
      // jatuh ke peluncuran ulang di bawah
    }
    browserPromise = null;
  }
  const executablePath = findChromium();
  const launched = puppeteer.launch({
    executablePath,
    headless: true,
    // --no-sandbox diperlukan di dalam container Docker (user non-root tanpa user namespace).
    // Aman di sini karena JavaScript dan jaringan dokumen sudah dikunci (lihat catatan di atas).
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  });
  browserPromise = launched;
  launched.catch(() => {
    if (browserPromise === launched) browserPromise = null;
  });
  return launched;
}

function scheduleIdleClose() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (active > 0 || !browserPromise) return;
    const p = browserPromise;
    browserPromise = null;
    p.then((b) => b.close()).catch(() => undefined);
  }, BROWSER_IDLE_MS);
  idleTimer.unref?.();
}

async function acquireSlot(): Promise<void> {
  if (active < MAX_CONCURRENT) {
    active += 1;
    return;
  }
  if (waiters.length >= MAX_QUEUE) throw new PdfBusyError('Server sedang sibuk membuat PDF. Coba lagi sebentar.');
  await new Promise<void>((resolve) => waiters.push(resolve));
  // slot sudah "diserahkan" oleh releaseSlot (active tidak berubah)
}

function releaseSlot() {
  const next = waiters.shift();
  if (next) next();
  else active -= 1;
}

// ---------------------------------------------------------------------------------------
// Penyusunan dokumen
// ---------------------------------------------------------------------------------------

const CSP =
  "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; " +
  "script-src 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";

const num = (v: number) => Number(v.toFixed(2));

function buildBaseCss(input: PdfRenderInput): string {
  const m = input.marginMm;
  const size = input.orientation === 'landscape' ? 'A4 landscape' : 'A4 portrait';
  const hasFooter = !!input.footerHtml;
  const hasHeader = !!input.headerHtml;
  const footerSpace = hasFooter ? num((input.footerHeightMm ?? 10) + 3) : 0;

  // Chromium memotong konten ke area halaman (di dalam margin), jadi kop full-bleed TIDAK bisa dibuat dengan
  // margin negatif. Dan elemen position:fixed (footer) memakai geometri halaman PERTAMA untuk semua halaman,
  // sehingga margin halaman pertama TIDAK boleh berbeda dari halaman lain (@page :first rusak untuk footer).
  // Solusinya: semua halaman bermargin atas 0 dan kiri/kanan 0 (jarak samping = padding isi); jarak atas tiap
  // halaman dibuat oleh spacer di <thead> tabel pembungkus (otomatis berulang di setiap halaman).
  const pageRules = hasHeader
    ? `@page { size: ${size}; margin: 0 0 ${m}mm 0; }
.pdf-content { padding-left: ${m}mm; padding-right: ${m}mm; box-sizing: border-box; }
.pdf-top-space { height: ${m}mm; }`
    : `@page { size: ${size}; margin: ${m}mm; }`;

  return `
${pageRules}
html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; overflow: visible !important; height: auto !important; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pdf-content { width: 100%; }
/* Baris tabel & gambar tidak terbelah di antara halaman; judul tidak sendirian di dasar halaman.
   Selector sengaja .pdf-content tr: <tr> pembungkus footer (pdf-shell) TIDAK boleh ikut "avoid". */
.pdf-content tr, .pdf-content img { break-inside: avoid; }
h1, h2, h3, h4 { break-after: avoid; }
thead { display: table-header-group; }
${
  hasHeader || hasFooter
    ? `table.pdf-shell { width: 100%; border-collapse: collapse; border: 0; }
table.pdf-shell > thead > tr > td, table.pdf-shell > tbody > tr > td, table.pdf-shell > tfoot > tr > td { padding: 0; border: 0; vertical-align: top; }
.pdf-footer-space { height: ${footerSpace}mm; }`
    : ''
}
${hasFooter ? '.pdf-footer { position: fixed; left: 0; right: 0; bottom: 0; margin: 0; background: #fff; }' : ''}
`;
}

export function buildPdfDocument(input: PdfRenderInput): string {
  const hasHeader = !!input.headerHtml;
  const hasFooter = !!input.footerHtml;
  const content = `<div class="pdf-content">${input.bodyHtml}</div>`;

  // Tabel pembungkus: <thead> = spacer atas (bila ada kop), <tfoot> = ruang cadangan untuk footer berulang.
  const thead = hasHeader ? '<thead><tr><td><div class="pdf-top-space"></div></td></tr></thead>' : '';
  const tfoot = hasFooter ? '<tfoot><tr><td><div class="pdf-footer-space"></div></td></tr></tfoot>' : '';
  const shell =
    hasHeader || hasFooter
      ? `<table class="pdf-shell">${thead}<tbody><tr><td>${content}</td></tr></tbody>${tfoot}</table>`
      : content;
  const footer = hasFooter ? `<div class="pdf-footer">${input.footerHtml}</div>` : '';
  const header = hasHeader ? `<div class="pdf-header">${input.headerHtml}</div>` : '';

  // CSS dari klien dibersihkan dari @import (akan diblokir juga oleh CSP, ini sekadar merapikan).
  const clientCss = input.css.replace(/@import\s+[^;]+;/gi, '').replace(/<\/style/gi, '<\\/style');

  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<style>${buildFontCss()}</style>
<style>${clientCss}</style>
<style>${buildBaseCss(input)}</style>
</head><body>${header}${shell}${footer}</body></html>`;
}

// ---------------------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------------------

export async function renderPdf(input: PdfRenderInput): Promise<Buffer> {
  await acquireSlot();
  if (idleTimer) clearTimeout(idleTimer);
  let page: Awaited<ReturnType<Browser['newPage']>> | null = null;
  try {
    const browser = await getBrowser();
    page = await browser.newPage();
    page.setDefaultTimeout(RENDER_TIMEOUT_MS);

    // Hanya data: yang boleh. Semua lainnya (http, https, file, ftp, ...) dibatalkan.
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const url = req.url();
      if (url.startsWith('data:') || url === 'about:blank') void req.continue();
      else void req.abort('blockedbyclient');
    });

    await page.setContent(buildPdfDocument(input), { waitUntil: 'load', timeout: RENDER_TIMEOUT_MS });
    try {
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
    } catch {
      // abaikan; font tertanam tetap termuat saat layout
    }

    const pdf = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      timeout: RENDER_TIMEOUT_MS,
    });
    return Buffer.from(pdf);
  } finally {
    if (page) await page.close().catch(() => undefined);
    releaseSlot();
    scheduleIdleClose();
  }
}

export async function closePdfBrowser(): Promise<void> {
  const p = browserPromise;
  browserPromise = null;
  if (p) await p.then((b) => b.close()).catch(() => undefined);
}