import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { PdfBusyError, PdfEngineUnavailableError, renderPdf } from '../services/pdfRenderer.js';

const MB = 1024 * 1024;

const filenameField = z.string().max(200).optional();

/** Mode halaman tetap: tiap elemen = satu halaman (Mingguan, Rekap Kalibrasi). */
const pagesSchema = z.object({
  filename: filenameField,
  css: z.string().max(8 * MB),
  pages: z
    .array(
      z.object({
        html: z.string().min(1).max(30 * MB),
        orientation: z.enum(['portrait', 'landscape']),
        marginMm: z.number().min(0).max(40),
      })
    )
    .min(1)
    .max(60),
});

/** Mode alir: satu dokumen panjang dipotong otomatis (Genset, Perbaikan, Panduan). */
const flowSchema = z.object({
  filename: filenameField,
  orientation: z.enum(['portrait', 'landscape']),
  marginMm: z.number().min(0).max(40),
  css: z.string().max(8 * MB),
  headerHtml: z.string().max(8 * MB).optional(),
  repeatHeaderHtml: z.string().max(8 * MB).optional(),
  bodyHtml: z.string().min(1).max(35 * MB),
  footerHtml: z.string().max(8 * MB).optional(),
  footerHeightMm: z.number().min(0).max(80).optional(),
  footerOffsetMm: z.number().min(0).max(20).optional(),
});

/** Buang karakter yang tidak boleh ada di nama berkas, dan pastikan berakhiran .pdf. */
const safeFilename = (name: string | undefined) => {
  const base = (name ?? 'dokumen.pdf').replace(/[\\/:*?"<>|\r\n]+/g, '-').trim() || 'dokumen.pdf';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
};

export const pdfController = {
  /**
   * POST /api/pdf/render - terima HTML laporan dari frontend, kembalikan PDF (teks vektor).
   * Wajib login (verifyToken dipasang di rute). Lihat pdfRenderer.ts untuk catatan keamanan.
   */
  render: async (req: AuthRequest, res: Response) => {
    const isPages = !!req.body && typeof req.body === 'object' && 'pages' in req.body;
    const parsed = isPages ? pagesSchema.safeParse(req.body) : flowSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'Data dokumen PDF tidak valid.' });
    }
    const { filename, ...input } = parsed.data;

    try {
      const name = safeFilename(filename);
      const pdf = await renderPdf({ ...input, title: name });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Length', String(pdf.length));
      res.setHeader('Content-Disposition', `attachment; filename="document.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).end(pdf);
    } catch (err) {
      if (err instanceof PdfBusyError) {
        return res.status(429).json({ success: false, message: err.message });
      }
      if (err instanceof PdfEngineUnavailableError) {
        console.error('[pdf] Mesin PDF tidak tersedia:', err.message);
        // 501 (bukan 5xx umum lain) supaya frontend bisa beralih ke metode lokal tanpa memicu banner "server mati".
        return res.status(501).json({ success: false, message: 'Mesin PDF server belum tersedia.' });
      }
      console.error('[pdf] Gagal membuat PDF:', err);
      return res.status(500).json({ success: false, message: 'Gagal membuat PDF di server.' });
    }
  },
};