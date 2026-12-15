package com.handygrid.apiv1;

import com.handygrid.location.LocationManagementService;
import com.handygrid.location.dto.CustomerAddressRequest;
import com.handygrid.location.dto.CustomerAddressResponse;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Frontend-facing account API under /api/v1/users (profile, photo, addresses,
 * regions/cities, notification preferences, deactivate), delegating address
 * and geography work to the existing LocationManagementService.
 *
 * Demo limitations: notification preferences are kept in-memory per user (no
 * backend model exists yet), and profile photos are stored on local disk
 * under app.upload.dir and served back through this controller.
 */
@RestController
@RequestMapping("/api/v1/users")
@Transactional
public class ApiV1UsersController {

    private static final List<String> PREF_KEYS =
            List.of("emailBookingUpdates", "smsBookingUpdates", "emailMarketing", "smsMarketing");

    private final UserRepository userRepository;
    private final UserSessionRepository userSessionRepository;
    private final LocationManagementService locationService;
    private final PasswordEncoder passwordEncoder;
    private final String uploadDir;
    private final Map<Integer, Map<String, Boolean>> preferencesByUser = new ConcurrentHashMap<>();

    public ApiV1UsersController(
            UserRepository userRepository,
            UserSessionRepository userSessionRepository,
            LocationManagementService locationService,
            PasswordEncoder passwordEncoder,
            @Value("${app.upload.dir:uploads}") String uploadDir) {
        this.userRepository = userRepository;
        this.userSessionRepository = userSessionRepository;
        this.locationService = locationService;
        this.passwordEncoder = passwordEncoder;
        this.uploadDir = uploadDir;
    }

    public record PatchMeBody(String firstName, String lastName, String phone) {
    }

    public record AddressBody(
            String label,
            String recipientName,
            String phone,
            String addressLine1,
            String addressLine2,
            String area,
            String city,
            String region,
            String countryCode,
            String postalCode,
            Boolean isDefault) {
    }

    public record DeactivateBody(String password) {
    }

    // -------------------------------------------------------------------- me

    @GetMapping("/me")
    public Map<String, Object> me(Authentication authentication) {
        return ApiV1UserMapper.toFrontendUser(ApiV1UserMapper.requireUser(userRepository, authentication));
    }

    @PatchMapping("/me")
    public Map<String, Object> updateMe(@RequestBody PatchMeBody body, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        String firstName = body != null && body.firstName() != null ? body.firstName().trim() : user.getFirstName();
        String lastName = body != null && body.lastName() != null ? body.lastName().trim() : user.getLastName();
        List<ApiV1Exception.FieldError> errors = new ArrayList<>();
        if (firstName == null || firstName.isEmpty() || firstName.length() > 60) {
            errors.add(new ApiV1Exception.FieldError("firstName", "First name (1 to 60 characters)."));
        }
        if (lastName == null || lastName.isEmpty() || lastName.length() > 60) {
            errors.add(new ApiV1Exception.FieldError("lastName", "Last name (1 to 60 characters)."));
        }
        if (body != null && body.phone() != null && !body.phone().equals(user.getPhoneNumber())) {
            errors.add(new ApiV1Exception.FieldError("phone", "Phone changes need a code. Use the phone change flow."));
        }
        if (!errors.isEmpty()) {
            throw ApiV1Exception.validation(errors);
        }
        user.setFirstName(firstName);
        user.setLastName(lastName);
        userRepository.save(user);
        return ApiV1UserMapper.toFrontendUser(user);
    }

    @PostMapping(value = "/me/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> uploadPhoto(
            @RequestPart("file") MultipartFile file, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        if (file == null || file.isEmpty()) {
            throw ApiV1Exception.validationField("file", "Choose a photo to upload.");
        }
        String contentType = file.getContentType() == null ? "" : file.getContentType();
        if (!contentType.startsWith("image/")) {
            throw ApiV1Exception.validationField("file", "That file is not an image.");
        }
        if (file.getSize() > 5_000_000L) {
            throw ApiV1Exception.validationField("file", "Photos can be up to 5 MB.");
        }
        String ext = switch (contentType) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            case "image/gif" -> "gif";
            default -> "jpg";
        };
        try {
            Path dir = photoDir();
            Files.createDirectories(dir);
            String filename = user.getPublicId() + "-" + UUID.randomUUID().toString().substring(0, 8) + "." + ext;
            Files.copy(file.getInputStream(), dir.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
            String url = "/api/v1/users/me/photo/" + filename;
            user.setProfileImageUrl(url);
            userRepository.save(user);
            return Map.of("profileImageUrl", url);
        } catch (IOException ex) {
            throw new ApiV1Exception(HttpStatus.INTERNAL_SERVER_ERROR, "HTTP_500", "Photo upload failed. Please try again.");
        }
    }

    @GetMapping("/me/photo/{filename}")
    public ResponseEntity<Resource> photo(@PathVariable String filename, Authentication authentication) {
        ApiV1UserMapper.requireUser(userRepository, authentication);
        if (filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw ApiV1Exception.notFound("Photo not found.");
        }
        Path path = photoDir().resolve(filename).normalize();
        if (!path.startsWith(photoDir().toAbsolutePath().normalize()) || !Files.exists(path)) {
            throw ApiV1Exception.notFound("Photo not found.");
        }
        String contentType = "application/octet-stream";
        if (filename.endsWith(".png")) {
            contentType = MediaType.IMAGE_PNG_VALUE;
        } else if (filename.endsWith(".webp")) {
            contentType = "image/webp";
        } else if (filename.endsWith(".gif")) {
            contentType = MediaType.IMAGE_GIF_VALUE;
        } else if (filename.endsWith(".jpg") || filename.endsWith(".jpeg")) {
            contentType = MediaType.IMAGE_JPEG_VALUE;
        }
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(contentType)).body(new FileSystemResource(path));
    }

    // --------------------------------------------------------------- addresses

    @GetMapping("/me/addresses")
    public List<Map<String, Object>> addresses(Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        return locationService.listAddresses(user.getEmail()).stream()
                .map(ApiV1UsersController::addressMap)
                .toList();
    }

    @PostMapping("/me/addresses")
    public ResponseEntity<Map<String, Object>> createAddress(
            @RequestBody AddressBody body, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        CustomerAddressResponse created = locationService.createAddress(user.getEmail(), toRequest(body));
        return ResponseEntity.status(HttpStatus.CREATED).body(addressMap(created));
    }

    @PatchMapping("/me/addresses/{id}")
    public Map<String, Object> updateAddress(
            @PathVariable String id, @RequestBody AddressBody body, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        CustomerAddressResponse updated = locationService.updateAddress(user.getEmail(), parseId(id), toRequest(body));
        return addressMap(updated);
    }

    @DeleteMapping("/me/addresses/{id}")
    public ResponseEntity<Void> deleteAddress(@PathVariable String id, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        locationService.deleteAddress(user.getEmail(), parseId(id));
        return ResponseEntity.noContent().build();
    }

    // ------------------------------------------------------ notification prefs

    @GetMapping("/me/notification-preferences")
    public Map<String, Boolean> preferences(Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        return new LinkedHashMap<>(preferencesFor(user.getId()));
    }

    @PatchMapping("/me/notification-preferences")
    public Map<String, Boolean> updatePreferences(
            @RequestBody Map<String, Object> body, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        Map<String, Boolean> prefs = preferencesFor(user.getId());
        if (body != null) {
            for (String key : PREF_KEYS) {
                if (body.get(key) instanceof Boolean value) {
                    prefs.put(key, value);
                }
            }
        }
        return new LinkedHashMap<>(prefs);
    }

    // -------------------------------------------------------------- deactivate

    @PostMapping("/me/deactivate")
    public ResponseEntity<Void> deactivate(
            @RequestBody DeactivateBody body, Authentication authentication, HttpServletResponse httpResponse) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        if (body == null || !StringUtils.hasText(body.password())
                || !passwordEncoder.matches(body.password(), user.getPasswordHash())) {
            throw ApiV1Exception.validationField("password", "That password is not right.");
        }
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        user.setAccountStatus("DEACTIVATED");
        userRepository.save(user);
        userSessionRepository.revokeAllActiveSessionsForUser(user.getId(), now);
        ResponseCookie cookie = ResponseCookie.from("HG_REFRESH_TOKEN", "")
                .httpOnly(true)
                .path("/api/v1/auth")
                .sameSite("Lax")
                .maxAge(0)
                .build();
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.noContent().build();
    }

    // ----------------------------------------------------------------- helpers

    private Map<String, Boolean> preferencesFor(Integer userId) {
        return preferencesByUser.computeIfAbsent(userId, id -> {
            Map<String, Boolean> defaults = new LinkedHashMap<>();
            defaults.put("emailBookingUpdates", true);
            defaults.put("smsBookingUpdates", true);
            defaults.put("emailMarketing", false);
            defaults.put("smsMarketing", false);
            return defaults;
        });
    }

    private CustomerAddressRequest toRequest(AddressBody body) {
        List<ApiV1Exception.FieldError> errors = new ArrayList<>();
        if (body == null || !StringUtils.hasText(body.addressLine1())) {
            errors.add(new ApiV1Exception.FieldError("addressLine1", "The street and number."));
        }
        if (body == null || !StringUtils.hasText(body.city())) {
            errors.add(new ApiV1Exception.FieldError("city", "Pick your city or town."));
        }
        if (body == null || !StringUtils.hasText(body.region())) {
            errors.add(new ApiV1Exception.FieldError("region", "Pick your region."));
        }
        if (!errors.isEmpty()) {
            throw ApiV1Exception.validation(errors);
        }
        return new CustomerAddressRequest(
                body.label(),
                body.recipientName(),
                body.phone(),
                body.addressLine1(),
                body.addressLine2(),
                body.area(),
                body.city(),
                body.region(),
                null,
                null,
                normalizeCountryCode(body.countryCode()),
                body.postalCode(),
                null,
                null,
                body.isDefault());
    }

    private static String normalizeCountryCode(String countryCode) {
        if (!StringUtils.hasText(countryCode)) {
            return "GHA";
        }
        String trimmed = countryCode.trim().toUpperCase();
        return "GH".equals(trimmed) ? "GHA" : trimmed;
    }

    private Integer parseId(String id) {
        try {
            return Integer.parseInt(id);
        } catch (NumberFormatException ex) {
            throw ApiV1Exception.notFound("Not found.");
        }
    }

    private Path photoDir() {
        return Path.of(uploadDir, "profile-images").toAbsolutePath().normalize();
    }

    private static Map<String, Object> addressMap(CustomerAddressResponse r) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(r.id()));
        out.put("label", r.label());
        out.put("recipientName", r.recipientName());
        out.put("phone", r.phoneNumber());
        out.put("addressLine1", r.addressLine1());
        out.put("addressLine2", r.addressLine2());
        out.put("area", r.area());
        out.put("city", r.city());
        out.put("region", r.region());
        out.put("countryCode", r.countryCode());
        out.put("postalCode", r.postalCode());
        out.put("isDefault", r.isDefault());
        return out;
    }

}
