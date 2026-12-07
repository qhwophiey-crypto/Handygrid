package com.handygrid.availability;

import com.handygrid.availability.entity.AvailabilityStatus;
import com.handygrid.availability.entity.ProviderAvailability;
import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.availability.repository.ProviderAvailabilityRepository;
import com.handygrid.availability.repository.ProviderHoursRepository;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.BookingStatus;

import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Owner: Member 7 (availability) / Member 8 (booking integration)
 * Purpose: Provider working hours, availability exceptions, bookable slot calculation,
 * and slot-window validation used by the booking module.
 *
 * Booking conflict integration (fixes the previous gap where getAvailableSlots ignored
 * availability records and existing bookings):
 * - getAvailableSlots now removes slots that overlap UNAVAILABLE/BLOCKED availability
 *   records and active bookings (PENDING, CONFIRMED, IN_PROGRESS).
 * - isWithinWorkingHours / hasBlockingAvailability are used by BookingService so a
 *   booking can only be created inside published working hours and outside blocked
 *   windows. BookingService additionally enforces no-overlap against existing bookings.
 */
@Service
public class AvailabilityService {

    /** Default slot length (minutes) used by the public slot calculation. */
    public static final int DEFAULT_SLOT_MINUTES = 60;

    /** Statuses that occupy a provider's calendar and block new bookings. */
    public static final List<BookingStatus> ACTIVE_BOOKING_STATUSES = List.of(
            BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS);

    /** Availability statuses that make a window unbookable. */
    private static final List<AvailabilityStatus> BLOCKING_AVAILABILITY_STATUSES = List.of(
            AvailabilityStatus.UNAVAILABLE, AvailabilityStatus.BLOCKED);

    private final ProviderHoursRepository providerHoursRepository;
    private final ProviderAvailabilityRepository providerAvailabilityRepository;
    private final BookingRepository bookingRepository;

    public AvailabilityService(
            ProviderHoursRepository providerHoursRepository,
            ProviderAvailabilityRepository providerAvailabilityRepository,
            BookingRepository bookingRepository) {

        this.providerHoursRepository = providerHoursRepository;
        this.providerAvailabilityRepository = providerAvailabilityRepository;
        this.bookingRepository = bookingRepository;
    }

    // Retrieve a provider's working hours
    public List<ProviderHours> getProviderHours(Integer providerId) {
        return providerHoursRepository.findByProviderId(providerId);
    }

    // Create or update a provider's working hours
    public ProviderHours saveProviderHours(ProviderHours hours) {

        if (hours.getProviderId() == null) {
            throw new IllegalArgumentException("Provider ID is required.");
        }

        if (hours.getDayOfWeek() == null ||
                hours.getDayOfWeek() < 1 ||
                hours.getDayOfWeek() > 7) {
            throw new IllegalArgumentException(
                    "Day of week must be between 1 and 7.");
        }

        if (!Boolean.TRUE.equals(hours.getIsClosed())) {
            if (hours.getStartTime() == null ||
                    hours.getEndTime() == null ||
                    !hours.getStartTime().isBefore(hours.getEndTime())) {

                throw new IllegalArgumentException(
                        "Opening time must be earlier than closing time.");
            }
        }

        return providerHoursRepository.save(hours);
    }

    public ProviderHours updateProviderHours(
            Integer id, ProviderHours updatedHours) {

        ProviderHours existing = providerHoursRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Working hours record not found."));

        if (updatedHours.getDayOfWeek() == null ||
                updatedHours.getDayOfWeek() < 1 ||
                updatedHours.getDayOfWeek() > 7) {
            throw new IllegalArgumentException(
                    "Day of week must be between 1 and 7.");
        }

        if (!Boolean.TRUE.equals(updatedHours.getIsClosed())) {
            if (updatedHours.getStartTime() == null ||
                    updatedHours.getEndTime() == null ||
                    !updatedHours.getStartTime()
                            .isBefore(updatedHours.getEndTime())) {
                throw new IllegalArgumentException(
                        "Opening time must be earlier than closing time.");
            }
        }

        existing.setDayOfWeek(updatedHours.getDayOfWeek());
        existing.setStartTime(updatedHours.getStartTime());
        existing.setEndTime(updatedHours.getEndTime());
        existing.setIsClosed(updatedHours.getIsClosed());

        return providerHoursRepository.save(existing);
    }

    // Retrieve a provider's availability records
    public List<ProviderAvailability> getProviderAvailability(Integer providerId) {
        return providerAvailabilityRepository.findByProviderId(providerId);
    }

    // Create a new availability record
    public ProviderAvailability saveAvailability(ProviderAvailability availability) {

        if (availability.getProviderId() == null) {
            throw new IllegalArgumentException("Provider ID is required.");
        }

        if (availability.getStartsAt() == null ||
                availability.getEndsAt() == null ||
                !availability.getStartsAt().isBefore(availability.getEndsAt())) {

            throw new IllegalArgumentException(
                    "Start time must be earlier than end time.");
        }

        if (availability.getStartsAt().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException(
                    "Availability cannot start in the past.");
        }

        if (availability.getAvailabilityStatus() == null) {
            throw new IllegalArgumentException(
                    "Availability status is required.");
        }

        return providerAvailabilityRepository.save(availability);
    }

    public ProviderAvailability updateAvailability(
            Integer id, ProviderAvailability updatedAvailability) {

        ProviderAvailability existing = providerAvailabilityRepository
                .findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Availability record not found."));

        if (updatedAvailability.getStartsAt() == null ||
                updatedAvailability.getEndsAt() == null ||
                !updatedAvailability.getStartsAt()
                        .isBefore(updatedAvailability.getEndsAt())) {
            throw new IllegalArgumentException(
                    "Start time must be earlier than end time.");
        }

        if (updatedAvailability.getStartsAt().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException(
                    "Availability cannot start in the past.");
        }

        existing.setStartsAt(updatedAvailability.getStartsAt());
        existing.setEndsAt(updatedAvailability.getEndsAt());
        existing.setAvailabilityStatus(
                updatedAvailability.getAvailabilityStatus());
        existing.setServiceId(updatedAvailability.getServiceId());
        existing.setNote(updatedAvailability.getNote());

        return providerAvailabilityRepository.save(existing);
    }

    public void deleteAvailability(Integer id) {

        if (!providerAvailabilityRepository.existsById(id)) {
            throw new RuntimeException("Availability record not found.");
        }

        providerAvailabilityRepository.deleteById(id);
    }

    public void deleteProviderHours(Integer id) {

        if (!providerHoursRepository.existsById(id)) {
            throw new RuntimeException("Working hours record not found.");
        }

        providerHoursRepository.deleteById(id);
    }

    /**
     * Hourly bookable slots for a provider on a date, calculated from provider_hours
     * and then filtered against:
     * (1) provider_availability exceptions (UNAVAILABLE / BLOCKED windows),
     * (2) existing active bookings (PENDING, CONFIRMED, IN_PROGRESS).
     */
    public List<LocalDateTime> getAvailableSlots(
            Integer providerId, LocalDate date) {

        List<LocalDateTime> slots = new ArrayList<>();

        ProviderHours hours = findHoursForDate(providerId, date);
        if (hours == null || Boolean.TRUE.equals(hours.getIsClosed())) {
            return slots;
        }

        List<ProviderAvailability> blockingWindows =
                providerAvailabilityRepository.findOverlapping(
                        providerId,
                        BLOCKING_AVAILABILITY_STATUSES,
                        date.atStartOfDay(),
                        date.plusDays(1).atStartOfDay());

        List<BookingStatus> activeStatuses = ACTIVE_BOOKING_STATUSES;

        LocalTime cursor = hours.getStartTime();
        while (!cursor.plusMinutes(DEFAULT_SLOT_MINUTES).isAfter(hours.getEndTime())) {

            LocalDateTime slotStart = date.atTime(cursor);
            LocalDateTime slotEnd = slotStart.plusMinutes(DEFAULT_SLOT_MINUTES);

            if (slotStart.isAfter(LocalDateTime.now())
                    && !overlapsAny(blockingWindows.stream()
                            .map(a -> new Window(a.getStartsAt(), a.getEndsAt()))
                            .toList(), slotStart, slotEnd)
                    && !bookingRepository.hasProviderConflict(
                            providerId, slotStart, slotEnd, activeStatuses)) {
                slots.add(slotStart);
            }

            cursor = cursor.plusMinutes(DEFAULT_SLOT_MINUTES);
        }

        return slots;
    }

    /**
     * True when the whole [start, end] window falls inside the provider's working
     * hours for the day of {@code start}. Windows that cross midnight are rejected
     * (working hours are defined per calendar day).
     */
    public boolean isWithinWorkingHours(Integer providerId, LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null || !start.isBefore(end)) {
            return false;
        }
        if (!start.toLocalDate().equals(end.toLocalDate())) {
            return false; // booking window must not cross into the next day
        }
        ProviderHours hours = findHoursForDate(providerId, start.toLocalDate());
        if (hours == null || Boolean.TRUE.equals(hours.getIsClosed())) {
            return false;
        }
        LocalTime startTime = start.toLocalTime();
        LocalTime endTime = end.toLocalTime();
        return !startTime.isBefore(hours.getStartTime())
                && !endTime.isAfter(hours.getEndTime());
    }

    /**
     * True when any provider_availability record with status UNAVAILABLE or BLOCKED
     * overlaps the requested window (service-specific records take priority: a
     * service-specific UNAVAILABLE only blocks that service; provider-wide records
     * block everything).
     */
    public boolean hasBlockingAvailability(
            Integer providerId, Integer serviceId, LocalDateTime start, LocalDateTime end) {

        List<ProviderAvailability> overlaps = providerAvailabilityRepository.findOverlapping(
                providerId, BLOCKING_AVAILABILITY_STATUSES, start, end);

        return overlaps.stream().anyMatch(a ->
                a.getServiceId() == null || serviceId == null || a.getServiceId().equals(serviceId));
    }

    private ProviderHours findHoursForDate(Integer providerId, LocalDate date) {
        int dayOfWeek = date.getDayOfWeek().getValue();
        return providerHoursRepository.findByProviderId(providerId).stream()
                .filter(h -> h.getDayOfWeek() != null && h.getDayOfWeek() == dayOfWeek)
                .findFirst()
                .orElse(null);
    }

    private boolean overlapsAny(List<Window> windows, LocalDateTime start, LocalDateTime end) {
        return windows.stream().anyMatch(w -> w.start().isBefore(end) && w.end().isAfter(start));
    }

    private record Window(LocalDateTime start, LocalDateTime end) {
    }
}
