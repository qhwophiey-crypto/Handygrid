package com.handygrid.apiv1;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Local log-codes mode counts as delivery for both channels: SMS stays
 * available on developer machines even without Hubtel credentials.
 */
@SpringBootTest(properties = "app.otp.log-codes=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1AuthCapabilitiesLocalIT {

    @MockitoBean private BrevoEmailService brevoEmailService;
    @MockitoBean private SmsOtpSender smsOtpSender;

    @Autowired private MockMvc mockMvc;

    @Test
    void localLogCodesExposesBothEmailAndSms() throws Exception {
        when(brevoEmailService.isConfigured()).thenReturn(false);
        when(smsOtpSender.isConfigured()).thenReturn(false);

        mockMvc.perform(get("/api/v1/auth/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.otpLogCodes").value(true))
                .andExpect(jsonPath("$.emailAvailable").value(true))
                .andExpect(jsonPath("$.smsAvailable").value(true))
                .andExpect(jsonPath("$.smsConfigured").value(false))
                .andExpect(jsonPath("$.channels[0]").value("EMAIL"))
                .andExpect(jsonPath("$.channels[1]").value("SMS"));
    }
}
