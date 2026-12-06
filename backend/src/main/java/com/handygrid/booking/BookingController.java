package com.handygrid.booking;

develop
import com.handygrid.booking.dto.*;
import com.handygrid.common.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {
    private final BookingService service;

    public BookingController(BookingService s) {
        service = s;
    }

    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<ApiResponse<BookingLocationResponse>> create(Authentication a, @Valid @RequestBody CreateBookingLocationRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Booking created successfully", service.createWithAddress(a.getName(), q)));
    }

    @GetMapping("/{id}/location")
    public ApiResponse<BookingLocationResponse> location(Authentication a, @PathVariable Long id) {
        return ApiResponse.ok(service.getAuthorizedLocation(a.getName(), id));

import com.handygrid.booking.dto.BookingResponse;
import com.handygrid.booking.dto.BookingStatusHistoryResponse;
import com.handygrid.booking.dto.CancelBookingRequest;
import com.handygrid.booking.dto.CreateBookingRequest;
import com.handygrid.booking.dto.RejectBookingRequest;
import com.handygrid.common.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Owner: Member 8
 * Purpose: REST endpoints for booking creation, retrieval, lifecycle actions, and
 * booking history. All endpoints require authentication; per-resource authorization
 * (customer/provider ownership) is enforced in BookingService.
 *
 * Lifecycle: POST /api/bookings creates INSTANT (CONFIRMED) or REQUEST (PENDING)
 * bookings; accept/reject are provider actions on PENDING requests; start/complete
 * are provider actions on CONFIRMED/IN_PROGRESS; cancel is allowed from PENDING and
 * CONFIRMED with a reason; confirm-completion is the customer's acceptance of a
 * COMPLETED booking (separate event from provider completion).
 */
@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<BookingResponse>> createBooking(
            Authentication authentication,
            @Valid @RequestBody CreateBookingRequest request) {
        BookingResponse booking = bookingService.createBooking(authentication, request);
        String message = "INSTANT".equals(booking.getBookingType())
                ? "Booking confirmed"
                : "Booking request submitted and awaiting provider approval";
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(message, booking));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<BookingResponse>> getBooking(
            Authentication authentication,
            @PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok("Booking retrieved successfully",
                bookingService.getBooking(authentication, id)));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<List<BookingResponse>>> getMyBookings(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok("Bookings retrieved successfully",
                bookingService.getMyBookings(authentication)));
    }

    @PostMapping("/{id}/accept")
    public ResponseEntity<ApiResponse<BookingResponse>> acceptBooking(
            Authentication authentication,
            @PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok("Booking request accepted",
                bookingService.acceptBooking(authentication, id)));
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<ApiResponse<BookingResponse>> rejectBooking(
            Authentication authentication,
            @PathVariable Integer id,
            @Valid @RequestBody RejectBookingRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Booking request rejected",
                bookingService.rejectBooking(authentication, id, request)));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<ApiResponse<BookingResponse>> cancelBooking(
            Authentication authentication,
            @PathVariable Integer id,
            @Valid @RequestBody CancelBookingRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Booking cancelled",
                bookingService.cancelBooking(authentication, id, request)));
    }

    @PostMapping("/{id}/start")
    public ResponseEntity<ApiResponse<BookingResponse>> startBooking(
            Authentication authentication,
            @PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok("Booking started",
                bookingService.startBooking(authentication, id)));
    }

    @PostMapping("/{id}/complete")
    public ResponseEntity<ApiResponse<BookingResponse>> completeBooking(
            Authentication authentication,
            @PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok("Booking marked as completed",
                bookingService.completeBooking(authentication, id)));
    }

    @PostMapping("/{id}/confirm-completion")
    public ResponseEntity<ApiResponse<BookingResponse>> confirmCompletion(
            Authentication authentication,
            @PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok("Completion confirmed",
                bookingService.confirmCompletion(authentication, id)));
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<ApiResponse<List<BookingStatusHistoryResponse>>> getBookingHistory(
            Authentication authentication,
            @PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok("Booking history retrieved successfully",
                bookingService.getBookingHistory(authentication, id)));
main
    }
}
