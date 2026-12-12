package com.handygrid.provider;

import com.handygrid.provider.entity.ProviderVerification;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProviderVerificationRepository
        extends JpaRepository<ProviderVerification, Integer> {

    List<ProviderVerification> findAllByProviderIdOrderBySubmittedAtDesc(
            Integer providerId);

    Optional<ProviderVerification> findFirstByProviderIdOrderBySubmittedAtDesc(
            Integer providerId);
}