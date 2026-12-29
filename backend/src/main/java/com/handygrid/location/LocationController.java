package com.handygrid.location;

import com.handygrid.common.ApiResponse;
import com.handygrid.location.dto.*;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/** REST endpoints for customer addresses, geography, and booking location tracking. */
@RestController
public class LocationController {

    private final LocationManagementService service;
    private final LocationTrackingService locationTrackingService;

    public LocationController(
            LocationManagementService service,
            LocationTrackingService locationTrackingService) {
        this.service = service;
        this.locationTrackingService = locationTrackingService;
    }

    @GetMapping({"/api/customer/addresses", "/api/v1/customer/addresses"})
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<List<CustomerAddressResponse>> addresses(Authentication a) {
        return ApiResponse.ok(service.listAddresses(a.getName()));
    }

    @GetMapping({"/api/customer/addresses/{id}", "/api/v1/customer/addresses/{id}"})
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<CustomerAddressResponse> getAddress(Authentication a, @PathVariable Integer id) {
        return ApiResponse.ok(service.getAddress(a.getName(), id));
    }

    @PostMapping({"/api/customer/addresses", "/api/v1/customer/addresses"})
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<ApiResponse<CustomerAddressResponse>> createAddress(
            Authentication a, @Valid @RequestBody CustomerAddressRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Address saved successfully", service.createAddress(a.getName(), q)));
    }

    @PutMapping({"/api/customer/addresses/{id}", "/api/v1/customer/addresses/{id}"})
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<CustomerAddressResponse> updateAddress(
            Authentication a, @PathVariable Integer id, @Valid @RequestBody CustomerAddressRequest q) {
        return ApiResponse.ok(service.updateAddress(a.getName(), id, q));
    }

    @DeleteMapping({"/api/customer/addresses/{id}", "/api/v1/customer/addresses/{id}"})
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<Void> deleteAddress(Authentication a, @PathVariable Integer id) {
        service.deleteAddress(a.getName(), id);
        return ApiResponse.okMessage("Address deleted successfully");
    }

    @PutMapping({"/api/customer/addresses/{id}/default", "/api/v1/customer/addresses/{id}/default"})
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<CustomerAddressResponse> selectDefault(Authentication a, @PathVariable Integer id) {
        return ApiResponse.ok(service.selectDefaultAddress(a.getName(), id));
    }

    @GetMapping({"/api/geography/regions", "/api/regions", "/api/v1/regions"})
    public ApiResponse<List<GeographyResponse>> regions() {
        return ApiResponse.ok(service.regions());
    }

    @GetMapping({"/api/geography/cities", "/api/cities", "/api/v1/cities"})
    public ApiResponse<List<GeographyResponse>> cities(@RequestParam(required = false) Integer regionId) {
        return ApiResponse.ok(service.cities(regionId));
    }

    @PostMapping({"/api/geography/regions", "/api/admin/regions"})
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<GeographyResponse>> createRegion(@Valid @RequestBody RegionRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.createRegion(q)));
    }

    @PutMapping({"/api/geography/regions/{id}", "/api/admin/regions/{id}"})
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ApiResponse<GeographyResponse> updateRegion(
            @PathVariable Integer id, @Valid @RequestBody RegionRequest q) {
        return ApiResponse.ok(service.updateRegion(id, q));
    }

    @PostMapping({"/api/geography/cities", "/api/admin/cities"})
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<GeographyResponse>> createCity(@Valid @RequestBody CityRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.createCity(q)));
    }

    @PutMapping({"/api/geography/cities/{id}", "/api/admin/cities/{id}"})
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ApiResponse<GeographyResponse> updateCity(
            @PathVariable Integer id, @Valid @RequestBody CityRequest q) {
        return ApiResponse.ok(service.updateCity(id, q));
    }

    // ---------------------------------------------------------------------
    // Booking-based journey/location API (HG-67). These are additive aliases;
    // the original session-based API below remains intact for existing clients.
    // ---------------------------------------------------------------------

    @PostMapping({"/api/bookings/{bookingId}/location-session", "/api/v1/bookings/{bookingId}/location-session"})
    public ResponseEntity<ApiResponse<StartLocationSessionResponse>> startLocationSession(
            @PathVariable Integer bookingId, Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Location tracking started",
                        locationTrackingService.startSession(bookingId, authentication)));
    }

    @GetMapping({"/api/bookings/{bookingId}/location-session", "/api/v1/bookings/{bookingId}/location-session"})
    public ApiResponse<LocationSessionResponse> getLocationSession(
            @PathVariable Integer bookingId, Authentication authentication) {
        return ApiResponse.ok(locationTrackingService.getCurrentSession(bookingId, authentication));
    }

    @PostMapping({"/api/bookings/{bookingId}/location-updates", "/api/v1/bookings/{bookingId}/location-updates"})
    public ResponseEntity<ApiResponse<LocationResponse>> postLocationUpdate(
            @PathVariable Integer bookingId,
            @Valid @RequestBody LocationUpdateRequest request,
            Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Location update recorded",
                        locationTrackingService.appendLocation(bookingId, request, authentication)));
    }

    @PostMapping({"/api/bookings/{bookingId}/location-session/stop", "/api/v1/bookings/{bookingId}/location-session/stop"})
    public ApiResponse<LocationSessionResponse> stopLocationSession(
            @PathVariable Integer bookingId, Authentication authentication) {
        return ApiResponse.ok("Location tracking stopped",
                locationTrackingService.stopSession(bookingId, authentication));
    }

    @GetMapping({"/api/bookings/{bookingId}/location-updates", "/api/v1/bookings/{bookingId}/location-updates"})
    public ApiResponse<Page<LocationResponse>> listBookingLocationUpdates(
            @PathVariable Integer bookingId,
            @PageableDefault(size = 100) Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(locationTrackingService.listLocationUpdates(bookingId, pageable, authentication));
    }

    @GetMapping({"/api/bookings/{bookingId}/location/latest", "/api/v1/bookings/{bookingId}/location/latest"})
    public ApiResponse<LocationResponse> getBookingLatestLocation(
            @PathVariable Integer bookingId, Authentication authentication) {
        return ApiResponse.ok(locationTrackingService.getLatestLocation(bookingId, authentication));
    }

    // ---------------------------------------------------------------------
    // Original session-based tracking API (preserved for existing clients).
    // ---------------------------------------------------------------------

    @PostMapping("/api/location/bookings/{bookingId}/sessions")
    public ResponseEntity<ApiResponse<StartLocationSessionResponse>> startSession(
            Authentication authentication,
            @PathVariable Integer bookingId) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Location tracking started",
                locationTrackingService.startSession(authentication, bookingId)));
    }

    @GetMapping("/api/location/bookings/{bookingId}/sessions/active")
    public ResponseEntity<ApiResponse<LocationSessionResponse>> getActiveSession(
            Authentication authentication,
            @PathVariable Integer bookingId) {
        Optional<LocationSessionResponse> session = locationTrackingService
                .getActiveSession(authentication, bookingId);
        return ResponseEntity.ok(ApiResponse.ok("Active location session retrieved", session.orElse(null)));
    }

    @GetMapping("/api/location/bookings/{bookingId}/sessions")
    public ResponseEntity<ApiResponse<Page<LocationSessionResponse>>> getSessionHistory(
            Authentication authentication,
            @PathVariable Integer bookingId,
            @PageableDefault(size = 50) Pageable pageable) {
        pageable = PageRequest.of(pageable.getPageNumber(), Math.min(pageable.getPageSize(), 200));
        return ResponseEntity.ok(ApiResponse.ok("Location session history retrieved",
                locationTrackingService.getSessionHistory(authentication, bookingId, pageable)));
    }

    @GetMapping("/api/location/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<LocationSessionResponse>> getSession(
            Authentication authentication,
            @PathVariable Integer sessionId) {
        return ResponseEntity.ok(ApiResponse.ok("Location session retrieved",
                locationTrackingService.getSession(authentication, sessionId)));
    }

    @PostMapping("/api/location/sessions/{sessionId}/locations")
    public ResponseEntity<ApiResponse<LocationResponse>> recordLocation(
            Authentication authentication,
            @PathVariable Integer sessionId,
            @Valid @RequestBody LocationUpdateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Location update recorded",
                locationTrackingService.recordLocation(authentication, sessionId, request)));
    }

    @GetMapping("/api/location/sessions/{sessionId}/locations/latest")
    public ResponseEntity<ApiResponse<LocationResponse>> getLatestLocation(
            Authentication authentication,
            @PathVariable Integer sessionId) {
        Optional<LocationResponse> location = locationTrackingService
                .getLatestLocation(authentication, sessionId);
        return ResponseEntity.ok(ApiResponse.ok("Latest location retrieved", location.orElse(null)));
    }

    @GetMapping("/api/location/sessions/{sessionId}/locations")
    public ResponseEntity<ApiResponse<Page<LocationResponse>>> getLocationHistory(
            Authentication authentication,
            @PathVariable Integer sessionId,
            @PageableDefault(size = 50) Pageable pageable) {
        pageable = PageRequest.of(pageable.getPageNumber(), Math.min(pageable.getPageSize(), 200));
        return ResponseEntity.ok(ApiResponse.ok("Location history retrieved",
                locationTrackingService.getLocationHistory(authentication, sessionId, pageable)));
    }

    @PostMapping("/api/location/sessions/{sessionId}/stop")
    public ResponseEntity<ApiResponse<LocationSessionResponse>> stopSession(
            Authentication authentication,
            @PathVariable Integer sessionId) {
        return ResponseEntity.ok(ApiResponse.ok("Location tracking stopped",
                locationTrackingService.stopSession(authentication, sessionId)));
    }
}
