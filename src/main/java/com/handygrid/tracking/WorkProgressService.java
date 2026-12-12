package com.handygrid.tracking;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.tracking.dto.ProgressEventRequest;
import com.handygrid.tracking.dto.ProgressEventResponse;
import com.handygrid.tracking.entity.BookingProgressEvent;
import com.handygrid.tracking.entity.ProgressEventType;
import com.handygrid.user.entity.User;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Records and returns booking work-progress events with participant authorization. */
@Service
public class WorkProgressService {

    private final BookingRepository bookingRepository;
    private final BookingProgressEventRepository bookingProgressEventRepository;
    private final EntityManager entityManager;
    private final ProviderRepository providerRepository;
    private final CurrentUserResolver currentUserResolver;

    public WorkProgressService(
            BookingRepository bookingRepository,
            BookingProgressEventRepository bookingProgressEventRepository,
            EntityManager entityManager,
            ProviderRepository providerRepository,
            CurrentUserResolver currentUserResolver) {
        this.bookingRepository = bookingRepository;
        this.bookingProgressEventRepository = bookingProgressEventRepository;
        this.entityManager = entityManager;
        this.providerRepository = providerRepository;
        this.currentUserResolver = currentUserResolver;
    }

    @Transactional
    public ProgressEventResponse recordProgressEvent(
            Authentication authentication, Integer bookingId, ProgressEventRequest request) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        if (request == null || request.getEventType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "eventType is required");
        }

        boolean isCustomer = booking.getCustomerId() != null && booking.getCustomerId().equals(user.getId());
        boolean isProvider = isAssignedProvider(booking, user);
        ProgressEventType eventType = request.getEventType();
        String eventName = eventType.name().toUpperCase(Locale.ROOT);
        boolean providerEvent = eventName.startsWith("WORK_") || eventName.startsWith("PROVIDER_");
        if (providerEvent) {
            if (!isProvider) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Only the assigned provider can record this progress event");
            }
        } else if (eventType == ProgressEventType.CUSTOMER_CONFIRMED) {
            if (!isCustomer) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Only the booking's customer can record customer confirmation");
            }
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported progress event type");
        }

        BookingStatus status = booking.getStatus();
        boolean statusAllowsEvent = (providerEvent
                && (status == BookingStatus.CONFIRMED
                        || status == BookingStatus.IN_PROGRESS
                        || (eventType == ProgressEventType.WORK_COMPLETED && status == BookingStatus.COMPLETED)))
                || (eventType == ProgressEventType.CUSTOMER_CONFIRMED && status == BookingStatus.COMPLETED);
        if (!statusAllowsEvent) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Progress event is not allowed for a booking in " + status + " status");
        }
        if ((request.getLatitude() == null) != (request.getLongitude() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "latitude and longitude must be provided together");
        }

        BookingProgressEvent event = new BookingProgressEvent();
        event.setBookingId(booking.getId());
        event.setActorId(user.getId());
        event.setEventType(eventType);
        event.setNote(request.getNote());
        event.setLatitude(request.getLatitude());
        event.setLongitude(request.getLongitude());
        return ProgressEventResponse.from(bookingProgressEventRepository.save(event));
    }

    @Transactional(readOnly = true)
    public Page<ProgressEventResponse> getProgressEvents(
            Authentication authentication, Integer bookingId, Pageable pageable) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = loadBooking(bookingId);
        requireParticipant(booking, user, authentication);
        requirePaged(pageable);
        List<BookingProgressEvent> events = entityManager.createQuery("""
                        SELECT e FROM BookingProgressEvent e
                        WHERE e.bookingId = :bookingId
                        ORDER BY e.createdAt ASC, e.id ASC
                        """, BookingProgressEvent.class)
                .setParameter("bookingId", booking.getId())
                .setFirstResult(Math.toIntExact(pageable.getOffset()))
                .setMaxResults(pageable.getPageSize())
                .getResultList();
        Long total = entityManager.createQuery("""
                        SELECT COUNT(e) FROM BookingProgressEvent e
                        WHERE e.bookingId = :bookingId
                        """, Long.class)
                .setParameter("bookingId", booking.getId())
                .getSingleResult();
        return new PageImpl<>(events, pageable, total).map(ProgressEventResponse::from);
    }

    private Booking loadBooking(Integer bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
    }

    private boolean isAssignedProvider(Booking booking, User user) {
        return booking.getProviderId() != null
                && providerRepository.findByUserId(user.getId())
                        .map(ProviderProfile::getId)
                        .filter(booking.getProviderId()::equals)
                        .isPresent();
    }

    private void requireParticipant(Booking booking, User user, Authentication authentication) {
        boolean customer = booking.getCustomerId() != null && booking.getCustomerId().equals(user.getId());
        boolean provider = isAssignedProvider(booking, user);
        boolean administrator = currentUserResolver.hasRole(authentication, "ADMIN", "SUPER_ADMIN");
        if (!customer && !provider && !administrator) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You do not have access to this booking's progress events");
        }
    }

    private static void requirePaged(Pageable pageable) {
        if (pageable == null || pageable.isUnpaged()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A paged request is required");
        }
    }
}
