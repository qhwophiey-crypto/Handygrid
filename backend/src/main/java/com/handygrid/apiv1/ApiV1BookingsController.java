package com.handygrid.apiv1;

import com.handygrid.booking.BookingService;
import com.handygrid.booking.dto.BookingResponse;
import com.handygrid.booking.dto.BookingStatusHistoryResponse;
import com.handygrid.booking.dto.CancelBookingRequest;
import com.handygrid.booking.dto.CreateBookingRequest;
import com.handygrid.booking.dto.RejectBookingRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Frontend-facing bookings API under /api/v1 (Phase 2 adapter). Every method
 * delegates to the existing BookingService — eligibility, pricing snapshot,
 * status transitions and history all live there (see BookingIntegrationTest).
 * Responses are raw DTOs (no ApiResponse envelope); errors use the adapter
 * shape via ApiV1ExceptionHandler.
 *
 * ID note: BookingResponse.providerId is the provider PROFILE id (as stored
 * on the booking), while public provider URLs elsewhere use the provider's
 * USER id. Do not conflate them in the frontend.
 */
@RestController
@RequestMapping("/api/v1/bookings")
public class ApiV1BookingsController {

    private final BookingService bookingService;

    public ApiV1BookingsController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<BookingResponse> create(
            @Valid @RequestBody CreateBookingRequest request, Authentication authentication) {
        BookingResponse created = bookingService.createBooking(authentication, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/me")
    public List<BookingResponse> mine(Authentication authentication) {
        return bookingService.getMyBookings(authentication);
    }

    @GetMapping("/{id}")
    public BookingResponse get(@PathVariable Integer id, Authentication authentication) {
        return bookingService.getBooking(authentication, id);
    }

    @GetMapping("/{id}/history")
    public List<BookingStatusHistoryResponse> history(
            @PathVariable Integer id, Authentication authentication) {
        return bookingService.getBookingHistory(authentication, id);
    }

    @PostMapping("/{id}/accept")
    @PreAuthorize("hasRole('PROVIDER')")
    public BookingResponse accept(@PathVariable Integer id, Authentication authentication) {
        return bookingService.acceptBooking(authentication, id);
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('PROVIDER')")
    public BookingResponse reject(
            @PathVariable Integer id,
            @Valid @RequestBody RejectBookingRequest request,
            Authentication authentication) {
        return bookingService.rejectBooking(authentication, id, request);
    }

    @PostMapping("/{id}/cancel")
    public BookingResponse cancel(
            @PathVariable Integer id,
            @Valid @RequestBody CancelBookingRequest request,
            Authentication authentication) {
        return bookingService.cancelBooking(authentication, id, request);
    }

    @PostMapping("/{id}/start")
    @PreAuthorize("hasRole('PROVIDER')")
    public BookingResponse start(@PathVariable Integer id, Authentication authentication) {
        return bookingService.startBooking(authentication, id);
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize("hasRole('PROVIDER')")
    public BookingResponse complete(@PathVariable Integer id, Authentication authentication) {
        return bookingService.completeBooking(authentication, id);
    }

    @PostMapping("/{id}/confirm-completion")
    @PreAuthorize("hasRole('CUSTOMER')")
    public BookingResponse confirmCompletion(
            @PathVariable Integer id, Authentication authentication) {
        return bookingService.confirmCompletion(authentication, id);
    }
}