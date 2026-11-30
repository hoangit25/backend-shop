import { Router } from 'express';
import { verifyToken } from '../../middlewares/authentication.middelware';
import { statisticsController } from './statistics.controller';

const router = Router();

// 1. Ghi nhận lượt truy cập (Public)
router.post('/track', statisticsController.trackVisit);

// 2. Thống kê dữ liệu Dashboard (Chỉ dành cho Admin)
router.get('/dashboard', verifyToken, statisticsController.getDashboardStatistics);

export const statisticsRouter = router;
export default router;
