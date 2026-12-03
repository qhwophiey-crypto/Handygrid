package com.handygrid.location;

import com.handygrid.location.entity.CustomerAddress;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerAddressRepository extends JpaRepository<CustomerAddress, Long> {
    List<CustomerAddress> findAllByUserIdOrderByIsDefaultDescCreatedAtDesc(Long userId);

    Optional<CustomerAddress> findByIdAndUserId(Long id, Long userId);

    Optional<CustomerAddress> findFirstByUserIdAndIsDefaultTrue(Long userId);
}
