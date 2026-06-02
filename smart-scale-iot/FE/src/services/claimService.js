import { apiClientRaw } from './apiClient';

// Wrap claim REST endpoints — không unwrap (BE trả các shape khác nhau cho từng endpoint).
const PREFIX = '/api/v1/claim';

export const claimService = {
  // `k` = QR secret (optional, required nếu device đã rotate)
  getAvailability: (deviceId, k)          => apiClientRaw.get(`${PREFIX}/availability`, { params: { deviceId, k } }),
  reserve:         (deviceId, k)          => apiClientRaw.post(`${PREFIX}/reserve`, { deviceId, k }),
  cancel:          ()                     => apiClientRaw.delete(`${PREFIX}/reserve`),
  getStatus:       (ticketId, deviceId)   => apiClientRaw.get(`${PREFIX}/status`, { params: { ticketId, deviceId } }),
};
