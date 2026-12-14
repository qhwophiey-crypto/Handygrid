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
  timeout: 6000,
  headers: {
    'Content-Type': 'application/json',
  },
});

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
