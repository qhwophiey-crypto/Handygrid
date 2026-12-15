package com.handygrid.payment.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Payments configuration, bound from {@code app.payments.*}.
 *
 * <p>Every flag defaults to the safe value: the wallet, holds and withdrawals are OFF, live mode
 * is unacknowledged, and the settlement model defaults to collect-then-pay-out. A deployment must
 * opt in explicitly to anything that moves real money.
 */
@ConfigurationProperties(prefix = "app.payments")
public record PaymentsProperties(
        SettlementModel settlementModel,
        boolean liveModeAcknowledged,
        Duration autoReleaseWindow,
        Features features,
        Paystack paystack,
        Gateway gateway) {

    public enum SettlementModel {
        /** Funds land in the platform balance, tracked in an internal ledger, paid out later. */
        COLLECT,
        /** Funds are split at charge time to a provider subaccount. */
        SPLIT
    }

    /**
     * Feature flags. All false by default — the blueprint forbids launching an internal wallet or
     * escrow-like balance until the legal and settlement model is validated.
     */
    public record Features(boolean walletEnabled, boolean holdsEnabled, boolean withdrawalsEnabled) {
    }

    /** Paystack credentials and endpoints. Secrets come from the environment only. */
    public record Paystack(
            String baseUrl,
            String secretKey,
            String webhookSecret,
            String legacyWebhookSecret,
            String callbackUrl) {
    }

    /** HTTP behaviour for gateway calls. */
    public record Gateway(Duration connectTimeout, Duration readTimeout) {
    }
}
