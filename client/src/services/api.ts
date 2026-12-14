import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10_000,
  // Every request goes to baseURL, so the token can't be sent to another site
  allowAbsoluteUrls: false,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// 401 means the token is invalid or expired, except in /auth/*, where it can mean a wrong password
api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && !error.config.url.startsWith('/auth/')) {
    localStorage.removeItem('accessToken');
  }
  return Promise.reject(error);
});

export default api;
