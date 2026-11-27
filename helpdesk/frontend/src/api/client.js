import axios from 'axios';

export const TOKEN_KEY = 'helpdesk_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const isAuthCall = error.config?.url?.startsWith('/auth/login');
    if (error.response?.status === 401 && !isAuthCall) {
      // Token expired / user removed: let AuthContext clear state and redirect.
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  }
);

/** Turn an axios error into a human readable message. */
export function errorMessage(err) {
  const apiError = err.response?.data?.error;
  if (apiError?.details?.length) {
    return apiError.details.map((d) => d.message).join('. ');
  }
  return apiError?.message || err.message || 'Something went wrong';
}

export default api;
