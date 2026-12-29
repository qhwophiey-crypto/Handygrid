package com.handygrid.apiv1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.availability.repository.ProviderAvailabilityRepository;
import com.handygrid.availability.repository.ProviderHoursRepository;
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
import java.math.BigDecimal;
import java.time.LocalDate;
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

/**
 * Contract tests for the /api/v1 bookings adapter: real security chain,
 * real JWTs, raw (unwrapped) responses. Business rules themselves are
 * covered by BookingIntegrationTest against the legacy surface; here we pin
 * the adapter's routes, roles and shapes.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1BookingsControllerIT {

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

    private static final LocalDate TOMORROW = LocalDate.now().plusDays(1);

    private ProviderProfile provider;
    private ServiceListing service;
    private ServicePricing pricing;
    private String customerToken;
    private String providerToken;
    private Integer bookingId;

    @BeforeEach
    void setUp() throws Exception {
        cleanDatabase();

        customerToken = register("adapter.customer@example.com", "+233540000011", "customer", "Adapter Customer");
        providerToken = register("adapter.provider@example.com", "+233540000012", "provider", "Adapter Provider");
        var providerUser = userRepository.findByEmailIgnoreCase("adapter.provider@example.com").orElseThrow();

        provider = new ProviderProfile();
        provider.setUserId(providerUser.getId());
        provider.setDisplayName("Adapter Home Services");
        provider.setVerificationStatus("APPROVED");
        provider.setProfileVisibility("PUBLIC");
        provider.setIsAvailable(Boolean.TRUE);
        provider = providerRepository.save(provider);

        service = new ServiceListing();
        service.setProviderId(provider.getId());
        service.setCategoryId(1);
        service.setTitle("Adapter Deep Cleaning");
        service.setSlug("adapter-deep-cleaning-" + UUID.randomUUID());
        service.setDescription("Full deep clean via the v1 adapter.");
        service.setServiceMode("CUSTOMER_LOCATION");
        service.setPricingType("FIXED");
        service.setBasePrice(new BigDecimal("120.00"));
        service.setCurrency("GHS");
        service.setEstimatedDurationMinutes(60);
        service.setInstantBookingEnabled(Boolean.TRUE);
        service.setStatus("PUBLISHED");
        service = serviceRepository.save(service);

        pricing = new ServicePricing();
        pricing.setServiceId(service.getId());
        pricing.setName("Standard 60 minutes");
        pricing.setPrice(new BigDecimal("120.00"));
        pricing.setCurrency("GHS");
        pricing.setEstimatedDurationMinutes(60);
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
    }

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
        // Verification is required before any customer token is accepted.
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            user.setEmailVerifiedAt(java.time.LocalDateTime.now());
            userRepository.save(user);
        });
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path("accessToken").asText();
    }

    private String bookingBody() {
        return "{"
                + "\"serviceId\":" + service.getId() + ","
                + "\"pricingOptionId\":" + pricing.getId() + ","
                + "\"bookingType\":\"INSTANT\","
                + "\"scheduledStart\":\"" + TOMORROW + "T10:00:00\","
                + "\"serviceAddress\":\"12 Beach Road, Takoradi\","
                + "\"serviceArea\":\"Windy Ridge\","
                + "\"serviceCity\":\"Takoradi\","
                + "\"customerNotes\":\"Gate code 4321\""
                + "}";
    }

    private JsonNode createBookingAsCustomer() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody()))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        bookingId = json.path("id").asInt();
        return json;
    }

    @Test
    void customerCreatesBookingWithRawUnwrappedResponse() throws Exception {
        JsonNode created = createBookingAsCustomer();

        // Raw adapter shape: NO legacy ApiResponse envelope keys.
        assertThat(created.has("success")).isFalse();
        assertThat(created.has("data")).isFalse();
        assertThat(created.path("status").asText()).isEqualTo("CONFIRMED"); // INSTANT auto-confirm
        assertThat(created.path("serviceId").asInt()).isEqualTo(service.getId());
        assertThat(created.path("quotedAmount").decimalValue()).isEqualByComparingTo("120.00");
    }

    @Test
    void providerSeesBookingInMineAndCanFetchDetail() throws Exception {
        createBookingAsCustomer();

        mockMvc.perform(get("/api/v1/bookings/me").header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(bookingId))
                .andExpect(jsonPath("$[0].status").value("CONFIRMED"));

        mockMvc.perform(get("/api/v1/bookings/" + bookingId)
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(bookingId));
    }

    @Test
    void providerAcceptsAndStartsBookingViaAdapter() throws Exception {
        // REQUEST bookings start PENDING so the provider lifecycle is exercised.
        String body = bookingBody().replace("\"bookingType\":\"INSTANT\"", "\"bookingType\":\"REQUEST\"")
                .replace("\"customerNotes\":\"Gate code 4321\"", "\"requestMessage\":\"Please bring supplies\"");
        MvcResult created = mockMvc.perform(post("/api/v1/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        bookingId = objectMapper.readTree(created.getResponse().getContentAsString()).path("id").asInt();

        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/accept")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/start")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mockMvc.perform(get("/api/v1/bookings/" + bookingId + "/history")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    void wrongRolesAreForbidden() throws Exception {
        // Provider token cannot create (CUSTOMER-only endpoint).
        mockMvc.perform(post("/api/v1/bookings")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody()))
                .andExpect(status().isForbidden());

        createBookingAsCustomer();

        // Customer token cannot accept (PROVIDER-only endpoint).
        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/accept")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousRequestsAreUnauthorized() throws Exception {
        mockMvc.perform(get("/api/v1/bookings/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/bookings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody()))
                .andExpect(status().isUnauthorized());
    }
}
