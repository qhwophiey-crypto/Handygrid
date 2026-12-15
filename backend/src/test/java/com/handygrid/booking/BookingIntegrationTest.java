package com.handygrid.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.admin.AdminUserRepository;
import com.handygrid.admin.entity.AdminUser;
import com.handygrid.auth.dto.LoginRequest;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.availability.entity.AvailabilityStatus;
import com.handygrid.availability.entity.ProviderAvailability;
import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.availability.repository.ProviderAvailabilityRepository;
import com.handygrid.availability.repository.ProviderHoursRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.BookingRequestRepository;
import com.handygrid.booking.BookingStatusHistoryRepository;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServicePricingRepository;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.service.entity.ServicePricing;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Owner: Member 8
 * Purpose: End-to-end integration tests for the booking management module: INSTANT and
 * REQUEST creation, provider accept/reject, lifecycle transitions, cancellation,
 * customer completion confirmation, server-side pricing snapshots, provider conflict
 * prevention, working hours / availability enforcement, expiry, authorization
 * (cross-user protection), and booking history.
 *
 * Runs against the in-memory H2 database in MySQL compatibility mode (profile "test").
 * A separate gated test (MysqlSchemaMigrationIT) verifies Flyway migrations and
 * Hibernate schema validation against a real MySQL-compatible server.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BookingIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private BookingRequestRepository bookingRequestRepository;
    @Autowired private BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Autowired private ProviderRepository providerRepository;
    @Autowired private ServiceRepository serviceRepository;
    @Autowired private ServicePricingRepository servicePricingRepository;
    @Autowired private ProviderHoursRepository providerHoursRepository;
    @Autowired private ProviderAvailabilityRepository providerAvailabilityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private com.handygrid.user.RoleRepository roleRepository;
    @Autowired private org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    @Autowired private AdminUserRepository adminUserRepository;

    private static final LocalDate TOMORROW = LocalDate.now().plusDays(1);

    private ProviderProfile provider;
    private ServiceListing service;
    private ServicePricing pricing;
    private String customerToken;
    private String providerToken;
    private User customer;
    private User providerUser;

    @BeforeEach
    void setUp() throws Exception {
        cleanDatabase();

        // Customer with a phone number: booking responses must NEVER contain it.
        customerToken = register("amara.mensah@example.com", "+233540000001", "customer", "Amara Mensah");
        providerToken = register("kofi.provider@example.com", "+233540000002", "provider", "Kofi Owusu");
        customer = userRepository.findByEmailIgnoreCase("amara.mensah@example.com").orElseThrow();
        providerUser = userRepository.findByEmailIgnoreCase("kofi.provider@example.com").orElseThrow();

        provider = new ProviderProfile();
        provider.setUserId(providerUser.getId());
        provider.setDisplayName("Kofi Home Services");
        provider.setVerificationStatus("APPROVED");
        provider.setProfileVisibility("PUBLIC");
        provider.setIsAvailable(Boolean.TRUE);
        provider = providerRepository.save(provider);

        service = new ServiceListing();
        service.setProviderId(provider.getId());
        service.setCategoryId(1);
        service.setTitle("Deep Home Cleaning");
        service.setSlug("deep-home-cleaning-" + UUID.randomUUID());
        service.setDescription("Full deep clean of apartments and offices.");
        service.setServiceMode("CUSTOMER_LOCATION");
        service.setPricingType("FIXED");
        service.setBasePrice(new BigDecimal("150.00"));
        service.setCurrency("GHS");
        service.setEstimatedDurationMinutes(60);
        service.setInstantBookingEnabled(Boolean.TRUE);
        service.setStatus("PUBLISHED");
        service = serviceRepository.save(service);

        pricing = new ServicePricing();
        pricing.setServiceId(service.getId());
        pricing.setName("Standard 90 minutes");
        pricing.setPrice(new BigDecimal("99.50"));
        pricing.setCurrency("GHS");
        pricing.setEstimatedDurationMinutes(90);
        pricing.setIsActive(Boolean.TRUE);
        pricing = servicePricingRepository.save(pricing);

        for (int day = 1; day <= 7; day++) {
            ProviderHours hours = new ProviderHours();
            hours.setProviderId(provider.getId());
            hours.setDayOfWeek(day);
            hours.setStartTime(LocalTime.of(8, 0));
            hours.setEndTime(LocalTime.of(18, 0));
            hours.setIsClosed(Boolean.FALSE);
            providerHoursRepository.save(hours);
        }
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
    }

    private void cleanDatabase() {
        bookingStatusHistoryRepository.deleteAll();
        bookingRequestRepository.deleteAll();
        bookingRepository.deleteAll();
        providerAvailabilityRepository.deleteAll();
        providerHoursRepository.deleteAll();
        servicePricingRepository.deleteAll();
        serviceRepository.deleteAll();
        providerRepository.deleteAll();
        userSessionRepository.deleteAll();
        userRepository.deleteAll();
        adminUserRepository.deleteAll();
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private String register(String email, String phone, String role, String fullName) throws Exception {
        RegisterRequest request = new RegisterRequest();
        request.setFullName(fullName);
        request.setEmail(email);
        request.setPhone(phone);
        request.setRole(role);
        request.setLocality("Takoradi");
        request.setPassword("Password123!");
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        // These tests exercise booking logic for fully active accounts, so mark
        // the fixture user email-verified; unverified-user restriction is covered
        // by EmailVerificationGuardIntegrationTest.
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            user.setEmailVerifiedAt(LocalDateTime.now());
            userRepository.save(user);
        });
        return json.path("data").path("accessToken").asText();
    }

    private String bookingBody(String bookingType, Integer pricingOptionId, String startTime) {
        StringBuilder sb = new StringBuilder();
        sb.append("{");
        sb.append("\"serviceId\":").append(service.getId()).append(",");
        if (pricingOptionId != null) {
            sb.append("\"pricingOptionId\":").append(pricingOptionId).append(",");
        }
        sb.append("\"bookingType\":\"").append(bookingType).append("\",");
        sb.append("\"scheduledStart\":\"").append(TOMORROW).append("T").append(startTime).append(":00\",");
        sb.append("\"serviceAddress\":\"12 Beach Road, Takoradi\",");
        sb.append("\"serviceArea\":\"Windy Ridge\",");
        sb.append("\"serviceCity\":\"Takoradi\",");
        sb.append("\"customerNotes\":\"Gate code 4321\"");
        if ("REQUEST".equals(bookingType)) {
            sb.append(",\"requestMessage\":\"Please bring your own supplies\"");
        }
        sb.append("}");
        return sb.toString();
    }

    private MvcResult createBooking(String token, String body, int expectedStatus) throws Exception {
        return mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is(expectedStatus))
                .andReturn();
    }

    private JsonNode createInstantBooking(int expectedStatus) throws Exception {
        MvcResult result = createBooking(customerToken, bookingBody("INSTANT", pricing.getId(), "10:00"), expectedStatus);
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode createRequestBooking(int expectedStatus) throws Exception {
        MvcResult result = createBooking(customerToken, bookingBody("REQUEST", pricing.getId(), "10:00"), expectedStatus);
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private int bookingIdOf(JsonNode response) {
        return response.path("data").path("id").asInt();
    }

    // -------------------------------------------------------------------------
    // Creation
    // -------------------------------------------------------------------------

    @Test
    void instantBooking_isConfirmedWithServerSidePriceSnapshot() throws Exception {
        JsonNode response = createInstantBooking(201);

        assertThat(response.path("success").asBoolean()).isTrue();
        JsonNode data = response.path("data");
        assertThat(data.path("bookingType").asText()).isEqualTo("INSTANT");
        assertThat(data.path("status").asText()).isEqualTo("CONFIRMED");
        // Server-side price from the pricing option, never from the client.
        assertThat(new BigDecimal(data.path("quotedAmount").asText())).isEqualByComparingTo("99.50");
        assertThat(data.path("currency").asText()).isEqualTo("GHS");
        // scheduledEnd derived server-side from the pricing option duration (90 min).
        assertThat(data.path("scheduledStart").asText()).endsWith("T10:00:00");
        assertThat(data.path("scheduledEnd").asText()).endsWith("T11:30:00");
        // Details snapshot at creation time.
        assertThat(data.path("serviceAddressSnapshot").asText()).isEqualTo("12 Beach Road, Takoradi");
        assertThat(data.path("serviceArea").asText()).isEqualTo("Windy Ridge");
        assertThat(data.path("serviceCity").asText()).isEqualTo("Takoradi");
        assertThat(data.path("pricingOptionId").asInt()).isEqualTo(pricing.getId());
        // public_id fits bookings.public_id VARCHAR(16)
        assertThat(data.path("publicId").asText()).hasSize(16);
        // booking_reference fits bookings.booking_reference VARCHAR(20)
        assertThat(data.path("bookingReference").asText()).hasSizeLessThanOrEqualTo(20);
        assertThat(data.path("acceptedAt").isNull()).isFalse();
        assertThat(data.path("finalAmount").isNull()).isTrue();
    }

    @Test
    void bookingResponses_neverExposePhoneNumbers() throws Exception {
        MvcResult result = createBooking(customerToken, bookingBody("INSTANT", pricing.getId(), "10:00"), 201);
        String body = result.getResponse().getContentAsString();
        assertThat(body).doesNotContain("+233540000001");
        assertThat(body).doesNotContain("+233540000002");
        assertThat(body).doesNotContain("phoneNumber");
    }

    @Test
    void requestBooking_startsPendingWithExpiry() throws Exception {
        JsonNode response = createRequestBooking(201);
        JsonNode data = response.path("data");
        assertThat(data.path("bookingType").asText()).isEqualTo("REQUEST");
        assertThat(data.path("status").asText()).isEqualTo("PENDING");
        assertThat(data.path("request").path("customerMessage").asText())
                .isEqualTo("Please bring your own supplies");
        assertThat(data.path("request").path("expiresAt").isNull()).isFalse();
        assertThat(data.path("acceptedAt").isNull()).isTrue();

        var bookingRequest = bookingRequestRepository.findByBookingId(bookingIdOf(response)).orElseThrow();
        assertThat(bookingRequest.getExpiresAt()).isNotNull();
        assertThat(bookingRequest.getExpiresAt()).isAfter(LocalDateTime.now());
    }

    @Test
    void instantBooking_requiresPublishedService() throws Exception {
        service.setStatus("DRAFT");
        serviceRepository.save(service);
        createInstantBooking(409);
    }

    @Test
    void instantBooking_requiresInstantBookingEnabled() throws Exception {
        service.setInstantBookingEnabled(Boolean.FALSE);
        serviceRepository.save(service);
        createInstantBooking(409);
    }

    @Test
    void booking_requiresApprovedPublicProvider() throws Exception {
        provider.setVerificationStatus("PENDING");
        providerRepository.save(provider);
        createInstantBooking(409);
    }

    @Test
    void booking_onUnknownService_fails() throws Exception {
        String body = bookingBody("INSTANT", pricing.getId(), "10:00")
                .replace("\"serviceId\":" + service.getId(), "\"serviceId\":999999");
        createBooking(customerToken, body, 404);
    }

    @Test
    void booking_withForeignPricingOption_isRejected() throws Exception {
        // A pricing option belonging to another service must not be bookable.
        ServiceListing other = new ServiceListing();
        other.setProviderId(provider.getId());
        other.setCategoryId(1);
        other.setTitle("Other Service");
        other.setSlug("other-" + UUID.randomUUID());
        other.setDescription("Other");
        other.setStatus("PUBLISHED");
        other.setBasePrice(new BigDecimal("40.00"));
        other = serviceRepository.save(other);
        ServicePricing foreignOption = new ServicePricing();
        foreignOption.setServiceId(other.getId());
        foreignOption.setName("Foreign");
        foreignOption.setPrice(new BigDecimal("10.00"));
        foreignOption.setIsActive(Boolean.TRUE);
        foreignOption = servicePricingRepository.save(foreignOption);

        createBooking(customerToken, bookingBody("INSTANT", foreignOption.getId(), "10:00"), 400);
    }

    @Test
    void booking_withInactivePricingOption_isRejected() throws Exception {
        pricing.setIsActive(Boolean.FALSE);
        servicePricingRepository.save(pricing);
        createBooking(customerToken, bookingBody("INSTANT", pricing.getId(), "10:00"), 400);
    }

    // -------------------------------------------------------------------------
    // Conflicts, working hours, availability records
    // -------------------------------------------------------------------------

    @Test
    void overlappingInstantBookings_areRejected() throws Exception {
        createInstantBooking(201); // 10:00 - 11:30 (pricing duration 90)
        // Overlaps the existing window.
        String overlapping = bookingBody("INSTANT", pricing.getId(), "11:00");
        createBooking(customerToken, overlapping, 409);
    }

    @Test
    void adjacentSlots_afterAnExistingBooking_areAllowed() throws Exception {
        createInstantBooking(201); // 10:00 - 11:30
        // Starts exactly when the previous booking ends: no overlap.
        String adjacent = bookingBody("INSTANT", pricing.getId(), "11:30");
        createBooking(customerToken, adjacent, 201);
    }

    @Test
    void pendingRequest_blocksOverlappingInstantBooking() throws Exception {
        createRequestBooking(201); // PENDING 10:00 - 11:30 occupies the slot
        createInstantBooking(409);
    }

    @Test
    void cancelledBooking_releasesTheSlot() throws Exception {
        JsonNode created = createInstantBooking(201);
        int id = bookingIdOf(created);
        mockMvc.perform(post("/api/bookings/" + id + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Change of plans\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));
        // Same slot can be booked again after cancellation.
        createInstantBooking(201);
    }

    @Test
    void booking_outsideWorkingHours_isRejected() throws Exception {
        createBooking(customerToken, bookingBody("INSTANT", pricing.getId(), "06:30"), 409);
        createBooking(customerToken, bookingBody("INSTANT", pricing.getId(), "23:00"), 409);
    }

    @Test
    void booking_insideBlockedAvailabilityWindow_isRejected() throws Exception {
        ProviderAvailability blocked = new ProviderAvailability();
        blocked.setProviderId(provider.getId());
        blocked.setStartsAt(TOMORROW.atTime(12, 0));
        blocked.setEndsAt(TOMORROW.atTime(14, 0));
        blocked.setAvailabilityStatus(AvailabilityStatus.BLOCKED);
        providerAvailabilityRepository.save(blocked);

        createBooking(customerToken, bookingBody("INSTANT", pricing.getId(), "12:00"), 409);
        // Slot after the blocked window remains bookable.
        createBooking(customerToken, bookingBody("INSTANT", pricing.getId(), "14:00"), 201);
    }

    // -------------------------------------------------------------------------
    // Provider actions: accept / reject
    // -------------------------------------------------------------------------

    @Test
    void providerCanAcceptPendingRequest_whichThenConfirms() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);

        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.data.acceptedAt").isNotEmpty());

        var request = bookingRequestRepository.findByBookingId(id).orElseThrow();
        assertThat(request.getRespondedAt()).isNotNull();
    }

    @Test
    void acceptingTwice_isRejected() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);
        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isConflict());
    }

    @Test
    void providerReject_requiresReason_andRecordsIt() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);

        // Missing reason -> validation failure.
        mockMvc.perform(post("/api/bookings/" + id + "/reject")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/bookings/" + id + "/reject")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Slot already reserved for maintenance\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.request.providerResponse")
                        .value("Slot already reserved for maintenance"));
    }

    @Test
    void acceptAfterExpiry_isRejectedAndBookingExpires() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);
        var request = bookingRequestRepository.findByBookingId(id).orElseThrow();
        request.setExpiresAt(LocalDateTime.now().minusMinutes(5));
        bookingRequestRepository.save(request);

        // Provider listing lazily expires the stale request.
        mockMvc.perform(get("/api/bookings/me")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk());

        Booking booking = bookingRepository.findById(id).orElseThrow();
        assertThat(booking.getStatus()).isEqualTo(com.handygrid.booking.entity.BookingStatus.EXPIRED);

        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isConflict());
    }

    // -------------------------------------------------------------------------
    // Full lifecycle: start / complete / customer confirmation
    // -------------------------------------------------------------------------

    @Test
    void fullLifecycle_throughCustomerConfirmation() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);

        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONFIRMED"));

        mockMvc.perform(post("/api/bookings/" + id + "/start")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.data.startedAt").isNotEmpty());

        mockMvc.perform(post("/api/bookings/" + id + "/complete")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.completedAt").isNotEmpty());

        // Customer confirmation is a separate event; it freezes the final amount.
        mockMvc.perform(post("/api/bookings/" + id + "/confirm-completion")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.customerConfirmedAt").isNotEmpty())
                .andExpect(jsonPath("$.data.finalAmount").value(99.50));

        Booking booking = bookingRepository.findById(id).orElseThrow();
        assertThat(booking.getFinalAmount()).isEqualByComparingTo("99.50");

        // Second confirmation attempt is rejected.
        mockMvc.perform(post("/api/bookings/" + id + "/confirm-completion")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isConflict());
    }

    @Test
    void customerCannotConfirmCompletion_beforeProviderCompletes() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);
        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/bookings/" + id + "/confirm-completion")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isConflict());
    }

    @Test
    void invalidTransitions_areRejected() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);

        // PENDING cannot start, complete, or be confirmed.
        mockMvc.perform(post("/api/bookings/" + id + "/start")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/bookings/" + id + "/complete")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/bookings/" + id + "/confirm-completion")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isConflict());

        // CONFIRMED cannot be completed directly (must go through IN_PROGRESS).
        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/bookings/" + id + "/complete")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isConflict());
    }

    // -------------------------------------------------------------------------
    // Cancellation
    // -------------------------------------------------------------------------

    @Test
    void customerCanCancelPendingAndConfirmedBookings_withReason() throws Exception {
        JsonNode pending = createRequestBooking(201);
        int pendingId = bookingIdOf(pending);
        mockMvc.perform(post("/api/bookings/" + pendingId + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Found another provider\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"))
                .andExpect(jsonPath("$.data.cancellationReason").value("Found another provider"))
                .andExpect(jsonPath("$.data.cancelledAt").isNotEmpty());

        JsonNode confirmed = createInstantBooking(201);
        int confirmedId = bookingIdOf(confirmed);
        mockMvc.perform(post("/api/bookings/" + confirmedId + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"No longer needed\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));
    }

    @Test
    void cancellation_requiresReason() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);
        mockMvc.perform(post("/api/bookings/" + id + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void inProgressBooking_cannotBeCancelled() throws Exception {
        JsonNode created = createInstantBooking(201);
        int id = bookingIdOf(created);
        mockMvc.perform(post("/api/bookings/" + id + "/start")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/bookings/" + id + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Too late\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void cancelledBooking_cannotBeCancelledAgain() throws Exception {
        JsonNode created = createInstantBooking(201);
        int id = bookingIdOf(created);
        mockMvc.perform(post("/api/bookings/" + id + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"First cancellation\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/bookings/" + id + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Second attempt\"}"))
                .andExpect(status().isConflict());
    }

    // -------------------------------------------------------------------------
    // Authorization
    // -------------------------------------------------------------------------

    @Test
    void unauthenticatedAccess_isUnauthorized() throws Exception {
        JsonNode created = createInstantBooking(201);
        int id = bookingIdOf(created);
        mockMvc.perform(get("/api/bookings/" + id)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/bookings/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/bookings/" + id + "/start")).andExpect(status().isUnauthorized());
    }

    @Test
    void otherCustomer_cannotAccessOrMutateForeignBooking() throws Exception {
        JsonNode created = createInstantBooking(201);
        int id = bookingIdOf(created);

        String otherCustomerToken = register("yaa.other@example.com", "+233540000003", "customer", "Yaa Other");

        mockMvc.perform(get("/api/bookings/" + id)
                        .header("Authorization", "Bearer " + otherCustomerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/bookings/" + id + "/cancel")
                        .header("Authorization", "Bearer " + otherCustomerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Not mine\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/bookings/" + id + "/history")
                        .header("Authorization", "Bearer " + otherCustomerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void onlyTheBookingProvider_canPerformProviderActions() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);

        // A second provider (approved) must not act on Kofi's booking.
        String otherProviderToken = register("adwoa.provider@example.com", "+233540000004", "provider", "Adwoa Other");
        User otherProviderUser = userRepository.findByEmailIgnoreCase("adwoa.provider@example.com").orElseThrow();
        ProviderProfile otherProvider = new ProviderProfile();
        otherProvider.setUserId(otherProviderUser.getId());
        otherProvider.setDisplayName("Adwoa Services");
        otherProvider.setVerificationStatus("APPROVED");
        otherProvider.setProfileVisibility("PUBLIC");
        otherProvider.setIsAvailable(Boolean.TRUE);
        providerRepository.save(otherProvider);

        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + otherProviderToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/bookings/" + id + "/start")
                        .header("Authorization", "Bearer " + otherProviderToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void customersCannotCreateBookings_withoutCustomerRole() throws Exception {
        createBooking(providerToken, bookingBody("INSTANT", pricing.getId(), "10:00"), 403);
    }

    @Test
    void providerSeesProviderBookings_customerSeesCustomerBookings() throws Exception {
        JsonNode created = createInstantBooking(201);
        int id = bookingIdOf(created);

        mockMvc.perform(get("/api/bookings/me")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(id))
                .andExpect(jsonPath("$.data[0].customerName").value("Amara Mensah"))
                .andExpect(jsonPath("$.data[0].providerDisplayName").value("Kofi Home Services"))
                .andExpect(jsonPath("$.data[0].serviceTitle").value("Deep Home Cleaning"));

        mockMvc.perform(get("/api/bookings/me")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(id));
    }

    @Test
    void adminTokensAndUsersTableAdmin_cannotAccessCustomerBookings() throws Exception {
        JsonNode created = createInstantBooking(201);
        int id = bookingIdOf(created);

        // Legacy users-table ADMIN: customer token with ROLE_ADMIN stripped by
        // the filter, so the participant check no longer grants a read bypass
        // (detail or history) and mutations stay forbidden.
        String legacyAdminToken = seedAdminAndGetToken();
        mockMvc.perform(get("/api/bookings/" + id)
                        .header("Authorization", "Bearer " + legacyAdminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/bookings/" + id + "/history")
                        .header("Authorization", "Bearer " + legacyAdminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/bookings/" + id + "/start")
                        .header("Authorization", "Bearer " + legacyAdminToken))
                .andExpect(status().isForbidden());

        // Admin-store token: the JWT filter's separation gate blocks customer
        // booking endpoints outright (403 in ApiV1 shape) for reads and writes.
        String adminToken = seedAdminStoreToken();
        mockMvc.perform(get("/api/bookings/" + id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mockMvc.perform(post("/api/bookings/" + id + "/start")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // Control: the booking's own customer still reads it.
        mockMvc.perform(get("/api/bookings/" + id)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(id));
    }

    /**
     * Seeds an admin-store (admin_users) SUPER_ADMIN and logs in through
     * POST /api/v1/admin/auth/login. Tests clear the tables between cases, so
     * recreate the account directly here.
     */
    private String seedAdminStoreToken() {
        AdminUser admin = new AdminUser();
        admin.setPublicId(UUID.randomUUID().toString());
        admin.setEmail("admin@handygrid.gh");
        admin.setFirstName("HandyGrid");
        admin.setLastName("Admin");
        admin.setRole(AdminUser.ROLE_SUPER_ADMIN);
        admin.setStatus(AdminUser.STATUS_ACTIVE);
        admin.setEmailVerifiedAt(LocalDateTime.now());
        admin.setPasswordHash(passwordEncoder.encode("AdminPassword123!"));
        adminUserRepository.save(admin);
        try {
            MvcResult result = mockMvc.perform(post("/api/v1/admin/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(
                                    java.util.Map.of("email", "admin@handygrid.gh", "password", "AdminPassword123!"))))
                    .andExpect(status().isOk())
                    .andReturn();
            return objectMapper.readTree(result.getResponse().getContentAsString())
                    .path("accessToken").asText();
        } catch (Exception e) {
            throw new IllegalStateException("Admin-store login failed", e);
        }
    }

    /**
     * The startup DataInitializer seeds the default admin once, but tests clear the
     * users table between cases; recreate the legacy users-table admin directly here.
     */
    private String seedAdminAndGetToken() {
        com.handygrid.user.entity.Role adminRole = roleRepository.findByCodeIgnoreCase("ADMIN").orElseThrow();
        User admin = new User();
        admin.setPublicId(UUID.randomUUID().toString());
        admin.setEmail("admin@handygrid.gh");
        admin.setFirstName("HandyGrid");
        admin.setLastName("Admin");
        admin.setAccountStatus("ACTIVE");
        admin.setEmailVerifiedAt(LocalDateTime.now());
        admin.setPasswordHash(passwordEncoder.encode("AdminPassword123!"));
        admin.setRoles(new java.util.HashSet<>(java.util.Set.of(adminRole)));
        userRepository.save(admin);

        com.handygrid.auth.dto.LoginRequest login = new com.handygrid.auth.dto.LoginRequest();
        login.setEmail("admin@handygrid.gh");
        login.setPassword("AdminPassword123!");
        try {
            MvcResult result = mockMvc.perform(post("/api/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(login)))
                    .andExpect(status().isOk())
                    .andReturn();
            return objectMapper.readTree(result.getResponse().getContentAsString())
                    .path("data").path("accessToken").asText();
        } catch (Exception e) {
            throw new IllegalStateException("Admin login failed", e);
        }
    }

    // -------------------------------------------------------------------------
    // Pricing snapshot isolation
    // -------------------------------------------------------------------------

    @Test
    void laterPriceChanges_doNotAlterExistingBookings() throws Exception {
        JsonNode created = createInstantBooking(201);
        int id = bookingIdOf(created);

        pricing.setPrice(new BigDecimal("500.00"));
        servicePricingRepository.save(pricing);
        service.setBasePrice(new BigDecimal("999.00"));
        serviceRepository.save(service);

        mockMvc.perform(get("/api/bookings/" + id)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.quotedAmount").value(99.50));
    }

    // -------------------------------------------------------------------------
    // History
    // -------------------------------------------------------------------------

    @Test
    void bookingHistory_recordsEveryTransitionInOrder() throws Exception {
        JsonNode created = createRequestBooking(201);
        int id = bookingIdOf(created);

        mockMvc.perform(post("/api/bookings/" + id + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/bookings/" + id + "/start")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/bookings/" + id + "/complete")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/bookings/" + id + "/confirm-completion")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk());

        MvcResult result = mockMvc.perform(get("/api/bookings/" + id + "/history")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode history = objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data");

        assertThat(history.isArray()).isTrue();
        assertThat(history.size()).isEqualTo(5); // created, accepted, started, completed, customer confirmed
        assertThat(history.get(0).path("newStatus").asText()).isEqualTo("PENDING");
        assertThat(history.get(0).path("oldStatus").isNull()).isTrue();
        assertThat(history.get(1).path("oldStatus").asText()).isEqualTo("PENDING");
        assertThat(history.get(1).path("newStatus").asText()).isEqualTo("CONFIRMED");
        assertThat(history.get(2).path("newStatus").asText()).isEqualTo("IN_PROGRESS");
        assertThat(history.get(3).path("newStatus").asText()).isEqualTo("COMPLETED");
        assertThat(history.get(4).path("newStatus").asText()).isEqualTo("COMPLETED");
        assertThat(history.get(4).path("reason").asText()).isEqualTo("Customer confirmed completion");
        // Actors recorded
        assertThat(history.get(1).path("changedBy").asInt()).isEqualTo(providerUser.getId());
        assertThat(history.get(4).path("changedBy").asInt()).isEqualTo(customer.getId());
        // Actor names resolved
        assertThat(history.get(1).path("changedByName").asText()).isNotBlank();
    }
}
