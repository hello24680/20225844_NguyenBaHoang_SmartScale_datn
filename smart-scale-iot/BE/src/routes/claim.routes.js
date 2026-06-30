// Claim routes (mount tại /api/v1/claim) — /availability public, còn lại requireAuth.

const express = require('express');
const { requireAuth } = require('../middlewares/auth.middleware');
const claimController = require('../controllers/claimController');

const router = express.Router();

router.get('/availability', claimController.getAvailability);
router.post('/reserve',     requireAuth, claimController.reserve);
router.delete('/reserve',   requireAuth, claimController.cancel);
router.get('/status',       requireAuth, claimController.getStatus);

module.exports = router;
