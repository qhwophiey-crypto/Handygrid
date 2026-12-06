package com.handygrid.location;

import com.handygrid.location.entity.City;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CityRepository extends JpaRepository<City, Long> {
    List<City> findAllByActiveTrueOrderByNameAsc();

    List<City> findAllByRegionIdAndActiveTrueOrderByNameAsc(Long regionId);

    Optional<City> findByIdAndActiveTrue(Long id);

    Optional<City> findByNameIgnoreCaseAndRegionId(String name, Long regionId);
}
