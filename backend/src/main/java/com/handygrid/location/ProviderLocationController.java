package com.handygrid.location;

import com.handygrid.common.ApiResponse;
import com.handygrid.location.dto.*;
import jakarta.validation.Valid;

import java.util.List;

import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@PreAuthorize("hasRole('PROVIDER')")
public class ProviderLocationController {
    private final LocationManagementService service;

    public ProviderLocationController(LocationManagementService service) {
        this.service = service;
    }

    @GetMapping({"/api/provider/locations", "/api/v1/provider/locations"})
    public ApiResponse<List<ProviderLocationResponse>> list(Authentication a) {
        return ApiResponse.ok(service.listLocations(a.getName()));
    }

    @GetMapping({"/api/provider/locations/{id}", "/api/v1/provider/locations/{id}"})
    public ApiResponse<ProviderLocationResponse> get(Authentication a, @PathVariable Integer id) {
        return ApiResponse.ok(service.getLocation(a.getName(), id));
    }

    @PostMapping({"/api/provider/locations", "/api/v1/provider/locations"})
    public ResponseEntity<ApiResponse<ProviderLocationResponse>> create(Authentication a, @Valid @RequestBody ProviderLocationRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.createLocation(a.getName(), q)));
    }

    @PutMapping({"/api/provider/locations/{id}", "/api/v1/provider/locations/{id}"})
    public ApiResponse<ProviderLocationResponse> update(Authentication a, @PathVariable Integer id, @Valid @RequestBody ProviderLocationRequest q) {
        return ApiResponse.ok(service.updateLocation(a.getName(), id, q));
    }

    @PutMapping({"/api/provider/locations/{id}/primary", "/api/v1/provider/locations/{id}/primary"})
    public ApiResponse<ProviderLocationResponse> primary(Authentication a, @PathVariable Integer id) {
        return ApiResponse.ok(service.selectPrimary(a.getName(), id));
    }

    @DeleteMapping({"/api/provider/locations/{id}", "/api/v1/provider/locations/{id}"})
    public ApiResponse<Void> delete(Authentication a, @PathVariable Integer id) {
        service.deleteLocation(a.getName(), id);
        return ApiResponse.okMessage("Provider location deleted successfully");
    }
}
