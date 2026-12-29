package com.handygrid.review;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.handygrid.apiv1.ApiV1Exception;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.review.entity.Review;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

/**
 * Business-rule tests for reviews: eligibility (own completed booking,
 * one per booking), provider response ownership, and aggregate maintenance
 * on create + moderation. Repositories are mocked in the existing suite's
 * style; the SQL aggregate path is covered by the MySQL schema IT.
 */
@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {

    @Mock
    private ReviewRepository reviewRepository;

    @Mock
    private com.handygrid.review.ReviewResponseRepository responseRepository;

    @Mock
    private BookingRepository bookingRepository;

    @Mock
    private ProviderRepository providerRepository;

    @Mock
    private UserRepository userRepository;

    private ReviewService service;
    private User customer;
    private User providerUser;
    private ProviderProfile profile;

    @BeforeEach
    void setUp() {
        service = new ReviewService(
                reviewRepository, responseRepository, bookingRepository, providerRepository, userRepository);
        customer = new User();
        customer.setId(11);
        customer.setEmail("ama@test.gh");
        customer.setFirstName("Ama");
        customer.setLastName("Serwaa");
        customer.setLocality("Takoradi");

        providerUser = new User();
        providerUser.setId(21);
        providerUser.setEmail("kwabena@test.gh");

        profile = new ProviderProfile();
        profile.setId(7);
        profile.setUserId(21);
        profile.setDisplayName("Kwabena Repairs");

        lenient().when(reviewRepository.save(any(Review.class)))
                .thenAnswer(invocation -> {
                    Review review = invocation.getArgument(0);
                    review.setId(1);
                    return review;
                });
        lenient().when(providerRepository.save(any(ProviderProfile.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        lenient().when(providerRepository.findById(7)).thenReturn(Optional.of(profile));
        lenient().when(providerRepository.findByUserId(21)).thenReturn(Optional.of(profile));
        lenient().when(reviewRepository.aggregateByProviderIdAndVisibility(7, Review.Visibility.VISIBLE))
                .thenReturn(new Object[] {1L, new BigDecimal("5.00")});
    }

    private Booking booking(BookingStatus status) {
        Booking booking = new Booking();
        booking.setCustomerId(11);
        booking.setProviderId(21);
        booking.setStatus(status);
        return booking;
    }

    @Test
    void submitReviewOnCompletedOwnBookingSavesAndRecomputesAggregates() {
        when(bookingRepository.findById(5)).thenReturn(Optional.of(booking(BookingStatus.COMPLETED)));
        when(reviewRepository.existsByBookingId(5)).thenReturn(false);

        Review saved = service.submitReview(customer, 5, 5, "Great work");

        ArgumentCaptor<Review> captured = ArgumentCaptor.forClass(Review.class);
        verify(reviewRepository).save(captured.capture());
        assertThat(captured.getValue().getProviderId()).isEqualTo(7);
        assertThat(captured.getValue().getCustomerId()).isEqualTo(11);
        assertThat(captured.getValue().getVisibility()).isEqualTo(Review.Visibility.VISIBLE);
        assertThat(saved.getRating()).isEqualTo(5);
        assertThat(profile.getAverageRating()).isEqualByComparingTo("5.00");
        assertThat(profile.getTotalReviews()).isEqualTo(1);
    }

    @Test
    void submitReviewRejectsNonCompletedBookingWith422() {
        when(bookingRepository.findById(5)).thenReturn(Optional.of(booking(BookingStatus.IN_PROGRESS)));

        assertThatThrownBy(() -> service.submitReview(customer, 5, 5, "Great"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(ex.getFieldErrors()).extracting(ApiV1Exception.FieldError::field)
                            .contains("booking");
                });
    }

    @Test
    void submitReviewRejectsOtherCustomersBookingWith403() {
        Booking other = booking(BookingStatus.COMPLETED);
        other.setCustomerId(99);
        when(bookingRepository.findById(5)).thenReturn(Optional.of(other));

        assertThatThrownBy(() -> service.submitReview(customer, 5, 5, "Great"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(ex.getCode()).isEqualTo("FORBIDDEN");
                });
    }

    @Test
    void submitReviewRejectsDuplicateWith409() {
        when(bookingRepository.findById(5)).thenReturn(Optional.of(booking(BookingStatus.COMPLETED)));
        when(reviewRepository.existsByBookingId(5)).thenReturn(true);

        assertThatThrownBy(() -> service.submitReview(customer, 5, 4, "Again"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(ex.getCode()).isEqualTo("ALREADY_REVIEWED");
                });
    }

    @Test
    void submitReviewMissingBookingIs404() {
        when(bookingRepository.findById(5)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.submitReview(customer, 5, 5, "Great"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void setVisibilityRecomputesAggregates() {
        Review review = new Review();
        review.setId(1);
        review.setProviderId(7);
        review.setRating(5);
        review.setVisibility(Review.Visibility.VISIBLE);
        when(reviewRepository.findById(1)).thenReturn(Optional.of(review));
        when(reviewRepository.save(review)).thenReturn(review);
        when(reviewRepository.aggregateByProviderIdAndVisibility(7, Review.Visibility.VISIBLE))
                .thenReturn(new Object[] {0L, null});

        User admin = new User();
        admin.setId(1);
        Review moderated = service.setVisibility(admin, 1, Review.Visibility.HIDDEN);

        assertThat(moderated.getVisibility()).isEqualTo(Review.Visibility.HIDDEN);
        assertThat(profile.getTotalReviews()).isEqualTo(0);
        assertThat(profile.getAverageRating()).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    void respondToReviewRejectsNonOwnerProviderWith403() {
        Review review = new Review();
        review.setId(1);
        review.setProviderId(7);
        when(reviewRepository.findById(1)).thenReturn(Optional.of(review));
        User otherProvider = new User();
        otherProvider.setId(55);
        when(providerRepository.findByUserId(55))
                .thenReturn(Optional.of(profileWithIdAndUser(9, 55)));

        assertThatThrownBy(() -> service.respondToReview(otherProvider, 1, "Thanks!"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void respondToReviewCreatesResponseForOwner() {
        Review review = new Review();
        review.setId(1);
        review.setProviderId(7);
        when(reviewRepository.findById(1)).thenReturn(Optional.of(review));
        when(responseRepository.findByReviewId(1)).thenReturn(Optional.empty());
        when(responseRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.respondToReview(providerUser, 1, "Thank you!");

        assertThat(response.getReviewId()).isEqualTo(1);
        assertThat(response.getProviderId()).isEqualTo(7);
        assertThat(response.getResponseText()).isEqualTo("Thank you!");
    }

    private ProviderProfile profileWithIdAndUser(Integer profileId, Integer userId) {
        ProviderProfile other = new ProviderProfile();
        other.setId(profileId);
        other.setUserId(userId);
        return other;
    }
}
