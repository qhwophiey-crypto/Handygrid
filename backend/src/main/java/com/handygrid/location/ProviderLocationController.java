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
@RequestMapping("/api/provider/locations")
@PreAuthorize("hasRole('PROVIDER')")
public class ProviderLocationController {
    private final LocationManagementService service;

    public ProviderLocationController(LocationManagementService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<ProviderLocationResponse>> list(Authentication a) {
        return ApiResponse.ok(service.listLocations(a.getName()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ProviderLocationResponse>> create(Authentication a, @Valid @RequestBody ProviderLocationRequest q) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.createLocation(a.getName(), q)));
    }

    @PutMapping("/{id}")
    public ApiResponse<ProviderLocationResponse> update(Authentication a, @PathVariable Integer id, @Valid @RequestBody ProviderLocationRequest q) {
        return ApiResponse.ok(service.updateLocation(a.getName(), id, q));
    }

    @PutMapping("/{id}/primary")
    public ApiResponse<ProviderLocationResponse> primary(Authentication a, @PathVariable Integer id) {
        return ApiResponse.ok(service.selectPrimary(a.getName(), id));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(Authentication a, @PathVariable Integer id) {
        service.deleteLocation(a.getName(), id);
        return ApiResponse.okMessage("Provider location deleted successfully");
    }
}
