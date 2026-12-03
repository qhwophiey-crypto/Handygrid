package com.handygrid.availability;
import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.availability.entity.ProviderAvailability;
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

    @GetMapping("/hours/{providerId}")
    public List<ProviderHours> getProviderHours(
            @PathVariable Integer providerId) {
        return availabilityService.getProviderHours(providerId);
    }

    @PostMapping("/hours")
    public ProviderHours saveProviderHours(
            @RequestBody ProviderHours hours) {
        return availabilityService.saveProviderHours(hours);
    }

    @GetMapping("/{providerId}")
    public List<ProviderAvailability> getProviderAvailability(
            @PathVariable Integer providerId) {
        return availabilityService.getProviderAvailability(providerId);
    }

    @PostMapping
    public ProviderAvailability saveAvailability(
            @RequestBody ProviderAvailability availability) {
        return availabilityService.saveAvailability(availability);
    }
    @PutMapping("/{id}")
public ProviderAvailability updateAvailability(
        @PathVariable Integer id,
        @RequestBody ProviderAvailability availability) {

    return availabilityService.updateAvailability(id, availability);
}
@DeleteMapping("/{id}")
public String deleteAvailability(@PathVariable Integer id) {

    availabilityService.deleteAvailability(id);

    return "Availability record deleted successfully.";
}
@PutMapping("/hours/{id}")
public ProviderHours updateProviderHours(
        @PathVariable Integer id,
        @RequestBody ProviderHours hours) {

    return availabilityService.updateProviderHours(id, hours);
}
@DeleteMapping("/hours/{id}")
public String deleteProviderHours(@PathVariable Integer id) {

    availabilityService.deleteProviderHours(id);

    return "Working hours deleted successfully.";
}
@GetMapping("/slots/{providerId}")
public List<LocalDateTime> getAvailableSlots(
        @PathVariable Integer providerId,
        @RequestParam LocalDate date,
        @RequestParam(required = false) Integer serviceId,
        @RequestParam(required = false) Integer pricingOptionId) {

    if (serviceId != null || pricingOptionId != null) {
        return availabilityService.getAvailableSlots(providerId, serviceId, pricingOptionId, date);
    }
    return availabilityService.getAvailableSlots(providerId, date);
}
@GetMapping("/dates/{providerId}")
public List<LocalDate> getAvailableDates(
        @PathVariable Integer providerId,
        @RequestParam(required = false) Integer serviceId,
        @RequestParam(required = false) Integer pricingOptionId) {

    return availabilityService.getAvailableDates(
            providerId, serviceId, pricingOptionId);
}
}