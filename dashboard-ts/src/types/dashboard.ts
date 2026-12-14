export type BookingStatus =
  | 'Requested'
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export type QuoteStatus = 'Pending' | 'Accepted' | 'Declined';

export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded';

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  memberSince: string;
  tier: string;
  defaultAddressId: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  notes?: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  description: string;
  startingRate: number;
  estimatedDuration: string;
  /** First published service in this category, when the backend has one. */
  serviceId?: string;
}

export interface BookingItem {
  id: string;
  title: string;
  category: string;
  providerName: string;
  providerCompany: string;
  providerRating: number;
  scheduledDate: string;
  scheduledWindow: string;
  addressLabel: string;
  status: BookingStatus;
  progressPercent: number;
  estimatedCost: number;
  notes: string;
  timeline: {
    label: string;
    time: string;
    completed: boolean;
  }[];
}

export interface ProviderQuote {
  id: string;
  bookingTitle: string;
  category: string;
  providerName: string;
  providerCompany: string;
  providerRating: number;
  completedJobs: number;
  laborAmount: number;
  materialsAmount: number;
  totalAmount: number;
  validUntil: string;
  earliestSlot: string;
  scopeSummary: string;
  status: QuoteStatus;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  sender: 'customer' | 'provider';
  senderName: string;
  content: string;
  timestamp: string;
}

export interface ChatThread {
  id: string;
  providerName: string;
  providerCompany: string;
  bookingRef: string;
  bookingTitle: string;
  unreadCount: number;
  lastActive: string;
}

export interface PaymentRecord {
  id: string;
  invoiceNumber: string;
  bookingId: string;
  serviceTitle: string;
  providerCompany: string;
  date: string;
  amount: number;
  method: string;
  status: PaymentStatus;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
}

export interface NewBookingPayload {
  title: string;
  category: string;
  serviceId?: string;
  scheduledDate: string;
  scheduledWindow: string;
  addressLabel: string;
  notes: string;
}
