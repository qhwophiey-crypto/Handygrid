package com.handygrid.location;

import com.handygrid.location.entity.ProviderLocation;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ProviderLocationRepository extends JpaRepository<ProviderLocation, Long> {
    List<ProviderLocation> findAllByProviderIdOrderByPrimaryDescCreatedAtDesc(Long providerId);

    Optional<ProviderLocation> findByIdAndProviderId(Long id, Long providerId);

    Optional<ProviderLocation> findFirstByProviderIdAndPrimaryTrue(Long providerId);
}
