package com.handygrid.booking;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.availability.AvailabilityService;
import com.handygrid.booking.dto.BookingResponse;
import com.handygrid.booking.dto.BookingStatusHistoryResponse;
import com.handygrid.booking.dto.CancelBookingRequest;
import com.handygrid.booking.dto.CreateBookingRequest;
import com.handygrid.booking.dto.RejectBookingRequest;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingRequest;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.booking.entity.BookingStatusHistory;
import com.handygrid.booking.entity.BookingType;
import com.handygrid.location.LocationTrackingService;
import com.handygrid.notification.NotificationService;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServicePricingRepository;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.service.entity.ServicePricing;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8
 * Purpose: Booking lifecycle, instant vs request booking validation, server-side
 * pricing, conflict prevention, authorization, and state-transition auditing.
 *
 * Business rules implemented here:
 * - INSTANT booking: only for a PUBLISHED service of an APPROVED, PUBLIC, available
 *   provider with instant_booking_enabled; enters CONFIRMED immediately.
 * - REQUEST booking: enters PENDING; provider can accept (CONFIRMED) or reject
 *   (REJECTED with reason); pending requests expire (EXPIRED) once past expires_at.
 * - Transitions are validated against an explicit state machine and every transition
 *   is recorded in booking_status_history with actor, timestamp and reason.
 * - Prices are computed server-side from active pricing options (or the service base
 *   price) and snapshotted as quoted_amount; client-supplied amounts are ignored.
 * - Service address and booking details are snapshotted at creation.
 * - Overlapping bookings for the same provider are prevented by (1) a pessimistic
 *   row lock on provider_profiles taken at creation time so concurrent creations
 *   serialize, and (2) an overlap conflict query against active bookings. Availability
 *   records (UNAVAILABLE/BLOCKED) and provider working hours are enforced too.
 * - Only the owning customer, the owning provider, or an administrator may read a
 *   booking; phone numbers are never included in responses.
 */
@Service
public class BookingService {

    private static final int PUBLIC_ID_LENGTH = 16;
    private static final int DEFAULT_DURATION_MINUTES = 60;
    private static final int REQUEST_EXPIRY_HOURS = 24;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter REFERENCE_DATE = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final BookingRepository bookingRepository;
    private final BookingRequestRepository bookingRequestRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final ServiceRepository serviceRepository;
    private final ServicePricingRepository servicePricingRepository;
    private final ProviderRepository providerRepository;
    private final UserRepository userRepository;
    private final CurrentUserResolver currentUserResolver;
    private final AvailabilityService availabilityService;
    private final NotificationService notificationService;
    private final LocationTrackingService locationTrackingService;

    public BookingService(
            BookingRepository bookingRepository,
            BookingRequestRepository bookingRequestRepository,
            BookingStatusHistoryRepository bookingStatusHistoryRepository,
            ServiceRepository serviceRepository,
            ServicePricingRepository servicePricingRepository,
            ProviderRepository providerRepository,
            UserRepository userRepository,
            CurrentUserResolver currentUserResolver,
            AvailabilityService availabilityService,
            NotificationService notificationService,
            LocationTrackingService locationTrackingService) {
        this.bookingRepository = bookingRepository;
        this.bookingRequestRepository = bookingRequestRepository;
        this.bookingStatusHistoryRepository = bookingStatusHistoryRepository;
        this.serviceRepository = serviceRepository;
        this.servicePricingRepository = servicePricingRepository;
        this.providerRepository = providerRepository;
        this.userRepository = userRepository;
        this.currentUserResolver = currentUserResolver;
        this.availabilityService = availabilityService;
        this.notificationService = notificationService;
        this.locationTrackingService = locationTrackingService;
    }

    // -------------------------------------------------------------------------
    // Creation
    // -------------------------------------------------------------------------

    @Transactional
    public BookingResponse createBooking(Authentication authentication, CreateBookingRequest request) {
        User customer = currentUserResolver.requireUser(authentication);
        if (!currentUserResolver.hasRole(authentication, "CUSTOMER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only customers can create bookings");
        }

        ServiceListing service = serviceRepository.findById(request.getServiceId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service not found"));
        if (!service.isPublished()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This service is not currently published");
        }

        // Pessimistic lock on the provider row serializes concurrent booking creation
        // for the same provider so overlapping slots cannot both be confirmed.
        ProviderProfile provider = providerRepository.findByIdForUpdate(service.getProviderId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service provider not found"));
        if (!provider.isApprovedProvider()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This provider is not approved to take bookings");
        }

        if (request.getBookingType() == BookingType.INSTANT) {
            if (!Boolean.TRUE.equals(service.getInstantBookingEnabled())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Instant booking is not enabled for this service");
            }
            if (!Boolean.TRUE.equals(provider.getIsAvailable())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This provider is not currently available");
            }
        }

        PricingSnapshot pricing = resolvePricing(service, request.getPricingOptionId());

        LocalDateTime start = request.getScheduledStart();
        LocalDateTime end = resolveScheduledEnd(service, pricing, request);
        if (!start.isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scheduledStart must be in the future");
        }
        if (availabilityService.isWithinWorkingHours(provider.getId(), start, end) == false) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The requested time is outside the provider's working hours");
        }
        if (availabilityService.hasBlockingAvailability(provider.getId(), service.getId(), start, end)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The provider is unavailable for the requested time window");
        }
        if (availabilityService.isOutsideAvailableWindows(provider.getId(), service.getId(), start, end)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The requested time is outside the provider's available windows");
        }
        if (bookingRepository.hasProviderConflict(provider.getId(), start, end, AvailabilityService.ACTIVE_BOOKING_STATUSES)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The requested time slot conflicts with an existing booking for this provider");
        }

        Booking booking = new Booking();
        booking.setPublicId(generatePublicId());
        booking.setBookingReference(generateBookingReference(start));
        booking.setCustomerId(customer.getId());
        booking.setProviderId(provider.getId());
        booking.setServiceId(service.getId());
        booking.setPricingOptionId(pricing.optionId());
        booking.setBookingType(request.getBookingType());
        booking.setScheduledStart(start);
        booking.setScheduledEnd(end);
        booking.setServiceAddressSnapshot(request.getServiceAddress());
        booking.setServiceArea(request.getServiceArea());
        booking.setServiceCity(request.getServiceCity());
        booking.setServiceLatitude(request.getServiceLatitude());
        booking.setServiceLongitude(request.getServiceLongitude());
        booking.setCustomerNotes(request.getCustomerNotes());
        // Server-side price snapshot: later pricing changes never alter this booking.
        booking.setQuotedAmount(pricing.amount());
        booking.setCurrency(pricing.currency());

        BookingStatus initialStatus =
                request.getBookingType() == BookingType.INSTANT ? BookingStatus.CONFIRMED : BookingStatus.PENDING;
        booking.setStatus(initialStatus);
        if (initialStatus == BookingStatus.CONFIRMED) {
            booking.setAcceptedAt(LocalDateTime.now());
        }

        Booking saved = bookingRepository.save(booking);

        if (request.getBookingType() == BookingType.REQUEST) {
            BookingRequest bookingRequest = new BookingRequest();
            bookingRequest.setBookingId(saved.getId());
            bookingRequest.setCustomerMessage(request.getRequestMessage());
            bookingRequest.setExpiresAt(resolveRequestExpiry(start));
            bookingRequestRepository.save(bookingRequest);
        }

        recordHistory(saved, null, initialStatus, customer.getId(),
                "Booking created as " + request.getBookingType());

        Integer providerUserId = provider.getUserId();
        if (request.getBookingType() == BookingType.REQUEST) {
            notifyBookingEvent(saved, "BOOKING_CREATED", "New booking request",
                    "You have a new booking request (" + saved.getBookingReference() + ").", providerUserId);
        } else {
            notifyBookingEvent(saved, "BOOKING_CREATED", "New instant booking",
                    "A new instant booking (" + saved.getBookingReference() + ") has been confirmed.", providerUserId);
            notifyBookingEvent(saved, "BOOKING_ACCEPTED", "Booking confirmed",
                    "Your booking (" + saved.getBookingReference() + ") is confirmed.", customer.getId());
        }

        return toResponse(saved);
    }

    // -------------------------------------------------------------------------
    // Reads
    // -------------------------------------------------------------------------

    @Transactional
    public BookingResponse getBooking(Authentication authentication, Integer bookingId) {
        Actor actor = resolveParticipant(authentication, loadBooking(bookingId));
        expireIfStale(actor.booking);
        return toResponse(actor.booking);
    }

    /**
     * Bookings of the authenticated user. Users with a provider profile see the
     * provider calendar; everyone else sees their own customer bookings. Provider
     * views lazily expire stale pending requests.
     */
    @Transactional
    public List<BookingResponse> getMyBookings(Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        Optional<ProviderProfile> providerProfile = providerRepository.findByUserId(user.getId());
        if (providerProfile.isPresent()) {
            List<Booking> bookings = bookingRepository.findByProviderIdOrderByCreatedAtDesc(providerProfile.get().getId());
            bookings.stream().filter(b -> b.getStatus() == BookingStatus.PENDING)
                    .forEach(this::expireIfStale);
            return bookings.stream().map(this::toResponse).toList();
        }
        return bookingRepository.findByCustomerIdOrderByCreatedAtDesc(user.getId())
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<BookingStatusHistoryResponse> getBookingHistory(Authentication authentication, Integer bookingId) {
        Booking booking = loadBooking(bookingId);
        requireParticipant(authentication, booking, currentUserResolver.requireUser(authentication));
        return bookingStatusHistoryRepository
                .findByBookingIdOrderByCreatedAtAsc(booking.getId())
                .stream()
                .map(h -> BookingStatusHistoryResponse.from(h, resolveName(h.getChangedBy())))
                .toList();
    }

    // -------------------------------------------------------------------------
    // Provider actions
    // -------------------------------------------------------------------------

    @Transactional
    public BookingResponse acceptBooking(Authentication authentication, Integer bookingId) {
        Actor actor = resolveProviderBooking(authentication, bookingId);
        Booking booking = actor.booking();
        ensureNotExpired(booking);
        transition(booking, BookingStatus.PENDING, BookingStatus.CONFIRMED, actor.providerUserId(),
                "Provider accepted the booking request");
        booking.setAcceptedAt(LocalDateTime.now());
        respondToBookingRequest(booking, null);
        notifyBookingEvent(booking, "BOOKING_ACCEPTED", "Booking confirmed",
                "Your booking (" + booking.getBookingReference() + ") was accepted by the provider.", booking.getCustomerId());
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse rejectBooking(Authentication authentication, Integer bookingId, RejectBookingRequest request) {
        Actor actor = resolveProviderBooking(authentication, bookingId);
        Booking booking = actor.booking();
        ensureNotExpired(booking);
        String reason = request != null ? request.getReason() : null;
        transition(booking, BookingStatus.PENDING, BookingStatus.REJECTED, actor.providerUserId(), reason);
        respondToBookingRequest(booking, reason);
        locationTrackingService.expireActiveSessionsForBooking(booking.getId());
        String msg = "Your booking (" + booking.getBookingReference() + ") was declined by the provider.";
        if (reason != null && !reason.isBlank()) {
            msg = msg + " Reason: " + reason.trim();
        }
        notifyBookingEvent(booking, "BOOKING_REJECTED", "Booking declined", msg, booking.getCustomerId());
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse startBooking(Authentication authentication, Integer bookingId) {
        Actor actor = resolveProviderBooking(authentication, bookingId);
        Booking booking = actor.booking();
        transition(booking, BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS, actor.providerUserId(),
                "Provider started the work");
        booking.setStartedAt(LocalDateTime.now());
        notifyBookingEvent(booking, "BOOKING_STARTED", "Booking in progress",
                "Your booking (" + booking.getBookingReference() + ") is now in progress.", booking.getCustomerId());
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse completeBooking(Authentication authentication, Integer bookingId) {
        Actor actor = resolveProviderBooking(authentication, bookingId);
        Booking booking = actor.booking();
        transition(booking, BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED, actor.providerUserId(),
                "Provider marked the work as completed");
        booking.setCompletedAt(LocalDateTime.now());
        locationTrackingService.expireActiveSessionsForBooking(booking.getId());
        notifyBookingEvent(booking, "BOOKING_COMPLETED", "Booking completed",
                "Your booking (" + booking.getBookingReference() + ") was marked completed. Please confirm it.", booking.getCustomerId());
        return toResponse(booking);
    }

    // -------------------------------------------------------------------------
    // Customer actions
    // -------------------------------------------------------------------------

    @Transactional
    public BookingResponse cancelBooking(Authentication authentication, Integer bookingId, CancelBookingRequest request) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        boolean isCustomer = booking.getCustomerId() != null && booking.getCustomerId().equals(user.getId());
        boolean isProvider = isBookingProvider(booking, user);
        if (!isCustomer && !isProvider) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this booking");
        }

        String reason = request != null ? request.getReason() : null;
        // Allowed cancellation sources: PENDING and CONFIRMED. IN_PROGRESS -> CANCELLED
        // is deliberately not permitted: work has already started; disputes or the
        // completion flow handle in-progress jobs instead.
        if (booking.getStatus() == BookingStatus.IN_PROGRESS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "In-progress bookings cannot be cancelled; contact support to open a dispute");
        }
        if (booking.getStatus() != BookingStatus.PENDING && booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Bookings in status " + booking.getStatus() + " cannot be cancelled");
        }
        BookingStatus source = booking.getStatus();
        transition(booking, source, BookingStatus.CANCELLED, user.getId(),
                "Booking cancelled: " + reason);
        booking.setCancelledAt(LocalDateTime.now());
        booking.setCancellationReason(reason);
        if (source == BookingStatus.PENDING) {
            bookingRequestRepository.findByBookingId(booking.getId())
                    .filter(br -> br.getRespondedAt() == null)
                    .ifPresent(br -> br.setRespondedAt(LocalDateTime.now()));
        }
        locationTrackingService.expireActiveSessionsForBooking(booking.getId());
        Integer recipient = isCustomer ? resolveProviderUserId(booking) : booking.getCustomerId();
        String who = isCustomer ? "customer" : "provider";
        String msg = "Booking (" + booking.getBookingReference() + ") was cancelled by the " + who + ".";
        if (reason != null && !reason.isBlank()) {
            msg = msg + " Reason: " + reason.trim();
        }
        notifyBookingEvent(booking, "BOOKING_CANCELLED", "Booking cancelled", msg, recipient);
        return toResponse(booking);
    }

    /**
     * Customer confirmation is a separate event from provider completion: it records
     * that the customer accepts the completed work and freezes the final amount.
     */
    @Transactional
    public BookingResponse confirmCompletion(Authentication authentication, Integer bookingId) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        if (booking.getCustomerId() == null || !booking.getCustomerId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the booking customer can confirm completion");
        }
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Completion can only be confirmed for completed bookings");
        }
        if (booking.getCustomerConfirmedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Completion has already been confirmed");
        }
        booking.setCustomerConfirmedAt(LocalDateTime.now());
        // Server-side amount: freeze the snapshotted quoted amount as the final amount.
        // Wallet/escrow release is handled by the payment module in a later phase.
        booking.setFinalAmount(booking.getQuotedAmount());
        recordHistory(booking, BookingStatus.COMPLETED, BookingStatus.COMPLETED, user.getId(),
                "Customer confirmed completion");
        notifyBookingEvent(booking, "BOOKING_COMPLETED", "Completion confirmed",
                "The customer confirmed completion for booking (" + booking.getBookingReference() + ").",
                resolveProviderUserId(booking));
        return toResponse(booking);
    }

    // -------------------------------------------------------------------------
    // Notifications
    // -------------------------------------------------------------------------

    private void notifyBookingEvent(Booking booking, String type, String title, String message, Integer recipientUserId) {
        if (recipientUserId == null || notificationService == null) {
            return;
        }
        String payload = "{\"bookingId\":" + booking.getId() + ",\"bookingReference\":\"" + booking.getBookingReference() + "\"}";
        try {
            notificationService.dispatchToUser(recipientUserId, type, title, message, payload);
        } catch (RuntimeException ex) {
            // Notification failures must not roll back booking state transitions.
            org.slf4j.LoggerFactory.getLogger(BookingService.class)
                    .warn("Failed to dispatch {} notification for booking {}: {}", type, booking.getId(), ex.getMessage());
        }
    }

    private Integer resolveProviderUserId(Booking booking) {
        if (booking.getProviderId() == null) {
            return null;
        }
        return providerRepository.findById(booking.getProviderId())
                .map(ProviderProfile::getUserId)
                .orElse(null);
    }

    // -------------------------------------------------------------------------
    // Internals
    // -------------------------------------------------------------------------

    private record Actor(Booking booking, Integer providerUserId) {
    }

    private record PricingSnapshot(Integer optionId, BigDecimal amount, String currency,
                                   Integer durationMinutes, String optionName) {
    }

    private Booking loadBooking(Integer bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
    }

    private Actor resolveProviderBooking(Authentication authentication, Integer bookingId) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        if (!isBookingProvider(booking, user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the booking's provider can perform this action");
        }
        return new Actor(booking, user.getId());
    }

    /** Resolves the authenticated user into a booking participant (or admin) view. */
    private Actor resolveParticipant(Authentication authentication, Booking booking) {
        User user = currentUserResolver.requireUser(authentication);
        if (!isBookingProvider(booking, user)
                && !(booking.getCustomerId() != null && booking.getCustomerId().equals(user.getId()))
                && !currentUserResolver.hasRole(authentication, "ADMIN", "SUPER_ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this booking");
        }
        return new Actor(booking, user.getId());
    }

    private void requireParticipant(Authentication authentication, Booking booking, User user) {
        boolean isCustomer = booking.getCustomerId() != null && booking.getCustomerId().equals(user.getId());
        boolean isProvider = isBookingProvider(booking, user);
        // Authority-based like resolveParticipant: customer tokens no longer
        // carry ROLE_ADMIN for users-table roles, so a legacy users-table
        // ADMIN account gets no read bypass here either.
        boolean isAdmin = currentUserResolver.hasRole(authentication, "ADMIN", "SUPER_ADMIN");
        if (!isCustomer && !isProvider && !isAdmin) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this booking");
        }
    }

    private boolean isBookingProvider(Booking booking, User user) {
        if (booking.getProviderId() == null) {
            return false;
        }
        return providerRepository.findByUserId(user.getId())
                .map(p -> p.getId().equals(booking.getProviderId()))
                .orElse(false);
    }

    private PricingSnapshot resolvePricing(ServiceListing service, Integer pricingOptionId) {
        if (pricingOptionId != null) {
            ServicePricing pricing = servicePricingRepository
                    .findByIdAndServiceIdAndIsActiveTrue(pricingOptionId, service.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "pricingOptionId does not reference an active pricing option of this service"));
            return new PricingSnapshot(pricing.getId(), pricing.getPrice(), pricing.getCurrency(),
                    pricing.getEstimatedDurationMinutes(), pricing.getName());
        }
        if (service.getBasePrice() == null) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "This service has no base price and no pricing option was selected");
        }
        return new PricingSnapshot(null, service.getBasePrice(), service.getCurrency(),
                service.getEstimatedDurationMinutes(), null);
    }

    private LocalDateTime resolveScheduledEnd(ServiceListing service, PricingSnapshot pricing,
                                              CreateBookingRequest request) {
        if (request.getScheduledEnd() != null) {
            if (!request.getScheduledEnd().isAfter(request.getScheduledStart())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "scheduledEnd must be after scheduledStart");
            }
            return request.getScheduledEnd();
        }
        int minutes = Optional.ofNullable(pricing.durationMinutes())
                .orElseGet(() -> Optional.ofNullable(service.getEstimatedDurationMinutes())
                        .orElse(DEFAULT_DURATION_MINUTES));
        if (minutes <= 0) {
            minutes = DEFAULT_DURATION_MINUTES;
        }
        return request.getScheduledStart().plusMinutes(minutes);
    }

    private LocalDateTime resolveRequestExpiry(LocalDateTime scheduledStart) {
        LocalDateTime defaultExpiry = LocalDateTime.now().plusHours(REQUEST_EXPIRY_HOURS);
        // A request can never outlive its own slot.
        if (defaultExpiry.isAfter(scheduledStart)) {
            return scheduledStart;
        }
        return defaultExpiry;
    }

    private void respondToBookingRequest(Booking booking, String providerResponse) {
        bookingRequestRepository.findByBookingId(booking.getId()).ifPresent(br -> {
            if (br.getRespondedAt() == null) {
                br.setRespondedAt(LocalDateTime.now());
            }
            if (providerResponse != null && !providerResponse.isBlank()) {
                br.setProviderResponse(providerResponse);
            }
        });
    }

    /**
     * Explicit state machine validation: any transition other than the documented
     * lifecycle is rejected with 409. Every accepted transition is audited.
     */
    private void transition(Booking booking, BookingStatus expectedCurrent,
                            BookingStatus target, Integer actorId, String reason) {
        if (booking.getStatus() != expectedCurrent) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Booking in status " + booking.getStatus() + " cannot transition to " + target);
        }
        BookingStatus old = booking.getStatus();
        booking.setStatus(target);
        recordHistory(booking, old, target, actorId, reason);
    }

    private void recordHistory(Booking booking, BookingStatus oldStatus,
                               BookingStatus newStatus, Integer actorId, String reason) {
        bookingStatusHistoryRepository.save(
                BookingStatusHistory.of(booking.getId(), oldStatus, newStatus, actorId, reason));
    }

    /** Marks PENDING booking requests as EXPIRED once their expires_at has passed. */
    private void expireIfStale(Booking booking) {
        if (booking.getStatus() != BookingStatus.PENDING) {
            return;
        }
        LocalDateTime expiresAt = bookingRequestRepository.findByBookingId(booking.getId())
                .map(BookingRequest::getExpiresAt)
                .orElse(null);
        if (expiresAt != null && expiresAt.isBefore(LocalDateTime.now())) {
            BookingStatus old = booking.getStatus();
            booking.setStatus(BookingStatus.EXPIRED);
            recordHistory(booking, old, BookingStatus.EXPIRED, null,
                    "Booking request expired without a provider response");
        }
    }

    private void ensureNotExpired(Booking booking) {
        expireIfStale(booking);
        if (booking.getStatus() != BookingStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Booking request is no longer pending (status " + booking.getStatus() + ")");
        }
    }

    private BookingResponse toResponse(Booking booking) {
        String customerName = userRepository.findById(booking.getCustomerId())
                .map(User::getFullName)
                .orElse(null);
        ProviderProfile provider = providerRepository.findById(booking.getProviderId()).orElse(null);
        String providerName = provider != null
                ? (provider.getBusinessName() != null && !provider.getBusinessName().isBlank()
                        ? provider.getBusinessName()
                        : provider.getDisplayName())
                : null;
        String serviceTitle = serviceRepository.findById(booking.getServiceId())
                .map(ServiceListing::getTitle)
                .orElse(null);
        String pricingOptionName = booking.getPricingOptionId() != null
                ? servicePricingRepository.findById(booking.getPricingOptionId())
                        .map(ServicePricing::getName)
                        .orElse(null)
                : null;
        BookingRequest bookingRequest = bookingRequestRepository.findByBookingId(booking.getId())
                .orElse(null);
        Integer providerUserId = provider != null ? provider.getUserId() : null;
        return BookingResponse.from(
                booking, customerName, providerName, providerUserId, serviceTitle, bookingRequest, pricingOptionName);
    }

    private String resolveName(Integer userId) {
        if (userId == null) {
            return null;
        }
        return userRepository.findById(userId).map(User::getFullName).orElse(null);
    }

    /** 16-char alphanumeric public id (fits bookings.public_id VARCHAR(16)). */
    private String generatePublicId() {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        StringBuilder sb = new StringBuilder(PUBLIC_ID_LENGTH);
        for (int i = 0; i < PUBLIC_ID_LENGTH; i++) {
            sb.append(alphabet.charAt(RANDOM.nextInt(alphabet.length())));
        }
        return sb.toString();
    }

    /** HG + yyyyMMdd + - + 5 random chars, e.g. HG-20261129-X4K2Q (16 chars, <= 20). */
    private String generateBookingReference(LocalDateTime scheduledStart) {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        StringBuilder sb = new StringBuilder("HG-")
                .append(LocalDate.now().format(REFERENCE_DATE))
                .append("-");
        for (int i = 0; i < 5; i++) {
            sb.append(alphabet.charAt(RANDOM.nextInt(alphabet.length())));
        }
        return sb.toString();
    }
}
