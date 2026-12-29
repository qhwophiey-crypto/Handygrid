package com.handygrid.review;

import com.handygrid.review.entity.Review;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Integer> {

    Optional<Review> findByBookingId(Integer bookingId);

    boolean existsByBookingId(Integer bookingId);

    Page<Review> findAllByProviderIdAndVisibilityOrderByCreatedAtDesc(
            Integer providerId, Review.Visibility visibility, Pageable pageable);

    List<Review> findAllByProviderIdAndVisibility(Integer providerId, Review.Visibility visibility);

    /** Aggregate over a provider's reviews in one visibility state: [count, averageOrNull]. */
    @Query("""
            SELECT COUNT(r), AVG(r.rating)
            FROM Review r
            WHERE r.providerId = :providerId AND r.visibility = :visibility
            """)
    Object[] aggregateByProviderIdAndVisibility(
            @Param("providerId") Integer providerId, @Param("visibility") Review.Visibility visibility);
}
