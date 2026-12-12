package com.handygrid.provider;

import com.handygrid.provider.entity.ProviderPortfolio;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProviderPortfolioRepository
        extends JpaRepository<ProviderPortfolio, Integer> {

    List<ProviderPortfolio> findAllByProviderIdOrderByDisplayOrderAsc(
            Integer providerId);
}