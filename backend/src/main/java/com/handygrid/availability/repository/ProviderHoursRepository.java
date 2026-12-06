package com.handygrid.availability.repository;

import com.handygrid.availability.entity.ProviderHours;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProviderHoursRepository extends JpaRepository<ProviderHours, Integer> {

    List<ProviderHours> findByProviderId(Integer providerId);

    boolean existsByProviderIdAndDayOfWeek(Integer providerId, Integer dayOfWeek);

    boolean existsByProviderIdAndDayOfWeekAndIdNot(
            Integer providerId, Integer dayOfWeek, Integer id);
}