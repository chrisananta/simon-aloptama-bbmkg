import { Router } from 'express';
import { labArchiveController } from '../controllers/labArchiveController.js';
import { verifyToken, requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

// Seluruh modul Laboratorium (termasuk riwayat dokumen) hanya untuk Admin Inskal / Super Admin.
router.get('/lab-archive', verifyToken, requireAdmin, labArchiveController.list);
router.get('/lab-archive/:id/file', verifyToken, requireAdmin, labArchiveController.file);
router.post('/lab-archive', verifyToken, requireAdmin, labArchiveController.save);
router.delete('/lab-archive/:id', verifyToken, requireAdmin, labArchiveController.remove);

export default router;