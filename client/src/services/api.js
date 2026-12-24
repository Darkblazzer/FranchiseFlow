import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ff_token') || sessionStorage.getItem('ff_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401 && !window.location.pathname.startsWith('/login')) {
      const hadToken = localStorage.getItem('ff_token') || sessionStorage.getItem('ff_token');
      if (hadToken) {
        localStorage.removeItem('ff_token');
        sessionStorage.removeItem('ff_token');
        window.dispatchEvent(new Event('ff:unauthorized'));
      }
    }
    return Promise.reject(err);
  }
);
