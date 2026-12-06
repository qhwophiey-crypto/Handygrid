package com.handygrid.service;

import com.handygrid.service.entity.ServicePricing;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Owner: Member 7 / Member 8
 * Purpose: Spring Data JPA repository for ServicePricing entities (pricing options).
 */
@Repository
public interface ServicePricingRepository extends JpaRepository<ServicePricing, Integer> {

    List<ServicePricing> findByServiceIdAndIsActiveTrue(Integer serviceId);

    Optional<ServicePricing> findByIdAndServiceIdAndIsActiveTrue(Integer id, Integer serviceId);
}
