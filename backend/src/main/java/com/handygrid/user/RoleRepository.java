package com.handygrid.user;

import com.handygrid.user.entity.Role;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Owner: Member 6
 * Purpose: Spring Data JPA repository for Role entities.
 */
@Repository
public interface RoleRepository extends JpaRepository<Role, Integer> {

    Optional<Role> findByCodeIgnoreCase(String code);
}
