package com.handygrid.payment.config;

import com.handygrid.payment.gateway.FakePaymentGateway;
import com.handygrid.payment.gateway.FakePayoutGateway;
import com.handygrid.payment.gateway.PaymentGateway;
import com.handygrid.payment.gateway.PayoutGateway;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * Central adaptation: the upstream payment gateways leave the default profile
 * without a {@link PayoutGateway} bean (FakePayoutGateway is scoped to
 * test/local/fake-gateway, and PaystackPaymentGateway does not implement
 * PayoutGateway), so WithdrawalService fails to start outside those profiles.
 * In the default profile only, fall back to the in-memory fakes when no real
 * gateway bean is present. Never active under test/local/fake-gateway.
 */
@Configuration
@Profile("!test & !local & !fake-gateway")
public class PaymentGatewayFallbackConfig {

    @Bean
    @ConditionalOnMissingBean(PayoutGateway.class)
    public PayoutGateway payoutGatewayFallback() {
        return new FakePayoutGateway();
    }

    @Bean
    @ConditionalOnMissingBean(PaymentGateway.class)
    public PaymentGateway paymentGatewayFallback() {
        return new FakePaymentGateway();
    }
}
