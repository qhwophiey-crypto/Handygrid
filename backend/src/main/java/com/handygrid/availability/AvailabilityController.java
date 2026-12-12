package com.handygrid.availability;

import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.availability.entity.ProviderAvailability;
import com.handygrid.common.ApiResponse;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/availability")
public class AvailabilityController {

    private final AvailabilityService availabilityService;

    public AvailabilityController(AvailabilityService availabilityService) {
        this.availabilityService = availabilityService;
    }

    // GET PROVIDER WORKING HOURS
    @GetMapping("/hours/{providerId}")
    public ResponseEntity<ApiResponse<List<ProviderHours>>> getProviderHours(
            Authentication authentication,
            @PathVariable Integer providerId) {

        return ResponseEntity.ok(
                ApiResponse.ok(
                        "Provider working hours retrieved successfully.",
                        availabilityService.getProviderHours(
                                authentication, providerId)));
    }

    // CREATE PROVIDER WORKING HOURS
    @PostMapping("/hours")
    public ResponseEntity<ApiResponse<ProviderHours>> saveProviderHours(
            Authentication authentication,
            @RequestBody ProviderHours hours) {

        ProviderHours savedHours = availabilityService.saveProviderHours(authentication, hours);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                ApiResponse.ok(
                        "Provider working hours saved successfully.",
                        savedHours));
    }

    // GET PROVIDER AVAILABILITY
    @GetMapping("/{providerId}")
    public ResponseEntity<ApiResponse<List<ProviderAvailability>>> getProviderAvailability(
            Authentication authentication,
            @PathVariable Integer providerId) {

        return ResponseEntity.ok(
                ApiResponse.ok(
                        "Provider availability retrieved successfully.",
                        availabilityService.getProviderAvailability(
                                authentication, providerId)));
    }

    // CREATE AVAILABILITY
    @PostMapping
    public ResponseEntity<ApiResponse<ProviderAvailability>> saveAvailability(
            Authentication authentication,
            @RequestBody ProviderAvailability availability) {

        ProviderAvailability savedAvailability = availabilityService.saveAvailability(
                authentication, availability);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                ApiResponse.ok(
                        "Availability record created successfully.",
                        savedAvailability));
    }

    // UPDATE AVAILABILITY
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ProviderAvailability>> updateAvailability(
            Authentication authentication,
            @PathVariable Integer id,
            @RequestBody ProviderAvailability availability) {

        ProviderAvailability updatedAvailability = availabilityService.updateAvailability(
                authentication, id, availability);

        return ResponseEntity.ok(
                ApiResponse.ok(
                        "Availability record updated successfully.",
                        updatedAvailability));
    }

    // DELETE AVAILABILITY
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteAvailability(
            Authentication authentication,
            @PathVariable Integer id) {

        availabilityService.deleteAvailability(authentication, id);

        return ResponseEntity.ok(
                ApiResponse.okMessage(
                        "Availability record deleted successfully."));
    }

    // UPDATE PROVIDER WORKING HOURS
    @PutMapping("/hours/{id}")
    public ResponseEntity<ApiResponse<ProviderHours>> updateProviderHours(
            Authentication authentication,
            @PathVariable Integer id,
            @RequestBody ProviderHours hours) {

        ProviderHours updatedHours = availabilityService.updateProviderHours(
                authentication, id, hours);

        return ResponseEntity.ok(
                ApiResponse.ok(
                        "Provider working hours updated successfully.",
                        updatedHours));
    }

    // DELETE PROVIDER WORKING HOURS
    @DeleteMapping("/hours/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteProviderHours(
            Authentication authentication,
            @PathVariable Integer id) {

        availabilityService.deleteProviderHours(authentication, id);

        return ResponseEntity.ok(
                ApiResponse.okMessage(
                        "Working hours deleted successfully."));
    }

    // GET AVAILABLE TIME SLOTS
    @GetMapping("/slots/{providerId}")
    public ResponseEntity<ApiResponse<List<LocalDateTime>>> getAvailableSlots(
            @PathVariable Integer providerId,
            @RequestParam LocalDate date,
            @RequestParam(required = false) Integer serviceId,
            @RequestParam(required = false) Integer pricingOptionId) {

        List<LocalDateTime> slots;

        if (serviceId != null || pricingOptionId != null) {
            slots = availabilityService.getAvailableSlots(
                    providerId, serviceId, pricingOptionId, date);
        } else {
            slots = availabilityService.getAvailableSlots(providerId, date);
        }

        return ResponseEntity.ok(
                ApiResponse.ok(
                        "Available time slots retrieved successfully.",
                        slots));
    }

    // GET AVAILABLE DATES
    @GetMapping("/dates/{providerId}")
    public ResponseEntity<ApiResponse<List<LocalDate>>> getAvailableDates(
            @PathVariable Integer providerId,
            @RequestParam(required = false) Integer serviceId,
            @RequestParam(required = false) Integer pricingOptionId) {

        List<LocalDate> dates = availabilityService.getAvailableDates(
                providerId, serviceId, pricingOptionId);

        return ResponseEntity.ok(
                ApiResponse.ok(
                        "Available dates retrieved successfully.",
                        dates));
    }
}