package com.handygrid.location;

import com.handygrid.location.entity.Region;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface RegionRepository extends JpaRepository<Region, Integer> {
    List<Region> findAllByActiveTrueOrderByNameAsc();

    Optional<Region> findByNameIgnoreCase(String name);

    boolean existsByCodeIgnoreCase(String code);

    boolean existsByNameIgnoreCase(String name);
}
