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
public class ServiceAreaController {
    private final LocationManagementService service;

    public ServiceAreaController(LocationManagementService service) {
        this.service = service;
    }

    @GetMapping({"/api/provider/service-areas", "/api/v1/provider/service-areas"})
    @PreAuthorize("hasRole('PROVIDER')")
    public ApiResponse<List<ServiceAreaResponse>> mine(Authentication a) {
        return ApiResponse.ok(service.listMyServiceAreas(a.getName()));
    }

    @PostMapping({"/api/provider/service-areas", "/api/v1/provider/service-areas"})
    @PreAuthorize("hasRole('PROVIDER')")
    public ResponseEntity<ApiResponse<ServiceAreaResponse>> add(Authentication a, @Valid @RequestBody ServiceAreaRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.addServiceArea(a.getName(), q)));
    }

    @DeleteMapping({"/api/provider/service-areas/{id}", "/api/v1/provider/service-areas/{id}"})
    @PreAuthorize("hasRole('PROVIDER')")
    public ApiResponse<Void> delete(Authentication a, @PathVariable Integer id) {
        service.deleteServiceArea(a.getName(), id);
        return ApiResponse.okMessage("Service area removed successfully");
    }

    @GetMapping({"/api/providers/{providerId}/service-areas", "/api/v1/providers/{providerId}/service-areas"})
    public ApiResponse<List<ServiceAreaResponse>> providerAreas(@PathVariable Integer providerId) {
        return ApiResponse.ok(service.listServiceAreas(providerId));
    }

    @GetMapping({"/api/providers/{providerId}/serviceability", "/api/v1/providers/{providerId}/serviceability"})
    public ApiResponse<Boolean> serves(@PathVariable Integer providerId, @RequestParam Integer cityId, @RequestParam(required = false) String area) {
        return ApiResponse.ok(service.serves(providerId, cityId, area));
    }
}
