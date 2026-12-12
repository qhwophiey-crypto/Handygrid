export type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface DashboardSummary {
  totalBookings: number;
  upcomingBookings: number;
  completedBookings: number;
  pendingBookings: number;
}

export interface BookingItem {
  id: string;
  serviceName: string;
  providerName?: string;
  scheduledAt: string;
  status: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  description?: string;
  timestamp: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  category?: string;
  price?: number;
}

export interface ChatMessage {
  id: string;
  sender: string;
  content: string;
  timestamp: string;
}

export interface RealtimeNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
}
