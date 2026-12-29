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
import com.handygrid.payment.entity.CommissionSetting;
import com.handygrid.payment.gateway.FakePaymentGateway;
import com.handygrid.payment.repository.CommissionRepository;
import com.handygrid.payment.repository.CommissionSettingRepository;
import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.repository.PaymentTransactionRepository;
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

/**
 * End-to-end contract tests for the /api/v1/payments adapter using the real
 * security chain, JWT auth, BookingPaymentAdapter, and FakePaymentGateway.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1PaymentsControllerIT {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private FakePaymentGateway fakeGateway;
    @Autowired private CommissionRepository commissionRepository;
    @Autowired private CommissionSettingRepository commissionSettingRepository;
    @Autowired private PaymentTransactionRepository paymentTransactionRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Autowired private BookingRequestRepository bookingRequestRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private ProviderAvailabilityRepository providerAvailabilityRepository;
    @Autowired private ProviderHoursRepository providerHoursRepository;
    @Autowired private ServicePricingRepository servicePricingRepository;
    @Autowired private ServiceRepository serviceRepository;
    @Autowired private ProviderRepository providerRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private UserRepository userRepository;

    private static final LocalDate TOMORROW = LocalDate.now().plusDays(1);

    private String customerToken;
    private String otherCustomerToken;
    private String providerToken;
    private Integer bookingId;

    @BeforeEach
    void setUp() throws Exception {
        cleanDatabase();
        fakeGateway.reset();

        customerToken = register("pay.customer@example.com", "+233540000101", "customer", "Pay Customer");
        otherCustomerToken = register("pay.other@example.com", "+233540000102", "customer", "Other Customer");
        providerToken = register("pay.provider@example.com", "+233540000103", "provider", "Pay Provider");
        var providerUser = userRepository.findByEmailIgnoreCase("pay.provider@example.com").orElseThrow();

        CommissionSetting commissionSetting = new CommissionSetting();
        commissionSetting.setCommissionName("Standard 10%");
        commissionSetting.setPercentageRate(new BigDecimal("10.00"));
        commissionSetting.setEffectiveFrom(LocalDateTime.now().minusDays(1));
        commissionSetting.setActive(true);
        commissionSetting.setCreatedBy(providerUser.getId());
        commissionSettingRepository.save(commissionSetting);

        ProviderProfile provider = new ProviderProfile();
        provider.setUserId(providerUser.getId());
        provider.setDisplayName("Paystack Test Services");
        provider.setVerificationStatus("APPROVED");
        provider.setProfileVisibility("PUBLIC");
        provider.setIsAvailable(Boolean.TRUE);
        provider = providerRepository.save(provider);

        ServiceListing service = new ServiceListing();
        service.setProviderId(provider.getId());
        service.setCategoryId(1);
        service.setTitle("Electrical Inspection");
        service.setSlug("electrical-inspection-" + UUID.randomUUID());
        service.setDescription("Standard home electrical safety check.");
        service.setServiceMode("CUSTOMER_LOCATION");
        service.setPricingType("FIXED");
        service.setBasePrice(new BigDecimal("180.00"));
        service.setCurrency("GHS");
        service.setEstimatedDurationMinutes(60);
        service.setInstantBookingEnabled(Boolean.TRUE);
        service.setStatus("PUBLISHED");
        service = serviceRepository.save(service);

        ServicePricing pricing = new ServicePricing();
        pricing.setServiceId(service.getId());
        pricing.setName("Standard 60 minutes");
        pricing.setPrice(new BigDecimal("180.00"));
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

        String bookingBody = "{"
                + "\"serviceId\":" + service.getId() + ","
                + "\"pricingOptionId\":" + pricing.getId() + ","
                + "\"bookingType\":\"INSTANT\","
                + "\"scheduledStart\":\"" + TOMORROW + "T10:00:00\","
                + "\"serviceAddress\":\"14 Liberation Road, Accra\","
                + "\"serviceArea\":\"Airport Residential\","
                + "\"serviceCity\":\"Accra\""
                + "}";
        MvcResult created = mockMvc.perform(post("/api/v1/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody))
                .andExpect(status().isCreated())
                .andReturn();
        bookingId = objectMapper.readTree(created.getResponse().getContentAsString()).path("id").asInt();
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
        fakeGateway.reset();
    }

    private void cleanDatabase() {
        commissionRepository.deleteAll();
        commissionSettingRepository.deleteAll();
        paymentTransactionRepository.deleteAll();
        paymentRepository.deleteAll();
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
        request.setLocality("Accra");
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
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }

    @Test
    void customerInitializesReusesAndVerifiesPaymentToSuccess() throws Exception {
        String body = "{\"bookingId\":" + bookingId + "}";

        MvcResult initResult = mockMvc.perform(post("/api/v1/payments/initialize")
                        .header("Authorization", "Bearer " + customerToken)
                        .header("Idempotency-Key", "idem-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amount").value("180.00"))
                .andExpect(jsonPath("$.currency").value("GHS"))
                .andExpect(jsonPath("$.authorizationUrl").isNotEmpty())
                .andReturn();

        JsonNode initJson = objectMapper.readTree(initResult.getResponse().getContentAsString());
        assertThat(initJson.has("success")).isFalse();
        int paymentId = initJson.path("paymentId").asInt();
        String reference = initJson.path("reference").asText();
        String authUrl = initJson.path("authorizationUrl").asText();

        // Retry returns same payment AND preserves authorizationUrl for checkout redirect.
        mockMvc.perform(post("/api/v1/payments/initialize")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentId").value(paymentId))
                .andExpect(jsonPath("$.reference").value(reference))
                .andExpect(jsonPath("$.authorizationUrl").value(authUrl));

        // Simulate Paystack confirming the charge, then verify via callback endpoint.
        fakeGateway.markSuccess(reference);

        mockMvc.perform(get("/api/v1/payments/verify/" + reference)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(paymentId))
                .andExpect(jsonPath("$.status").value("SUCCESS"))
                .andExpect(jsonPath("$.paidAt").isNotEmpty());

        // Booking lookup and /me reflect the verified payment.
        mockMvc.perform(get("/api/v1/payments/booking/" + bookingId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUCCESS"));

        mockMvc.perform(get("/api/v1/payments/me")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(paymentId))
                .andExpect(jsonPath("$[0].status").value("SUCCESS"));

        // Second initialization after SUCCESS is refused with 409 Conflict.
        mockMvc.perform(post("/api/v1/payments/initialize")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict());
    }

    @Test
    void enforcesOwnershipAndRoleAccess() throws Exception {
        String body = "{\"bookingId\":" + bookingId + "}";

        // Anonymous -> 401
        mockMvc.perform(post("/api/v1/payments/initialize")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnauthorized());

        // Provider -> 403
        mockMvc.perform(post("/api/v1/payments/initialize")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden());

        // Another customer -> 404 (does not leak booking existence)
        mockMvc.perform(post("/api/v1/payments/initialize")
                        .header("Authorization", "Bearer " + otherCustomerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isNotFound());

        // Initialize as owner, then verify another customer gets 404 on verify & get
        MvcResult initResult = mockMvc.perform(post("/api/v1/payments/initialize")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode initJson = objectMapper.readTree(initResult.getResponse().getContentAsString());

        mockMvc.perform(get("/api/v1/payments/verify/" + initJson.path("reference").asText())
                        .header("Authorization", "Bearer " + otherCustomerToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/payments/" + initJson.path("paymentId").asInt())
                        .header("Authorization", "Bearer " + otherCustomerToken))
                .andExpect(status().isNotFound());
    }
}
