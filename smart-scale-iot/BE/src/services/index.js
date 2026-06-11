// Barrel tối giản: chỉ worker/handlers.js dùng; controllers require service trực tiếp.
const deviceService = require('./deviceService');

module.exports = { deviceService };
