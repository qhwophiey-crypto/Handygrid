package com.handygrid.review;

import com.handygrid.review.entity.ReviewResponse;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ReviewResponseRepository extends JpaRepository<ReviewResponse, Integer> {

    Optional<ReviewResponse> findByReviewId(Integer reviewId);
}
