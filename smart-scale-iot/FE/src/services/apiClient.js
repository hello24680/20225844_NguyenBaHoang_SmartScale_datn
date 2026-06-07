import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:6767';

const instance = axios.create({ baseURL: BASE_URL });

// Đính Bearer token vào mọi request nếu có trong localStorage
instance.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// 401 → xoá token cục bộ; PrivateRoute sẽ redirect /login khi user state bị clear
instance.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      setAuthToken(null);
    }
    return Promise.reject(err);
  }
);

// Server trả { success, data, message }. Unwrap data hoặc throw message.
const unwrap = (res) => {
  if (!res.data?.success) {
    throw new Error(res.data?.message || 'API request failed');
  }
  return res.data.data;
};

export const apiClient = {
  get:    (endpoint)        => instance.get(endpoint).then(unwrap),
  post:   (endpoint, body)  => instance.post(endpoint, body).then(unwrap),
  put:    (endpoint, body)  => instance.put(endpoint, body).then(unwrap),
  delete: (endpoint)        => instance.delete(endpoint).then(unwrap),
};

// Raw — không unwrap, dùng cho endpoint trả về JSON shape khác (claim/admin)
export const apiClientRaw = {
  get:    (endpoint, opts)        => instance.get(endpoint, opts).then((r) => r.data),
  post:   (endpoint, body, opts)  => instance.post(endpoint, body, opts).then((r) => r.data),
  put:    (endpoint, body, opts)  => instance.put(endpoint, body, opts).then((r) => r.data),
  delete: (endpoint, opts)        => instance.delete(endpoint, opts).then((r) => r.data),
};

// remember=true → localStorage (nhớ qua tắt trình duyệt); false → sessionStorage (hết phiên là đăng xuất)
export const setAuthToken = (token, remember = true) => {
  localStorage.removeItem('token');
  sessionStorage.removeItem('token');
  if (token) (remember ? localStorage : sessionStorage).setItem('token', token);
};

export const getAuthToken = () => localStorage.getItem('token') || sessionStorage.getItem('token');
