package com.handygrid.payment.config;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Provide a {@link Clock} so time-dependent checks are testable.
 *
 * <p>The webhook signature tolerance is measured against a clock rather than
 * {@code System.currentTimeMillis()}. A test can substitute a fixed clock and assert the exact
 * boundary, instead of sleeping and hoping.
 */
@Configuration
public class ClockConfig {

    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }
}
