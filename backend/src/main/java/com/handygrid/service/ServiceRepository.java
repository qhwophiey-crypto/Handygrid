package com.handygrid.service;

import com.handygrid.service.entity.ServiceListing;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Owner: Member 7
 * Purpose: Spring Data JPA repository for ServiceListing entities.
 */
@Repository
public interface ServiceRepository extends JpaRepository<ServiceListing, Integer> {

    Optional<ServiceListing> findByIdAndStatus(Integer id, String status);

    List<ServiceListing> findByProviderId(Integer providerId);

    List<ServiceListing> findByProviderIdAndStatus(Integer providerId, String status);

    List<ServiceListing> findByStatus(String status);

    Optional<ServiceListing> findBySlugAndStatus(String slug, String status);

    boolean existsByIdAndProviderId(Integer id, Integer providerId);

    boolean existsBySlug(String slug);
}
