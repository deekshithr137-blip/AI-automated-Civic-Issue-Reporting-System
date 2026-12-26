import axios from 'axios';

const serverOrigin = `${window.location.protocol}//${window.location.hostname}:5000`;

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || `${serverOrigin}/api`,
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const uploadBase = import.meta.env.VITE_UPLOAD_URL || serverOrigin;
export default api;
