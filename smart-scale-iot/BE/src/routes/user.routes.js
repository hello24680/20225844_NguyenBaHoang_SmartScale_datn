const express = require('express');
const { getProfile, updateProfile, changePassword, deleteAccount } = require('../controllers/userController');

const router = express.Router();

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.post('/change-password', changePassword);
router.delete('/me', deleteAccount);

module.exports = router;
