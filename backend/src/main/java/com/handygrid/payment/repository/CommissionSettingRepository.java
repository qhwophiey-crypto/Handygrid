package com.handygrid.payment.repository;

import com.handygrid.payment.entity.CommissionSetting;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Commission rule persistence, including the "which rate applies now" query.
 *
 * <p>The window query is the heart of it: a rule applies at an instant when it is active, starts at
 * or before that instant, and either has no end or ends after it. If two rows ever match, the
 * service must refuse rather than pick one arbitrarily, which is why this returns a list.
 */
public interface CommissionSettingRepository extends JpaRepository<CommissionSetting, Integer> {

    @Query("""
            SELECT c FROM CommissionSetting c
            WHERE c.active = true
              AND c.effectiveFrom <= :at
              AND (c.effectiveUntil IS NULL OR c.effectiveUntil > :at)
            ORDER BY c.effectiveFrom DESC
            """)
    List<CommissionSetting> findEffectiveAt(@Param("at") LocalDateTime at);

    List<CommissionSetting> findByActiveTrueOrderByEffectiveFromDesc();

    /**
     * Rules whose window overlaps the proposed one. Used to reject an overlapping create, because
     * two active rules at one instant would make the fee depend on row order.
     */
    @Query("""
            SELECT c FROM CommissionSetting c
            WHERE c.active = true
              AND c.id <> :excludeId
              AND c.effectiveFrom < :end
              AND (c.effectiveUntil IS NULL OR c.effectiveUntil > :start)
            """)
    List<CommissionSetting> findOverlapping(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end,
            @Param("excludeId") Integer excludeId);
}
