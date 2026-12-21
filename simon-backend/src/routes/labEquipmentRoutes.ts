import { Router } from 'express';
import { labEquipmentController } from '../controllers/labEquipmentController.js';
import { verifyToken, requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

// Seluruh modul Laboratorium hanya untuk Admin Inskal / Super Admin (melihat maupun mengubah).
router.get('/lab-equipment', verifyToken, requireAdmin, labEquipmentController.getAll);
router.post('/lab-equipment', verifyToken, requireAdmin, labEquipmentController.create);
router.put('/lab-equipment/:id', verifyToken, requireAdmin, labEquipmentController.update);
router.patch('/lab-equipment/:id/status', verifyToken, requireAdmin, labEquipmentController.updateStatus);
router.delete('/lab-equipment/:id', verifyToken, requireAdmin, labEquipmentController.delete);

export default router;