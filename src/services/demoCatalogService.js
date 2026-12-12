/**
 * Owner: Member 1 (Integration) & Member 3/4/8
 * Purpose: Interactive marketplace service backing bookings, provider applications,
 * customer reviews, and support inquiries (persisted in localStorage and ready for
 * Spring Boot /api/v1 endpoints).
 */
import { FEATURED_PROVIDERS, SERVICE_CATEGORIES } from '../data/marketplaceData.js';

const STORAGE_KEYS = {
  BOOKINGS: 'handygrid_bookings_v1',
  APPLICATIONS: 'handygrid_applications_v1',
  REVIEWS: 'handygrid_reviews_v1',
  INQUIRIES: 'handygrid_inquiries_v1',
};

const listeners = {
  bookings: new Set(),
  applications: new Set(),
  reviews: new Set(),
};

function readStore(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors in restricted environments
  }
}

function notify(channel) {
  listeners[channel]?.forEach((fn) => fn());
}

export function isAdminUser(user) {
  if (!user) return false;
  return (
    user.role === 'admin' ||
    String(user.email || '').toLowerCase().includes('admin') ||
    String(user.email || '').toLowerCase().endsWith('@handygrid.gh')
  );
}

export function subscribeBookings(user, onData, onError) {
  const emit = () => {
    try {
      const all = readStore(STORAGE_KEYS.BOOKINGS, []);
      const filtered = isAdminUser(user)
        ? all
        : all.filter((b) => !user || b.customerUid === user.uid || b.customerEmail === user.email);
      onData(filtered);
    } catch (err) {
      onError?.(err);
    }
  };
  emit();
  listeners.bookings.add(emit);
  return () => listeners.bookings.delete(emit);
}

export async function createFullStackBooking(user, payload) {
  const refCode = `HG-TKD-${Math.floor(100000 + Math.random() * 900000)}`;
  const all = readStore(STORAGE_KEYS.BOOKINGS, []);
  const record = {
    id: `bk_${Date.now()}`,
    bookingRef: refCode,
    customerUid: user?.uid || 'guest',
    customerName: user?.displayName || user?.fullName || 'Valued Customer',
    customerEmail: user?.email || '',
    providerId: payload.provider.id,
    providerName: payload.provider.name,
    providerCategory: payload.provider.category,
    serviceName: payload.serviceName,
    preferredDate: payload.preferredDate,
    timeSlot: payload.timeSlot,
    address: payload.address,
    phone: payload.phone,
    paymentMethod: payload.paymentMethod,
    notes: payload.notes || '',
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  writeStore(STORAGE_KEYS.BOOKINGS, [record, ...all]);
  notify('bookings');
  return refCode;
}

export async function updateBookingStatus(bookingId, nextStatus) {
  const all = readStore(STORAGE_KEYS.BOOKINGS, []);
  const updated = all.map((b) => (b.id === bookingId ? { ...b, status: nextStatus } : b));
  writeStore(STORAGE_KEYS.BOOKINGS, updated);
  notify('bookings');
}

export function subscribeProviderApplications(user, onData, onError) {
  const emit = () => {
    try {
      const all = readStore(STORAGE_KEYS.APPLICATIONS, []);
      const filtered = isAdminUser(user)
        ? all
        : all.filter((a) => !user || a.applicantUid === user.uid || a.applicantEmail === user.email);
      onData(filtered);
    } catch (err) {
      onError?.(err);
    }
  };
  emit();
  listeners.applications.add(emit);
  return () => listeners.applications.delete(emit);
}

export async function submitProviderApplication(user, payload) {
  const appId = `APP-TKD-${Math.floor(10000 + Math.random() * 90000)}`;
  const all = readStore(STORAGE_KEYS.APPLICATIONS, []);
  const record = {
    id: appId,
    applicantUid: user?.uid || 'guest',
    applicantEmail: user?.email || '',
    fullName: payload.fullName,
    category: payload.category,
    locality: payload.locality,
    experience: payload.experience,
    phone: payload.phone,
    hasGhanaCard: payload.hasGhanaCard,
    status: 'submitted',
    createdAt: new Date().toISOString(),
  };
  writeStore(STORAGE_KEYS.APPLICATIONS, [record, ...all]);
  notify('applications');
  return appId;
}

export async function updateApplicationStatus(appId, nextStatus) {
  const all = readStore(STORAGE_KEYS.APPLICATIONS, []);
  const updated = all.map((a) => (a.id === appId ? { ...a, status: nextStatus } : a));
  writeStore(STORAGE_KEYS.APPLICATIONS, updated);
  notify('applications');
}

export function subscribeProviderReviews(providerId, onData) {
  const emit = () => {
    const all = readStore(STORAGE_KEYS.REVIEWS, []);
    onData(all.filter((r) => r.providerId === providerId));
  };
  emit();
  listeners.reviews.add(emit);
  return () => listeners.reviews.delete(emit);
}

export async function submitProviderReview(user, providerId, payload) {
  const all = readStore(STORAGE_KEYS.REVIEWS, []);
  const record = {
    id: `rev_${Date.now()}`,
    providerId,
    authorName: user?.displayName || user?.fullName || 'Verified Customer',
    locality: payload.locality,
    rating: payload.rating,
    comment: payload.comment,
    createdAt: new Date().toISOString(),
  };
  writeStore(STORAGE_KEYS.REVIEWS, [record, ...all]);
  notify('reviews');
  return record.id;
}

export async function submitContactInquiry(user, payload) {
  if (!payload.name?.trim() || !payload.phone?.trim() || !payload.message?.trim()) {
    throw new Error('Please fill in your full name, phone number, and message.');
  }
  const ref = `TKT-${Math.floor(100000 + Math.random() * 900000)}`;
  const all = readStore(STORAGE_KEYS.INQUIRIES, []);
  writeStore(STORAGE_KEYS.INQUIRIES, [
    {
      id: ref,
      uid: user?.uid || null,
      ...payload,
      createdAt: new Date().toISOString(),
    },
    ...all,
  ]);
  return ref;
}

export function getFeaturedListings(limit = 8) {
  return FEATURED_PROVIDERS.slice(0, limit);
}

export function getRelatedListings(current, limit = 3) {
  return FEATURED_PROVIDERS.filter(
    (p) => p.id !== current?.id && p.category === current?.category
  ).slice(0, limit);
}

export function getCategories() {
  return SERVICE_CATEGORIES;
}
