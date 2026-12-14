package com.handygrid.availability;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.availability.entity.AvailabilityStatus;
import com.handygrid.availability.entity.ProviderAvailability;
import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.availability.repository.ProviderAvailabilityRepository;
import com.handygrid.availability.repository.ProviderHoursRepository;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServicePricingRepository;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.service.entity.ServicePricing;
import com.handygrid.user.entity.User;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Owner: Member 7 (availability) / Member 8 (booking integration)
 * Purpose: Provider working hours, availability exceptions, bookable slot
 * calculation,
 * and slot-window validation used by the booking module.
 *
 * Booking conflict integration (fixes the previous gap where getAvailableSlots
 * ignored
 * availability records and existing bookings):
 * - getAvailableSlots now removes slots that overlap UNAVAILABLE/BLOCKED
 * availability
 * records and active bookings (PENDING, CONFIRMED, IN_PROGRESS).
 * - isWithinWorkingHours / hasBlockingAvailability are used by BookingService
 * so a
 * booking can only be created inside published working hours and outside
 * blocked
 * windows. BookingService additionally enforces no-overlap against existing
 * bookings.
 */
@Service
public class AvailabilityService {

    /** Default slot length (minutes) used by the public slot calculation. */
    public static final int DEFAULT_SLOT_MINUTES = 60;

    /**
     * Standard starting interval (minutes) between consecutive slot start times.
     */
    public static final int DEFAULT_SLOT_INTERVAL_MINUTES = 30;

    /** Statuses that occupy a provider's calendar and block new bookings. */
    public static final List<BookingStatus> ACTIVE_BOOKING_STATUSES = List.of(
            BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS);

    /** Availability statuses that make a window unbookable. */
    private static final List<AvailabilityStatus> BLOCKING_AVAILABILITY_STATUSES = List.of(
            AvailabilityStatus.UNAVAILABLE, AvailabilityStatus.BLOCKED);

    private final ProviderHoursRepository providerHoursRepository;
    private final ProviderAvailabilityRepository providerAvailabilityRepository;
    private final BookingRepository bookingRepository;
    private final ServiceRepository serviceRepository;
    private final ServicePricingRepository servicePricingRepository;
    private final ProviderRepository providerRepository;
    private final CurrentUserResolver currentUserResolver;

    public AvailabilityService(
            ProviderHoursRepository providerHoursRepository,
            ProviderAvailabilityRepository providerAvailabilityRepository,
            BookingRepository bookingRepository,
            ServiceRepository serviceRepository,
            ServicePricingRepository servicePricingRepository,
            ProviderRepository providerRepository,
            CurrentUserResolver currentUserResolver) {

        this.providerHoursRepository = providerHoursRepository;
        this.providerAvailabilityRepository = providerAvailabilityRepository;
        this.bookingRepository = bookingRepository;
        this.serviceRepository = serviceRepository;
        this.servicePricingRepository = servicePricingRepository;
        this.providerRepository = providerRepository;
        this.currentUserResolver = currentUserResolver;
    }

    /**
     * Resolves the authenticated provider's profile id and ensures any supplied
     * providerId matches the authenticated provider.
     */
    private Integer requireOwnedProviderId(Authentication authentication, Integer requestedProviderId) {
        User user = currentUserResolver.requireUser(authentication);
        if (!currentUserResolver.hasRole(authentication, "PROVIDER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only providers can manage availability");
        }
        ProviderProfile profile = providerRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Provider profile not found"));
        if (requestedProviderId != null && !requestedProviderId.equals(profile.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only manage your own availability");
        }
        return profile.getId();
    }

    // Retrieve a provider's working hours
    public List<ProviderHours> getProviderHours(Integer providerId) {
        return providerHoursRepository.findByProviderId(providerId);
    }

    public List<ProviderHours> getProviderHours(
            Authentication authentication, Integer providerId) {

        Integer ownedProviderId = requireOwnedProviderId(authentication, providerId);

        return providerHoursRepository.findByProviderId(ownedProviderId);
    }

    public ProviderHours saveProviderHours(Authentication authentication, ProviderHours hours) {
        if (hours == null) {
            throw new IllegalArgumentException("Working hours payload is required.");
        }
        hours.setProviderId(requireOwnedProviderId(authentication, hours.getProviderId()));
        return saveProviderHours(hours);
    }

    // Create or update a provider's working hours
    public ProviderHours saveProviderHours(ProviderHours hours) {

        if (hours.getProviderId() == null) {
            throw new IllegalArgumentException("Provider ID is required.");
        }

        if (hours.getIsClosed() == null) {
            throw new IllegalArgumentException(
                    "Closed status must be specified.");
        }

        if (hours.getDayOfWeek() == null ||
                hours.getDayOfWeek() < 1 ||
                hours.getDayOfWeek() > 7) {
            throw new IllegalArgumentException(
                    "Day of week must be between 1 and 7.");
        }

        if (providerHoursRepository.existsByProviderIdAndDayOfWeek(
                hours.getProviderId(), hours.getDayOfWeek())) {

            throw new IllegalArgumentException(
                    "Working hours already exist for this provider on this day.");
        }

        if (Boolean.TRUE.equals(hours.getIsClosed())) {
            hours.setStartTime(LocalTime.MIDNIGHT);
            hours.setEndTime(LocalTime.MIDNIGHT);
        } else {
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
            Authentication authentication, Integer id, ProviderHours updatedHours) {
        if (updatedHours == null) {
            throw new IllegalArgumentException("Working hours payload is required.");
        }
        Integer ownedProviderId = requireOwnedProviderId(authentication, updatedHours.getProviderId());
        ProviderHours existing = providerHoursRepository.findById(id)
                .orElseThrow(
                        () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Working hours record not found."));
        if (!ownedProviderId.equals(existing.getProviderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only update your own working hours");
        }
        return updateProviderHours(id, updatedHours);
    }

    public ProviderHours updateProviderHours(
            Integer id, ProviderHours updatedHours) {

        ProviderHours existing = providerHoursRepository.findById(id)
                .orElseThrow(
                        () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Working hours record not found."));

        if (updatedHours.getIsClosed() == null) {
            throw new IllegalArgumentException(
                    "Closed status must be specified.");
        }

        if (updatedHours.getDayOfWeek() == null ||
                updatedHours.getDayOfWeek() < 1 ||
                updatedHours.getDayOfWeek() > 7) {
            throw new IllegalArgumentException(
                    "Day of week must be between 1 and 7.");
        }

        if (providerHoursRepository.existsByProviderIdAndDayOfWeekAndIdNot(
                existing.getProviderId(),
                updatedHours.getDayOfWeek(),
                id)) {

            throw new IllegalArgumentException(
                    "Working hours already exist for this provider on this day.");
        }

        if (Boolean.TRUE.equals(updatedHours.getIsClosed())) {
            updatedHours.setStartTime(LocalTime.MIDNIGHT);
            updatedHours.setEndTime(LocalTime.MIDNIGHT);
        } else {
            if (updatedHours.getStartTime() == null ||
                    updatedHours.getEndTime() == null ||
                    !updatedHours.getStartTime()
                            .isBefore(updatedHours.getEndTime())) {

                throw new IllegalArgumentException(
                        "Opening time must be earlier than closing time.");
            }
        }

        validateHoursAgainstActiveBookings(existing, updatedHours);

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

    public List<ProviderAvailability> getProviderAvailability(
            Authentication authentication, Integer providerId) {

        Integer ownedProviderId = requireOwnedProviderId(authentication, providerId);

        return providerAvailabilityRepository.findByProviderId(ownedProviderId);
    }

    public ProviderAvailability saveAvailability(
            Authentication authentication, ProviderAvailability availability) {
        if (availability == null) {
            throw new IllegalArgumentException("Availability payload is required.");
        }
        availability.setProviderId(requireOwnedProviderId(authentication, availability.getProviderId()));
        return saveAvailability(availability);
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

        if (availability.getServiceId() != null &&
                !serviceRepository.existsByIdAndProviderId(
                        availability.getServiceId(), availability.getProviderId())) {
            throw new IllegalArgumentException(
                    "Service does not belong to this provider.");
        }

        validateAvailabilityAgainstActiveBookings(
                availability.getProviderId(),
                availability.getServiceId(),
                availability.getStartsAt(),
                availability.getEndsAt(),
                availability.getAvailabilityStatus());

        if (hasConflictingAvailabilityOverlap(
                availability.getProviderId(),
                null,
                availability.getServiceId(),
                availability.getAvailabilityStatus(),
                availability.getStartsAt(),
                availability.getEndsAt())) {
            throw new IllegalArgumentException(
                    "This availability period overlaps an existing record.");
        }

        return providerAvailabilityRepository.save(availability);
    }

    public ProviderAvailability updateAvailability(
            Authentication authentication, Integer id, ProviderAvailability updatedAvailability) {
        if (updatedAvailability == null) {
            throw new IllegalArgumentException("Availability payload is required.");
        }
        Integer ownedProviderId = requireOwnedProviderId(authentication, updatedAvailability.getProviderId());
        ProviderAvailability existing = providerAvailabilityRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Availability record not found."));
        if (!ownedProviderId.equals(existing.getProviderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only update your own availability");
        }
        return updateAvailability(id, updatedAvailability);
    }

    public ProviderAvailability updateAvailability(
            Integer id, ProviderAvailability updatedAvailability) {

        ProviderAvailability existing = providerAvailabilityRepository
                .findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Availability record not found."));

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

        // Check that availability status is provided
        if (updatedAvailability.getAvailabilityStatus() == null) {
            throw new IllegalArgumentException(
                    "Availability status is required.");
        }

        if (updatedAvailability.getServiceId() != null &&
                !serviceRepository.existsByIdAndProviderId(
                        updatedAvailability.getServiceId(), existing.getProviderId())) {
            throw new IllegalArgumentException(
                    "Service does not belong to this provider.");
        }

        validateAvailabilityAgainstActiveBookings(
                existing.getProviderId(),
                updatedAvailability.getServiceId(),
                updatedAvailability.getStartsAt(),
                updatedAvailability.getEndsAt(),
                updatedAvailability.getAvailabilityStatus());

        validateAvailableWindowChangeAgainstActiveBookings(existing, updatedAvailability);

        if (hasConflictingAvailabilityOverlap(
                existing.getProviderId(),
                id,
                updatedAvailability.getServiceId(),
                updatedAvailability.getAvailabilityStatus(),
                updatedAvailability.getStartsAt(),
                updatedAvailability.getEndsAt())) {
            throw new IllegalArgumentException(
                    "This availability period overlaps an existing record.");
        }

        existing.setStartsAt(updatedAvailability.getStartsAt());
        existing.setEndsAt(updatedAvailability.getEndsAt());
        existing.setAvailabilityStatus(
                updatedAvailability.getAvailabilityStatus());
        existing.setServiceId(updatedAvailability.getServiceId());
        existing.setNote(updatedAvailability.getNote());

        return providerAvailabilityRepository.save(existing);
    }

    public void deleteAvailability(Authentication authentication, Integer id) {
        Integer ownedProviderId = requireOwnedProviderId(authentication, null);
        ProviderAvailability existing = providerAvailabilityRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Availability record not found."));
        if (!ownedProviderId.equals(existing.getProviderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only delete your own availability");
        }
        deleteAvailability(id);
    }

    public void deleteAvailability(Integer id) {

        ProviderAvailability existing = providerAvailabilityRepository
                .findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Availability record not found."));

        validateAvailableWindowChangeAgainstActiveBookings(existing, null);

        providerAvailabilityRepository.delete(existing);
    }

    public void deleteProviderHours(Authentication authentication, Integer id) {
        Integer ownedProviderId = requireOwnedProviderId(authentication, null);
        ProviderHours existing = providerHoursRepository.findById(id)
                .orElseThrow(
                        () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Working hours record not found."));
        if (!ownedProviderId.equals(existing.getProviderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only delete your own working hours");
        }
        deleteProviderHours(id);
    }

    public void deleteProviderHours(Integer id) {

        ProviderHours existing = providerHoursRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Working hours record not found."));

        for (BookingStatus status : ACTIVE_BOOKING_STATUSES) {

            List<Booking> bookings = bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                    existing.getProviderId(), status);

            boolean hasBookings = bookings.stream()
                    .anyMatch(booking -> booking.getScheduledStart() != null &&
                            booking.getScheduledStart()
                                    .getDayOfWeek().getValue() == existing.getDayOfWeek());

            if (hasBookings) {
                throw new IllegalArgumentException(
                        "Cannot delete working hours because active bookings exist on this day.");
            }
        }

        providerHoursRepository.delete(existing);
    }

    /**
     * Backward-compatible slot calculation using fixed 60-minute slots and
     * intervals.
     */
    public List<LocalDateTime> getAvailableSlots(
            Integer providerId, LocalDate date) {
        return calculateSlots(providerId, null, null, date, DEFAULT_SLOT_MINUTES, DEFAULT_SLOT_MINUTES);
    }

    /**
     * Overload for provider, service, and date using standard 30-minute starting
     * intervals
     * and actual service duration.
     */
    public List<LocalDateTime> getAvailableSlots(
            Integer providerId, Integer serviceId, LocalDate date) {
        return getAvailableSlots(providerId, serviceId, null, date);
    }

    /**
     * Service-aware slot calculation using standard 30-minute starting intervals
     * and actual
     * duration resolved from the pricing option or service.
     */
    public List<LocalDateTime> getAvailableSlots(
            Integer providerId, Integer serviceId, Integer pricingOptionId, LocalDate date) {
        return calculateSlots(providerId, serviceId, pricingOptionId, date, null, DEFAULT_SLOT_INTERVAL_MINUTES);
    }

    private List<LocalDateTime> calculateSlots(
            Integer providerId, Integer serviceId, Integer pricingOptionId, LocalDate date,
            Integer fixedDurationMinutes, int stepMinutes) {

        if (providerId == null || date == null) {
            return Collections.emptyList();
        }

        if (date.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Requested date cannot be in the past.");
        }

        int durationMinutes = fixedDurationMinutes != null
                ? fixedDurationMinutes
                : resolveDurationMinutes(providerId, serviceId, pricingOptionId);

        List<ProviderHours> workingHours = providerHoursRepository.findByProviderId(providerId);
        if (workingHours == null || workingHours.isEmpty()) {
            return Collections.emptyList();
        }

        int dayOfWeek = date.getDayOfWeek().getValue();
        ProviderHours hours = workingHours.stream()
                .filter(h -> h.getDayOfWeek() != null && h.getDayOfWeek() == dayOfWeek)
                .findFirst()
                .orElse(null);

        if (hours == null || Boolean.TRUE.equals(hours.getIsClosed())
                || hours.getStartTime() == null || hours.getEndTime() == null) {
            return Collections.emptyList();
        }

        List<LocalDateTime> slots = new ArrayList<>();
        LocalDateTime now = LocalDateTime.now();

        LocalTime cursor = hours.getStartTime();
        LocalTime closingTime = hours.getEndTime();

        List<ProviderAvailability> availabilityRecords = providerAvailabilityRepository.findByProviderId(providerId);
        if (availabilityRecords == null) {
            availabilityRecords = Collections.emptyList();
        }

        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = date.plusDays(1).atStartOfDay();

        // Check if provider has active AVAILABLE exceptions on this date for this
        // service (or globally)
        boolean hasAvailableRecords = availabilityRecords.stream()
                .filter(record -> record.getAvailabilityStatus() == AvailabilityStatus.AVAILABLE)
                .filter(record -> record.getServiceId() == null
                        || (serviceId != null && record.getServiceId().equals(serviceId)))
                .anyMatch(record -> record.getStartsAt() != null && record.getEndsAt() != null
                        && record.getStartsAt().isBefore(dayEnd) && record.getEndsAt().isAfter(dayStart));

        while (!cursor.plusMinutes(durationMinutes).isAfter(closingTime)) {
            LocalDateTime slotStart = date.atTime(cursor);
            LocalDateTime slotEnd = slotStart.plusMinutes(durationMinutes);

            // Accept only future slots; past slots are excluded
            boolean isFuture = slotStart.isAfter(now);

            // Exclude UNAVAILABLE and BLOCKED records (service-specific rules apply)
            boolean isBlocked = availabilityRecords.stream()
                    .filter(record -> record.getAvailabilityStatus() == AvailabilityStatus.BLOCKED ||
                            record.getAvailabilityStatus() == AvailabilityStatus.UNAVAILABLE)
                    .filter(record -> record.getServiceId() == null
                            || (serviceId != null && record.getServiceId().equals(serviceId)))
                    .anyMatch(record -> record.getStartsAt() != null && record.getEndsAt() != null
                            && slotStart.isBefore(record.getEndsAt()) && slotEnd.isAfter(record.getStartsAt()));

            // If custom AVAILABLE windows exist, slot must be fully enclosed
            boolean hasAvailableWindow = availabilityRecords.stream()
                    .filter(record -> record.getAvailabilityStatus() == AvailabilityStatus.AVAILABLE)
                    .filter(record -> record.getServiceId() == null
                            || (serviceId != null && record.getServiceId().equals(serviceId)))
                    .anyMatch(record -> record.getStartsAt() != null && record.getEndsAt() != null
                            && !slotStart.isBefore(record.getStartsAt()) && !slotEnd.isAfter(record.getEndsAt()));

            // Exclude active bookings (PENDING, CONFIRMED, IN_PROGRESS)
            boolean hasBookingConflict = bookingRepository.hasProviderConflict(
                    providerId, slotStart, slotEnd, ACTIVE_BOOKING_STATUSES);

            if (isFuture && !isBlocked && !hasBookingConflict && (!hasAvailableRecords || hasAvailableWindow)) {
                slots.add(slotStart);
            }

            cursor = cursor.plusMinutes(stepMinutes);
        }

        return slots;
    }

    private int resolveDurationMinutes(
            Integer providerId,
            Integer serviceId,
            Integer pricingOptionId) {

        if (pricingOptionId != null && serviceId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "serviceId is required when pricingOptionId is specified");
        }

        // Validate service ownership before resolving pricing duration
        if (serviceId != null &&
                !serviceRepository.existsByIdAndProviderId(serviceId, providerId)) {

            throw new IllegalArgumentException(
                    "Service does not belong to this provider.");
        }

        if (pricingOptionId != null) {
            ServicePricing pricing = servicePricingRepository
                    .findByIdAndServiceIdAndIsActiveTrue(pricingOptionId, serviceId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "pricingOptionId does not reference an active pricing option of this service"));

            if (pricing.getEstimatedDurationMinutes() != null &&
                    pricing.getEstimatedDurationMinutes() > 0) {

                return pricing.getEstimatedDurationMinutes();
            }
        }

        if (serviceId != null) {
            ServiceListing service = serviceRepository.findById(serviceId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Service not found"));

            if (service.getEstimatedDurationMinutes() != null &&
                    service.getEstimatedDurationMinutes() > 0) {

                return service.getEstimatedDurationMinutes();
            }
        }

        return DEFAULT_SLOT_MINUTES;
    }

    /**
     * Checks whether the given [start, end] window falls entirely within the
     * provider's
     * published working hours for the day of start.
     * Rejects bookings outside working hours, on closed days, crossing midnight, or
     * invalid windows.
     *
     * @param providerId the ID of the provider
     * @param start      the start time of the requested booking
     * @param end        the end time of the requested booking
     * @return true if the window is within published working hours; false otherwise
     */
    public boolean isWithinWorkingHours(Integer providerId, LocalDateTime start, LocalDateTime end) {
        if (providerId == null || start == null || end == null || !start.isBefore(end)) {
            return false;
        }

        if (!start.toLocalDate().equals(end.toLocalDate())) {
            return false;
        }

        int dayOfWeek = start.getDayOfWeek().getValue();
        List<ProviderHours> workingHours = providerHoursRepository.findByProviderId(providerId);
        if (workingHours == null || workingHours.isEmpty()) {
            return false;
        }

        ProviderHours hours = workingHours.stream()
                .filter(h -> h.getDayOfWeek() != null && h.getDayOfWeek() == dayOfWeek)
                .findFirst()
                .orElse(null);

        if (hours == null || Boolean.TRUE.equals(hours.getIsClosed())) {
            return false;
        }

        if (hours.getStartTime() == null || hours.getEndTime() == null) {
            return false;
        }

        LocalTime startTime = start.toLocalTime();
        LocalTime endTime = end.toLocalTime();

        return !startTime.isBefore(hours.getStartTime()) && !endTime.isAfter(hours.getEndTime());
    }

    /**
     * Checks if the provider has any overlapping UNAVAILABLE or BLOCKED
     * availability records
     * that conflict with the requested [start, end] window.
     * A blocking record with a null serviceId applies to all services.
     * A service-specific blocking record only applies to that service.
     *
     * @param providerId the ID of the provider
     * @param serviceId  the ID of the service (may be null)
     * @param start      the start time of the window
     * @param end        the end time of the window
     * @return true if a blocking record overlaps the window; false otherwise
     */
    public boolean hasBlockingAvailability(
            Integer providerId, Integer serviceId, LocalDateTime start, LocalDateTime end) {

        if (providerId == null || start == null || end == null || !start.isBefore(end)) {
            return false;
        }

        List<ProviderAvailability> records = providerAvailabilityRepository.findByProviderId(providerId);
        if (records == null || records.isEmpty()) {
            return false;
        }

        return records.stream()
                .filter(record -> record.getAvailabilityStatus() == AvailabilityStatus.UNAVAILABLE
                        || record.getAvailabilityStatus() == AvailabilityStatus.BLOCKED)
                .filter(record -> record.getStartsAt() != null && record.getEndsAt() != null
                        && start.isBefore(record.getEndsAt()) && end.isAfter(record.getStartsAt()))
                .anyMatch(record -> record.getServiceId() == null || record.getServiceId().equals(serviceId));
    }

    /**
     * Checks whether the provider has custom AVAILABLE windows for the date of
     * {@code start}
     * (either global or for {@code serviceId}) and, if so, whether the requested
     * [start, end]
     * window falls outside all of them.
     */
    public boolean isOutsideAvailableWindows(
            Integer providerId, Integer serviceId, LocalDateTime start, LocalDateTime end) {

        if (providerId == null || start == null || end == null || !start.isBefore(end)) {
            return false;
        }

        List<ProviderAvailability> records = providerAvailabilityRepository.findByProviderId(providerId);
        if (records == null || records.isEmpty()) {
            return false;
        }

        LocalDate date = start.toLocalDate();
        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = date.plusDays(1).atStartOfDay();

        List<ProviderAvailability> matchingAvailableForDay = records.stream()
                .filter(record -> record.getAvailabilityStatus() == AvailabilityStatus.AVAILABLE)
                .filter(record -> record.getServiceId() == null
                        || (serviceId != null && record.getServiceId().equals(serviceId)))
                .filter(record -> record.getStartsAt() != null && record.getEndsAt() != null
                        && record.getStartsAt().isBefore(dayEnd) && record.getEndsAt().isAfter(dayStart))
                .toList();

        if (matchingAvailableForDay.isEmpty()) {
            return false;
        }

        return matchingAvailableForDay.stream()
                .noneMatch(record -> !start.isBefore(record.getStartsAt()) && !end.isAfter(record.getEndsAt()));
    }

    public List<LocalDate> getAvailableDates(
            Integer providerId,
            Integer serviceId,
            Integer pricingOptionId) {

        if (providerId == null) {
            return Collections.emptyList();
        }

        List<LocalDate> availableDates = new ArrayList<>();

        LocalDate today = LocalDate.now();

        for (int i = 0; i < 30; i++) {
            LocalDate date = today.plusDays(i);

            List<LocalDateTime> slots = getAvailableSlots(
                    providerId,
                    serviceId,
                    pricingOptionId,
                    date);

            if (!slots.isEmpty()) {
                availableDates.add(date);
            }
        }

        return availableDates;
    }

    private void validateAvailabilityAgainstActiveBookings(
            Integer providerId,
            Integer serviceId,
            LocalDateTime startsAt,
            LocalDateTime endsAt,
            AvailabilityStatus status) {

        if (status != AvailabilityStatus.UNAVAILABLE &&
                status != AvailabilityStatus.BLOCKED) {
            return;
        }

        for (BookingStatus bookingStatus : ACTIVE_BOOKING_STATUSES) {

            List<Booking> bookings = bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                    providerId, bookingStatus);

            for (Booking booking : bookings) {

                if (booking.getScheduledStart() == null) {
                    continue;
                }

                if (serviceId != null &&
                        !serviceId.equals(booking.getServiceId())) {
                    continue;
                }

                if (booking.getScheduledEnd() == null) {
                    throw new IllegalArgumentException(
                            "Cannot block this period because an active booking has no end time.");
                }

                LocalDateTime bookingEnd = booking.getScheduledEnd();

                boolean overlaps = booking.getScheduledStart().isBefore(endsAt) &&
                        bookingEnd.isAfter(startsAt);

                if (overlaps) {
                    throw new IllegalArgumentException(
                            "Cannot block this period because an active booking already exists.");
                }
            }
        }
    }

    private void validateHoursAgainstActiveBookings(
            ProviderHours existing,
            ProviderHours updatedHours) {

        for (BookingStatus status : ACTIVE_BOOKING_STATUSES) {

            List<Booking> bookings = bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                    existing.getProviderId(), status);

            for (Booking booking : bookings) {

                if (booking.getScheduledStart() == null ||
                        booking.getScheduledStart().getDayOfWeek().getValue() != existing.getDayOfWeek()) {
                    continue;
                }

                if (!existing.getDayOfWeek().equals(updatedHours.getDayOfWeek())) {
                    throw new IllegalArgumentException(
                            "Cannot change this working day because active bookings exist on it.");
                }

                if (Boolean.TRUE.equals(updatedHours.getIsClosed()) ||
                        booking.getScheduledEnd() == null ||
                        booking.getScheduledStart().toLocalTime()
                                .isBefore(updatedHours.getStartTime())
                        ||
                        booking.getScheduledEnd().toLocalTime()
                                .isAfter(updatedHours.getEndTime())) {

                    throw new IllegalArgumentException(
                            "Cannot update working hours because active bookings would fall outside the new schedule.");
                }
            }
        }
    }

    private boolean hasConflictingAvailabilityOverlap(
            Integer providerId,
            Integer excludeId,
            Integer serviceId,
            AvailabilityStatus status,
            LocalDateTime startsAt,
            LocalDateTime endsAt) {

        List<ProviderAvailability> existingRecords = providerAvailabilityRepository.findByProviderId(providerId);

        if (existingRecords == null || existingRecords.isEmpty()) {
            return false;
        }

        boolean isNewBlocking = BLOCKING_AVAILABILITY_STATUSES.contains(status);

        return existingRecords.stream()
                // Ignore the record currently being updated
                .filter(record -> excludeId == null ||
                        !excludeId.equals(record.getId()))

                // Check whether the time periods overlap
                .filter(record -> record.getStartsAt() != null &&
                        record.getEndsAt() != null &&
                        startsAt.isBefore(record.getEndsAt()) &&
                        endsAt.isAfter(record.getStartsAt()))

                // Check whether the service scopes intersect
                .filter(record -> record.getServiceId() == null ||
                        serviceId == null ||
                        record.getServiceId().equals(serviceId))

                // Apply the overlap rules
                .anyMatch(record -> {

                    boolean isExistingBlocking = BLOCKING_AVAILABILITY_STATUSES.contains(
                            record.getAvailabilityStatus());

                    if (isNewBlocking) {
                        return isExistingBlocking;
                    }

                    return record.getAvailabilityStatus() == AvailabilityStatus.AVAILABLE;
                });
    }

    private void validateAvailableWindowChangeAgainstActiveBookings(
            ProviderAvailability existing,
            ProviderAvailability updated) {

        if (existing.getAvailabilityStatus() != AvailabilityStatus.AVAILABLE
                || existing.getStartsAt() == null || existing.getEndsAt() == null) {
            return;
        }

        List<ProviderAvailability> allRecords = providerAvailabilityRepository
                .findByProviderId(existing.getProviderId());
        List<ProviderAvailability> remainingAvailable = new ArrayList<>();
        if (allRecords != null) {
            for (ProviderAvailability record : allRecords) {
                if (record.getId() != null && record.getId().equals(existing.getId())) {
                    continue;
                }
                if (record.getAvailabilityStatus() == AvailabilityStatus.AVAILABLE) {
                    remainingAvailable.add(record);
                }
            }
        }
        if (updated != null && updated.getAvailabilityStatus() == AvailabilityStatus.AVAILABLE) {
            remainingAvailable.add(updated);
        }

        if (remainingAvailable.isEmpty()) {
            return;
        }

        for (BookingStatus status : ACTIVE_BOOKING_STATUSES) {
            List<Booking> bookings = bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                    existing.getProviderId(), status);
            for (Booking booking : bookings) {
                if (booking.getScheduledStart() == null || booking.getScheduledEnd() == null) {
                    continue;
                }
                if (existing.getServiceId() != null && !existing.getServiceId().equals(booking.getServiceId())) {
                    continue;
                }
                boolean wasInsideExisting = !booking.getScheduledStart().isBefore(existing.getStartsAt())
                        && !booking.getScheduledEnd().isAfter(existing.getEndsAt());
                if (!wasInsideExisting) {
                    continue;
                }

                boolean stillCovered = remainingAvailable.stream()
                        .filter(record -> record.getServiceId() == null
                                || record.getServiceId().equals(booking.getServiceId()))
                        .anyMatch(record -> record.getStartsAt() != null && record.getEndsAt() != null
                                && !booking.getScheduledStart().isBefore(record.getStartsAt())
                                && !booking.getScheduledEnd().isAfter(record.getEndsAt()));

                if (!stillCovered) {
                    throw new IllegalArgumentException(
                            "Cannot modify or remove this available period because active bookings rely on it.");
                }
            }
        }
    }
}
