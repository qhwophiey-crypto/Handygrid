package com.handygrid.location;

import com.handygrid.location.entity.City;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CityRepository extends JpaRepository<City, Integer> {
    List<City> findAllByActiveTrueOrderByNameAsc();

    List<City> findAllByRegionIdAndActiveTrueOrderByNameAsc(Integer regionId);

    Optional<City> findByIdAndActiveTrue(Integer id);

    Optional<City> findByNameIgnoreCaseAndRegionId(String name, Integer regionId);
}
