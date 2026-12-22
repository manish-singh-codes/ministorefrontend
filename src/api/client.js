import axios from 'axios';
import { useAuth, setSession, clearSession } from '../lib/store';

const baseURL = import.meta.env.VITE_API_URL || '/api';
export const http = axios.create({ baseURL, withCredentials: true });
const bare = axios.create({ baseURL, withCredentials: true });

let pending = null;

// One refresh at a time, across tabs too: the server rotates tokens and rejects reuse
export function refreshSession() {
  const run = async () => {
    try {
      const { data } = await bare.post('/auth/refresh');
      setSession(data.data);
      return data.data.accessToken;
    } catch (error) {
      clearSession();
      throw error;
    }
  };
  pending ??= (navigator.locks ? navigator.locks.request('refresh', run) : run()).finally(() => {
    pending = null;
  });
  return pending;
}

http.interceptors.request.use((config) => {
  const { token } = useAuth.getState();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response.data.data,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 401 && !config._retried && !config.url.startsWith('/auth/')) {
      config._retried = true;
      await refreshSession();
      return http(config);
    }
    throw error;
  }
);

export const message = (error) => error.response?.data?.message || 'Network error. Check your connection and try again.';

export function applyServerErrors(error, setError) {
  const fields = error.response?.data?.errors;
  // Server paths match form field names, e.g. "shippingAddress.city"
  fields?.forEach((f) => setError(f.field, { message: f.message }));
  setError('root', { message: message(error) });
}
