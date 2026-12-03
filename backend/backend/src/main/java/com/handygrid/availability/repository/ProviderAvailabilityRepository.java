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

   boolean existsByProviderIdAndAvailabilityStatusAndStartsAtLessThanAndEndsAtGreaterThan(
        Integer providerId,
        com.handygrid.availability.entity.AvailabilityStatus status,
        java.time.LocalDateTime endsAt,
        java.time.LocalDateTime startsAt);

boolean existsByProviderIdAndAvailabilityStatusAndIdNotAndStartsAtLessThanAndEndsAtGreaterThan(
        Integer providerId,
        com.handygrid.availability.entity.AvailabilityStatus status,
        Integer id,
        java.time.LocalDateTime endsAt,
        java.time.LocalDateTime startsAt);
}
