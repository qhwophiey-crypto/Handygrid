package com.handygrid.payment;

import static org.assertj.core.api.Assertions.assertThat;

import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.webhook.WebhookSignatureVerifier;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.ActiveProfiles;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Prove the payment module's beans can actually be wired together.
 *
 * <p>Unit tests construct their objects by hand, so they cannot catch a missing {@code @Bean}, an
 * ambiguous candidate or a profile that leaves a gateway unregistered. This test starts the real
 * application context (H2, fake gateway via the {@code test} profile) and asserts the pieces the
 * module depends on exist exactly once.
 */
@SpringBootTest
@ActiveProfiles("test")
class PaymentModuleContextTest {

    @Autowired
    private ApplicationContext context;

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private WebhookSignatureVerifier signatureVerifier;

    @Test
    void contextLoads() {
        assertThat(context).isNotNull();
    }

    @Test
    void paymentRepositoryIsWired() {
        assertThat(paymentRepository).isNotNull();
    }

    @Test
    void webhookVerifierIsWired() {
        assertThat(signatureVerifier).isNotNull();
    }

    @Test
    void exactlyOnePaymentGatewayIsRegistered() {
        var gateways = context.getBeanNamesForType(
                com.handygrid.payment.gateway.PaymentGateway.class);
        assertThat(gateways)
                .as("the test profile must expose exactly one PaymentGateway")
                .hasSize(1);
        // Spring lowercases the first letter of a default bean name.
        assertThat(gateways[0]).isEqualToIgnoringCase("FakePaymentGateway");
    }

    @Test
    void controllerAndServicesAreRegistered() {
        assertThat(context.getBeanNamesForType(PaymentController.class)).hasSize(1);
        assertThat(context.getBeanNamesForType(
                com.handygrid.payment.service.PaymentInitializationService.class)).hasSize(1);
        assertThat(context.getBeanNamesForType(
                com.handygrid.payment.service.PaymentVerificationService.class)).hasSize(1);
        assertThat(context.getBeanNamesForType(
                com.handygrid.payment.webhook.WebhookProcessingService.class)).hasSize(1);
    }
}
