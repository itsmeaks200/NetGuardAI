import axios from 'axios';

/**
 * Axios instance with automatic access-token injection and transparent refresh on 401.
 * Tokens live in localStorage; on refresh failure the user is bounced to /login.
 */
const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE || '/api' });

export const tokenStore = {
  get access() {
    return localStorage.getItem('ng_access');
  },
  get refresh() {
    return localStorage.getItem('ng_refresh');
  },
  set({ accessToken, refreshToken }) {
    if (accessToken) localStorage.setItem('ng_access', accessToken);
    if (refreshToken) localStorage.setItem('ng_refresh', refreshToken);
  },
  clear() {
    localStorage.removeItem('ng_access');
    localStorage.removeItem('ng_refresh');
  },
};

api.interceptors.request.use((config) => {
  const token = tokenStore.access;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing = null;

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry && tokenStore.refresh) {
      original._retry = true;
      try {
        refreshing =
          refreshing ||
          axios.post(`${api.defaults.baseURL}/auth/refresh`, { refreshToken: tokenStore.refresh });
        const { data } = await refreshing;
        refreshing = null;
        tokenStore.set(data);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch (e) {
        refreshing = null;
        tokenStore.clear();
        window.location.href = '/login';
        return Promise.reject(e);
      }
    }
    return Promise.reject(error);
  },
);

export default api;
