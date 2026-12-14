import axios from 'axios';
import type {
  BookingItem,
  ChatMessage,
  ChatThread,
  CustomerProfile,
  NewBookingPayload,
  NotificationItem,
  PaymentRecord,
  ProviderQuote,
  SavedAddress,
  ServiceCategory,
} from '../types/dashboard';

export const apiClient = axios.create({
  // Deployed builds set VITE_API_BASE_URL to the backend origin + /api/v1;
  // local dev falls back to the relative path (Vite proxy in dev setups).
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  // Free-tier cold starts can exceed a few seconds; 6s aborted real logins.
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const ACCESS_TOKEN_KEY = 'handygrid.accessToken';

apiClient.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = String(error?.config?.url ?? '');
    if (error?.response?.status === 401 && !url.includes('/auth/login')) {
      window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    }
    return Promise.reject(error);
  },
);

export interface DashboardLoginResult {
  accessToken: string;
  user?: Record<string, unknown>;
}

export async function loginDashboard(identifier: string, password: string): Promise<DashboardLoginResult> {
  const { data } = await apiClient.post<DashboardLoginResult>('/auth/login', { identifier, password });
  if (data.accessToken) {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
  }
  return data;
}

export function logoutDashboard(): void {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
}

export function hasDashboardToken(): boolean {
  return Boolean(window.localStorage.getItem(ACCESS_TOKEN_KEY));
}

export interface CustomerDashboardResponse {
  profile: CustomerProfile;
  addresses: SavedAddress[];
  categories: ServiceCategory[];
  bookings: BookingItem[];
  quotes: ProviderQuote[];
  threads: ChatThread[];
  messages: ChatMessage[];
  payments: PaymentRecord[];
  notifications: NotificationItem[];
}

export async function fetchCustomerDashboard(): Promise<CustomerDashboardResponse | null> {
  try {
    const response = await apiClient.get<CustomerDashboardResponse>('/customer/dashboard');
    if (response.data && typeof response.data === 'object' && 'bookings' in response.data) {
      return response.data;
    }
    return null;
  } catch {
    // Stay empty until backend is linked
    return null;
  }
}

export async function createCustomerBooking(
  payload: NewBookingPayload
): Promise<BookingItem> {
  const response = await apiClient.post<BookingItem>('/customer/bookings', payload);
  return response.data;
}
