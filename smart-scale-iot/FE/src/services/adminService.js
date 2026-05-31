import { apiClient, apiClientRaw } from './apiClient';

// Wrap admin REST endpoints. PREFIX cố định /api/v1/admin (router đã requireAdmin).
const PREFIX = '/api/v1/admin';

export const adminService = {
  // Device config — trả raw shape (không unwrap)
  getDevice:    (id)        => apiClientRaw.get(`${PREFIX}/devices/${id}`),
  updateConfig: (id, body)  => apiClientRaw.post(`${PREFIX}/devices/${id}/config`, body),
  updateWifi:   (id, body)  => apiClientRaw.post(`${PREFIX}/devices/${id}/wifi`, body),
  rotateQr:     (id)        => apiClientRaw.post(`${PREFIX}/devices/${id}/rotate-qr`, {}),

  // Analytics — envelope {success,data} → dùng apiClient (unwrap về data)
  getOverview:           ()       => apiClient.get(`${PREFIX}/stats/overview`),
  getWeightTrend:        (range)  => apiClient.get(`${PREFIX}/stats/weight-trend?range=${range}`),
  getWeightDistribution: ()       => apiClient.get(`${PREFIX}/stats/weight-distribution`),
  listDevices:           ()       => apiClient.get(`${PREFIX}/devices`),
  getActivity:           (params) => apiClient.get(`${PREFIX}/activity${params ? `?${new URLSearchParams(params)}` : ''}`),
};
