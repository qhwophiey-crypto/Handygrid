package com.handygrid.review;

import com.handygrid.apiv1.ApiV1Exception;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.review.entity.Review;
import com.handygrid.review.entity.ReviewResponse;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Review business rules (Phase 1): a customer may review a booking exactly
 * once, only after it is COMPLETED, and only their own booking. Creating a
 * review or changing its visibility recomputes the provider profile's
 * denormalised average_rating/total_reviews from VISIBLE reviews in the
 * same transaction, so the counters cannot drift from the source rows.
 * Public identity in URLs is the provider's USER id (availability
 * convention); storage uses provider_profiles.id per the schema FK.
 */
@Service
@Transactional
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ReviewResponseRepository responseRepository;
    private final BookingRepository bookingRepository;
    private final ProviderRepository providerRepository;
    private final UserRepository userRepository;

    public ReviewService(
            ReviewRepository reviewRepository,
            ReviewResponseRepository responseRepository,
            BookingRepository bookingRepository,
            ProviderRepository providerRepository,
            UserRepository userRepository) {
        this.reviewRepository = reviewRepository;
        this.responseRepository = responseRepository;
        this.bookingRepository = bookingRepository;
        this.providerRepository = providerRepository;
        this.userRepository = userRepository;
    }

    public record ReviewView(
            Integer id,
            Integer bookingId,
            Integer rating,
            String reviewText,
            String comment,
            String visibility,
            String authorName,
            String locality,
            String createdAt,
            ResponseView response) {
    }

    public record ResponseView(String responseText, String createdAt) {
    }

    public record RatingSummary(BigDecimal averageRating, long totalReviews) {
    }

    // ------------------------------------------------------------------ write

    @Transactional(readOnly = true)
    public Review getByBookingForParticipant(User caller, Integer bookingId) {
        Booking booking = requireBooking(bookingId);
        requireParticipant(caller, booking);
        return reviewRepository.findByBookingId(bookingId)
                .orElseThrow(() -> ApiV1Exception.notFound("No review exists for this booking."));
    }

    public Review submitReview(User customer, Integer bookingId, Integer rating, String reviewText) {
        Booking booking = requireBooking(bookingId);
        if (!booking.getCustomerId().equals(customer.getId())) {
            throw new ApiV1Exception(
                    HttpStatus.FORBIDDEN, "FORBIDDEN", "You can only review your own bookings.");
        }
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw ApiV1Exception.validationField(
                    "booking", "You can review this booking once it is completed.");
        }
        if (reviewRepository.existsByBookingId(bookingId)) {
            throw new ApiV1Exception(
                    HttpStatus.CONFLICT, "ALREADY_REVIEWED", "This booking already has a review.");
        }
        ProviderProfile profile = providerRepository.findByUserId(booking.getProviderId())
                .orElseThrow(() -> ApiV1Exception.notFound("Provider profile not found for this booking."));

        Review review = new Review();
        review.setBookingId(bookingId);
        review.setCustomerId(customer.getId());
        review.setProviderId(profile.getId());
        review.setRating(rating);
        review.setReviewText(StringUtils.hasText(reviewText) ? reviewText.trim() : null);
        review.setVisibility(Review.Visibility.VISIBLE);
        Review saved = reviewRepository.save(review);
        recomputeProviderRating(profile.getId());
        return saved;
    }

    public ReviewResponse respondToReview(User providerUser, Integer reviewId, String responseText) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> ApiV1Exception.notFound("Review not found."));
        ProviderProfile profile = providerRepository.findByUserId(providerUser.getId())
                .orElseThrow(() -> ApiV1Exception.notFound("Provider profile not found."));
        if (!profile.getId().equals(review.getProviderId())) {
            throw new ApiV1Exception(
                    HttpStatus.FORBIDDEN, "FORBIDDEN", "You can only respond to reviews of your own services.");
        }
        ReviewResponse response = responseRepository.findByReviewId(reviewId).orElseGet(() -> {
            ReviewResponse created = new ReviewResponse();
            created.setReviewId(reviewId);
            created.setProviderId(profile.getId());
            return created;
        });
        response.setResponseText(responseText.trim());
        return responseRepository.save(response);
    }

    public Review setVisibility(User admin, Integer reviewId, Review.Visibility visibility) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> ApiV1Exception.notFound("Review not found."));
        review.setVisibility(visibility);
        Review saved = reviewRepository.save(review);
        recomputeProviderRating(saved.getProviderId());
        return saved;
    }

    // ------------------------------------------------------------------- read

    @Transactional(readOnly = true)
    public Page<Review> listVisibleForProviderUser(Integer providerUserId, Pageable pageable) {
        ProviderProfile profile = requireProfileByUserId(providerUserId);
        return reviewRepository.findAllByProviderIdAndVisibilityOrderByCreatedAtDesc(
                profile.getId(), Review.Visibility.VISIBLE, pageable);
    }

    @Transactional(readOnly = true)
    public RatingSummary ratingSummaryForProviderUser(Integer providerUserId) {
        ProviderProfile profile = requireProfileByUserId(providerUserId);
        return summaryForProfile(profile);
    }

    @Transactional(readOnly = true)
    public ReviewView toView(Review review) {
        String authorName = userRepository.findById(review.getCustomerId())
                .map(User::getFullName)
                .orElse("Verified Customer");
        String locality = userRepository.findById(review.getCustomerId())
                .map(User::getLocality)
                .orElse(null);
        ResponseView response = responseRepository.findByReviewId(review.getId())
                .map(r -> new ResponseView(
                        r.getResponseText(),
                        r.getCreatedAt() == null ? null : r.getCreatedAt().toString()))
                .orElse(null);
        return new ReviewView(
                review.getId(),
                review.getBookingId(),
                review.getRating(),
                review.getReviewText(),
                review.getReviewText(),
                review.getVisibility() == null ? null : review.getVisibility().name(),
                authorName,
                locality,
                review.getCreatedAt() == null ? null : review.getCreatedAt().toString(),
                response);
    }

    @Transactional(readOnly = true)
    public List<ReviewView> toViews(List<Review> reviews) {
        return reviews.stream().map(this::toView).toList();
    }

    // ----------------------------------------------------------------- helpers

    private Booking requireBooking(Integer bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> ApiV1Exception.notFound("Booking not found."));
    }

    private void requireParticipant(User caller, Booking booking) {
        if (!caller.getId().equals(booking.getCustomerId())
                && !caller.getId().equals(booking.getProviderId())) {
            throw new ApiV1Exception(
                    HttpStatus.FORBIDDEN, "FORBIDDEN", "You are not a participant in this booking.");
        }
    }

    private ProviderProfile requireProfileByUserId(Integer providerUserId) {
        return providerRepository.findByUserId(providerUserId)
                .orElseThrow(() -> ApiV1Exception.notFound("Provider not found."));
    }

    private RatingSummary summaryForProfile(ProviderProfile profile) {
        Object[] aggregate = reviewRepository.aggregateByProviderIdAndVisibility(
                profile.getId(), Review.Visibility.VISIBLE);
        long count = aggregate == null || aggregate[0] == null ? 0L : ((Number) aggregate[0]).longValue();
        BigDecimal average = aggregate == null || aggregate[1] == null
                ? null
                : new BigDecimal(aggregate[1].toString()).setScale(2, RoundingMode.HALF_UP);
        return new RatingSummary(average, count);
    }

    private void recomputeProviderRating(Integer providerProfileId) {
        providerRepository.findById(providerProfileId).ifPresent(profile -> {
            RatingSummary summary = summaryForProfile(profile);
            profile.setAverageRating(summary.averageRating() == null ? BigDecimal.ZERO : summary.averageRating());
            profile.setTotalReviews((int) summary.totalReviews());
            providerRepository.save(profile);
        });
    }
}
