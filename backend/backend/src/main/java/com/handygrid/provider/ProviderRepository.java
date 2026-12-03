package com.handygrid.provider;

import com.handygrid.provider.entity.ProviderProfile;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Owner: Member 7
 * Purpose: Spring Data JPA repository for ProviderProfile entities.
 *
 * findByIdForUpdate takes a pessimistic row lock on provider_profiles. Booking
 * creation locks the provider row first, so two customers booking overlapping slots
 * with the same provider are serialized at the database level instead of relying on
 * a check-then-insert race (see BookingService.createBooking).
 */
@Repository
public interface ProviderRepository extends JpaRepository<ProviderProfile, Integer> {

    Optional<ProviderProfile> findByUserId(Integer userId);

    boolean existsByUserId(Integer userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM ProviderProfile p WHERE p.id = :id")
    Optional<ProviderProfile> findByIdForUpdate(@Param("id") Integer id);
}
