const crypto = require('crypto');

// claimSecret cho QR rotation — 24 byte random base64url (32 ký tự), đủ entropy chống brute force
const generateClaimSecret = () => crypto.randomBytes(24).toString('base64url');

module.exports = { generateClaimSecret };
