/* eslint-disable react-refresh/only-export-components */
import { createContext, useEffect, useState } from 'react';
import { apiClient, setAuthToken, getAuthToken } from '../services/apiClient';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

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
    setUser(user);        
    await refreshUser();  
  };

  const register = async (email, password, name, code) => {
    const { token, user } = await apiClient.post('/api/v1/auth/register', { email, password, name, code });
    setAuthToken(token);
    setUser(user);
    await refreshUser();  
  };

  const logout = async () => {
    try {
      await apiClient.post('/api/v1/auth/logout', {});
    } catch {
      // server stateless, xoá token client-side
    }
    setAuthToken(null);
    setUser(null);
  };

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

