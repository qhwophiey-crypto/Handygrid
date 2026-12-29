package com.handygrid.review.entity;

import com.handygrid.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

/**
 * A customer's verified review of a completed booking (one per booking —
 * the table enforces UNIQUE booking_id). Schema from V10
 * (booking foundation reconciliation); visibility drives moderation and
 * which reviews count toward provider aggregates.
 */
@Entity
@Table(name = "reviews")
public class Review extends BaseEntity {

    public enum Visibility {
        VISIBLE,
        HIDDEN,
        UNDER_REVIEW
    }

    @Column(name = "booking_id", nullable = false, unique = true)
    private Integer bookingId;

    @Column(name = "customer_id", nullable = false)
    private Integer customerId;

    /** provider_profiles.id (not the provider's user id). */
    @Column(name = "provider_id", nullable = false)
    private Integer providerId;

    @Column(name = "rating", nullable = false)
    private int rating;

    @Column(name = "review_text", columnDefinition = "TEXT")
    private String reviewText;

    @Enumerated(EnumType.STRING)
    @Column(name = "visibility", nullable = false, length = 15)
    private Visibility visibility = Visibility.VISIBLE;

    public Integer getBookingId() {
        return bookingId;
    }

    public void setBookingId(Integer bookingId) {
        this.bookingId = bookingId;
    }

    public Integer getCustomerId() {
        return customerId;
    }

    public void setCustomerId(Integer customerId) {
        this.customerId = customerId;
    }

    public Integer getProviderId() {
        return providerId;
    }

    public void setProviderId(Integer providerId) {
        this.providerId = providerId;
    }

    public int getRating() {
        return rating;
    }

    public void setRating(int rating) {
        this.rating = rating;
    }

    public String getReviewText() {
        return reviewText;
    }

    public void setReviewText(String reviewText) {
        this.reviewText = reviewText;
    }

    public Visibility getVisibility() {
        return visibility;
    }

    public void setVisibility(Visibility visibility) {
        this.visibility = visibility;
    }
}
