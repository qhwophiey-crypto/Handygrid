package com.handygrid.location;

import com.handygrid.location.entity.CustomerAddress;

import java.util.*;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerAddressRepository extends JpaRepository<CustomerAddress, Integer> {
    List<CustomerAddress> findAllByUserIdOrderByIsDefaultDescCreatedAtDesc(Integer userId);

    Optional<CustomerAddress> findByIdAndUserId(Integer id, Integer userId);

    Optional<CustomerAddress> findFirstByUserIdAndIsDefaultTrue(Integer userId);
}
