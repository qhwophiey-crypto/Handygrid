package com.handygrid.apiv1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import com.handygrid.review.ReviewService;
import com.handygrid.review.entity.Review;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

/**
 * Controller-level contract tests for the reviews adapter. Business rules
 * live in ReviewService (covered by ReviewServiceTest); here we pin the
 * HTTP shapes, status codes and public-read mapping.
 */
@ExtendWith(MockitoExtension.class)
class ApiV1ReviewsControllerTest {

    @Mock
    private ReviewService reviewService;

    @Mock
    private UserRepository userRepository;

    private ApiV1ReviewsController controller;
    private User customer;
    private Authentication customerAuth;

    @BeforeEach
    void setUp() {
        controller = new ApiV1ReviewsController(reviewService, userRepository);
        customer = new User();
        customer.setId(11);
        customer.setEmail("ama@test.gh");
        customerAuth = new UsernamePasswordAuthenticationToken("ama@test.gh", null, List.of());
        lenient().when(userRepository.findByEmailIgnoreCase("ama@test.gh")).thenReturn(Optional.of(customer));
    }

    @Test
    void submitReturns201WithReviewShape() {
        Review saved = review("Ama Serwaa", "Takoradi");
        when(reviewService.submitReview(eq(customer), eq(5), eq(5), eq("Great work")))
                .thenReturn(saved);
        when(reviewService.toView(saved)).thenReturn(view("Ama Serwaa", "Takoradi"));

        var response = controller.submit(5, new ApiV1ReviewsController.CreateReviewBody(5, "Great work"), customerAuth);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().get("rating")).isEqualTo(5);
        assertThat(response.getBody().get("comment")).isEqualTo("Great work");
        assertThat(response.getBody().get("authorName")).isEqualTo("Ama Serwaa");
    }

    @Test
    void submitWithoutRatingIs422() {
        assertThatThrownBy(() -> controller.submit(
                        5, new ApiV1ReviewsController.CreateReviewBody(null, "x"), customerAuth))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(ex.getFieldErrors()).extracting(ApiV1Exception.FieldError::field)
                            .contains("rating");
                });
    }

    @Test
    @SuppressWarnings("unchecked")
    void listForProviderReturnsPagedItemsAndTotals() {
        Review first = review("Ama Serwaa", "Takoradi");
        when(reviewService.listVisibleForProviderUser(eq(7), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(first), PageRequest.of(0, 20), 1));
        when(reviewService.toViews(any())).thenReturn(List.of(view("Ama Serwaa", "Takoradi")));

        Map<String, Object> body = controller.listForProvider(7, 0, 20);

        assertThat(body.get("total")).isEqualTo(1L);
        assertThat((List<Map<String, Object>>) body.get("items")).hasSize(1);
    }

    @Test
    void ratingSummaryReturnsAverageAndCount() {
        when(reviewService.ratingSummaryForProviderUser(7))
                .thenReturn(new ReviewService.RatingSummary(new BigDecimal("4.50"), 2));

        Map<String, Object> body = controller.ratingSummary(7);

        assertThat(body.get("averageRating").toString()).isEqualTo("4.50");
        assertThat(body.get("totalReviews")).isEqualTo(2L);
    }

    @Test
    void moderateRejectsUnknownVisibilityWith422() {
        assertThatThrownBy(() -> controller.moderate(
                        3, new ApiV1ReviewsController.VisibilityBody("BOGUS"), customerAuth))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(ex.getFieldErrors()).extracting(ApiV1Exception.FieldError::field)
                            .contains("visibility");
                });
    }

    private Review review(String author, String locality) {
        Review review = new Review();
        review.setId(1);
        review.setBookingId(5);
        review.setCustomerId(11);
        review.setProviderId(7);
        review.setRating(5);
        review.setReviewText("Great work");
        review.setVisibility(Review.Visibility.VISIBLE);
        assertThat(author).isNotBlank();
        assertThat(locality).isNotBlank();
        return review;
    }

    private ReviewService.ReviewView view(String author, String locality) {
        return new ReviewService.ReviewView(
                1, 5, 5, "Great work", "Great work", "VISIBLE", author, locality, "2026-12-20T10:00:00", null);
    }
}
