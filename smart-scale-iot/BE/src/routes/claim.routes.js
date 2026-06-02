/**
 * Claim routes (mount tại /api/v1/claim).
 *
 * - GET /availability — public (user chưa login cũng thấy busy state)
 * - POST /reserve     — requireAuth (giữ vé 30s)
 * - DELETE /reserve   — requireAuth (huỷ vé)
 * - GET /status       — requireAuth (poll trạng thái claim)
 */

const express = require('express');
const { requireAuth } = require('../middlewares/auth.middleware');
const claimController = require('../controllers/claimController');

const router = express.Router();

router.get('/availability', claimController.getAvailability);
router.post('/reserve',     requireAuth, claimController.reserve);
router.delete('/reserve',   requireAuth, claimController.cancel);
router.get('/status',       requireAuth, claimController.getStatus);

module.exports = router;
