package com.handygrid.location;

import com.handygrid.location.entity.ServiceArea;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ServiceAreaRepository extends JpaRepository<ServiceArea, Long> {
    List<ServiceArea> findAllByProviderIdOrderByCityNameAscAreaAsc(Long providerId);

    Optional<ServiceArea> findByIdAndProviderId(Long id, Long providerId);

    boolean existsByProviderId(Long providerId);

    boolean existsByProviderIdAndCityIdAndAreaIsNull(Long providerId, Long cityId);

    boolean existsByProviderIdAndCityIdAndAreaIgnoreCase(Long providerId, Long cityId, String area);
}
