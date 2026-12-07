package com.handygrid.availability.repository;

import com.handygrid.availability.entity.AvailabilityStatus;
import com.handygrid.availability.entity.ProviderAvailability;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

public interface ProviderAvailabilityRepository extends JpaRepository<ProviderAvailability, Integer> {
    List<ProviderAvailability> findByProviderId(Integer providerId);

    List<ProviderAvailability> findByProviderIdAndServiceId(Integer providerId, Integer serviceId);

    /**
     * Availability windows of a provider that overlap the requested interval.
     * Availability records are provider-authored exceptions (extra availability,
     * UNAVAILABLE, BLOCKED); booking conflict checks must respect them.
     */
    @Query("""
        SELECT a FROM ProviderAvailability a
        WHERE a.providerId = :providerId
          AND a.availabilityStatus IN :statuses
          AND a.startsAt < :windowEnd
          AND a.endsAt > :windowStart
        """)
    List<ProviderAvailability> findOverlapping(
        @Param("providerId") Integer providerId,
        @Param("statuses") List<AvailabilityStatus> statuses,
        @Param("windowStart") LocalDateTime windowStart,
        @Param("windowEnd") LocalDateTime windowEnd);
}
