package com.handygrid.apiv1;

import com.handygrid.review.ReviewService;
import com.handygrid.review.entity.Review;
import com.handygrid.review.entity.ReviewResponse;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Frontend-facing reviews API under /api/v1 (Phase 1). Reads (provider
 * review list + rating summary) are public; submitting, responding and
 * moderation require the roles enforced here and in SecurityConfig.
 * Provider path ids are USER ids (availability convention); storage uses
 * provider_profiles.id — see ReviewService.
 */
@RestController
@RequestMapping("/api/v1")
@Transactional
public class ApiV1ReviewsController {

    private final ReviewService reviewService;
    private final UserRepository userRepository;

    public ApiV1ReviewsController(ReviewService reviewService, UserRepository userRepository) {
        this.reviewService = reviewService;
        this.userRepository = userRepository;
    }

    public record CreateReviewBody(
            @Min(value = 1, message = "Rating must be between 1 and 5.")
            @Max(value = 5, message = "Rating must be between 1 and 5.")
            Integer rating,
            @Size(max = 2000, message = "Review must not exceed 2000 characters.") String reviewText) {
    }

    public record RespondBody(
            @NotBlank(message = "Enter your response.") @Size(max = 2000, message = "Response must not exceed 2000 characters.")
            String responseText) {
    }

    public record VisibilityBody(
            @NotBlank(message = "Enter a visibility.") String visibility) {
    }

    @PostMapping("/bookings/{bookingId}/reviews")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<Map<String, Object>> submit(
            @PathVariable Integer bookingId,
            @Valid @RequestBody CreateReviewBody body,
            Authentication authentication) {
        User customer = ApiV1UserMapper.requireUser(userRepository, authentication);
        if (body == null || body.rating() == null) {
            throw ApiV1Exception.validationField("rating", "Rating must be between 1 and 5.");
        }
        Review review = reviewService.submitReview(customer, bookingId, body.rating(), body.reviewText());
        return ResponseEntity.status(HttpStatus.CREATED).body(toMap(reviewService.toView(review)));
    }

    @GetMapping("/bookings/{bookingId}/review")
    public Map<String, Object> myReview(
            @PathVariable Integer bookingId, Authentication authentication) {
        User caller = ApiV1UserMapper.requireUser(userRepository, authentication);
        Review review = reviewService.getByBookingForParticipant(caller, bookingId);
        return toMap(reviewService.toView(review));
    }

    @GetMapping("/providers/{providerId}/reviews")
    @Transactional(readOnly = true)
    public Map<String, Object> listForProvider(
            @PathVariable Integer providerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        int safePageSize = Math.min(50, Math.max(1, pageSize));
        Page<Review> result = reviewService.listVisibleForProviderUser(
                providerId, PageRequest.of(Math.max(0, page), safePageSize));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", reviewService.toViews(result.getContent()));
        out.put("total", result.getTotalElements());
        out.put("page", result.getNumber());
        out.put("pageSize", result.getSize());
        return out;
    }

    @GetMapping("/providers/{providerId}/rating-summary")
    @Transactional(readOnly = true)
    public Map<String, Object> ratingSummary(@PathVariable Integer providerId) {
        ReviewService.RatingSummary summary = reviewService.ratingSummaryForProviderUser(providerId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("averageRating", summary.averageRating());
        out.put("totalReviews", summary.totalReviews());
        return out;
    }

    @PostMapping("/providers/{providerId}/reviews/{reviewId}/response")
    @PreAuthorize("hasRole('PROVIDER')")
    public Map<String, Object> respond(
            @PathVariable Integer providerId,
            @PathVariable Integer reviewId,
            @Valid @RequestBody RespondBody body,
            Authentication authentication) {
        User provider = ApiV1UserMapper.requireUser(userRepository, authentication);
        if (!provider.getId().equals(providerId)) {
            throw new ApiV1Exception(
                    HttpStatus.FORBIDDEN, "FORBIDDEN", "You can only respond to reviews of your own services.");
        }
        ReviewResponse response = reviewService.respondToReview(provider, reviewId, body.responseText());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", response.getId());
        out.put("reviewId", response.getReviewId());
        out.put("responseText", response.getResponseText());
        out.put("createdAt", response.getCreatedAt() == null ? null : response.getCreatedAt().toString());
        return out;
    }

    @PatchMapping("/admin/reviews/{reviewId}/visibility")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public Map<String, Object> moderate(
            @PathVariable Integer reviewId,
            @RequestBody VisibilityBody body,
            Authentication authentication) {
        User admin = ApiV1UserMapper.requireUser(userRepository, authentication);
        if (body == null || body.visibility() == null) {
            throw ApiV1Exception.validationField("visibility", "Enter a visibility.");
        }
        Review.Visibility visibility;
        try {
            visibility = Review.Visibility.valueOf(body.visibility().trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw ApiV1Exception.validationField(
                    "visibility", "Visibility must be VISIBLE, HIDDEN or UNDER_REVIEW.");
        }
        Review review = reviewService.setVisibility(admin, reviewId, visibility);
        return toMap(reviewService.toView(review));
    }

    private Map<String, Object> toMap(ReviewService.ReviewView view) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", view.id());
        out.put("bookingId", view.bookingId());
        out.put("rating", view.rating());
        out.put("reviewText", view.reviewText());
        out.put("comment", view.comment());
        out.put("visibility", view.visibility());
        out.put("authorName", view.authorName());
        out.put("locality", view.locality());
        out.put("createdAt", view.createdAt());
        if (view.response() != null) {
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("responseText", view.response().responseText());
            response.put("createdAt", view.response().createdAt());
            out.put("response", response);
        }
        return out;
    }
}
