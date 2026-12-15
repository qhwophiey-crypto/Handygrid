package com.handygrid.payment.commission;

import com.handygrid.payment.entity.Commission;
import com.handygrid.payment.entity.CommissionSetting;
import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.money.Money;
import com.handygrid.payment.repository.CommissionRepository;
import com.handygrid.payment.repository.CommissionSettingRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Currency;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Record the platform's commission on a successful payment.
 *
 * <p>Two failures this service is built to make impossible:
 *
 * <ul>
 *   <li><strong>Charging commission twice.</strong> A webhook and a verify can both fire for the
 *       same payment; the unique {@code (booking_id, payment_id)} constraint and the existence
 *       check together mean the second attempt finds the row and does nothing.</li>
 *   <li><strong>Inventing a rate.</strong> If no setting covers the payment time, this service
 *       refuses rather than defaulting to a number. A payment with no rate is a configuration
 *       problem for an operator, not something to guess at with a customer's money.</li>
 * </ul>
 */
@Service
public class CommissionService {

    private static final Logger log = LoggerFactory.getLogger(CommissionService.class);

    private final CommissionSettingRepository settingRepository;
    private final CommissionRepository commissionRepository;
    private final Clock clock;

    public CommissionService(
            CommissionSettingRepository settingRepository,
            CommissionRepository commissionRepository,
            Clock clock) {
        this.settingRepository = settingRepository;
        this.commissionRepository = commissionRepository;
        this.clock = clock;
    }

    /**
     * Records commission for a payment, if it has not been recorded already.
     *
     * @return the commission row, existing or newly created
     * @throws ResponseStatusException 409 when no commission rate is configured for now
     */
    @Transactional
    public Commission recordFor(Payment payment) {
        return commissionRepository.findByPaymentId(payment.getId())
                .orElseGet(() -> createFor(payment));
    }

    private Commission createFor(Payment payment) {
        CommissionSetting setting = requireActiveSetting();

        Money gross = new Money(payment.getAmount(),
                Currency.getInstance(payment.getCurrency()));
        CommissionCalculator.Calculation calc =
                CommissionCalculator.calculate(gross, setting.getPercentageRate());

        Commission commission = new Commission();
        commission.setBookingId(payment.getBookingId());
        commission.setPaymentId(payment.getId());
        commission.setCommissionSettingId(setting.getId());
        commission.setGrossAmount(calc.gross().amount());
        // The rate is copied, so a later settings change never rewrites this row.
        commission.setPercentageRate(calc.rate());
        commission.setCommissionAmount(calc.commission().amount());
        commission.setProviderNetAmount(calc.net().amount());
        commission.setCurrency(gross.currency().getCurrencyCode());
        commission.setStatus(Commission.Status.PENDING);

        log.info("Recorded commission for payment {}: gross={} rate={} commission={} net={}",
                payment.getId(), calc.gross(), calc.rate(), calc.commission(), calc.net());
        return commissionRepository.save(commission);
    }

    /**
     * The single active rule covering now, or a refusal.
     *
     * <p>If two rules overlap, the configuration is ambiguous and the payment must not proceed on a
     * guessed rate.
     */
    private CommissionSetting requireActiveSetting() {
        LocalDateTime now = LocalDateTime.now(clock.withZone(ZoneOffset.UTC));
        List<CommissionSetting> effective = settingRepository.findEffectiveAt(now);

        if (effective.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No commission rate is configured; an administrator must create one");
        }
        if (effective.size() > 1) {
            log.error("{} commission settings overlap at {}; refusing to guess a rate",
                    effective.size(), now);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Commission configuration is ambiguous; more than one rate applies");
        }
        return effective.get(0);
    }

    /** Creates a rule, refusing one whose window overlaps an existing active rule. */
    @Transactional
    public CommissionSetting createSetting(
            String name,
            java.math.BigDecimal percentageRate,
            LocalDateTime from,
            LocalDateTime until,
            Integer createdBy) {

        if (percentageRate.signum() < 0 || percentageRate.compareTo(java.math.BigDecimal.valueOf(100)) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "percentageRate must be between 0 and 100");
        }
        if (until != null && until.isBefore(from)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "effectiveUntil must be after effectiveFrom");
        }

        LocalDateTime effectiveEnd = until == null ? LocalDateTime.of(9999, 12, 31, 0, 0) : until;
        List<CommissionSetting> overlapping =
                settingRepository.findOverlapping(from, effectiveEnd, -1);
        if (!overlapping.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This window overlaps an existing active commission rule");
        }

        CommissionSetting setting = new CommissionSetting();
        setting.setCommissionName(name);
        setting.setPercentageRate(percentageRate);
        setting.setEffectiveFrom(from);
        setting.setEffectiveUntil(until);
        setting.setActive(true);
        setting.setCreatedBy(createdBy);
        return settingRepository.save(setting);
    }
}
