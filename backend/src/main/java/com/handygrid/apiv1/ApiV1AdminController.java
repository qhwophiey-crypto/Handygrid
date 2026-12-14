package com.handygrid.apiv1;

import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only admin surface under /api/v1/admin (guarded to ADMIN and
 * SUPER_ADMIN in SecurityConfig). Metrics keys match
 * frontend/src/pages/admin/AdminDashboardPage.jsx via
 * frontend/src/services/adminService.js fetchDashboardStats.
 * Commission and payouts are reported as zero until the payments module
 * (separate branch) lands its tables in this codebase.
 */
@RestController
@RequestMapping("/api/v1/admin")
@Transactional(readOnly = true)
public class ApiV1AdminController {

    private final UserRepository userRepository;
    private final ProviderRepository providerRepository;
    private final BookingRepository bookingRepository;

    public ApiV1AdminController(
            UserRepository userRepository,
            ProviderRepository providerRepository,
            BookingRepository bookingRepository) {
        this.userRepository = userRepository;
        this.providerRepository = providerRepository;
        this.bookingRepository = bookingRepository;
    }

    @GetMapping("/metrics")
    public Map<String, Object> metrics() {
        List<User> users = userRepository.findAll();
        List<ProviderProfile> profiles = providerRepository.findAll();
        List<Booking> bookings = bookingRepository.findAll();

        long customers = users.stream().filter(u -> hasRole(u, "CUSTOMER")).count();
        long providers = users.stream().filter(u -> hasRole(u, "PROVIDER")).count();
        long verified = profiles.stream().filter(p -> "APPROVED".equalsIgnoreCase(p.getVerificationStatus())).count();
        long pending = profiles.stream()
                .filter(p -> "PENDING".equalsIgnoreCase(p.getVerificationStatus())
                        || "NOT_SUBMITTED".equalsIgnoreCase(p.getVerificationStatus()))
                .count();
        long rejected = profiles.stream().filter(p -> "REJECTED".equalsIgnoreCase(p.getVerificationStatus())).count();

        long pendingBookings = bookings.stream().filter(b -> b.getStatus() == BookingStatus.PENDING).count();
        long activeBookings = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.IN_PROGRESS)
                .count();
        long completedBookings = bookings.stream().filter(b -> b.getStatus() == BookingStatus.COMPLETED).count();
        long cancelledBookings = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.CANCELLED || b.getStatus() == BookingStatus.REJECTED
                        || b.getStatus() == BookingStatus.EXPIRED)
                .count();
        long openDisputes = bookings.stream().filter(b -> b.getStatus() == BookingStatus.DISPUTED).count();
        BigDecimal revenue = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.COMPLETED)
                .map(b -> b.getFinalAmount() != null ? b.getFinalAmount() : b.getQuotedAmount())
                .filter(v -> v != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalCustomers", customers);
        out.put("totalProviders", providers);
        out.put("verifiedProviders", verified);
        out.put("pendingProviders", pending);
        out.put("rejectedProviders", rejected);
        out.put("totalBookings", bookings.size());
        out.put("pendingBookings", pendingBookings);
        out.put("activeBookings", activeBookings);
        out.put("completedBookings", completedBookings);
        out.put("cancelledBookings", cancelledBookings);
        out.put("totalRevenue", revenue);
        out.put("totalCommission", BigDecimal.ZERO);
        out.put("pendingPayouts", BigDecimal.ZERO);
        out.put("openDisputes", openDisputes);
        return out;
    }

    @GetMapping("/users")
    public Map<String, Object> users() {
        List<Map<String, Object>> items = userRepository.findAll().stream()
                .map(ApiV1UserMapper::toFrontendUser)
                .toList();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        out.put("total", items.size());
        return out;
    }

    @GetMapping("/verifications")
    public Map<String, Object> verifications() {
        List<Map<String, Object>> items = providerRepository.findAll().stream()
                .filter(p -> "PENDING".equalsIgnoreCase(p.getVerificationStatus())
                        || "NOT_SUBMITTED".equalsIgnoreCase(p.getVerificationStatus()))
                .map(ApiV1AdminController::verificationItem)
                .toList();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        out.put("total", items.size());
        return out;
    }

    private static Map<String, Object> verificationItem(ProviderProfile profile) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(profile.getId()));
        out.put("userId", profile.getUserId());
        out.put("displayName", profile.getDisplayName());
        out.put("businessName", profile.getBusinessName());
        out.put("headline", profile.getHeadline());
        out.put("providerType", profile.getProviderType());
        out.put("yearsExperience", profile.getYearsExperience());
        out.put("verificationStatus", profile.getVerificationStatus());
        out.put("profileVisibility", profile.getProfileVisibility());
        out.put("createdAt", profile.getCreatedAt() == null ? null : profile.getCreatedAt().toString());
        return out;
    }

    private static boolean hasRole(User user, String code) {
        return user.getRoles() != null && user.getRoles().stream()
                .anyMatch(r -> code.equalsIgnoreCase(r.getCode()));
    }
}
