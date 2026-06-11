const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middlewares/auth.middleware');

const router = express.Router();

router.post('/send-register-code', authController.sendRegisterCode);
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/logout', authController.logout);
router.post('/forgot-password', authController.forgotPassword);
router.post('/verify-reset-code', authController.verifyResetCode);
router.post('/reset-password', authController.resetPassword);
router.get('/me', requireAuth, authController.me);

module.exports = router;
