package com.handygrid.location;

import com.handygrid.location.entity.LocationSession;
import com.handygrid.location.entity.LocationSessionStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LocationSessionRepository extends JpaRepository<LocationSession, Integer> {

    Optional<LocationSession> findFirstByBookingIdAndStatus(Integer bookingId, LocationSessionStatus status);

    Page<LocationSession> findByBookingIdOrderBySharingStartedAtDescIdDesc(Integer bookingId, Pageable pageable);
}
