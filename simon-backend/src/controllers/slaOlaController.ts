import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import {
  serializeDeviceDates,
  parseDateOnly,
  formatDateOnly,
  getTodayDateOnlyWIT,
  getYesterdayDateOnlyWIT,
  isDeviceActiveInMonth,
  diffDaysDateOnly,
} from '../utils/dateUtils.js';
import { isSameUptStation, getUptAliases } from '../utils/uptMatch.js';
import { resolveMonthlyScores } from '../utils/slaOlaMonthly.js';

// Batas maksimal mundur untuk pengisian SLA/OLA susulan (hari).
const MAX_BACKDATE_DAYS = 20;

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const saveSlaOlaInput = z.object({
  uptStation: z.string().trim().min(1, 'Stasiun UPT wajib diisi').max(200),
  category: z.string().trim().min(1, 'Kategori peralatan wajib diisi').max(100),
  deviceId: z.string().trim().min(1).max(64).optional().nullable(),
  kondisiSla: z.union([z.boolean(), z.enum(['true', 'false']), z.literal(1), z.literal(0), z.literal('1'), z.literal('0')]),
  kondisiOla: z.coerce.number().finite().min(0, 'Nilai OLA harus antara 0 sampai 100.').max(100, 'Nilai OLA harus antara 0 sampai 100.'),
  kendala: z.string().trim().max(2000).optional(),
  // Tanggal kondisi yang dilaporkan (opsional; default hari ini jika kosong).
  // Format "YYYY-MM-DD", dipakai untuk pengisian susulan/backdate.
  tanggal: z.string().trim().regex(DATE_ONLY_REGEX, 'Format tanggal wajib "YYYY-MM-DD".').optional(),
});

const updateSlaOlaLogInput = z.object({
  kondisiSla: z.union([z.boolean(), z.enum(['true', 'false']), z.literal(1), z.literal(0)]),
  kondisiOla: z.coerce.number().finite().min(0, 'Nilai OLA harus antara 0 sampai 100.').max(100, 'Nilai OLA harus antara 0 sampai 100.'),
  kendala: z.string().trim().max(2000).optional(),
  // CATATAN: field "actor" sengaja TIDAK diterima dari body. Pelaku di audit log
  // selalu diambil dari token (req.user), supaya tidak bisa dipalsukan client.
});

function invalidSlaOla(res: Response, error: z.ZodError) {
  return res.status(400).json({ success: false, message: 'Data SLA/OLA tidak valid.', errors: z.flattenError(error).fieldErrors });
}

export const slaOlaController = {
  /**
   * Menyimpan entri SLA/OLA dan memperbarui status perangkat secara atomik.
   */
  saveSlaOla: async (req: AuthRequest, res: Response) => {
    const parsed = saveSlaOlaInput.safeParse(req.body);
    if (!parsed.success) return invalidSlaOla(res, parsed.error);
    try {
      const { uptStation, category, deviceId, kondisiSla, kondisiOla, kendala, tanggal } = parsed.data;

      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Sesi tidak valid.' });
      }

      // Pengisian SLA/OLA hanya untuk Teknisi UPT dan Super Admin.
      if (req.user.role !== 'TEKNISI_UPT' && req.user.role !== 'SUPER_ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'Akses ditolak. Pengisian SLA/OLA hanya untuk Teknisi UPT atau Super Admin.',
        });
      }

      // Validasi & resolusi tanggal laporan (mendukung pengisian susulan/backdate).
      // Pengisian hari ini adalah untuk kondisi KEMARIN: tanggal laporan default & maksimal = kemarin (WIT).
      const todayStr = getTodayDateOnlyWIT();
      const yesterdayStr = getYesterdayDateOnlyWIT();
      const reportDateStr = tanggal || yesterdayStr;

      if (reportDateStr > yesterdayStr) {
        return res.status(400).json({ success: false, message: 'Tanggal laporan maksimal kemarin. Kondisi hari ini diisi besok.' });
      }
      const daysBack = diffDaysDateOnly(todayStr, reportDateStr);
      if (daysBack > MAX_BACKDATE_DAYS) {
        return res.status(400).json({
          success: false,
          message: `Tanggal laporan hanya boleh mundur maksimal ${MAX_BACKDATE_DAYS} hari dari hari ini.`,
        });
      }

      const reportDateObj = parseDateOnly(reportDateStr);
      const isLate = reportDateStr < yesterdayStr;

      const slaOn = kondisiSla === true || kondisiSla === 'true' || kondisiSla === 1 || kondisiSla === '1';
      const ola = kondisiOla;

      // Pemeriksaan Hak Akses (Otorisasi)
      // Hanya Teknisi UPT & Super Admin yang lolos sampai sini (lihat cek role di atas).
      // Teknisi UPT hanya boleh mengisi untuk UPT sendiri; Super Admin boleh UPT mana pun.
      const isFullAccessRole = req.user.role === 'SUPER_ADMIN';
      if (!isFullAccessRole && !(await isSameUptStation(req.user.uptStation, uptStation))) {
        return res.status(403).json({ success: false, message: 'Anda hanya dapat mengisi SLA/OLA untuk UPT sendiri.' });
      }

      if (deviceId) {
        const targetDevice = await prisma.device.findUnique({ where: { devicesId: deviceId } });
        if (!targetDevice) {
          return res.status(404).json({ success: false, message: 'Perangkat tidak ditemukan.' });
        }
        if (!isFullAccessRole && !(await isSameUptStation(targetDevice.uptStation, req.user.uptStation))) {
          return res.status(403).json({ success: false, message: 'Perangkat bukan milik UPT Anda.' });
        }
      }

      // Penentuan Status Operasional Perangkat
      let newStatus: 'NORMAL' | 'GANGGUAN' | 'MATI' = 'NORMAL';
      if (!slaOn || ola === 0) {
        newStatus = 'MATI';
      } else if (ola >= 100) {
        newStatus = 'NORMAL';
      } else {
        newStatus = 'GANGGUAN';
      }

      const actorName = req.user.name || 'System';

      // Perangkat hanya boleh diperbarui statusnya "hari ini" (live status)
      // oleh laporan yang tanggalnya sama atau lebih baru dari data yang
      // sudah tersimpan. Kalau ini pengisian susulan untuk tanggal lampau
      // sementara perangkat sudah punya laporan yang lebih baru, log historis
      // tetap dicatat tapi status live perangkat TIDAK ditimpa mundur.
      const shouldUpdateLiveStatus = (dev: { lastReportedDate: Date | null }) => {
        if (!dev.lastReportedDate) return true;
        const existingStr = formatDateOnly(dev.lastReportedDate)!;
        return reportDateStr >= existingStr;
      };

      // Eksekusi Transaksi Atomik Database
      const { log } = await prisma.$transaction(async (tx) => {
        // 1. Buat Log SLA/OLA (selalu tercatat sebagai riwayat per tanggal,
        //    terlepas dari apakah status live perangkat ikut diperbarui).
        const createdLog = await tx.slaOlaLog.create({
          data: {
            uptStation,
            category,
            deviceId: deviceId || null,
            kondisiSla: slaOn,
            kondisiOla: ola,
            kendala: kendala || '',
            status: newStatus,
            actor: actorName,
            reportDate: reportDateObj,
            isLate,
          },
        });

        let updatedDeviceName = '';
        let liveStatusSkipped = false;

        // 2. Perbarui Status Perangkat Terkait (hanya jika laporan ini bukan
        //    laporan yang lebih lama dari data terakhir yang sudah tersimpan).
        if (deviceId) {
          const dev = await tx.device.findUnique({ where: { devicesId: deviceId } });
          if (dev) {
            updatedDeviceName = dev.site;
            if (shouldUpdateLiveStatus(dev)) {
              await tx.device.update({
                where: { devicesId: deviceId },
                data: {
                  conditionStatus: newStatus,
                  slaScore: slaOn ? 100 : 0,
                  olaScore: ola,
                  issueDescription: kendala || (newStatus === 'NORMAL' ? null : 'Kendala operasional dilaporkan UPT'),
                  downtimeDuration: newStatus === 'NORMAL' ? null : newStatus === 'MATI' ? 'Mati Total (0%)' : 'Dalam Penanganan UPT',
                  lastReportedDate: reportDateObj,
                },
              });
            } else {
              liveStatusSkipped = true;
            }
          }
        } else {
          // Alat yang tidak aktif pada bulan laporan (belum dipasang / sudah dihentikan) dilewati.
          const matchingDevices = (await tx.device.findMany({
            where: { uptStation, category, calibrationOnly: false },
          })).filter((dev) => isDeviceActiveInMonth(dev, reportDateStr.slice(0, 7)));

          for (const dev of matchingDevices) {
            updatedDeviceName = dev.site;
            if (shouldUpdateLiveStatus(dev)) {
              await tx.device.update({
                where: { devicesId: dev.devicesId },
                data: {
                  conditionStatus: newStatus,
                  slaScore: slaOn ? 100 : 0,
                  olaScore: ola,
                  issueDescription: kendala || (newStatus === 'NORMAL' ? null : 'Kendala operasional dilaporkan UPT'),
                  downtimeDuration: newStatus === 'NORMAL' ? null : newStatus === 'MATI' ? 'Mati Total (0%)' : 'Dalam Penanganan UPT',
                  lastReportedDate: reportDateObj,
                },
              });
            } else {
              liveStatusSkipped = true;
            }
          }
        }

        // 3. Catat Log Aktivitas (Audit Log), termasuk penanda susulan/terlambat.
        const tanggalIndo = formatDateOnly(reportDateObj);
        const lateNote = isLate
          ? ` [DIISI TERLAMBAT / SUSULAN — data untuk tanggal ${tanggalIndo}, dikirim pada ${todayStr}]`
          : '';
        const skippedNote = liveStatusSkipped
          ? ' Status terkini perangkat tidak diubah karena sudah ada laporan yang lebih baru.'
          : '';

        await tx.auditLog.create({
          data: {
            table: 'master_sla_ola',
            action: 'SIMPAN_SLA_OLA',
            recordId: deviceId || uptStation,
            recordName: updatedDeviceName || `${category} - ${uptStation}`,
            actor: actorName,
            details: `Pengisian SLA/OLA (tanggal ${tanggalIndo}): SLA=${slaOn ? 'ON (100%)' : 'OFF (0%)'}, OLA=${ola}%. Kendala: "${kendala || '-'}"${lateNote}${skippedNote}`,
          },
        });

        return { log: createdLog };
      });

      // Ambil Daftar Perangkat Terbaru
      const allDevices = await prisma.device.findMany({ where: { calibrationOnly: false }, orderBy: { site: 'asc' } });

      return res.json({
        success: true,
        message: isLate
          ? `Data SLA/OLA susulan untuk tanggal ${formatDateOnly(reportDateObj)} berhasil disimpan.`
          : 'Data SLA/OLA berhasil disimpan ke database.',
        data: { ...log, reportDate: formatDateOnly(log.reportDate) },
        isLate,
        tanggal: formatDateOnly(reportDateObj),
        devices: allDevices.map(serializeDeviceDates),
        lastSync: new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jayapura' }),
      });
    } catch (error) {
      console.error('Error saveSlaOla:', error);
      return res.status(500).json({ success: false, message: 'Gagal menyimpan data SLA/OLA.' });
    }
  },

  /**
   * Ringkasan SLA/OLA setahun penuh per perangkat per bulan — sumber data
   * halaman SLA & OLA (rekap, grafik tren, grafik OLA per jenis alat).
   * Cukup login (read-only), sama seperti daftar perangkat.
   *
   * Bentuk respons: { deviceId: { "1": {sla, ola, source, jumlahLog}, ... } }
   * Bulan tanpa log sama sekali tidak muncul (bukan 0).
   */
  getYearlySummary: async (req: AuthRequest, res: Response) => {
    const parsedQuery = z
      .object({
        tahun: z.coerce.number().int().min(2000).max(2100),
        // Opsional: batasi ke satu bulan (1-12) supaya query jauh lebih ringan (dipakai Dashboard).
        bulan: z.coerce.number().int().min(1).max(12).optional(),
      })
      .safeParse(req.query);
    if (!parsedQuery.success) {
      return res.status(400).json({ success: false, message: 'Query tahun wajib diisi dengan benar.' });
    }
    try {
      const { tahun, bulan } = parsedQuery.data;
      const start = new Date(Date.UTC(tahun, bulan ? bulan - 1 : 0, 1));
      const end = bulan ? new Date(Date.UTC(tahun, bulan, 1)) : new Date(Date.UTC(tahun + 1, 0, 1));

      const logs = await prisma.slaOlaLog.findMany({
        where: {
          deviceId: { not: null },
          reportDate: { gte: start, lt: end },
        },
        select: {
          id: true,
          deviceId: true,
          kondisiSla: true,
          kondisiOla: true,
          reportDate: true,
          timestamp: true,
        },
      });

      const data = resolveMonthlyScores(logs);
      return res.json({ success: true, tahun, data });
    } catch (error) {
      console.error('Error getYearlySummary:', error);
      return res.status(500).json({ success: false, message: 'Gagal mengambil ringkasan SLA/OLA.' });
    }
  },

  /**
   * Isian SLA/OLA HARIAN satu bulan, per alat per tanggal — sumber tabel
   * "Tabel Pengisian SLA & OLA Harian" di halaman SLA & OLA (cukup login).
   * Bila satu alat diisi lebih dari sekali pada tanggal laporan yang sama,
   * hanya isian terakhir yang dipakai.
   */
  getDailyFilling: async (req: AuthRequest, res: Response) => {
    const parsedQuery = z
      .object({
        bulan: z.coerce.number().int().min(1).max(12),
        tahun: z.coerce.number().int().min(2000).max(2100),
      })
      .safeParse(req.query);
    if (!parsedQuery.success) {
      return res.status(400).json({ success: false, message: 'Query bulan/tahun wajib diisi dengan benar.' });
    }
    try {
      const { bulan, tahun } = parsedQuery.data;
      const start = new Date(Date.UTC(tahun, bulan - 1, 1));
      const end = new Date(Date.UTC(tahun, bulan, 1));

      const logs = await prisma.slaOlaLog.findMany({
        where: { deviceId: { not: null }, reportDate: { gte: start, lt: end } },
        select: {
          deviceId: true,
          kondisiSla: true,
          kondisiOla: true,
          reportDate: true,
        },
        orderBy: { timestamp: 'asc' },
      });

      // deviceId -> tanggal (1-31) -> { sla, ola }. Urut timestamp naik, jadi isian terakhir menimpa.
      const data: Record<string, Record<number, { sla: boolean; ola: number }>> = {};
      for (const log of logs) {
        if (!log.deviceId) continue;
        const day = log.reportDate.getUTCDate();
        if (!data[log.deviceId]) data[log.deviceId] = {};
        data[log.deviceId][day] = { sla: log.kondisiSla, ola: log.kondisiOla };
      }
      return res.json({ success: true, bulan, tahun, data });
    } catch (error) {
      console.error('Error getDailyFilling:', error);
      return res.status(500).json({ success: false, message: 'Gagal mengambil isian SLA/OLA harian.' });
    }
  },

  /**
   * Keterangan kendala terbaru per alat pada satu bulan (kolom `kendala` di sla_ola_logs).
   * Dipakai tabel "Daftar Alat Gangguan / Mati" di halaman SLA & OLA (semua role).
   * Diambil dari log TERBARU (reportDate lalu timestamp) yang kolom kendalanya tidak kosong.
   */
  getKendalaSummary: async (req: AuthRequest, res: Response) => {
    const parsedQuery = z
      .object({
        bulan: z.coerce.number().int().min(1).max(12),
        tahun: z.coerce.number().int().min(2000).max(2100),
      })
      .safeParse(req.query);
    if (!parsedQuery.success) {
      return res.status(400).json({ success: false, message: 'Query bulan/tahun wajib diisi dengan benar.' });
    }
    try {
      const { bulan, tahun } = parsedQuery.data;
      const start = new Date(Date.UTC(tahun, bulan - 1, 1));
      const end = new Date(Date.UTC(tahun, bulan, 1));

      const logs = await prisma.slaOlaLog.findMany({
        where: {
          deviceId: { not: null },
          kendala: { not: null },
          reportDate: { gte: start, lt: end },
        },
        select: { deviceId: true, kendala: true, reportDate: true },
        orderBy: [{ reportDate: 'asc' }, { timestamp: 'asc' }],
      });

      // deviceId -> { teks, tanggal (1-31) }. Urut naik, jadi yang terakhir menimpa.
      const data: Record<
        string,
        { text: string; day: number; problemSince?: string | null; downSince?: string | null }
      > = {};
      for (const log of logs) {
        const text = (log.kendala || '').trim();
        if (!log.deviceId || !text) continue;
        data[log.deviceId] = { text, day: log.reportDate.getUTCDate() };
      }

      // --- "Sejak kapan": awal rangkaian hari bermasalah yang sedang berjalan ---
      // Kondisi harian memakai aturan yang sama dengan status perangkat:
      //   MATI     = SLA mati atau OLA 0
      //   GANGGUAN = OLA < 100
      // Rangkaian dihitung mundur dari hari bermasalah TERAKHIR di bulan terpilih sampai
      // ketemu isian NORMAL (bisa melewati batas bulan). Hari yang tidak diisi tidak memutus rangkaian.
      const SINCE_LOOKBACK_DAYS = 730;
      const dayMs = 24 * 60 * 60 * 1000;
      const startStr = start.toISOString().slice(0, 10);

      const abnormalInMonth = await prisma.slaOlaLog.findMany({
        where: {
          deviceId: { not: null },
          reportDate: { gte: start, lt: end },
          OR: [{ kondisiSla: false }, { kondisiOla: { lt: 100 } }],
        },
        select: { deviceId: true },
        distinct: ['deviceId'],
      });
      const abnormalIds = abnormalInMonth.map((r) => r.deviceId as string);

      if (abnormalIds.length > 0) {
        const history = await prisma.slaOlaLog.findMany({
          where: {
            deviceId: { in: abnormalIds },
            reportDate: { gte: new Date(start.getTime() - SINCE_LOOKBACK_DAYS * dayMs), lt: end },
          },
          select: { deviceId: true, kondisiSla: true, kondisiOla: true, reportDate: true },
          orderBy: [{ reportDate: 'asc' }, { timestamp: 'asc' }],
        });

        type DayState = 'NORMAL' | 'GANGGUAN' | 'MATI';
        // deviceId -> (tanggal -> kondisi). Urut naik; isian terakhir di tanggal sama menimpa.
        const series = new Map<string, Map<string, DayState>>();
        for (const log of history) {
          if (!log.deviceId) continue;
          const state: DayState =
            !log.kondisiSla || log.kondisiOla <= 0 ? 'MATI' : log.kondisiOla < 100 ? 'GANGGUAN' : 'NORMAL';
          let days = series.get(log.deviceId);
          if (!days) {
            days = new Map();
            series.set(log.deviceId, days);
          }
          days.set(log.reportDate.toISOString().slice(0, 10), state);
        }

        const startOfRun = (entries: Array<[string, DayState]>, match: (st: DayState) => boolean): string | null => {
          let i = entries.length - 1;
          while (i >= 0 && !match(entries[i][1])) i--;
          if (i < 0 || entries[i][0] < startStr) return null; // tidak ada kejadian di bulan ini
          while (i - 1 >= 0 && match(entries[i - 1][1])) i--;
          return entries[i][0];
        };

        for (const [deviceId, days] of series) {
          const entries = Array.from(days.entries());
          const entry = data[deviceId] ?? (data[deviceId] = { text: '', day: 0 });
          entry.problemSince = startOfRun(entries, (st) => st !== 'NORMAL');
          entry.downSince = startOfRun(entries, (st) => st === 'MATI');
        }
      }

      return res.json({ success: true, bulan, tahun, data });
    } catch (error) {
      console.error('Error getKendalaSummary:', error);
      return res.status(500).json({ success: false, message: 'Gagal mengambil keterangan kendala SLA/OLA.' });
    }
  },

  /**
   * Rekap SLA/OLA per alat untuk RENTANG TANGGAL (sumber Laporan Mingguan Monitoring).
   * Dihitung dari isian harian di tabel sla_ola_logs berdasarkan `reportDate`:
   * satu nilai per alat per tanggal (isian terakhir bila diisi lebih dari sekali),
   * lalu dirata-rata atas hari yang punya isian. Alat yang tidak punya isian
   * sama sekali di rentang itu tidak ada di hasil — pemanggil yang memutuskan
   * cara menghitungnya.
   */
  getRangeSummary: async (req: AuthRequest, res: Response) => {
    const parsedQuery = z
      .object({
        from: z.string().trim().regex(DATE_ONLY_REGEX, 'Format from wajib "YYYY-MM-DD".'),
        to: z.string().trim().regex(DATE_ONLY_REGEX, 'Format to wajib "YYYY-MM-DD".'),
      })
      .safeParse(req.query);
    if (!parsedQuery.success) {
      return res.status(400).json({ success: false, message: 'Query from/to wajib diisi dengan format YYYY-MM-DD.' });
    }
    try {
      const fromDate = parseDateOnly(parsedQuery.data.from);
      const toDate = parseDateOnly(parsedQuery.data.to);
      const spanDays = Math.round((toDate.getTime() - fromDate.getTime()) / 86400000) + 1;
      if (spanDays < 1) {
        return res.status(400).json({ success: false, message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' });
      }
      if (spanDays > 366) {
        return res.status(400).json({ success: false, message: 'Rentang tanggal maksimal 366 hari.' });
      }

      const logs = await prisma.slaOlaLog.findMany({
        where: { deviceId: { not: null }, reportDate: { gte: fromDate, lte: toDate } },
        select: {
          deviceId: true,
          kondisiSla: true,
          kondisiOla: true,
          reportDate: true,
        },
        orderBy: { timestamp: 'asc' },
      });

      // deviceId -> tanggal -> isian terakhir (urut timestamp naik, jadi yang terakhir menimpa).
      const perDevice = new Map<string, Map<string, { sla: boolean; ola: number }>>();
      for (const log of logs) {
        if (!log.deviceId) continue;
        const day = log.reportDate.toISOString().slice(0, 10);
        let days = perDevice.get(log.deviceId);
        if (!days) {
          days = new Map();
          perDevice.set(log.deviceId, days);
        }
        days.set(day, { sla: log.kondisiSla, ola: log.kondisiOla });
      }

      const round2 = (n: number) => Math.round(n * 100) / 100;
      const data: Record<string, { sla: number; ola: number; jumlahLog: number }> = {};
      for (const [deviceId, days] of perDevice) {
        const entries = Array.from(days.values());
        const totalSla = entries.reduce((sum, e) => sum + (e.sla ? 100 : 0), 0);
        const totalOla = entries.reduce((sum, e) => sum + e.ola, 0);
        data[deviceId] = {
          sla: round2(totalSla / entries.length),
          ola: round2(totalOla / entries.length),
          jumlahLog: entries.length,
        };
      }
      return res.json({ success: true, from: parsedQuery.data.from, to: parsedQuery.data.to, hari: spanDays, data });
    } catch (error) {
      console.error('Error getRangeSummary:', error);
      return res.status(500).json({ success: false, message: 'Gagal mengambil rekap SLA/OLA rentang tanggal.' });
    }
  },

  /**
   * Mengambil Riwayat Log SLA/OLA — untuk tabel monitoring pengisian di Admin.
   * Mendukung filter opsional bulan & tahun (berdasarkan reportDate), dan
   * menyertakan nama alat (site) hasil join ke tabel Device.
   */
  getSlaOlaLogs: async (req: AuthRequest, res: Response) => {
    const parsedQuery = z
      .object({
        bulan: z.coerce.number().int().min(1).max(12).optional(),
        tahun: z.coerce.number().int().min(2000).max(2100).optional(),
      })
      .safeParse(req.query);
    if (!parsedQuery.success) {
      return res.status(400).json({ success: false, message: 'Query bulan/tahun tidak valid.' });
    }
    try {
      const { bulan, tahun } = parsedQuery.data;
      const where: any = {};

      if (bulan && tahun) {
        // PENTING: pakai Date.UTC eksplisit, BUKAN new Date(tahun, bulan-1, 1, ...)
        // — constructor itu mengikuti timezone LOKAL SERVER (ambigu, bisa beda
        // hasil tergantung env TZ), sementara reportDate selalu disimpan UTC
        // murni. Kalau tidak eksplisit UTC, baris di akhir/awal bulan bisa
        // "nyasar" ke bulan sebelah tergantung timezone server saat itu.
        const start = new Date(Date.UTC(tahun, bulan - 1, 1, 0, 0, 0));
        const end = new Date(Date.UTC(tahun, bulan, 1, 0, 0, 0));
        where.reportDate = { gte: start, lt: end };
      }

      // Teknisi UPT hanya boleh melihat entri milik UPT-nya sendiri.
      if (req.user?.role === 'TEKNISI_UPT') {
        const aliases = await getUptAliases(req.user.uptStation);
        if (aliases.length === 0) {
          return res.json({ success: true, count: 0, data: [] });
        }
        where.OR = aliases.map((a) => ({ uptStation: { equals: a, mode: 'insensitive' } }));
      }

      const logs = await prisma.slaOlaLog.findMany({
        where,
        orderBy: { reportDate: 'desc' },
        take: bulan && tahun ? undefined : 100,
        include: {
          device: { select: { devicesId: true, site: true } },
        },
      });

      const data = logs.map((log) => ({
        id: log.id,
        deviceId: log.deviceId,
        kodeAlat: log.device?.devicesId || log.deviceId || '-',
        namaAlat: log.device?.site || `${log.category} - ${log.uptStation}`,
        uptStation: log.uptStation,
        category: log.category,
        kondisiSla: log.kondisiSla,
        kondisiOla: log.kondisiOla,
        kendala: log.kendala || '',
        status: log.status,
        actor: log.actor,
        reportDate: formatDateOnly(log.reportDate),
        timestamp: log.timestamp,
        isLate: log.isLate,
      }));

      return res.json({ success: true, count: data.length, data });
    } catch (error) {
      console.warn('getSlaOlaLogs PostgreSQL note:', (error as any)?.message || error);
      return res.json({ success: true, count: 0, data: [], source: 'FALLBACK' });
    }
  },

  /**
   * Mengoreksi nilai SLA/OLA pada satu entri log (Admin, untuk memperbaiki
   * salah input UPT). Jika entri yang diedit adalah entri TERBARU untuk alat
   * tersebut, status live perangkat (Device) ikut disesuaikan.
   */
  updateSlaOlaLog: async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const parsed = updateSlaOlaLogInput.safeParse(req.body);
    if (!parsed.success) return invalidSlaOla(res, parsed.error);

    try {
      const existingLog = await prisma.slaOlaLog.findUnique({ where: { id } });
      if (!existingLog) {
        return res.status(404).json({ success: false, message: 'Entri log SLA/OLA tidak ditemukan.' });
      }

      // Teknisi UPT: hanya boleh mengoreksi entri milik UPT-nya sendiri.
      if (req.user?.role === 'TEKNISI_UPT') {
        const own = await isSameUptStation(existingLog.uptStation, req.user.uptStation);
        if (!own) {
          return res.status(403).json({
            success: false,
            message: 'Akses ditolak. Anda hanya dapat mengedit entri SLA/OLA milik UPT Anda sendiri.',
          });
        }
      }

      const { kondisiSla, kondisiOla, kendala } = parsed.data;
      const slaOn = kondisiSla === true || kondisiSla === 'true' || kondisiSla === 1;
      const ola = kondisiOla;
      // Jika field kendala tidak dikirim, nilai lama dipertahankan; string kosong = hapus keterangan.
      const kendalaData = kendala === undefined ? {} : { kendala };
      const actorName = req.user?.name || 'System';

      let newStatus: 'NORMAL' | 'GANGGUAN' | 'MATI' = 'NORMAL';
      if (!slaOn || ola === 0) {
        newStatus = 'MATI';
      } else if (ola >= 100) {
        newStatus = 'NORMAL';
      } else {
        newStatus = 'GANGGUAN';
      }

      await prisma.$transaction(async (tx) => {
        const updatedLog = await tx.slaOlaLog.update({
          where: { id },
          data: { kondisiSla: slaOn, kondisiOla: ola, status: newStatus, ...kendalaData },
        });

        // Jika ini entri PALING BARU untuk alat ini, sinkronkan status live Device.
        if (updatedLog.deviceId) {
          const latestLog = await tx.slaOlaLog.findFirst({
            where: { deviceId: updatedLog.deviceId },
            orderBy: [{ reportDate: 'desc' }, { timestamp: 'desc' }],
          });

          if (latestLog?.id === updatedLog.id) {
            await tx.device.update({
              where: { devicesId: updatedLog.deviceId },
              data: {
                conditionStatus: newStatus,
                slaScore: slaOn ? 100 : 0,
                olaScore: ola,
              },
            });
          }
        }

        await tx.auditLog.create({
          data: {
            table: 'master_sla_ola',
            action: 'EDIT',
            recordId: updatedLog.deviceId || updatedLog.id,
            recordName: `${updatedLog.category} - ${updatedLog.uptStation}`,
            actor: actorName,
            details: `Koreksi entri SLA/OLA tanggal ${formatDateOnly(updatedLog.reportDate)}: SLA=${slaOn ? 'ON (100%)' : 'OFF (0%)'}, OLA=${ola}%.${kendala !== undefined ? ` Kendala: "${kendala || '-'}"` : ''}`,
          },
        });
      });

      const allDevices = await prisma.device.findMany({ where: { calibrationOnly: false }, orderBy: { site: 'asc' } });
      return res.json({
        success: true,
        message: 'Entri SLA/OLA berhasil diperbarui.',
        devices: allDevices.map(serializeDeviceDates),
      });
    } catch (error) {
      console.error('Error updateSlaOlaLog:', error);
      return res.status(500).json({ success: false, message: 'Gagal memperbarui entri SLA/OLA.' });
    }
  },

  /**
   * Menghapus satu entri log SLA/OLA yang salah input (Admin). Setelah
   * dihapus, status live Device dihitung ulang dari entri terbaru yang
   * TERSISA — atau direset ke kondisi 'belum pernah lapor' jika tidak ada
   * entri tersisa sama sekali untuk alat itu.
   */
  deleteSlaOlaLog: async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const actorName = req.user?.name || 'System';

    try {
      const existingLog = await prisma.slaOlaLog.findUnique({ where: { id } });
      if (!existingLog) {
        return res.status(404).json({ success: false, message: 'Entri log SLA/OLA tidak ditemukan.' });
      }

      // Teknisi UPT: hanya boleh menghapus entri milik UPT-nya sendiri.
      if (req.user?.role === 'TEKNISI_UPT') {
        const own = await isSameUptStation(existingLog.uptStation, req.user.uptStation);
        if (!own) {
          return res.status(403).json({
            success: false,
            message: 'Akses ditolak. Anda hanya dapat menghapus entri SLA/OLA milik UPT Anda sendiri.',
          });
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.slaOlaLog.delete({ where: { id } });

        if (existingLog.deviceId) {
          const remainingLatest = await tx.slaOlaLog.findFirst({
            where: { deviceId: existingLog.deviceId },
            orderBy: [{ reportDate: 'desc' }, { timestamp: 'desc' }],
          });

          if (remainingLatest) {
            const slaOn = remainingLatest.kondisiSla;
            const ola = remainingLatest.kondisiOla;
            let status: 'NORMAL' | 'GANGGUAN' | 'MATI' = 'NORMAL';
            if (!slaOn || ola === 0) status = 'MATI';
            else if (ola < 100) status = 'GANGGUAN';

            await tx.device.update({
              where: { devicesId: existingLog.deviceId },
              data: {
                conditionStatus: status,
                slaScore: slaOn ? 100 : 0,
                olaScore: ola,
                lastReportedDate: remainingLatest.reportDate,
              },
            });
          } else {
            // Tidak ada entri tersisa sama sekali — reset ke kondisi belum pernah lapor.
            await tx.device.update({
              where: { devicesId: existingLog.deviceId },
              data: {
                conditionStatus: 'NORMAL',
                slaScore: null,
                olaScore: null,
                lastReportedDate: null,
                issueDescription: null,
                downtimeDuration: null,
              },
            });
          }
        }

        await tx.auditLog.create({
          data: {
            table: 'master_sla_ola',
            action: 'HAPUS',
            recordId: existingLog.deviceId || existingLog.id,
            recordName: `${existingLog.category} - ${existingLog.uptStation}`,
            actor: actorName,
            details: `Hapus entri SLA/OLA salah input tanggal ${formatDateOnly(existingLog.reportDate)} (SLA=${existingLog.kondisiSla ? 'ON' : 'OFF'}, OLA=${existingLog.kondisiOla}%).`,
          },
        });
      });

      const allDevices = await prisma.device.findMany({ where: { calibrationOnly: false }, orderBy: { site: 'asc' } });
      return res.json({
        success: true,
        message: 'Entri SLA/OLA berhasil dihapus.',
        devices: allDevices.map(serializeDeviceDates),
      });
    } catch (error) {
      console.error('Error deleteSlaOlaLog:', error);
      return res.status(500).json({ success: false, message: 'Gagal menghapus entri SLA/OLA.' });
    }
  },
};