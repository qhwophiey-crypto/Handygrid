package com.handygrid.location;

import com.handygrid.location.entity.ServiceArea;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ServiceAreaRepository extends JpaRepository<ServiceArea, Integer> {
    List<ServiceArea> findAllByProviderIdOrderByCityNameAscAreaAsc(Integer providerId);

    Optional<ServiceArea> findByIdAndProviderId(Integer id, Integer providerId);

    boolean existsByProviderId(Integer providerId);

    boolean existsByProviderIdAndCityIdAndAreaIsNull(Integer providerId, Integer cityId);

    boolean existsByProviderIdAndCityIdAndAreaIgnoreCase(Integer providerId, Integer cityId, String area);
}
