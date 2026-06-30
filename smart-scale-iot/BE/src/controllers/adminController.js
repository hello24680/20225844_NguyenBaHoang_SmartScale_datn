// Admin controller — wire request → adminService (device config + analytics).
const adminService = require('../services/adminService');

const getDevice = async (req, res, next) => {
  try {
    const device = await adminService.getDevice(req.params.id);
    res.json({ success: true, device });
  } catch (err) {
    if (err.message === 'Device not found') {
      return res.status(404).json({ success: false, message: err.message });
    }
    next(err);
  }
};

const updateConfig = async (req, res, next) => {
  try {
    const { name, caliFactor, offset } = req.body;
    if (name === undefined && caliFactor === undefined && offset === undefined) {
      return res.status(400).json({ success: false, message: 'Cần ít nhất 1 field: name | caliFactor | offset' });
    }
    const result = await adminService.updateConfig(req.params.id, { name, caliFactor, offset });
    res.status(202).json(result);
  } catch (err) { next(err); }
};

const updateWifi = async (req, res, next) => {
  try {
    const { ssid, password } = req.body;
    if (!ssid || !password) {
      return res.status(400).json({ success: false, message: 'ssid + password required' });
    }
    const result = await adminService.updateWifi(req.params.id, { ssid, password });
    res.status(202).json(result);
  } catch (err) { next(err); }
};

const rotateQr = async (req, res, next) => {
  try {
    const result = await adminService.rotateQr(req.params.id);
    res.json(result);
  } catch (err) { next(err); }
};

// ─── ANALYTICS ──────────────────────────────────────────────────────────────

const getOverview = async (req, res, next) => {
  try { res.json({ success: true, data: await adminService.getOverview() }); } catch (e) { next(e); }
};

const getWeightTrend = async (req, res, next) => {
  try {
    const days = Number(req.query.range) === 30 ? 30 : 7;
    res.json({ success: true, data: await adminService.getWeightTrend(days) });
  } catch (e) { next(e); }
};

const getWeightDistribution = async (req, res, next) => {
  try { res.json({ success: true, data: await adminService.getWeightDistribution() }); } catch (e) { next(e); }
};

const listDevices = async (req, res, next) => {
  try { res.json({ success: true, data: await adminService.listDevices() }); } catch (e) { next(e); }
};

const getActivity = async (req, res, next) => {
  try {
    res.json({ success: true, data: await adminService.getActivity({ deviceId: req.query.deviceId, limit: req.query.limit, offset: req.query.offset }) });
  } catch (e) { next(e); }
};

module.exports = {
  getDevice,
  updateConfig,
  updateWifi,
  rotateQr,
  getOverview,
  getWeightTrend,
  getWeightDistribution,
  listDevices,
  getActivity,
};
