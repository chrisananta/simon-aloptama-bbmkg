import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthRequest } from '../middleware/authMiddleware.js';

const MAX_FILE_BYTES = 25 * 1024 * 1024;

const saveSchema = z.object({
  formCode: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(300),
  label: z.string().trim().max(300).default(''),
  year: z.number().int().min(2000).max(2100),
  pdfBase64: z.string().min(1),
  docxBase64: z.string().min(1),
});

const META = {
  id: true,
  formCode: true,
  title: true,
  label: true,
  year: true,
  createdBy: true,
  createdAt: true,
  pdfSize: true,
  docxSize: true,
} as const;

const safeName = (s: string) => s.replace(/[\\/:*?"<>|\r\n]+/g, '-').replace(/\s+/g, ' ').trim();

export const labArchiveController = {
  /** Daftar arsip (tanpa isi berkas), terbaru dulu. */
  list: async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await prisma.labFormArchive.findMany({ orderBy: [{ year: 'desc' }, { createdAt: 'desc' }], select: META });
      return res.json({ success: true, data: rows });
    } catch (err) {
      console.error('Gagal mengambil riwayat dokumen laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal mengambil riwayat dokumen.' });
    }
  },

  save: async (req: AuthRequest, res: Response) => {
    const parsed = saveSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'Data riwayat tidak valid.', errors: z.flattenError(parsed.error).fieldErrors });
    }
    try {
      const { pdfBase64, docxBase64, ...meta } = parsed.data;
      const pdf = Buffer.from(pdfBase64, 'base64');
      const docx = Buffer.from(docxBase64, 'base64');
      if (pdf.length === 0 || docx.length === 0) return res.status(400).json({ success: false, message: 'Berkas kosong.' });
      if (pdf.length > MAX_FILE_BYTES || docx.length > MAX_FILE_BYTES) {
        return res.status(413).json({ success: false, message: 'Ukuran berkas melebihi 25 MB.' });
      }
      // Berkas harus benar-benar PDF dan Word (zip), bukan data sembarang.
      if (pdf.subarray(0, 4).toString('latin1') !== '%PDF') return res.status(400).json({ success: false, message: 'Berkas PDF tidak valid.' });
      if (docx.subarray(0, 2).toString('latin1') !== 'PK') return res.status(400).json({ success: false, message: 'Berkas Word tidak valid.' });

      const row = await prisma.labFormArchive.create({
        data: { ...meta, pdf, docx, pdfSize: pdf.length, docxSize: docx.length, createdBy: req.user?.name || 'System' },
        select: META,
      });
      return res.status(201).json({ success: true, data: row });
    } catch (err) {
      console.error('Gagal menyimpan riwayat dokumen laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal menyimpan ke riwayat.' });
    }
  },

  /** Unduh berkas: ?type=pdf | docx. */
  file: async (req: AuthRequest, res: Response) => {
    const type = req.query.type === 'docx' ? 'docx' : req.query.type === 'pdf' ? 'pdf' : null;
    if (!type) return res.status(400).json({ success: false, message: 'Jenis berkas harus pdf atau docx.' });
    try {
      const row = await prisma.labFormArchive.findUnique({
        where: { id: req.params.id },
        select: { formCode: true, label: true, year: true, createdAt: true, pdf: true, docx: true },
      });
      if (!row) return res.status(404).json({ success: false, message: 'Arsip tidak ditemukan.' });
      const bytes = Buffer.from(type === 'pdf' ? row.pdf : row.docx);
      const name = `${safeName(`${row.formCode} ${row.label} ${row.year}`)}.${type}`;
      res.setHeader('Content-Type', type === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="arsip.${type}"; filename*=UTF-8''${encodeURIComponent(name)}`);
      res.setHeader('Content-Length', String(bytes.length));
      return res.send(bytes);
    } catch (err) {
      console.error('Gagal mengunduh arsip laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal mengunduh arsip.' });
    }
  },

  remove: async (req: AuthRequest, res: Response) => {
    try {
      const existing = await prisma.labFormArchive.findUnique({ where: { id: req.params.id }, select: { id: true } });
      if (!existing) return res.status(404).json({ success: false, message: 'Arsip tidak ditemukan.' });
      await prisma.labFormArchive.delete({ where: { id: req.params.id } });
      return res.json({ success: true, message: 'Arsip dihapus.' });
    } catch (err) {
      console.error('Gagal menghapus arsip laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal menghapus arsip.' });
    }
  },
};