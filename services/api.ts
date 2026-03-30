import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Add auth token to requests
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth API
export const authAPI = {
  signup: (data: any) => api.post('/api/auth/signup', data),
  login: (data: any) => api.post('/api/auth/login', data),
  getCurrentUser: () => api.get('/api/auth/me'),
};

// Doctor API
export const doctorAPI = {
  getAll: (params?: any) => api.get('/api/doctors', { params }),
  getById: (id: string) => api.get(`/api/doctors/${id}`),
  getProfile: () => api.get('/api/doctor/profile'),
  updateProfile: (data: any) => api.patch('/api/doctor/profile', data),
  getStats: () => api.get('/api/doctor/stats'),
};

// Hospital API
export const hospitalAPI = {
  getAll: (params?: any) => api.get('/api/hospitals', { params }),
  getById: (id: string) => api.get(`/api/hospitals/${id}`),
};

// Time Slots API
export const timeSlotsAPI = {
  create: (slots: any[]) => api.post('/api/time-slots', slots),
  getByDoctor: (doctorId: string, date?: string) =>
    api.get(`/api/time-slots/${doctorId}`, { params: date ? { date } : undefined }),
};

// Booking API - Advanced Flow
export const bookingAPI = {
  // Step 1: Initiate booking (creates Razorpay order)
  initiate: (data: any) => api.post('/api/bookings/initiate', data),
  // Step 2: Confirm after payment
  confirm: (data: any) => api.post('/api/bookings/confirm', data),
  // Mock payment confirm (when Razorpay not configured)
  mockConfirm: (data: any) => api.post('/api/payments/mock-confirm', data),
  // Get my bookings
  getMy: () => api.get('/api/bookings/my'),
  // Cancel booking
  cancel: (data: any) => api.post('/api/bookings/cancel', data),
  // Doctor actions
  accept: (bookingId: string) => api.patch(`/api/bookings/${bookingId}/accept`),
  reject: (bookingId: string, reason: string) =>
    api.patch(`/api/bookings/${bookingId}/reject`, null, { params: { reason } }),
  complete: (bookingId: string) => api.patch(`/api/bookings/${bookingId}/complete`),
};

// Consultation Notes API
export const consultationAPI = {
  addNotes: (data: any) => api.post('/api/consultation-notes', data),
  getNotes: (bookingId: string) => api.get(`/api/consultation-notes/${bookingId}`),
};

// Payments API
export const paymentAPI = {
  getUserPayments: () => api.get('/api/payments/user'),
  getDoctorPayments: () => api.get('/api/payments/doctor'),
};

// Ratings API
export const ratingAPI = {
  create: (data: any) => api.post('/api/ratings', data),
};

// User Profile API
export const userAPI = {
  updateProfile: (data: any) => api.patch('/api/user/profile', data),
};

export default api;
