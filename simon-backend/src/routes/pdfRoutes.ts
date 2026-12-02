import { Router } from 'express';
import { pdfController } from '../controllers/pdfController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { pdfRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();
// Semua pengguna yang login boleh mengunduh laporan; dibatasi lajunya karena render PDF cukup berat.
router.post('/pdf/render', verifyToken, pdfRateLimiter, pdfController.render);
export default router;