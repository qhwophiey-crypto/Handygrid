import type {
  BookingItem,
  ChatMessage,
  ChatThread,
  CustomerProfile,
  NotificationItem,
  PaymentRecord,
  ProviderQuote,
  SavedAddress,
  ServiceCategory,
} from '../types/dashboard';

export const initialProfile: CustomerProfile = {
  id: '',
  name: '',
  email: '',
  phone: '',
  memberSince: '',
  tier: '',
  defaultAddressId: '',
};

export const initialAddresses: SavedAddress[] = [];

export const serviceCategories: ServiceCategory[] = [];

export const initialBookings: BookingItem[] = [];

export const initialQuotes: ProviderQuote[] = [];

export const initialThreads: ChatThread[] = [];

export const initialMessages: ChatMessage[] = [];

export const initialPayments: PaymentRecord[] = [];

export const initialNotifications: NotificationItem[] = [];
