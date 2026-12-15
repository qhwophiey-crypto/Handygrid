package com.handygrid.apiv1;

import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.BookingRequestRepository;
import com.handygrid.booking.BookingService;
import com.handygrid.booking.dto.CreateBookingRequest;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingRequest;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.booking.entity.BookingType;
import com.handygrid.location.CustomerAddressRepository;
import com.handygrid.location.LocationManagementService;
import com.handygrid.location.dto.CustomerAddressResponse;
import com.handygrid.messaging.ConversationRepository;
import com.handygrid.messaging.MessageRepository;
import com.handygrid.messaging.entity.Conversation;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Customer dashboard aggregator for dashboard-ts (src/services/api.ts):
 * one authenticated payload with profile, addresses, categories, bookings,
 * quotes (booking requests), message threads, payments and notifications.
 * Payments and notifications have no backend tables yet in this codebase
 * (Payment/Notification are stubs), so they return honest empty lists.
 */
@RestController
@RequestMapping("/api/v1/customer")
@Transactional(readOnly = true)
public class ApiV1CustomerDashboardController {

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH);

    private record CategoryRow(Integer id, String name, String slug) {
    }

    public record CreateBookingBody(String title, String category, String serviceId,
                                     String scheduledDate, String scheduledWindow,
                                     String addressLabel, String notes) {
    }

    private final UserRepository userRepository;
    private final LocationManagementService locationService;
    private final CustomerAddressRepository addressRepository;
    private final BookingRepository bookingRepository;
    private final BookingRequestRepository bookingRequestRepository;
    private final ServiceRepository serviceRepository;
    private final ProviderRepository providerRepository;
    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final BookingService bookingService;
    private final JdbcTemplate jdbcTemplate;

    public ApiV1CustomerDashboardController(
            UserRepository userRepository,
            LocationManagementService locationService,
            CustomerAddressRepository addressRepository,
            BookingRepository bookingRepository,
            BookingRequestRepository bookingRequestRepository,
            ServiceRepository serviceRepository,
            ProviderRepository providerRepository,
            ConversationRepository conversationRepository,
            MessageRepository messageRepository,
            BookingService bookingService,
            JdbcTemplate jdbcTemplate) {
        this.userRepository = userRepository;
        this.locationService = locationService;
        this.addressRepository = addressRepository;
        this.bookingRepository = bookingRepository;
        this.bookingRequestRepository = bookingRequestRepository;
        this.serviceRepository = serviceRepository;
        this.providerRepository = providerRepository;
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.bookingService = bookingService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard(Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);

        List<CustomerAddressResponse> addresses = locationService.listAddresses(user.getEmail());
        List<CategoryRow> categories = loadCategories();
        Map<Integer, String> categoryNames = new HashMap<>();
        categories.forEach(c -> categoryNames.put(c.id(), c.name()));

        List<Booking> bookings = bookingRepository.findByCustomerIdOrderByCreatedAtDesc(user.getId());
        Map<Integer, ServiceListing> services = new HashMap<>();
        Map<Integer, Optional<ProviderProfile>> profiles = new HashMap<>();
        Map<Integer, Optional<User>> users = new HashMap<>();

        List<Map<String, Object>> bookingItems = new ArrayList<>();
        List<Map<String, Object>> quotes = new ArrayList<>();
        for (Booking booking : bookings) {
            bookingItems.add(bookingItem(booking, services, profiles, users, categoryNames));
            bookingRequestRepository.findByBookingId(booking.getId()).ifPresent(request ->
                    quotes.add(quoteItem(booking, request, services, profiles, users, categoryNames)));
        }

        List<Conversation> conversations = conversationRepository.findAllForUser(user.getId());
        List<Map<String, Object>> threads = new ArrayList<>();
        List<Map<String, Object>> messages = new ArrayList<>();
        for (Conversation conversation : conversations) {
            Booking booking = conversation.getBookingId() == null
                    ? null : bookingRepository.findById(conversation.getBookingId()).orElse(null);
            var page = messageRepository.findByConversationIdAndDeletedAtIsNullOrderBySentAtAscIdAsc(
                    conversation.getId(), PageRequest.of(0, 100));
            long unread = messageRepository.countByConversationIdAndSenderIdNotAndDeletedAtIsNull(
                    conversation.getId(), user.getId());
            Map<String, Object> thread = new LinkedHashMap<>();
            thread.put("id", String.valueOf(conversation.getId()));
            ProviderProfile profile = booking == null ? null
                    : profiles.computeIfAbsent(booking.getProviderId(), providerRepository::findById).orElse(null);
            thread.put("providerName", profileName(profile, users));
            thread.put("providerCompany", profile != null && profile.getBusinessName() != null
                    ? profile.getBusinessName() : profileName(profile, users));
            thread.put("bookingRef", booking == null ? "" : booking.getBookingReference());
            thread.put("bookingTitle", booking == null ? "" : serviceTitle(booking, services));
            thread.put("unreadCount", unread);
            LocalDateTime lastActive = page.getContent().isEmpty()
                    ? conversation.getCreatedAt()
                    : page.getContent().get(page.getContent().size() - 1).getSentAt();
            thread.put("lastActive", lastActive == null ? "" : lastActive.toLocalTime().format(TIME_FMT));
            threads.add(thread);

            page.getContent().forEach(message -> {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", String.valueOf(message.getId()));
                item.put("threadId", String.valueOf(conversation.getId()));
                boolean own = message.getSenderId().equals(user.getId());
                item.put("sender", own ? "customer" : "provider");
                item.put("senderName", own ? fullName(user)
                        : users.computeIfAbsent(message.getSenderId(), userRepository::findById)
                                .map(ApiV1CustomerDashboardController::fullName).orElse("Provider"));
                item.put("content", message.getMessageText() == null ? "" : message.getMessageText());
                item.put("sentAt", message.getSentAt());
                item.put("timestamp", message.getSentAt() == null ? "" : message.getSentAt().toLocalTime().format(TIME_FMT));
                messages.add(item);
            });
        }
        messages.sort((a, b) -> String.valueOf(a.get("sentAt")).compareTo(String.valueOf(b.get("sentAt"))));
        messages.forEach(m -> m.remove("sentAt"));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("profile", profileItem(user, addresses));
        out.put("addresses", addresses.stream().map(ApiV1CustomerDashboardController::addressItem).toList());
        out.put("categories", categoryItems(categories));
        out.put("bookings", bookingItems);
        out.put("quotes", quotes);
        out.put("threads", threads);
        out.put("messages", messages);
        out.put("payments", List.of());
        out.put("notifications", List.of());
        return out;
    }

    @PostMapping("/bookings")
    @Transactional
    public Map<String, Object> createBooking(@RequestBody CreateBookingBody body, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        if (body == null || body.scheduledDate() == null) {
            throw ApiV1Exception.validationField("scheduledDate", "Choose a preferred date.");
        }
        ServiceListing service = resolveService(body);
        LocalDate date;
        try {
            date = LocalDate.parse(body.scheduledDate().trim());
        } catch (RuntimeException ex) {
            throw ApiV1Exception.validationField("scheduledDate", "Choose a valid date.");
        }
        LocalTime startTime = switch (body.scheduledWindow() == null ? "" : body.scheduledWindow().trim().toLowerCase(Locale.ROOT)) {
            case "afternoon" -> LocalTime.of(13, 0);
            case "evening" -> LocalTime.of(17, 0);
            default -> LocalTime.of(9, 0);
        };
        LocalDateTime start = date.atTime(startTime);
        if (!start.isAfter(LocalDateTime.now())) {
            start = start.plusDays(7);
        }
        String address = body.addressLabel() != null && !body.addressLabel().isBlank()
                ? body.addressLabel()
                : defaultAddressText(user);

        CreateBookingRequest request = new CreateBookingRequest();
        request.setServiceId(service.getId());
        request.setBookingType(BookingType.REQUEST);
        request.setScheduledStart(start);
        request.setServiceAddress(address);
        String notes = body.notes() == null ? "" : body.notes().trim();
        request.setCustomerNotes(notes);
        request.setRequestMessage(body.title() != null && !body.title().isBlank()
                ? body.title().trim() + (notes.isEmpty() ? "" : ": " + notes) : notes);

        var created = bookingService.createBooking(authentication, request);
        Booking booking = bookingRepository.findById(created.getId())
                .orElseThrow(() -> ApiV1Exception.notFound("Booking not found."));
        Map<Integer, String> categoryNames = new HashMap<>();
        loadCategories().forEach(c -> categoryNames.put(c.id(), c.name()));
        return bookingItem(booking, new HashMap<>(), new HashMap<>(), new HashMap<>(), categoryNames);
    }

    private ServiceListing resolveService(CreateBookingBody body) {
        if (body.serviceId() != null && !body.serviceId().isBlank()) {
            try {
                int id = Integer.parseInt(body.serviceId().trim());
                return serviceRepository.findByIdAndStatus(id, "PUBLISHED")
                        .orElseThrow(() -> ApiV1Exception.validationField("serviceId", "That service is not available."));
            } catch (NumberFormatException ex) {
                throw ApiV1Exception.validationField("serviceId", "That service is not available.");
            }
        }
        if (body.category() == null || body.category().isBlank()) {
            throw ApiV1Exception.validationField("category", "Choose a category.");
        }
        Integer categoryId = jdbcTemplate.query(
                "SELECT id FROM categories WHERE name = ? OR slug = ? ORDER BY display_order ASC LIMIT 1",
                (rs, rowNum) -> rs.getInt(1), body.category().trim(), body.category().trim())
                .stream().findFirst()
                .orElseThrow(() -> ApiV1Exception.validationField("category", "Choose a valid category."));
        return serviceRepository.findByStatus("PUBLISHED").stream()
                .filter(s -> categoryId.equals(s.getCategoryId()))
                .findFirst()
                .orElseThrow(() -> ApiV1Exception.validationField("category",
                        "No published service is available in that category yet."));
    }

    private String defaultAddressText(User user) {
        return addressRepository.findFirstByUserIdAndIsDefaultTrue(user.getId())
                .map(a -> a.getAddressLine1() + ", " + a.getCity())
                .orElseGet(() -> user.getLocality() != null && !user.getLocality().isBlank()
                        ? user.getLocality() : "Takoradi, Ghana");
    }

    private Map<String, Object> profileItem(User user, List<CustomerAddressResponse> addresses) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", user.getPublicId());
        out.put("name", fullName(user));
        out.put("email", user.getEmail());
        out.put("phone", user.getPhoneNumber() == null ? "" : user.getPhoneNumber());
        out.put("memberSince", user.getCreatedAt() == null ? "" : user.getCreatedAt().toLocalDate().toString());
        List<String> roles = user.getRoles() == null ? List.of()
                : user.getRoles().stream().map(r -> r.getCode()).sorted().toList();
        out.put("tier", roles.contains("PROVIDER") ? "Provider" : "Customer");
        out.put("defaultAddressId", addresses.stream().filter(CustomerAddressResponse::isDefault)
                .findFirst().map(a -> String.valueOf(a.id())).orElse(""));
        return out;
    }

    private static Map<String, Object> addressItem(CustomerAddressResponse a) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(a.id()));
        out.put("label", a.label() != null && !a.label().isBlank() ? a.label() : "Home");
        String street = a.addressLine1() == null ? "" : a.addressLine1();
        if (a.addressLine2() != null && !a.addressLine2().isBlank()) {
            street = street + ", " + a.addressLine2();
        }
        out.put("street", street);
        out.put("city", a.city() == null ? "" : a.city());
        out.put("state", a.region() == null ? "" : a.region());
        out.put("zip", a.postalCode() == null ? "" : a.postalCode());
        out.put("notes", a.area() == null ? "" : a.area());
        return out;
    }

    private List<Map<String, Object>> categoryItems(List<CategoryRow> categories) {
        Map<Integer, BigDecimal> minPrice = new HashMap<>();
        Map<Integer, ServiceListing> firstService = new HashMap<>();
        serviceRepository.findByStatus("PUBLISHED").forEach(s -> {
            if (s.getBasePrice() != null) {
                minPrice.merge(s.getCategoryId(), s.getBasePrice(), (a, b) -> a.compareTo(b) <= 0 ? a : b);
            }
            firstService.putIfAbsent(s.getCategoryId(), s);
        });
        return categories.stream().map(c -> {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("id", String.valueOf(c.id()));
            out.put("name", c.name());
            out.put("description", "");
            out.put("startingRate", minPrice.getOrDefault(c.id(), BigDecimal.ZERO));
            ServiceListing first = firstService.get(c.id());
            out.put("estimatedDuration", first != null && first.getEstimatedDurationMinutes() != null
                    ? first.getEstimatedDurationMinutes() + " min" : "");
            if (first != null) {
                out.put("serviceId", String.valueOf(first.getId()));
            }
            return out;
        }).toList();
    }

    private Map<String, Object> bookingItem(
            Booking booking,
            Map<Integer, ServiceListing> services,
            Map<Integer, Optional<ProviderProfile>> profiles,
            Map<Integer, Optional<User>> users,
            Map<Integer, String> categoryNames) {
        ServiceListing service = booking.getServiceId() == null ? null
                : services.computeIfAbsent(booking.getServiceId(), id -> serviceRepository.findById(id).orElse(null));
        ProviderProfile profile = profiles
                .computeIfAbsent(booking.getProviderId(), providerRepository::findById).orElse(null);
        String providerName = profileName(profile, users);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", booking.getBookingReference());
        out.put("title", service == null ? "Service" : service.getTitle());
        out.put("category", service == null ? "" : categoryNames.getOrDefault(service.getCategoryId(), ""));
        out.put("providerName", providerName);
        out.put("providerCompany", profile != null && profile.getBusinessName() != null
                && !profile.getBusinessName().isBlank() ? profile.getBusinessName() : providerName);
        out.put("providerRating", profile != null && profile.getAverageRating() != null
                ? profile.getAverageRating().doubleValue() : 0);
        out.put("scheduledDate", booking.getScheduledStart() == null ? ""
                : booking.getScheduledStart().toLocalDate().toString());
        out.put("scheduledWindow", windowText(booking));
        out.put("addressLabel", addressLabel(booking));
        out.put("status", dashboardStatus(booking.getStatus()));
        out.put("progressPercent", progressFor(booking.getStatus()));
        BigDecimal cost = booking.getFinalAmount() != null ? booking.getFinalAmount() : booking.getQuotedAmount();
        out.put("estimatedCost", cost == null ? 0 : cost);
        out.put("notes", booking.getCustomerNotes() == null ? "" : booking.getCustomerNotes());
        out.put("timeline", timeline(booking));
        return out;
    }

    private Map<String, Object> quoteItem(
            Booking booking, BookingRequest request,
            Map<Integer, ServiceListing> services,
            Map<Integer, Optional<ProviderProfile>> profiles,
            Map<Integer, Optional<User>> users,
            Map<Integer, String> categoryNames) {
        ServiceListing service = booking.getServiceId() == null ? null
                : services.computeIfAbsent(booking.getServiceId(), id -> serviceRepository.findById(id).orElse(null));
        ProviderProfile profile = profiles
                .computeIfAbsent(booking.getProviderId(), providerRepository::findById).orElse(null);
        String providerName = profileName(profile, users);
        BigDecimal amount = booking.getFinalAmount() != null ? booking.getFinalAmount() : booking.getQuotedAmount();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", "quote-" + booking.getId());
        out.put("bookingTitle", service == null ? "Service" : service.getTitle());
        out.put("category", service == null ? "" : categoryNames.getOrDefault(service.getCategoryId(), ""));
        out.put("providerName", providerName);
        out.put("providerCompany", profile != null && profile.getBusinessName() != null
                && !profile.getBusinessName().isBlank() ? profile.getBusinessName() : providerName);
        out.put("providerRating", profile != null && profile.getAverageRating() != null
                ? profile.getAverageRating().doubleValue() : 0);
        out.put("completedJobs", profile != null && profile.getCompletedJobs() != null ? profile.getCompletedJobs() : 0);
        out.put("laborAmount", amount == null ? 0 : amount);
        out.put("materialsAmount", 0);
        out.put("totalAmount", amount == null ? 0 : amount);
        out.put("validUntil", request.getExpiresAt() == null ? "" : request.getExpiresAt().toLocalDate().toString());
        out.put("earliestSlot", booking.getScheduledStart() == null ? ""
                : booking.getScheduledStart().toLocalDate().toString());
        out.put("scopeSummary", request.getProviderResponse() != null && !request.getProviderResponse().isBlank()
                ? request.getProviderResponse()
                : request.getCustomerMessage() == null ? "" : request.getCustomerMessage());
        out.put("status", quoteStatus(booking, request));
        return out;
    }

    private String serviceTitle(Booking booking, Map<Integer, ServiceListing> services) {
        ServiceListing service = booking.getServiceId() == null ? null
                : services.computeIfAbsent(booking.getServiceId(), id -> serviceRepository.findById(id).orElse(null));
        return service == null ? "Service" : service.getTitle();
    }

    private String profileName(ProviderProfile profile, Map<Integer, Optional<User>> users) {
        if (profile != null && profile.getDisplayName() != null && !profile.getDisplayName().isBlank()) {
            return profile.getDisplayName();
        }
        if (profile != null) {
            return users.computeIfAbsent(profile.getUserId(), userRepository::findById)
                    .map(ApiV1CustomerDashboardController::fullName).orElse("Provider");
        }
        return "Provider";
    }

    private String quoteStatus(Booking booking, BookingRequest request) {
        if (request.getRespondedAt() == null) return "Pending";
        return switch (booking.getStatus()) {
            case REJECTED, CANCELLED -> "Declined";
            case CONFIRMED, IN_PROGRESS, COMPLETED -> "Accepted";
            default -> "Pending";
        };
    }

    private static String dashboardStatus(BookingStatus status) {
        if (status == null) return "Requested";
        return switch (status) {
            case PENDING -> "Requested";
            case CONFIRMED -> "Scheduled";
            case IN_PROGRESS, DISPUTED -> "In Progress";
            case COMPLETED -> "Completed";
            case CANCELLED, REJECTED, EXPIRED -> "Cancelled";
        };
    }

    private static int progressFor(BookingStatus status) {
        if (status == null) return 0;
        return switch (status) {
            case PENDING -> 10;
            case CONFIRMED -> 25;
            case IN_PROGRESS, DISPUTED -> 60;
            case COMPLETED -> 100;
            case CANCELLED, REJECTED, EXPIRED -> 0;
        };
    }

    private List<Map<String, Object>> timeline(Booking booking) {
        List<Map<String, Object>> out = new ArrayList<>();
        addStep(out, "Booking Requested", booking.getCreatedAt(), true);
        addStep(out, "Booking Confirmed", booking.getAcceptedAt(), booking.getAcceptedAt() != null);
        addStep(out, "Work Started", booking.getStartedAt(), booking.getStartedAt() != null);
        addStep(out, "Work Completed", booking.getCompletedAt(), booking.getCompletedAt() != null);
        addStep(out, "Cancelled", booking.getCancelledAt(), booking.getCancelledAt() != null);
        return out;
    }

    private static void addStep(List<Map<String, Object>> out, String label, LocalDateTime at, boolean completed) {
        if (at == null && !completed) return;
        Map<String, Object> step = new LinkedHashMap<>();
        step.put("label", label);
        step.put("time", at == null ? "" : at.toLocalDate().toString());
        step.put("completed", completed);
        out.add(step);
    }

    private static String windowText(Booking booking) {
        if (booking.getScheduledStart() == null) return "";
        String start = booking.getScheduledStart().toLocalTime().format(TIME_FMT);
        if (booking.getScheduledEnd() == null) return start;
        return start + " to " + booking.getScheduledEnd().toLocalTime().format(TIME_FMT);
    }

    private static String addressLabel(Booking booking) {
        List<String> parts = new ArrayList<>();
        if (booking.getServiceArea() != null && !booking.getServiceArea().isBlank()) parts.add(booking.getServiceArea());
        if (booking.getServiceCity() != null && !booking.getServiceCity().isBlank()) parts.add(booking.getServiceCity());
        if (!parts.isEmpty()) return String.join(", ", parts);
        String snapshot = booking.getServiceAddressSnapshot();
        if (snapshot == null || snapshot.isBlank()) return "";
        return snapshot.length() > 60 ? snapshot.substring(0, 60) : snapshot;
    }

    private List<CategoryRow> loadCategories() {
        return jdbcTemplate.query(
                "SELECT id, name, slug FROM categories WHERE is_active = TRUE ORDER BY display_order ASC, id ASC",
                (rs, rowNum) -> new CategoryRow(rs.getInt(1), rs.getString(2), rs.getString(3)));
    }

    private static String fullName(User user) {
        String name = user.getFullName();
        return name == null || name.isBlank() ? user.getEmail() : name;
    }
}
