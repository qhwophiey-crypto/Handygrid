package com.handygrid.location;

import com.handygrid.common.ApiResponse;
 develop
import com.handygrid.location.dto.*;
import jakarta.validation.Valid;

import java.util.List;

import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
public class LocationController {
    private final LocationManagementService service;

    public LocationController(LocationManagementService service) {
        this.service = service;
    }

    @GetMapping("/api/customer/addresses")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<List<CustomerAddressResponse>> addresses(Authentication a) {
        return ApiResponse.ok(service.listAddresses(a.getName()));
    }

    @PostMapping("/api/customer/addresses")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<ApiResponse<CustomerAddressResponse>> createAddress(Authentication a, @Valid @RequestBody CustomerAddressRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Address saved successfully", service.createAddress(a.getName(), q)));
    }

    @PutMapping("/api/customer/addresses/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<CustomerAddressResponse> updateAddress(Authentication a, @PathVariable Long id, @Valid @RequestBody CustomerAddressRequest q) {
        return ApiResponse.ok(service.updateAddress(a.getName(), id, q));
    }

    @DeleteMapping("/api/customer/addresses/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<Void> deleteAddress(Authentication a, @PathVariable Long id) {
        service.deleteAddress(a.getName(), id);
        return ApiResponse.okMessage("Address deleted successfully");
    }

    @PutMapping("/api/customer/addresses/{id}/default")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<CustomerAddressResponse> selectDefault(Authentication a, @PathVariable Long id) {
        return ApiResponse.ok(service.selectDefaultAddress(a.getName(), id));
    }

    @GetMapping("/api/geography/regions")
    public ApiResponse<List<GeographyResponse>> regions() {
        return ApiResponse.ok(service.regions());
    }

    @GetMapping("/api/geography/cities")
    public ApiResponse<List<GeographyResponse>> cities(@RequestParam(required = false) Long regionId) {
        return ApiResponse.ok(service.cities(regionId));
    }

    @PostMapping("/api/geography/regions")
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<GeographyResponse>> createRegion(@Valid @RequestBody RegionRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.createRegion(q)));
    }

    @PutMapping("/api/geography/regions/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ApiResponse<GeographyResponse> updateRegion(@PathVariable Long id, @Valid @RequestBody RegionRequest q) {
        return ApiResponse.ok(service.updateRegion(id, q));
    }

    @PostMapping("/api/geography/cities")
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<GeographyResponse>> createCity(@Valid @RequestBody CityRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.createCity(q)));
    }

    @PutMapping("/api/geography/cities/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ApiResponse<GeographyResponse> updateCity(@PathVariable Long id, @Valid @RequestBody CityRequest q) {
        return ApiResponse.ok(service.updateCity(id, q));

import com.handygrid.location.dto.LocationResponse;
import com.handygrid.location.dto.LocationSessionResponse;
import com.handygrid.location.dto.LocationUpdateRequest;
import com.handygrid.location.dto.StartLocationSessionResponse;
import jakarta.validation.Valid;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for booking location sessions and location updates. */
@RestController
@RequestMapping("/api/location")
public class LocationController {

    private final LocationTrackingService locationTrackingService;

    public LocationController(LocationTrackingService locationTrackingService) {
        this.locationTrackingService = locationTrackingService;
    }

    @PostMapping("/bookings/{bookingId}/sessions")
    public ResponseEntity<ApiResponse<StartLocationSessionResponse>> startSession(
            Authentication authentication,
            @PathVariable Integer bookingId) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Location tracking started",
                locationTrackingService.startSession(authentication, bookingId)));
    }

    @GetMapping("/bookings/{bookingId}/sessions/active")
    public ResponseEntity<ApiResponse<LocationSessionResponse>> getActiveSession(
            Authentication authentication,
            @PathVariable Integer bookingId) {
        Optional<LocationSessionResponse> session = locationTrackingService
                .getActiveSession(authentication, bookingId);
        return ResponseEntity.ok(ApiResponse.ok("Active location session retrieved", session.orElse(null)));
    }

    @GetMapping("/bookings/{bookingId}/sessions")
    public ResponseEntity<ApiResponse<Page<LocationSessionResponse>>> getSessionHistory(
            Authentication authentication,
            @PathVariable Integer bookingId,
            @PageableDefault(size = 50) Pageable pageable) {
        pageable = PageRequest.of(pageable.getPageNumber(), Math.min(pageable.getPageSize(), 200));
        return ResponseEntity.ok(ApiResponse.ok("Location session history retrieved",
                locationTrackingService.getSessionHistory(authentication, bookingId, pageable)));
    }

    @GetMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<LocationSessionResponse>> getSession(
            Authentication authentication,
            @PathVariable Integer sessionId) {
        return ResponseEntity.ok(ApiResponse.ok("Location session retrieved",
                locationTrackingService.getSession(authentication, sessionId)));
    }

    @PostMapping("/sessions/{sessionId}/locations")
    public ResponseEntity<ApiResponse<LocationResponse>> recordLocation(
            Authentication authentication,
            @PathVariable Integer sessionId,
            @Valid @RequestBody LocationUpdateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Location update recorded",
                locationTrackingService.recordLocation(authentication, sessionId, request)));
    }

    @GetMapping("/sessions/{sessionId}/locations/latest")
    public ResponseEntity<ApiResponse<LocationResponse>> getLatestLocation(
            Authentication authentication,
            @PathVariable Integer sessionId) {
        Optional<LocationResponse> location = locationTrackingService
                .getLatestLocation(authentication, sessionId);
        return ResponseEntity.ok(ApiResponse.ok("Latest location retrieved", location.orElse(null)));
    }

    @GetMapping("/sessions/{sessionId}/locations")
    public ResponseEntity<ApiResponse<Page<LocationResponse>>> getLocationHistory(
            Authentication authentication,
            @PathVariable Integer sessionId,
            @PageableDefault(size = 50) Pageable pageable) {
        pageable = PageRequest.of(pageable.getPageNumber(), Math.min(pageable.getPageSize(), 200));
        return ResponseEntity.ok(ApiResponse.ok("Location history retrieved",
                locationTrackingService.getLocationHistory(authentication, sessionId, pageable)));
    }

    @PostMapping("/sessions/{sessionId}/stop")
    public ResponseEntity<ApiResponse<LocationSessionResponse>> stopSession(
            Authentication authentication,
            @PathVariable Integer sessionId) {
        return ResponseEntity.ok(ApiResponse.ok("Location tracking stopped",
                locationTrackingService.stopSession(authentication, sessionId)));
main
    }
}
