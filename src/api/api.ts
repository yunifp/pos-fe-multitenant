import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = Platform.select({
  web: 'http://localhost:3000/api',
  android: 'http://localhost:3000/api',
  default: 'http://localhost:3000/api',
});

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Accept': 'application/json',
  },
  timeout: 15000,
});

// --- LOGIKA REFRESH TOKEN ---
let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Interceptor: Request (Tempel Token)
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

// Interceptor: Response (Handle Silent Refresh)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // --- TAMBAHAN FIX LOGIN ERROR ---
    // Jika rute request adalah '/auth/login', jangan jalankan logika refresh.
    // Langsung reject agar pesan error asli (Email/Pass salah) sampai ke handleLogin.
    if (originalRequest.url.includes('/auth/login')) {
      return Promise.reject(error);
    }
    // --------------------------------

    // Jika error 401 dan bukan request ke endpoint login/refresh itu sendiri
    if (error.response?.status === 401 && !originalRequest._retry) {

      if (isRefreshing) {
        // Jika sedang ada proses refresh berjalan, antrekan request ini
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      return new Promise(async (resolve, reject) => {
        try {
          const refreshToken = await AsyncStorage.getItem('refreshToken');

          // Request ke endpoint refresh
          const res = await axios.post(`${BASE_URL}/auth/refresh-token`, {
            refresh_token: refreshToken
          });

          if (res.status === 200 || res.status === 201) {
            const { token, newRefreshToken } = res.data;

            // Simpan token baru
            await AsyncStorage.setItem('token', token);
            if (newRefreshToken) await AsyncStorage.setItem('refreshToken', newRefreshToken);

            // Update header request asli & jalankan antrean
            api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            processQueue(null, token);

            resolve(api(originalRequest));
          }
        } catch (refreshError) {
          // Jika refresh token juga expired, paksa logout
          processQueue(refreshError, null);
          await AsyncStorage.multiRemove(['token', 'refreshToken', 'user']);

          console.log("Session totally expired. Redirecting to login...");

          reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      });
    }

    return Promise.reject(error);
  }
);

export default api;