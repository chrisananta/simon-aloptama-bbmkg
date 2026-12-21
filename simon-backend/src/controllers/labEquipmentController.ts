import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { parseDateOnly, parseDateOnlyOptional, formatDateOnly, getTodayDateOnlyWIT } from '../utils/dateUtils.js';

const KLASIFIKASI = ['PRIMER', 'KERJA', 'TRANSFER', 'CEK'] as const;
const STATUS = ['BAIK', 'DALAM_PERBAIKAN', 'RUSAK'] as const;
const RUANG_LINGKUP = ['SUHU', 'KELEMBAPAN', 'TEKANAN', 'ANGIN'] as const;
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const equipmentSchema = z.object({
  klasifikasi: z.enum(KLASIFIKASI),
  ruangLingkup: z.array(z.enum(RUANG_LINGKUP)).min(1, 'Pilih minimal satu ruang lingkup.'),
  namaAlat: z.string().trim().min(1),
  merk: z.string().trim().default(''),
  tipe: z.string().trim().default(''),
  nomorSeri: z.string().trim().default(''),
  lokasi: z.string().trim().max(200).default(''),
  tanggalKalibrasi: dateStr.optional().nullable(),
  intervalKalibrasi: z.string().trim().min(1).default('1 Tahun'),
  status: z.enum(STATUS).default('BAIK'),
  statusSejak: dateStr.optional(),
  catatan: z.string().trim().optional().nullable(),
});

const statusSchema = z.object({
  status: z.enum(STATUS),
  tanggal: dateStr.optional(),
  catatan: z.string().trim().optional().nullable(),
});

const serialize = (r: any) => ({
  ...r,
  tanggalKalibrasi: formatDateOnly(r.tanggalKalibrasi),
  statusSejak: formatDateOnly(r.statusSejak),
  statusLogs: r.statusLogs?.map((l: any) => ({ ...l, tanggal: formatDateOnly(l.tanggal) })),
});

const validationError = (res: Response, error: z.ZodError, message: string) =>
  res.status(400).json({ success: false, message, errors: z.flattenError(error).fieldErrors });

const audit = (req: AuthRequest, action: 'TAMBAH' | 'EDIT' | 'HAPUS', row: { id: string; namaAlat: string }, details: string) => ({
  table: 'master_alat' as const,
  action,
  recordId: row.id,
  recordName: row.namaAlat.slice(0, 300),
  actor: req.user?.name || 'System',
  details: `[Laboratorium] ${details}`,
  ipOrSource: req.ip || 'SIMON API',
});

export const labEquipmentController = {
  getAll: async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await prisma.labEquipment.findMany({
        orderBy: [{ klasifikasi: 'asc' }, { namaAlat: 'asc' }, { createdAt: 'asc' }],
        include: { statusLogs: { orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }], take: 10 } },
      });
      return res.json({ success: true, data: rows.map(serialize) });
    } catch (err) {
      console.error('Gagal mengambil peralatan laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal mengambil data peralatan laboratorium.' });
    }
  },

  create: async (req: AuthRequest, res: Response) => {
    const parsed = equipmentSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error, 'Data peralatan tidak valid.');
    try {
      const { tanggalKalibrasi, statusSejak, catatan, ...rest } = parsed.data;
      const since = statusSejak || getTodayDateOnlyWIT();
      const created = await prisma.$transaction(async (tx) => {
        const row = await tx.labEquipment.create({
          data: {
            ...rest,
            catatan: catatan || null,
            tanggalKalibrasi: parseDateOnlyOptional(tanggalKalibrasi),
            statusSejak: parseDateOnly(since),
            statusLogs: {
              create: { status: rest.status, tanggal: parseDateOnly(since), catatan: catatan || null, actor: req.user?.name || 'System' },
            },
          },
        });
        await tx.auditLog.create({
          data: audit(req, 'TAMBAH', row, `Penambahan peralatan standar ${row.klasifikasi} "${row.namaAlat}" (${row.nomorSeri || 'tanpa nomor seri'}).`),
        });
        return row;
      });
      return res.status(201).json({ success: true, data: serialize(created) });
    } catch (err) {
      console.error('Gagal menyimpan peralatan laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal menyimpan peralatan laboratorium.' });
    }
  },

  update: async (req: AuthRequest, res: Response) => {
    const parsed = equipmentSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error, 'Data peralatan tidak valid.');
    try {
      const { id } = req.params;
      const existing = await prisma.labEquipment.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ success: false, message: 'Peralatan tidak ditemukan.' });

      const { tanggalKalibrasi, statusSejak, catatan, status, ...rest } = parsed.data;
      const statusChanged = status !== existing.status;
      const since = statusChanged ? statusSejak || getTodayDateOnlyWIT() : formatDateOnly(existing.statusSejak)!;

      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.labEquipment.update({
          where: { id },
          data: {
            ...rest,
            status,
            catatan: catatan || null,
            tanggalKalibrasi: parseDateOnlyOptional(tanggalKalibrasi),
            statusSejak: parseDateOnly(since),
          },
        });
        if (statusChanged) {
          await tx.labEquipmentStatusLog.create({
            data: { equipmentId: id, status, tanggal: parseDateOnly(since), catatan: catatan || null, actor: req.user?.name || 'System' },
          });
        }
        await tx.auditLog.create({
          data: audit(req, 'EDIT', row, `Perubahan peralatan standar "${row.namaAlat}"${statusChanged ? `, status ${existing.status} -> ${status}` : ''}.`),
        });
        return row;
      });
      return res.json({ success: true, data: serialize(updated) });
    } catch (err) {
      console.error('Gagal memperbarui peralatan laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal memperbarui peralatan laboratorium.' });
    }
  },

  /** Ubah status saja (Baik / Dalam Perbaikan / Rusak) + catat riwayatnya. */
  updateStatus: async (req: AuthRequest, res: Response) => {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error, 'Status tidak valid.');
    try {
      const { id } = req.params;
      const existing = await prisma.labEquipment.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ success: false, message: 'Peralatan tidak ditemukan.' });
      const { status, tanggal, catatan } = parsed.data;
      if (status === existing.status) return res.json({ success: true, data: serialize(existing) });

      const since = tanggal || getTodayDateOnlyWIT();
      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.labEquipment.update({
          where: { id },
          data: { status, statusSejak: parseDateOnly(since), ...(catatan !== undefined ? { catatan: catatan || null } : {}) },
        });
        await tx.labEquipmentStatusLog.create({
          data: { equipmentId: id, status, tanggal: parseDateOnly(since), catatan: catatan || null, actor: req.user?.name || 'System' },
        });
        await tx.auditLog.create({
          data: audit(req, 'EDIT', row, `Status peralatan "${row.namaAlat}" diubah ${existing.status} -> ${status}.`),
        });
        return row;
      });
      return res.json({ success: true, data: serialize(updated) });
    } catch (err) {
      console.error('Gagal mengubah status peralatan laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal mengubah status peralatan.' });
    }
  },

  delete: async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const existing = await prisma.labEquipment.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ success: false, message: 'Peralatan tidak ditemukan.' });
      await prisma.$transaction(async (tx) => {
        await tx.labEquipment.delete({ where: { id } });
        await tx.auditLog.create({ data: audit(req, 'HAPUS', existing, `Penghapusan peralatan standar "${existing.namaAlat}" (${existing.nomorSeri || 'tanpa nomor seri'}).`) });
      });
      return res.json({ success: true, message: 'Peralatan berhasil dihapus.' });
    } catch (err) {
      console.error('Gagal menghapus peralatan laboratorium:', err);
      return res.status(500).json({ success: false, message: 'Gagal menghapus peralatan laboratorium.' });
    }
  },
};