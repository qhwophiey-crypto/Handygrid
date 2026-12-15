package com.handygrid.admin;

import com.handygrid.admin.entity.AdminUser;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Repository for the separate admin account store ({@code admin_users}). */
public interface AdminUserRepository extends JpaRepository<AdminUser, Integer> {

    Optional<AdminUser> findByEmailIgnoreCase(String email);

    Optional<AdminUser> findByPublicId(String publicId);

    boolean existsByEmailIgnoreCase(String email);

    List<AdminUser> findAllByOrderByEmailAsc();
}
