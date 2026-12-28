package com.handygrid.tracking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.availability.repository.ProviderAvailabilityRepository;
import com.handygrid.availability.repository.ProviderHoursRepository;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.BookingRequestRepository;
import com.handygrid.booking.BookingStatusHistoryRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.booking.entity.BookingType;
import com.handygrid.location.LocationSessionRepository;
import com.handygrid.location.LocationUpdateRepository;
import com.handygrid.location.entity.LocationSessionStatus;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServicePricingRepository;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.tracking.entity.ProgressEventType;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.time.LocalDateTime;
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

/** Integration tests for booking location tracking and work-progress endpoints. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TrackingAndProgressIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private BookingRequestRepository bookingRequestRepository;
    @Autowired private BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Autowired private LocationSessionRepository locationSessionRepository;
    @Autowired private LocationUpdateRepository locationUpdateRepository;
    @Autowired private BookingProgressEventRepository bookingProgressEventRepository;
    @Autowired private ProviderRepository providerRepository;
    @Autowired private ServiceRepository serviceRepository;
    @Autowired private ServicePricingRepository servicePricingRepository;
    @Autowired private ProviderHoursRepository providerHoursRepository;
    @Autowired private ProviderAvailabilityRepository providerAvailabilityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private UserSessionRepository userSessionRepository;

    private String providerToken;
    private String customerToken;
    private String otherCustomerToken;
    private User customer;
    private User providerUser;
    private ProviderProfile provider;
    private ServiceListing service;

    @BeforeEach
    void setUp() throws Exception {
        cleanDatabase();

        providerToken = register("tracking.provider@example.com", "+233540000001", "provider", "Kojo Provider");
        customerToken = register("tracking.customer@example.com", "+233540000002", "customer", "Ama Customer");
        otherCustomerToken = register("tracking.other@example.com", "+233540000003", "customer", "Yaw Other");
        providerUser = userRepository.findByEmailIgnoreCase("tracking.provider@example.com").orElseThrow();
        customer = userRepository.findByEmailIgnoreCase("tracking.customer@example.com").orElseThrow();

        provider = new ProviderProfile();
        provider.setUserId(providerUser.getId());
        provider.setDisplayName("Kojo Home Services");
        provider.setVerificationStatus("APPROVED");
        provider.setProfileVisibility("PUBLIC");
        provider.setIsAvailable(Boolean.TRUE);
        provider = providerRepository.save(provider);

        service = new ServiceListing();
        service.setProviderId(provider.getId());
        service.setCategoryId(1);
        service.setTitle("Tracking Test Service");
        service.setSlug("tracking-test-" + UUID.randomUUID());
        service.setDescription("Service used by tracking integration tests.");
        service.setBasePrice(new BigDecimal("100.00"));
        service.setInstantBookingEnabled(Boolean.TRUE);
        service.setStatus("PUBLISHED");
        service = serviceRepository.save(service);
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
    }

    @Test
    void trackingAndProgressEndpoints_requireAuthentication() throws Exception {
        mockMvc.perform(post("/api/location/bookings/999999/sessions"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/location/bookings/999999/sessions/active"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/bookings/999999/progress-events"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/bookings/999999/progress-events")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"WORK_STARTED\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void assignedProviderCanWriteLocationAndProgress_butOtherUsersCannot() throws Exception {
        Booking booking = createBooking(BookingStatus.CONFIRMED);
        int sessionId = startSession(booking.getId());

        mockMvc.perform(post("/api/location/sessions/" + sessionId + "/locations")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(locationBody()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.latitude").value(5.55))
                .andExpect(jsonPath("$.data.longitude").value(-0.20));

        assertThat(locationSessionRepository.findById(sessionId).orElseThrow().getLastUpdateAt()).isNotNull();

        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"WORK_STARTED\",\"note\":\"Work began\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.eventType").value(ProgressEventType.WORK_STARTED.name()));

        mockMvc.perform(post("/api/location/sessions/" + sessionId + "/locations")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(locationBody()))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"WORK_STARTED\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/location/sessions/" + sessionId)
                        .header("Authorization", bearer(otherCustomerToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/location/sessions/" + sessionId + "/locations/latest")
                        .header("Authorization", bearer(otherCustomerToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(otherCustomerToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/location/sessions/" + sessionId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(sessionId));
        mockMvc.perform(get("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content.length()").value(1));
    }

    @Test
    void locationTrackingRejectsUnknownInactiveAndNoLongerActiveResources() throws Exception {
        Booking pendingBooking = createBooking(BookingStatus.PENDING);
        mockMvc.perform(post("/api/location/bookings/" + pendingBooking.getId() + "/sessions")
                        .header("Authorization", bearer(providerToken)))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/location/sessions/999999/locations")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(locationBody()))
                .andExpect(status().isNotFound());

        Booking confirmedBooking = createBooking(BookingStatus.CONFIRMED);
        int stoppedSessionId = startSession(confirmedBooking.getId());
        mockMvc.perform(post("/api/location/sessions/" + stoppedSessionId + "/stop")
                        .header("Authorization", bearer(providerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value(LocationSessionStatus.STOPPED.name()));
        mockMvc.perform(post("/api/location/sessions/" + stoppedSessionId + "/locations")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(locationBody()))
                .andExpect(status().isConflict());

        Booking completedBooking = createBooking(BookingStatus.CONFIRMED);
        int activeSessionId = startSession(completedBooking.getId());
        completedBooking.setStatus(BookingStatus.COMPLETED);
        bookingRepository.saveAndFlush(completedBooking);

        mockMvc.perform(get("/api/location/bookings/" + completedBooking.getId() + "/sessions/active")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").doesNotExist());
        mockMvc.perform(post("/api/location/sessions/" + activeSessionId + "/locations")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(locationBody()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value("Tracking ended because the booking is no longer active"));
    }

    @Test
    void progressEventWritesFollowActorAndBookingStatusRules() throws Exception {
        Booking booking = createBooking(BookingStatus.CONFIRMED);

        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"CUSTOMER_CONFIRMED\"}"))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"PROVIDER_ARRIVED\"}"))
                .andExpect(status().isCreated());

        booking.setStatus(BookingStatus.COMPLETED);
        bookingRepository.saveAndFlush(booking);
        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"PROVIDER_ARRIVED\"}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"WORK_COMPLETED\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"CUSTOMER_CONFIRMED\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/progress-events")
                        .header("Authorization", bearer(providerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"WORK_COMPLETED\",\"latitude\":5.5}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("latitude and longitude must be provided together"));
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
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        // Verification is required before any customer token is accepted.
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            user.setEmailVerifiedAt(LocalDateTime.now());
            userRepository.save(user);
        });
        return body.path("data").path("accessToken").asText();
    }

    private Booking createBooking(BookingStatus status) {
        Booking booking = new Booking();
        String uuid = UUID.randomUUID().toString().replace("-", "");
        booking.setPublicId(uuid.substring(0, 16));
        booking.setBookingReference("TRK" + uuid.substring(0, 17));
        booking.setCustomerId(customer.getId());
        booking.setProviderId(provider.getId());
        booking.setServiceId(service.getId());
        booking.setBookingType(BookingType.INSTANT);
        booking.setStatus(status);
        booking.setScheduledStart(LocalDateTime.now().plusHours(1));
        booking.setQuotedAmount(new BigDecimal("100.00"));
        booking.setCurrency("GHS");
        return bookingRepository.saveAndFlush(booking);
    }

    private int startSession(Integer bookingId) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/location/bookings/" + bookingId + "/sessions")
                        .header("Authorization", bearer(providerToken)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data").path("id").asInt();
    }

    private String locationBody() {
        return "{\"latitude\":5.55,\"longitude\":-0.20,\"accuracyMeters\":4.5,\"speedMps\":1.2}";
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private void cleanDatabase() {
        bookingProgressEventRepository.deleteAll();
        locationUpdateRepository.deleteAll();
        locationSessionRepository.deleteAll();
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
}
