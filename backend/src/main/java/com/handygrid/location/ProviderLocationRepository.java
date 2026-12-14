package com.handygrid.location;

import com.handygrid.location.entity.ProviderLocation;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ProviderLocationRepository extends JpaRepository<ProviderLocation, Integer> {
    List<ProviderLocation> findAllByProviderIdOrderByPrimaryDescCreatedAtDesc(Integer providerId);

    Optional<ProviderLocation> findByIdAndProviderId(Integer id, Integer providerId);

    Optional<ProviderLocation> findFirstByProviderIdAndPrimaryTrue(Integer providerId);
}
