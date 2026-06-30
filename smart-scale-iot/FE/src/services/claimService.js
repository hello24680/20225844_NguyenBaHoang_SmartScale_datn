import { apiClientRaw } from './apiClient';

// Wrap claim REST endpoints
const PREFIX = '/api/v1/claim';

export const claimService = {
  // `k` = QR secret
  getAvailability: (deviceId, k)          => apiClientRaw.get(`${PREFIX}/availability`, { params: { deviceId, k } }),
  reserve:         (deviceId, k)          => apiClientRaw.post(`${PREFIX}/reserve`, { deviceId, k }),
  cancel:          ()                     => apiClientRaw.delete(`${PREFIX}/reserve`),
  getStatus:       (ticketId, deviceId)   => apiClientRaw.get(`${PREFIX}/status`, { params: { ticketId, deviceId } }),
};
