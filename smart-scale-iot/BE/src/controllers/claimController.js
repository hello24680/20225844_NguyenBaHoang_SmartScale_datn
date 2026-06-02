/**
 * Claim controller — chỉ format request/response, logic ở claimService.
 */
const claimService = require('../services/claimService');

const getAvailability = async (req, res, next) => {
  try {
    const { deviceId, k } = req.query;
    if (!deviceId) return res.status(400).json({ success: false, message: 'deviceId required' });
    const result = await claimService.getAvailability(deviceId, k);
    // QR invalid → 410 Gone để FE dễ phân biệt với busy
    if (result.error === 'invalid_qr')      return res.status(410).json(result);
    if (result.error === 'device_not_found') return res.status(404).json(result);
    res.json(result);
  } catch (err) { next(err); }
};

const reserve = async (req, res, next) => {
  try {
    const { deviceId, k } = req.body;
    if (!deviceId) return res.status(400).json({ success: false, message: 'deviceId required' });
    const result = await claimService.reserve(req.user.id, deviceId, k);
    if (!result.success) {
      if (result.error === 'device_busy')      return res.status(409).json(result);
      if (result.error === 'invalid_qr')       return res.status(410).json(result);
      if (result.error === 'device_not_found') return res.status(404).json(result);
      return res.status(400).json(result);
    }
    res.json(result);
  } catch (err) { next(err); }
};

const cancel = async (req, res, next) => {
  try {
    res.json(await claimService.cancel(req.user.id));
  } catch (err) { next(err); }
};

const getStatus = async (req, res, next) => {
  try {
    const ticketId = Number(req.query.ticketId);
    const { deviceId } = req.query;
    if (!ticketId || !deviceId) {
      return res.status(400).json({ success: false, message: 'ticketId + deviceId required' });
    }
    res.json(await claimService.getStatus(req.user.id, ticketId, deviceId));
  } catch (err) { next(err); }
};

module.exports = { getAvailability, reserve, cancel, getStatus };
