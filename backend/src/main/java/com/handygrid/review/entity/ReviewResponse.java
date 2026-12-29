package com.handygrid.review.entity;

import com.handygrid.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * The provider's public reply to a review (one per review — UNIQUE review_id
 * in the schema). provider_id is provider_profiles.id, as on Review.
 */
@Entity
@Table(name = "review_responses")
public class ReviewResponse extends BaseEntity {

    @Column(name = "review_id", nullable = false, unique = true)
    private Integer reviewId;

    @Column(name = "provider_id", nullable = false)
    private Integer providerId;

    @Column(name = "response_text", nullable = false, columnDefinition = "TEXT")
    private String responseText;

    public Integer getReviewId() {
        return reviewId;
    }

    public void setReviewId(Integer reviewId) {
        this.reviewId = reviewId;
    }

    public Integer getProviderId() {
        return providerId;
    }

    public void setProviderId(Integer providerId) {
        this.providerId = providerId;
    }

    public String getResponseText() {
        return responseText;
    }

    public void setResponseText(String responseText) {
        this.responseText = responseText;
    }
}
