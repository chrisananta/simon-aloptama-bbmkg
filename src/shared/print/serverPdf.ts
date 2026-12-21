/**
 * Unduh PDF lewat server (Chromium headless) - menghasilkan PDF teks vektor yang kecil,
 * bukan screenshot per halaman. Endpoint: POST /api/pdf/render (lihat simon-backend/src/services/pdfRenderer.ts).
 *
 * Browser hanya mengumpulkan bahan: HTML laporan, CSS aplikasi, dan gambar (dijadikan data URI,
 * karena server tidak boleh mengakses jaringan saat merender).
 */
import type { FlowPdfOptions, PdfPageSpec } from './downloadPagesAsPdf';

const PX_PER_MM = 96 / 25.4;
/** Gambar raster dengan sisi terpanjang di atas ini diperkecil sebelum dikirim (hemat ukuran PDF). */
const MAX_IMAGE_SIDE = 1600;

/** Dilempar bila server tidak bisa dipakai, sehingga pemanggil dapat beralih ke metode lokal. */
export class ServerPdfError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error('Gagal membaca gambar'));
    r.readAsDataURL(blob);
  });

/** URL/data URI -> data URI; gambar raster yang terlalu besar diperkecil. SVG & format lain dilewatkan apa adanya. */
async function toCompactDataUrl(src: string): Promise<string> {
  const blob = await (await fetch(src)).blob();
  const type = blob.type || 'image/png';
  const isRaster = /^image\/(png|jpe?g|webp)$/i.test(type);
  if (!isRaster) return readAsDataUrl(blob);

  try {
    const bmp = await createImageBitmap(blob);
    const longest = Math.max(bmp.width, bmp.height);
    if (longest <= MAX_IMAGE_SIDE) {
      bmp.close();
      return readAsDataUrl(blob);
    }
    const ratio = MAX_IMAGE_SIDE / longest;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * ratio));
    canvas.height = Math.max(1, Math.round(bmp.height * ratio));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bmp.close();
      return readAsDataUrl(blob);
    }
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    // PNG tetap PNG (mungkin transparan, mis. logo); foto JPEG/WebP dikompres ulang sebagai JPEG.
    return /png/i.test(type) ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return readAsDataUrl(blob);
  }
}

async function inlineImages(root: HTMLElement): Promise<void> {
  const cache = new Map<string, Promise<string>>();
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src');
      if (!src) return;
      try {
        let p = cache.get(src);
        if (!p) {
          p = toCompactDataUrl(src);
          cache.set(src, p);
        }
        img.setAttribute('src', await p);
        img.removeAttribute('srcset');
        img.removeAttribute('loading');
      } catch {
        // Gambar gagal dimuat: biarkan, server akan memblokirnya dan kotak gambar tampil kosong.
      }
    })
  );
}

const cssTextCache = new Map<string, string>();

/** Salin semua CSS dokumen: <style> apa adanya, <link rel=stylesheet> satu-origin diambil isinya. */
async function collectCss(doc: Document): Promise<string> {
  const parts: string[] = [];
  for (const el of Array.from(doc.querySelectorAll('style, link[rel="stylesheet"]'))) {
    if (el instanceof HTMLStyleElement) {
      if (el.textContent) parts.push(el.textContent);
    } else if (el instanceof HTMLLinkElement && el.href) {
      try {
        const url = new URL(el.href, window.location.href);
        if (url.origin !== window.location.origin) continue; // mis. Google Fonts: font sudah tertanam di server
        let text = cssTextCache.get(url.href);
        if (text === undefined) {
          const res = await fetch(url.href, { credentials: 'same-origin' });
          if (!res.ok) continue;
          text = await res.text();
          cssTextCache.set(url.href, text);
        }
        parts.push(text);
      } catch {
        // lewati stylesheet yang tidak bisa diambil
      }
    }
  }
  return parts.join('\n');
}

const safeFilename = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '-');

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function downloadFlowViaServer(opts: FlowPdfOptions): Promise<void> {
  const { element, orientation, marginMm } = opts;
  const doc = element.ownerDocument;
  const isBody = element.tagName === 'BODY';

  // Ukur footer dari elemen ASLI (salinan belum punya layout). Tingginya berbasis mm di CSS laporan.
  let footerHeightMm: number | undefined;
  if (opts.footerSelector) {
    const f = element.querySelector<HTMLElement>(opts.footerSelector);
    if (f) footerHeightMm = f.getBoundingClientRect().height / PX_PER_MM;
  }

  const clone = element.cloneNode(true) as HTMLElement;
  if (opts.cloneCss && !isBody) clone.style.cssText += `;${opts.cloneCss}`;
  await inlineImages(clone);

  let headerHtml: string | undefined;
  if (opts.headerSelector) {
    const h = clone.querySelector<HTMLElement>(opts.headerSelector);
    if (h) {
      h.style.margin = '0';
      headerHtml = h.outerHTML;
      h.remove();
    }
  }

  let repeatHeaderHtml: string | undefined;
  if (opts.repeatHeaderSelector) {
    const h = clone.querySelector<HTMLElement>(opts.repeatHeaderSelector);
    if (h) {
      repeatHeaderHtml = h.outerHTML;
      h.remove();
    }
  }

  let footerHtml: string | undefined;
  if (opts.footerSelector) {
    const f = clone.querySelector<HTMLElement>(opts.footerSelector);
    if (f) {
      f.style.margin = '0 auto';
      footerHtml = f.outerHTML;
      f.remove();
    }
  }

  let css = await collectCss(doc);
  if (opts.pageBreakBeforeSelector) css += `\n${opts.pageBreakBeforeSelector}{break-before:page !important;}`;

  const payload = {
    filename: safeFilename(opts.filename),
    orientation,
    marginMm,
    css,
    headerHtml,
    repeatHeaderHtml,
    bodyHtml: isBody ? clone.innerHTML : clone.outerHTML,
    footerHtml,
    footerHeightMm: footerHtml ? footerHeightMm : undefined,
    footerOffsetMm: footerHtml ? opts.footerOffsetMm : undefined,
  };

  await postAndSave(payload, opts.filename, opts.onBlob);
}

/** Kirim ke server lalu simpan PDF-nya. fetch biasa (bukan authFetch): kegagalan mesin PDF tidak boleh memicu banner "server mati". */
async function postAndSave(payload: unknown, filename: string, onBlob?: (blob: Blob) => void): Promise<void> {
  let res: Response;
  try {
    res = await fetch('/api/pdf/render', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ServerPdfError('Server PDF tidak terjangkau');
  }

  if (!res.ok) throw new ServerPdfError(`Server PDF membalas ${res.status}`, res.status);
  const blob = await res.blob();
  if (!/pdf/i.test(blob.type)) throw new ServerPdfError('Balasan server bukan PDF', res.status);
  if (onBlob) onBlob(blob);
  else saveBlob(blob, safeFilename(filename));
}

/**
 * Mode halaman tetap: tiap elemen = tepat satu halaman PDF (lembar A4 berukuran tetap, orientasi boleh campur).
 * Dipakai Laporan Mingguan dan Rekap Kalibrasi.
 */
export async function downloadPagesViaServer(pages: PdfPageSpec[], filename: string): Promise<void> {
  if (pages.length === 0) throw new ServerPdfError('Tidak ada halaman untuk diunduh.');
  const doc = pages[0].element.ownerDocument;

  const items = [];
  for (const spec of pages) {
    const clone = spec.element.cloneNode(true) as HTMLElement;
    if (spec.cloneCss) clone.style.cssText += `;${spec.cloneCss}`;
    await inlineImages(clone);
    items.push({ html: clone.outerHTML, orientation: spec.orientation, marginMm: spec.marginMm });
  }

  await postAndSave({ filename: safeFilename(filename), css: await collectCss(doc), pages: items }, filename);
}