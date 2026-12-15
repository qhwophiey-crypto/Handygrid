package com.handygrid.communication;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.availability.repository.ProviderHoursRepository;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.BookingRequestRepository;
import com.handygrid.booking.BookingStatusHistoryRepository;
import com.handygrid.calling.CallEventRepository;
import com.handygrid.calling.CallParticipantRepository;
import com.handygrid.calling.CallSessionRepository;
import com.handygrid.messaging.ConversationParticipantRepository;
import com.handygrid.messaging.ConversationRepository;
import com.handygrid.messaging.MessageRepository;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Owner: Member 9
 * Purpose: End-to-end integration tests for the communication module: booking-linked
 * conversation get-or-create (idempotent, participant-checked), messaging with access
 * control, pagination, read receipts and unread counts, phone-number screening, the
 * concealment rule (no phone numbers in any response), and the audio call lifecycle
 * (start/accept/reject/end, concurrent-call prevention, the 60-second missed-call
 * sweep, history ordering).
 *
 * Runs against the in-memory H2 database in MySQL compatibility mode (profile "test"),
 * following the BookingIntegrationTest pattern. The STOMP signaling relay is not driven
 * by MockMvc; CallSignalingService rules are verified indirectly through the participant
 * checks shared with CallService and confirmed manually in the fix-findings pass.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CommunicationIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbcTemplate;

    @Autowired private ConversationRepository conversationRepository;
    @Autowired private ConversationParticipantRepository conversationParticipantRepository;
    @Autowired private MessageRepository messageRepository;
    @Autowired private CallSessionRepository callSessionRepository;
    @Autowired private CallParticipantRepository callParticipantRepository;
    @Autowired private CallEventRepository callEventRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private BookingRequestRepository bookingRequestRepository;
    @Autowired private BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Autowired private ProviderRepository providerRepository;
    @Autowired private ServiceRepository serviceRepository;
    @Autowired private ServicePricingRepository servicePricingRepository;
    @Autowired private ProviderHoursRepository providerHoursRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private UserSessionRepository userSessionRepository;

    private static final LocalDate TOMORROW = LocalDate.now().plusDays(1);
    private static final String CUSTOMER_PHONE = "+233540000001";
    private static final String PROVIDER_PHONE = "+233540000002";

    private ProviderProfile provider;
    private ServiceListing service;
    private ServicePricing pricing;

    private String customerToken;
    private String providerToken;
    private String outsiderToken;
    private Integer customerUserId;
    private Integer providerUserId;
    private int bookingId;
    private int conversationId;

    @BeforeEach
    void setUp() throws Exception {
        cleanDatabase();

        // Customer and provider have phone numbers: no response may ever contain them.
        customerToken = register("amara.mensah@example.com", CUSTOMER_PHONE, "customer", "Amara Mensah");
        providerToken = register("kofi.provider@example.com", PROVIDER_PHONE, "provider", "Kofi Owusu");
        outsiderToken = register("yaw.observer@example.com", "+233540000003", "customer", "Yaw Observer");
        customerUserId = userIdOf("amara.mensah@example.com");
        providerUserId = userIdOf("kofi.provider@example.com");

        seedProviderAndService();
        MvcResult bookingResult = createBooking(customerToken,
                bookingBody("INSTANT", pricing.getId(), "10:00"), 201);
        bookingId = bookingIdOf(objectMapper.readTree(bookingResult.getResponse().getContentAsString()));
        conversationId = conversationIdOf(getOrCreateConversation(customerToken));
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
    }

    private void cleanDatabase() {
        callEventRepository.deleteAll();
        callParticipantRepository.deleteAll();
        callSessionRepository.deleteAll();
        messageRepository.deleteAll();
        conversationParticipantRepository.deleteAll();
        conversationRepository.deleteAll();
        bookingStatusHistoryRepository.deleteAll();
        bookingRequestRepository.deleteAll();
        bookingRepository.deleteAll();
        providerHoursRepository.deleteAll();
        servicePricingRepository.deleteAll();
        serviceRepository.deleteAll();
        providerRepository.deleteAll();
        userSessionRepository.deleteAll();
        userRepository.deleteAll();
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
        // Communication flows run on top of a created booking, so fixture users
        // are email-verified; unverified-user restriction is covered by
        // EmailVerificationGuardIntegrationTest.
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            user.setEmailVerifiedAt(LocalDateTime.now());
            userRepository.save(user);
        });
        return json.path("data").path("accessToken").asText();
    }

    private Integer userIdOf(String email) {
        return userRepository.findByEmailIgnoreCase(email).orElseThrow().getId();
    }

    private void seedProviderAndService() {
        User providerUser = userRepository.findByEmailIgnoreCase("kofi.provider@example.com").orElseThrow();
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

    private int bookingIdOf(JsonNode response) {
        return response.path("data").path("id").asInt();
    }

    private JsonNode getOrCreateConversation(String token) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/bookings/" + bookingId + "/conversation")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().is2xxSuccessful())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private int conversationIdOf(JsonNode response) {
        return response.path("data").path("id").asInt();
    }

    private JsonNode sendMessage(String token, int conversationId, String text, int expectedStatus) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/conversations/" + conversationId + "/messages")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"messageText\":\"" + text + "\"}"))
                .andExpect(status().is(expectedStatus))
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode getMessageHistory(String token, int conversationId, int page, int size) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/conversations/" + conversationId
                        + "/messages?page=" + page + "&size=" + size)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private long unreadCount(String token, int conversationId) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/conversations/" + conversationId + "/unread-count")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("data").asLong();
    }

    private JsonNode getMyConversations(String token) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/conversations/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode startCall(String token, int conversationId, int expectedStatus) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/calls")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"conversationId\":" + conversationId + "}"))
                .andExpect(status().is(expectedStatus))
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode callAction(String token, String publicId, String action, String body, int expectedStatus)
            throws Exception {
        MvcResult result;
        if (body == null) {
            result = mockMvc.perform(post("/api/calls/" + publicId + "/" + action)
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().is(expectedStatus))
                    .andReturn();
        } else {
            result = mockMvc.perform(post("/api/calls/" + publicId + "/" + action)
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().is(expectedStatus))
                    .andReturn();
        }
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode getCall(String token, String publicId, int expectedStatus) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/calls/" + publicId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().is(expectedStatus))
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode getCallHistory(String token, int conversationId, int expectedStatus) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/conversations/" + conversationId + "/calls")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().is(expectedStatus))
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    /** The missed-call sweep keys off created_at, which has no setter — age the row directly. */
    private void ageCall(int callId, long seconds) {
        jdbcTemplate.update("UPDATE calls SET created_at = ? WHERE id = ?",
                LocalDateTime.now().minusSeconds(seconds), callId);
    }

    private List<String> namesOf(JsonNode participants) {
        List<String> names = new ArrayList<>();
        participants.forEach(p -> names.add(p.path("fullName").asText()));
        return names;
    }

    private List<Integer> userIdsOf(JsonNode participants) {
        List<Integer> ids = new ArrayList<>();
        participants.forEach(p -> ids.add(p.path("userId").asInt()));
        return ids;
    }

    // -------------------------------------------------------------------------
    // Conversation get-or-create
    // -------------------------------------------------------------------------

    @Test
    void bookingConversation_isCreatedWithBothParticipants() throws Exception {
        JsonNode response = getOrCreateConversation(customerToken);
        assertThat(response.path("success").asBoolean()).isTrue();
        JsonNode data = response.path("data");
        assertThat(data.path("id").asInt()).isPositive();
        assertThat(data.path("conversationType").asText()).isEqualTo("BOOKING");
        assertThat(data.path("bookingId").asInt()).isEqualTo(bookingId);
        assertThat(data.path("createdBy").asInt()).isEqualTo(customerUserId);
        assertThat(data.path("participants")).hasSize(2);
        assertThat(namesOf(data.path("participants")))
                .containsExactlyInAnyOrder("Amara Mensah", "Kofi Owusu");
        assertThat(userIdsOf(data.path("participants")))
                .containsExactlyInAnyOrder(customerUserId, providerUserId);
    }

    @Test
    void bookingConversation_isIdempotent() throws Exception {
        JsonNode first = getOrCreateConversation(customerToken);
        JsonNode second = getOrCreateConversation(customerToken);
        assertThat(conversationIdOf(first)).isEqualTo(conversationIdOf(second));
        assertThat(conversationIdOf(second)).isEqualTo(conversationId);
    }

    @Test
    void bookingConversation_providerResolvesSameConversation() throws Exception {
        assertThat(conversationIdOf(getOrCreateConversation(providerToken))).isEqualTo(conversationId);
    }

    @Test
    void bookingConversation_unknownBooking_isNotFound() throws Exception {
        mockMvc.perform(post("/api/bookings/999999/conversation")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void bookingConversation_nonParticipant_isForbidden() throws Exception {
        mockMvc.perform(post("/api/bookings/" + bookingId + "/conversation")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());
    }

    // -------------------------------------------------------------------------
    // Messages
    // -------------------------------------------------------------------------

    @Test
    void sendMessage_roundTripsTextWithSenderAndTimestamp() throws Exception {
        JsonNode response = sendMessage(customerToken, conversationId,
                "Hi, please confirm the gate code", 201);
        assertThat(response.path("success").asBoolean()).isTrue();
        JsonNode data = response.path("data");
        assertThat(data.path("id").asInt()).isPositive();
        assertThat(data.path("conversationId").asInt()).isEqualTo(conversationId);
        assertThat(data.path("senderId").asInt()).isEqualTo(customerUserId);
        assertThat(data.path("messageType").asText()).isEqualTo("TEXT");
        assertThat(data.path("messageText").asText()).isEqualTo("Hi, please confirm the gate code");
        assertThat(data.path("sentAt").isNull()).isFalse();
        assertThat(data.path("editedAt").isNull()).isTrue();
    }

    @Test
    void sendMessage_providerMessageAppearsInHistory() throws Exception {
        sendMessage(customerToken, conversationId, "First message", 201);
        sendMessage(providerToken, conversationId, "Second message from provider", 201);

        JsonNode history = getMessageHistory(customerToken, conversationId, 0, 20);
        assertThat(history.path("data").path("totalElements").asLong()).isEqualTo(2);
        assertThat(history.path("data").path("content").get(0).path("messageText").asText())
                .isEqualTo("First message");
        assertThat(history.path("data").path("content").get(1).path("messageText").asText())
                .isEqualTo("Second message from provider");
    }

    @Test
    void sendMessage_blankText_isRejected() throws Exception {
        sendMessage(customerToken, conversationId, "   ", 400);
    }

    @Test
    void sendMessage_overFiveThousandChars_isRejected() throws Exception {
        sendMessage(customerToken, conversationId, "x".repeat(5001), 400);
    }

    @Test
    void sendMessage_withInternationalPhoneNumber_isRejected() throws Exception {
        sendMessage(customerToken, conversationId, "Call me on +233540999111 to coordinate", 400);
    }

    @Test
    void sendMessage_withLocalPhoneNumber_isRejected() throws Exception {
        sendMessage(customerToken, conversationId, "My local number is 0244000111", 400);
    }

    @Test
    void messageHistory_isPaginatedOldestFirst() throws Exception {
        sendMessage(customerToken, conversationId, "m1", 201);
        sendMessage(providerToken, conversationId, "m2", 201);
        sendMessage(customerToken, conversationId, "m3", 201);
        sendMessage(providerToken, conversationId, "m4", 201);
        sendMessage(customerToken, conversationId, "m5", 201);

        JsonNode page0 = getMessageHistory(customerToken, conversationId, 0, 2);
        assertThat(page0.path("data").path("totalElements").asLong()).isEqualTo(5);
        assertThat(page0.path("data").path("totalPages").asInt()).isEqualTo(3);
        assertThat(page0.path("data").path("page").asInt()).isEqualTo(0);
        assertThat(page0.path("data").path("hasNext").asBoolean()).isTrue();
        assertThat(page0.path("data").path("content").get(0).path("messageText").asText()).isEqualTo("m1");

        JsonNode page2 = getMessageHistory(customerToken, conversationId, 2, 2);
        assertThat(page2.path("data").path("hasNext").asBoolean()).isFalse();
        assertThat(page2.path("data").path("content")).hasSize(1);
        assertThat(page2.path("data").path("content").get(0).path("messageText").asText()).isEqualTo("m5");
    }

    // -------------------------------------------------------------------------
    // Read receipts and unread counts
    // -------------------------------------------------------------------------

    @Test
    void markRead_resetsUnreadCountForReaderOnly() throws Exception {
        sendMessage(customerToken, conversationId, "Question from customer", 201);
        sendMessage(providerToken, conversationId, "Answer one", 201);
        sendMessage(providerToken, conversationId, "Answer two", 201);

        assertThat(unreadCount(customerToken, conversationId)).isEqualTo(2);
        assertThat(unreadCount(providerToken, conversationId)).isEqualTo(1);

        mockMvc.perform(post("/api/conversations/" + conversationId + "/read")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().is2xxSuccessful());

        assertThat(unreadCount(customerToken, conversationId)).isEqualTo(0);
        assertThat(unreadCount(providerToken, conversationId)).isEqualTo(1);
    }

    @Test
    void conversationsMe_showsOtherParticipantAndUnreadCounts() throws Exception {
        sendMessage(customerToken, conversationId, "Hello", 201);
        sendMessage(providerToken, conversationId, "Hi there", 201);
        sendMessage(providerToken, conversationId, "On my way", 201);

        JsonNode customerView = getMyConversations(customerToken);
        assertThat(customerView.path("data")).hasSize(1);
        JsonNode summary = customerView.path("data").get(0);
        assertThat(summary.path("id").asInt()).isEqualTo(conversationId);
        assertThat(summary.path("conversationType").asText()).isEqualTo("BOOKING");
        assertThat(summary.path("bookingId").asInt()).isEqualTo(bookingId);
        assertThat(summary.path("otherParticipantName").asText()).isEqualTo("Kofi Owusu");
        assertThat(summary.path("otherParticipantId").asInt()).isEqualTo(providerUserId);
        assertThat(summary.path("unreadCount").asLong()).isEqualTo(2);

        JsonNode providerView = getMyConversations(providerToken);
        assertThat(providerView.path("data").get(0).path("otherParticipantName").asText())
                .isEqualTo("Amara Mensah");
        assertThat(providerView.path("data").get(0).path("unreadCount").asLong()).isEqualTo(1);
    }

    @Test
    void conversationResponses_neverExposePhoneNumbers() throws Exception {
        sendMessage(customerToken, conversationId, "Booking confirmed, see you tomorrow", 201);
        JsonNode call = startCall(customerToken, conversationId, 201);

        MvcResult detail = mockMvc.perform(get("/api/conversations/" + conversationId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andReturn();
        MvcResult history = mockMvc.perform(get("/api/conversations/" + conversationId + "/messages?page=0&size=20")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andReturn();
        MvcResult callView = mockMvc.perform(get("/api/calls/" + call.path("data").path("publicId").asText())
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(detail.getResponse().getContentAsString()).doesNotContain(CUSTOMER_PHONE);
        assertThat(detail.getResponse().getContentAsString()).doesNotContain(PROVIDER_PHONE);
        assertThat(detail.getResponse().getContentAsString()).doesNotContain("phoneNumber");
        assertThat(history.getResponse().getContentAsString()).doesNotContain(CUSTOMER_PHONE);
        assertThat(history.getResponse().getContentAsString()).doesNotContain(PROVIDER_PHONE);
        assertThat(history.getResponse().getContentAsString()).doesNotContain("phoneNumber");
        assertThat(callView.getResponse().getContentAsString()).doesNotContain(CUSTOMER_PHONE);
        assertThat(callView.getResponse().getContentAsString()).doesNotContain(PROVIDER_PHONE);
        assertThat(callView.getResponse().getContentAsString()).doesNotContain("phoneNumber");
    }

    // -------------------------------------------------------------------------
    // Call lifecycle
    // -------------------------------------------------------------------------

    @Test
    void startCall_returnsRingingCallWithPublicId() throws Exception {
        JsonNode response = startCall(customerToken, conversationId, 201);
        assertThat(response.path("success").asBoolean()).isTrue();
        JsonNode data = response.path("data");
        assertThat(data.path("publicId").asText()).hasSize(36);
        assertThat(data.path("callType").asText()).isEqualTo("AUDIO");
        assertThat(data.path("status").asText()).isEqualTo("RINGING");
        assertThat(data.path("conversationId").asInt()).isEqualTo(conversationId);
        assertThat(data.path("bookingId").asInt()).isEqualTo(bookingId);
        assertThat(data.path("initiatedBy").asInt()).isEqualTo(customerUserId);
        assertThat(data.path("endedAt").isNull()).isTrue();
        assertThat(data.path("endReason").isNull()).isTrue();
    }

    @Test
    void startCall_whileCallIsRinging_isConflicted() throws Exception {
        startCall(customerToken, conversationId, 201);
        startCall(providerToken, conversationId, 409);
    }

    @Test
    void startCall_nonParticipant_isForbidden() throws Exception {
        startCall(outsiderToken, conversationId, 403);
    }

    @Test
    void startCall_unknownConversation_isNotFound() throws Exception {
        startCall(customerToken, 999999, 404);
    }

    @Test
    void acceptCall_byOtherParticipant_transitionsToAccepted() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        String publicId = call.path("data").path("publicId").asText();

        JsonNode accepted = callAction(providerToken, publicId, "accept", null, 200);
        assertThat(accepted.path("data").path("status").asText()).isEqualTo("ACCEPTED");

        // An ACCEPTED call still blocks a second call in the same conversation.
        startCall(customerToken, conversationId, 409);
    }

    @Test
    void acceptCall_nonParticipant_isForbidden() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        callAction(outsiderToken, call.path("data").path("publicId").asText(), "accept", null, 403);
    }

    @Test
    void rejectCall_marksCallRejected() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        String publicId = call.path("data").path("publicId").asText();

        JsonNode rejected = callAction(providerToken, publicId, "reject", null, 200);
        JsonNode data = rejected.path("data");
        assertThat(data.path("status").asText()).isEqualTo("REJECTED");
        assertThat(data.path("endReason").asText()).isEqualTo("REJECTED");
        assertThat(data.path("endedAt").isNull()).isFalse();

        // A rejected call no longer blocks the conversation.
        startCall(customerToken, conversationId, 201);
    }

    @Test
    void endCall_whileRinging_defaultsToCancelled() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        String publicId = call.path("data").path("publicId").asText();

        JsonNode ended = callAction(customerToken, publicId, "end", "{}", 200);
        JsonNode data = ended.path("data");
        assertThat(data.path("status").asText()).isEqualTo("ENDED");
        assertThat(data.path("endReason").asText()).isEqualTo("CANCELLED");
        assertThat(data.path("endedAt").isNull()).isFalse();
    }

    @Test
    void endCall_afterAccept_defaultsToHangup() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        String publicId = call.path("data").path("publicId").asText();
        callAction(providerToken, publicId, "accept", null, 200);

        JsonNode ended = callAction(customerToken, publicId, "end", "{}", 200);
        assertThat(ended.path("data").path("status").asText()).isEqualTo("ENDED");
        assertThat(ended.path("data").path("endReason").asText()).isEqualTo("HANGUP");
    }

    @Test
    void endCall_customReasonIsPreserved() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        String publicId = call.path("data").path("publicId").asText();
        callAction(providerToken, publicId, "accept", null, 200);

        JsonNode ended = callAction(providerToken, publicId, "end",
                "{\"reason\":\"switched to chat\"}", 200);
        assertThat(ended.path("data").path("endReason").asText()).isEqualTo("switched to chat");
    }

    @Test
    void endCall_nonParticipant_isForbidden() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        callAction(outsiderToken, call.path("data").path("publicId").asText(), "end", "{}", 403);
    }

    // -------------------------------------------------------------------------
    // Missed-call sweep (lazy, 60 seconds)
    // -------------------------------------------------------------------------

    @Test
    void ringingCallOlderThanSixtySeconds_isMissedOnRead() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        JsonNode data = call.path("data");
        ageCall(data.path("id").asInt(), 90);

        JsonNode viewed = getCall(customerToken, data.path("publicId").asText(), 200);
        assertThat(viewed.path("data").path("status").asText()).isEqualTo("MISSED");
        assertThat(viewed.path("data").path("endReason").asText()).isEqualTo("MISSED");
        assertThat(viewed.path("data").path("endedAt").isNull()).isFalse();
    }

    @Test
    void staleRingingCall_isSweptBeforeNewCallStarts() throws Exception {
        JsonNode stale = startCall(customerToken, conversationId, 201);
        ageCall(stale.path("data").path("id").asInt(), 90);

        // The sweep runs inside startCall: the stale RINGING call becomes MISSED
        // instead of blocking the conversation with a 409.
        JsonNode next = startCall(customerToken, conversationId, 201);
        assertThat(next.path("data").path("status").asText()).isEqualTo("RINGING");

        JsonNode history = getCallHistory(customerToken, conversationId, 200);
        assertThat(history.path("data")).hasSize(2);
        assertThat(history.path("data").get(0).path("publicId").asText())
                .isEqualTo(next.path("data").path("publicId").asText());
        assertThat(history.path("data").get(0).path("status").asText()).isEqualTo("RINGING");
        assertThat(history.path("data").get(1).path("status").asText()).isEqualTo("MISSED");
    }

    // -------------------------------------------------------------------------
    // Call history and access control
    // -------------------------------------------------------------------------

    @Test
    void callHistory_isNewestFirst() throws Exception {
        JsonNode first = startCall(customerToken, conversationId, 201);
        callAction(customerToken, first.path("data").path("publicId").asText(), "end", "{}", 200);
        JsonNode second = startCall(customerToken, conversationId, 201);
        callAction(customerToken, second.path("data").path("publicId").asText(), "end", "{}", 200);

        JsonNode history = getCallHistory(customerToken, conversationId, 200);
        assertThat(history.path("data")).hasSize(2);
        assertThat(history.path("data").get(0).path("publicId").asText())
                .isEqualTo(second.path("data").path("publicId").asText());
        assertThat(history.path("data").get(1).path("publicId").asText())
                .isEqualTo(first.path("data").path("publicId").asText());
    }

    @Test
    void callHistory_nonParticipant_isForbidden() throws Exception {
        getCallHistory(outsiderToken, conversationId, 403);
    }

    @Test
    void getCall_nonParticipant_isForbidden() throws Exception {
        JsonNode call = startCall(customerToken, conversationId, 201);
        getCall(outsiderToken, call.path("data").path("publicId").asText(), 403);
    }

    @Test
    void getCall_unknownPublicId_isNotFound() throws Exception {
        getCall(customerToken, "no-such-call-public-id", 404);
    }
}