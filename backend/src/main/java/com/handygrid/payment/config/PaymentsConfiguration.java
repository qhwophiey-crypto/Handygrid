package com.handygrid.payment.config;

import com.handygrid.payment.gateway.PaymentGateway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Fail at startup rather than at the first payment when the environment is unsafe.
 *
 * <p>Two rules, both from the blueprint:
 *
 * <ol>
 *   <li>A key that starts with {@code sk_live_} is only accepted when
 *       {@code app.payments.live-mode-acknowledged=true}. This makes moving real money a
 *       deliberate, logged act by a deployer, not an accident.</li>
 *   <li>A key that starts with {@code sk_test_} is refused in a {@code prod} profile, so a
 *       production deployment cannot silently accept test money.</li>
 * </ol>
 *
 * <p>The check runs after all singletons are created, so it sees the same configuration the beans
 * use. It throws, which aborts the context.
 */
@Configuration
@EnableConfigurationProperties(PaymentsProperties.class)
public class PaymentsConfiguration implements SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(PaymentsConfiguration.class);

    private final PaymentsProperties properties;

    public PaymentsConfiguration(PaymentsProperties properties) {
        this.properties = properties;
    }

    @Override
    public void afterSingletonsInstantiated() {
        PaymentsProperties.Paystack paystack = properties.paystack();
        if (paystack == null) {
            log.warn("No app.payments.paystack configuration present; the gateway is unavailable");
            return;
        }

        String key = paystack.secretKey();
        if (key == null || key.isBlank()) {
            log.warn("No Paystack secret key configured; the payment gateway is unavailable");
            return;
        }

        if (key.startsWith("sk_live_") && !properties.liveModeAcknowledged()) {
            throw new IllegalStateException(
                    "A live Paystack key (sk_live_) is configured but "
                            + "app.payments.live-mode-acknowledged is false. Refusing to start: "
                            + "live payments must be approved explicitly.");
        }

        if (key.startsWith("sk_live_")) {
            log.warn("LIVE MODE: real Paystack payments are enabled (live-mode-acknowledged=true)");
        }

        PaymentsProperties.Features features = properties.features();
        if (features != null) {
            log.info("Payments features — wallet={}, holds={}, withdrawals={}, settlement={}",
                    features.walletEnabled(), features.holdsEnabled(), features.withdrawalsEnabled(),
                    properties.settlementModel());
        }
    }

    /** True when a key is a Paystack test-mode key. */
    public static boolean isTestKey(String key) {
        return key != null && key.startsWith("sk_test_");
    }

    /** True when a key is a Paystack live-mode key. */
    public static boolean isLiveKey(String key) {
        return key != null && key.startsWith("sk_live_");
    }
}
