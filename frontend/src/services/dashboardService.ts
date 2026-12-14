import { apiClient } from './apiClient';
import type {
  ActivityItem,
  BookingItem,
  DashboardSummary,
  ServiceItem,
} from '../types/portal';

export async function fetchDashboardSummary(
  signal?: AbortSignal,
): Promise<DashboardSummary> {
  const { data } = await apiClient.get<DashboardSummary>(
    '/dashboard/summary',
    { signal },
  );
  return data;
}

export async function fetchBookings(
  signal?: AbortSignal,
): Promise<BookingItem[]> {
  const { data } = await apiClient.get<BookingItem[]>('/bookings', { signal });
  return data;
}

export async function fetchRecentActivity(
  signal?: AbortSignal,
): Promise<ActivityItem[]> {
  const { data } = await apiClient.get<ActivityItem[]>('/activity', { signal });
  return data;
}

export async function fetchServices(
  query?: string,
  signal?: AbortSignal,
): Promise<ServiceItem[]> {
  const { data } = await apiClient.get<ServiceItem[]>('/services', {
    params: query ? { q: query } : undefined,
    signal,
  });
  return data;
}
