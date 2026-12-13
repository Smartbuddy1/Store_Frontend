import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

const getBaseUrl = () => {
  if (import.meta.env.PROD) {
    return import.meta.env.VITE_API_URL || '/api';
  }
  return '/api';
};

const BASE_URL = getBaseUrl();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const expiryTimer = useRef(null);
  const expiresAt = useRef(null);

  const clearExpiryTimer = () => {
    if (expiryTimer.current) window.clearTimeout(expiryTimer.current);
    expiryTimer.current = null;
    expiresAt.current = null;
  };

  const logout = () => {
    clearExpiryTimer();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
  };

  const scheduleSessionExpiry = (token) => {
    clearExpiryTimer();
    try {
      const payloadPart = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payloadBytes = Uint8Array.from(
        atob(payloadPart.padEnd(Math.ceil(payloadPart.length / 4) * 4, '=')),
        character => character.charCodeAt(0)
      );
      const payload = JSON.parse(new TextDecoder().decode(payloadBytes));
      const expiration = Number(payload.exp) * 1000;
      const remaining = expiration - Date.now();
      if (!Number.isFinite(expiration) || remaining <= 0) return false;

      expiresAt.current = expiration;
      expiryTimer.current = window.setTimeout(logout, remaining);
      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    // Check if user is already logged in (token in localStorage)
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (token && storedUser) {
      if (!scheduleSessionExpiry(token)) {
        logout();
        setLoading(false);
        return clearExpiryTimer;
      }

      // Set token in axios defaults
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

      // Verify token is still valid with backend
      axios.get(`${BASE_URL}/auth/verify`)
        .then(res => {
          if (res.data.success) {
            setUser(res.data.user);
          } else {
            logout();
          }
        })
        .catch(() => {
          // Token expired or invalid → logout
          logout();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    const enforceExpiry = () => {
      if (expiresAt.current && Date.now() >= expiresAt.current) logout();
    };
    window.addEventListener('focus', enforceExpiry);
    document.addEventListener('visibilitychange', enforceExpiry);
    return () => {
      clearExpiryTimer();
      window.removeEventListener('focus', enforceExpiry);
      document.removeEventListener('visibilitychange', enforceExpiry);
    };
  }, []);

  const login = async (mobile, password) => {
    try {
      const res = await axios.post(`${BASE_URL}/auth/login`, { mobile, password });

      if (res.data.success) {
        const { token, user: userData } = res.data;

        if (!scheduleSessionExpiry(token)) {
          return { success: false, message: 'Login session could not be initialized. Please try again.' };
        }

        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(userData));

        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        setUser(userData);
        return { success: true, role: userData.role };
      } else {
        return { success: false, message: res.data.message };
      }
    } catch (error) {
      const message = error.response?.data?.message || 'Login failed. Please try again.';
      return { success: false, message };
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
