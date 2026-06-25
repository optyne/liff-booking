import axios from 'axios';
import { useSession } from './store';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const s = useSession();
  if (s.token) config.headers.Authorization = `Bearer ${s.token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      useSession().logout();
      if (location.hash !== '#/login') location.hash = '#/login';
    }
    return Promise.reject(err);
  },
);

export default api;
export const TENANT_SLUG = import.meta.env.VITE_TENANT_SLUG || 'oadpiz';
