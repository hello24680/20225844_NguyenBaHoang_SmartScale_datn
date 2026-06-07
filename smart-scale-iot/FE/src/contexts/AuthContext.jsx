/* eslint-disable react-refresh/only-export-components */
import { createContext, useEffect, useState } from 'react';
import { apiClient, setAuthToken, getAuthToken } from '../services/apiClient';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Khi App mount: nếu có token sẵn → gọi /me để hydrate user
  useEffect(() => {
    const init = async () => {
      const token = getAuthToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await apiClient.get('/api/v1/auth/me');
        setUser(me);
      } catch {
        setAuthToken(null); // token sai/hết hạn
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const login = async (email, password, remember = true) => {
    const { token, user } = await apiClient.post('/api/v1/auth/login', { email, password });
    setAuthToken(token, remember);
    setUser(user);        // hiện ngay name/role
    await refreshUser();  // /login chỉ trả user rút gọn (không info) → lấy đủ avatar/cover từ /me để sidebar có ảnh ngay
  };

  const register = async (email, password, name) => {
    const { token, user } = await apiClient.post('/api/v1/auth/register', { email, password, name });
    setAuthToken(token);
    setUser(user);
    await refreshUser();  // đồng bộ shape đầy đủ (info) như init/login
  };

  const logout = async () => {
    try {
      await apiClient.post('/api/v1/auth/logout', {});
    } catch {
      // server stateless, vẫn xoá token client-side
    }
    setAuthToken(null);
    setUser(null);
  };

  // Hydrate lại user từ /me (vd: sau khi đổi avatar/tên ở Profile → sidebar cập nhật ngay).
  // Lỗi tạm thời thì bỏ qua (không đăng xuất, user vẫn đang đăng nhập).
  const refreshUser = async () => {
    try {
      const me = await apiClient.get('/api/v1/auth/me');
      setUser(me);
      return me;
    } catch {
      return null;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

