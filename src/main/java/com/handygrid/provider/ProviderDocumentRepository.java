package com.handygrid.provider;

import com.handygrid.provider.entity.ProviderDocument;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Owner: Member 7
 * Purpose: Database operations for provider verification documents.
 */
@Repository
public interface ProviderDocumentRepository
        extends JpaRepository<ProviderDocument, Integer> {

    List<ProviderDocument> findAllByProviderId(Integer providerId);

    Optional<ProviderDocument> findByIdAndProviderId(
            Integer id, Integer providerId);
}