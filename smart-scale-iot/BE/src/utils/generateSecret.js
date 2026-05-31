const crypto = require('crypto');

// URL-safe base64 string of 32 chars (24 bytes random).
// Đủ entropy chống brute force (2^192). Dùng làm claimSecret cho QR rotation.
const generateClaimSecret = () => crypto.randomBytes(24).toString('base64url');

module.exports = { generateClaimSecret };
