package com.handygrid.location;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.location.dto.LocationResponse;
import com.handygrid.location.dto.LocationSessionResponse;
import com.handygrid.location.dto.LocationUpdateRequest;
import com.handygrid.location.dto.StartLocationSessionResponse;
import com.handygrid.location.entity.LocationSession;
import com.handygrid.location.entity.LocationSessionStatus;
import com.handygrid.location.entity.LocationUpdate;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.user.entity.User;
import jakarta.persistence.EntityManager;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owns booking location sessions, location ingestion, history, and participant access.
 */
@Service
public class LocationTrackingService {

    private final BookingRepository bookingRepository;
    private final LocationSessionRepository locationSessionRepository;
    private final LocationUpdateRepository locationUpdateRepository;
    private final EntityManager entityManager;
    private final ProviderRepository providerRepository;
    private final CurrentUserResolver currentUserResolver;

    public LocationTrackingService(
            BookingRepository bookingRepository,
            LocationSessionRepository locationSessionRepository,
            LocationUpdateRepository locationUpdateRepository,
            EntityManager entityManager,
            ProviderRepository providerRepository,
            CurrentUserResolver currentUserResolver) {
        this.bookingRepository = bookingRepository;
        this.locationSessionRepository = locationSessionRepository;
        this.locationUpdateRepository = locationUpdateRepository;
        this.entityManager = entityManager;
        this.providerRepository = providerRepository;
        this.currentUserResolver = currentUserResolver;
    }

    @Transactional
    public StartLocationSessionResponse startSession(Authentication authentication, Integer bookingId) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBookingForUpdate(bookingId);
        requireAssignedProvider(booking, user);

        if (booking.getStatus() != BookingStatus.CONFIRMED
                && booking.getStatus() != BookingStatus.IN_PROGRESS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Tracking can only start for a confirmed or in-progress booking");
        }
        if (locationSessionRepository.findFirstByBookingIdAndStatus(bookingId, LocationSessionStatus.ACTIVE)
                .isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This booking already has an active tracking session");
        }

        LocationSession session = new LocationSession();
        session.setBookingId(booking.getId());
        session.setProviderId(booking.getProviderId());
        session.setStartedBy(user.getId());
        session.setStatus(LocationSessionStatus.ACTIVE);
        return StartLocationSessionResponse.from(locationSessionRepository.save(session));
    }

    @Transactional
    public LocationResponse recordLocation(
            Authentication authentication, Integer sessionId, LocationUpdateRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Location update body is required");
        }
        User user = currentUserResolver.requireUser(authentication);
        LocationSession session = loadSession(sessionId);
        Booking booking = loadBooking(session.getBookingId());
        requireAssignedProvider(booking, user);
        if (session.getProviderId() == null || !session.getProviderId().equals(booking.getProviderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the assigned provider can submit locations for this session");
        }
        if (session.getStatus() != LocationSessionStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Location updates are accepted only for active sessions");
        }
        if (booking.getStatus() != BookingStatus.CONFIRMED
                && booking.getStatus() != BookingStatus.IN_PROGRESS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Tracking ended because the booking is no longer active");
        }

        LocalDateTime receivedAt = nowUtc();
        if (request.getRecordedAt() != null && request.getRecordedAt().isAfter(receivedAt.plusMinutes(5))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "recordedAt cannot be in the future");
        }
        LocationUpdate update = new LocationUpdate();
        update.setSessionId(session.getId());
        update.setLatitude(request.getLatitude());
        update.setLongitude(request.getLongitude());
        update.setAccuracyMeters(request.getAccuracyMeters());
        update.setSpeedMps(request.getSpeedMps());
        update.setHeadingDegrees(request.getHeadingDegrees());
        update.setRecordedAt(request.getRecordedAt() != null ? request.getRecordedAt() : receivedAt);

        LocationUpdate saved = locationUpdateRepository.save(update);
        session.setLastUpdateAt(receivedAt);
        locationSessionRepository.save(session);
        return LocationResponse.from(saved);
    }

    @Transactional
    public LocationSessionResponse stopSession(Authentication authentication, Integer sessionId) {
        User user = currentUserResolver.requireUser(authentication);
        LocationSession session = loadSession(sessionId);
        Booking booking = loadBooking(session.getBookingId());
        requireAssignedProvider(booking, user);
        if (session.getProviderId() == null || !session.getProviderId().equals(booking.getProviderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the assigned provider can stop this session");
        }

        if (session.getStatus() == LocationSessionStatus.ACTIVE) {
            session.setStatus(LocationSessionStatus.STOPPED);
            session.setSharingEndedAt(nowUtc());
            locationSessionRepository.save(session);
        }
        return LocationSessionResponse.from(session);
    }

    @Transactional
    public StartLocationSessionResponse startSession(Integer bookingId, Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireAssignedProvider(booking, user);
        if (booking.getStatus() != BookingStatus.CONFIRMED && booking.getStatus() != BookingStatus.IN_PROGRESS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Journey tracking is available only for confirmed or in-progress bookings");
        }
        ProviderProfile provider = providerRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Provider profile not found"));
        if (!Boolean.TRUE.equals(provider.getIsAvailable())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Provider must be available to start tracking");
        }
        Optional<LocationSession> active = locationSessionRepository.findFirstByBookingIdAndStatus(bookingId, LocationSessionStatus.ACTIVE);
        LocationSession session = active.orElseGet(() -> {
            LocationSession s = new LocationSession();
            s.setBookingId(booking.getId());
            s.setProviderId(booking.getProviderId());
            s.setStartedBy(user.getId());
            s.setStatus(LocationSessionStatus.ACTIVE);
            return locationSessionRepository.save(s);
        });
        return StartLocationSessionResponse.from(session);
    }

    @Transactional
    public LocationResponse appendLocation(Integer bookingId, LocationUpdateRequest request, Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireAssignedProvider(booking, user);
        LocationSession session = locationSessionRepository.findFirstByBookingIdAndStatus(bookingId, LocationSessionStatus.ACTIVE)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "No active tracking session for this booking"));
        if (session.getProviderId() == null || !session.getProviderId().equals(booking.getProviderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the assigned provider can update this session");
        }
        LocalDateTime receivedAt = nowUtc();
        LocalDateTime recordedAt = request.getRecordedAt() != null ? request.getRecordedAt() : receivedAt;
        if (recordedAt.isAfter(receivedAt.plusSeconds(30))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "recordedAt cannot be in the future");
        }
        LocationUpdate update = new LocationUpdate();
        update.setSessionId(session.getId());
        update.setLatitude(request.getLatitude());
        update.setLongitude(request.getLongitude());
        update.setAccuracyMeters(request.getAccuracyMeters());
        update.setSpeedMps(request.getSpeedMps());
        update.setHeadingDegrees(request.getHeadingDegrees());
        update.setRecordedAt(recordedAt);
        LocationUpdate saved = locationUpdateRepository.save(update);
        session.setLastUpdateAt(receivedAt);
        locationSessionRepository.save(session);
        return LocationResponse.from(saved);
    }

    @Transactional
    public LocationSessionResponse stopSession(Integer bookingId, Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireAssignedProvider(booking, user);
        LocationSession session = locationSessionRepository.findFirstByBookingIdAndStatus(bookingId, LocationSessionStatus.ACTIVE)
                .orElse(null);
        if (session == null) {
            return locationSessionRepository.findByBookingIdOrderBySharingStartedAtDescIdDesc(bookingId, Pageable.unpaged())
                    .stream().findFirst().map(LocationSessionResponse::from)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No tracking session for this booking"));
        }
        session.setStatus(LocationSessionStatus.STOPPED);
        session.setSharingEndedAt(nowUtc());
        locationSessionRepository.save(session);
        return LocationSessionResponse.from(session);
    }

    @Transactional(readOnly = true)
    public LocationSessionResponse getCurrentSession(Integer bookingId, Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireParticipant(booking, user, authentication);
        return locationSessionRepository.findFirstByBookingIdAndStatus(bookingId, LocationSessionStatus.ACTIVE)
                .map(LocationSessionResponse::from)
                .or(() -> locationSessionRepository.findByBookingIdOrderBySharingStartedAtDescIdDesc(bookingId, Pageable.unpaged())
                        .stream().findFirst().map(LocationSessionResponse::from))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No tracking session for this booking"));
    }

    @Transactional(readOnly = true)
    public LocationResponse getLatestLocation(Integer bookingId, Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireParticipant(booking, user, authentication);
        LocationSession session = locationSessionRepository.findFirstByBookingIdAndStatus(bookingId, LocationSessionStatus.ACTIVE)
                .orElseGet(() -> locationSessionRepository.findByBookingIdOrderBySharingStartedAtDescIdDesc(bookingId, Pageable.unpaged()).stream().findFirst()
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No tracking session for this booking")));
        return locationUpdateRepository.findFirstBySessionIdOrderByRecordedAtDesc(session.getId())
                .map(LocationResponse::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No location updates for this booking"));
    }

    @Transactional(readOnly = true)
    public Page<LocationResponse> listLocationUpdates(Integer bookingId, Pageable pageable, Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireParticipant(booking, user, authentication);
        requirePaged(pageable);
        LocationSession session = locationSessionRepository.findFirstByBookingIdAndStatus(bookingId, LocationSessionStatus.ACTIVE)
                .orElseGet(() -> locationSessionRepository.findByBookingIdOrderBySharingStartedAtDescIdDesc(bookingId, Pageable.unpaged()).stream().findFirst()
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No tracking session for this booking")));
        return locationUpdateRepository.findBySessionIdOrderByRecordedAtAscIdAsc(session.getId(), pageable)
                .map(LocationResponse::from);
    }

    @Transactional(readOnly = true)
    public Optional<LocationSessionResponse> getActiveSession(Authentication authentication, Integer bookingId) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireParticipant(booking, user, authentication);
        if (booking.getStatus() != BookingStatus.CONFIRMED
                && booking.getStatus() != BookingStatus.IN_PROGRESS) {
            return Optional.empty();
        }
        return locationSessionRepository.findFirstByBookingIdAndStatus(bookingId, LocationSessionStatus.ACTIVE)
                .map(LocationSessionResponse::from);
    }

    @Transactional(readOnly = true)
    public LocationSessionResponse getSession(Authentication authentication, Integer sessionId) {
        User user = currentUserResolver.requireUser(authentication);
        LocationSession session = loadSession(sessionId);
        Booking booking = loadBooking(session.getBookingId());
        requireParticipant(booking, user, authentication);
        return LocationSessionResponse.from(session);
    }

    @Transactional(readOnly = true)
    public Page<LocationSessionResponse> getSessionHistory(
            Authentication authentication, Integer bookingId, Pageable pageable) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireParticipant(booking, user, authentication);
        requirePaged(pageable);
        return locationSessionRepository
                .findByBookingIdOrderBySharingStartedAtDescIdDesc(booking.getId(), pageable)
                .map(LocationSessionResponse::from);
    }

    @Transactional(readOnly = true)
    public Optional<LocationResponse> getLatestLocation(Authentication authentication, Integer sessionId) {
        User user = currentUserResolver.requireUser(authentication);
        LocationSession session = loadSession(sessionId);
        Booking booking = loadBooking(session.getBookingId());
        requireParticipant(booking, user, authentication);
        return locationUpdateRepository.findFirstBySessionIdOrderByRecordedAtDesc(session.getId())
                .map(LocationResponse::from);
    }

    @Transactional(readOnly = true)
    public Page<LocationResponse> getLocationHistory(
            Authentication authentication, Integer sessionId, Pageable pageable) {
        User user = currentUserResolver.requireUser(authentication);
        LocationSession session = loadSession(sessionId);
        Booking booking = loadBooking(session.getBookingId());
        requireParticipant(booking, user, authentication);
        requirePaged(pageable);
        return locationUpdateRepository
                .findBySessionIdOrderByRecordedAtAscIdAsc(session.getId(), pageable)
                .map(LocationResponse::from);
    }

    /** Expires every active session for a booking; intended for booking lifecycle integration. */
    @Transactional
    public void expireActiveSessionsForBooking(Integer bookingId) {
        entityManager.createQuery("""
                UPDATE LocationSession s
                SET s.status = :expiredStatus, s.sharingEndedAt = :endedAt
                WHERE s.bookingId = :bookingId AND s.status = :activeStatus
                """)
                .setParameter("bookingId", bookingId)
                .setParameter("activeStatus", LocationSessionStatus.ACTIVE)
                .setParameter("expiredStatus", LocationSessionStatus.EXPIRED)
                .setParameter("endedAt", nowUtc())
                .executeUpdate();
    }

    private Booking loadBooking(Integer bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
    }

    private Booking loadBookingForUpdate(Integer bookingId) {
        return bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
    }

    private LocationSession loadSession(Integer sessionId) {
        return locationSessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tracking session not found"));
    }

    private void requireAssignedProvider(Booking booking, User user) {
        boolean assignedProvider = booking.getProviderId() != null
                && providerRepository.findByUserId(user.getId())
                        .map(ProviderProfile::getId)
                        .filter(booking.getProviderId()::equals)
                        .isPresent();
        if (!assignedProvider) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the booking's assigned provider can perform this action");
        }
    }

    private void requireParticipant(Booking booking, User user, Authentication authentication) {
        boolean customer = booking.getCustomerId() != null && booking.getCustomerId().equals(user.getId());
        boolean provider = booking.getProviderId() != null
                && providerRepository.findByUserId(user.getId())
                        .map(ProviderProfile::getId)
                        .filter(booking.getProviderId()::equals)
                        .isPresent();
        boolean administrator = currentUserResolver.hasRole(authentication, "ADMIN", "SUPER_ADMIN");
        if (!customer && !provider && !administrator) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You do not have access to this booking's tracking data");
        }
    }

    private static void requirePaged(Pageable pageable) {
        if (pageable == null || pageable.isUnpaged()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A paged request is required");
        }
    }

    private static LocalDateTime nowUtc() {
        return LocalDateTime.now(ZoneOffset.UTC);
    }
}
