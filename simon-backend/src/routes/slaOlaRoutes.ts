import { Router } from 'express';
import { slaOlaController } from '../controllers/slaOlaController.js';
import { verifyToken, requireAdmin, requireAdminOrTeknisi } from '../middleware/authMiddleware.js';

const router = Router();

// SLA/OLA diisi rutin oleh operator UPT (bukan cuma admin), jadi cukup wajib login
router.post('/sla-ola/save', verifyToken, slaOlaController.saveSlaOla);
router.post('/sla-ola', verifyToken, slaOlaController.saveSlaOla);

// Ringkasan SLA/OLA setahun per alat per bulan (sumber halaman SLA & OLA) — cukup login
router.get('/sla-ola/summary', verifyToken, slaOlaController.getYearlySummary);

// Isian SLA/OLA harian per alat per tanggal (tabel pengisian di halaman SLA & OLA) — cukup login
router.get('/sla-ola/daily', verifyToken, slaOlaController.getDailyFilling);

// Rekap SLA/OLA per alat untuk rentang tanggal (sumber Laporan Mingguan) — cukup login
router.get('/sla-ola/range', verifyToken, slaOlaController.getRangeSummary);
// Keterangan kendala terbaru per alat pada satu bulan (semua role terautentikasi).
router.get('/sla-ola/kendala', verifyToken, slaOlaController.getKendalaSummary);

// Tabel monitoring/master SLA-OLA per entri:
//  - lihat, edit & hapus : Admin + Teknisi UPT (Teknisi dibatasi ke entri UPT-nya sendiri di controller)
router.get('/sla-ola/logs', verifyToken, requireAdminOrTeknisi, slaOlaController.getSlaOlaLogs);
router.put('/sla-ola/logs/:id', verifyToken, requireAdminOrTeknisi, slaOlaController.updateSlaOlaLog);
router.delete('/sla-ola/logs/:id', verifyToken, requireAdminOrTeknisi, slaOlaController.deleteSlaOlaLog);

export default router;