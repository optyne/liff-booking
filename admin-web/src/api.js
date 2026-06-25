import axios from 'axios';
import { useAuth } from './store';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const auth = useAuth();
  if (auth.token) config.headers.Authorization = `Bearer ${auth.token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      useAuth().logout();
      if (location.hash !== '#/login') location.hash = '#/login';
    }
    return Promise.reject(err);
  },
);

export default api;
