package com.handygrid.availability;

import com.handygrid.availability.entity.AvailabilityStatus;
import com.handygrid.availability.entity.ProviderAvailability;
import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.availability.repository.ProviderAvailabilityRepository;
import com.handygrid.availability.repository.ProviderHoursRepository;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.BookingStatus;
import com.handygrid.service.ServicePricingRepository;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.service.entity.ServicePricing;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import com.handygrid.booking.entity.Booking;

@ExtendWith(MockitoExtension.class)
class AvailabilityServiceTest {

        @Mock
        private ProviderHoursRepository providerHoursRepository;

        @Mock
        private ProviderAvailabilityRepository providerAvailabilityRepository;

        @Mock
        private BookingRepository bookingRepository;

        @Mock
        private ServiceRepository serviceRepository;

        @Mock
        private ServicePricingRepository servicePricingRepository;

        @InjectMocks
        private AvailabilityService availabilityService;

        @Test
        void shouldRetrieveProviderHours() {
                Integer providerId = 1;

                when(providerHoursRepository.findByProviderId(providerId))
                                .thenReturn(Collections.emptyList());

                List<ProviderHours> result = availabilityService.getProviderHours(providerId);

                assertNotNull(result);
                verify(providerHoursRepository).findByProviderId(providerId);
        }

        @Test
        void shouldSaveValidProviderHours() {
                ProviderHours hours = new ProviderHours();

                hours.setProviderId(1);
                hours.setDayOfWeek(1);
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(17, 0));
                hours.setIsClosed(false);

                when(providerHoursRepository.save(hours)).thenReturn(hours);

                ProviderHours result = availabilityService.saveProviderHours(hours);

                assertNotNull(result);
                verify(providerHoursRepository).save(hours);
        }

        @Test
        void shouldRejectWorkingHoursUpdateWhenActiveBookingFallsOutsideNewHours() {

                Integer providerId = 1;
                Integer hoursId = 10;

                LocalDate bookingDate = LocalDate.now().plusDays(7);

                ProviderHours existing = new ProviderHours();
                existing.setProviderId(providerId);
                existing.setDayOfWeek(bookingDate.getDayOfWeek().getValue());
                existing.setStartTime(LocalTime.of(9, 0));
                existing.setEndTime(LocalTime.of(17, 0));
                existing.setIsClosed(false);

                ProviderHours updated = new ProviderHours();
                updated.setDayOfWeek(bookingDate.getDayOfWeek().getValue());
                updated.setStartTime(LocalTime.of(9, 0));
                updated.setEndTime(LocalTime.of(12, 0));
                updated.setIsClosed(false);

                Booking booking = new Booking();
                booking.setProviderId(providerId);
                booking.setStatus(BookingStatus.CONFIRMED);
                booking.setScheduledStart(bookingDate.atTime(14, 0));
                booking.setScheduledEnd(bookingDate.atTime(15, 0));

                when(providerHoursRepository.findById(hoursId))
                                .thenReturn(Optional.of(existing));

                when(providerHoursRepository.existsByProviderIdAndDayOfWeekAndIdNot(
                                providerId, updated.getDayOfWeek(), hoursId))
                                .thenReturn(false);

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(List.of(booking));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.updateProviderHours(hoursId, updated));

                verify(providerHoursRepository, never()).save(any());
        }

        @Test
        void shouldAllowWorkingHoursUpdateWhenActiveBookingRemainsWithinNewHours() {

                Integer providerId = 1;
                Integer hoursId = 10;

                LocalDate bookingDate = LocalDate.now().plusDays(7);

                ProviderHours existing = new ProviderHours();
                existing.setProviderId(providerId);
                existing.setDayOfWeek(bookingDate.getDayOfWeek().getValue());
                existing.setStartTime(LocalTime.of(8, 0));
                existing.setEndTime(LocalTime.of(17, 0));
                existing.setIsClosed(false);

                ProviderHours updated = new ProviderHours();
                updated.setDayOfWeek(bookingDate.getDayOfWeek().getValue());
                updated.setStartTime(LocalTime.of(9, 0));
                updated.setEndTime(LocalTime.of(12, 0));
                updated.setIsClosed(false);

                Booking booking = new Booking();
                booking.setProviderId(providerId);
                booking.setStatus(BookingStatus.CONFIRMED);
                booking.setScheduledStart(bookingDate.atTime(10, 0));
                booking.setScheduledEnd(bookingDate.atTime(11, 0));

                when(providerHoursRepository.findById(hoursId))
                                .thenReturn(Optional.of(existing));

                when(providerHoursRepository.existsByProviderIdAndDayOfWeekAndIdNot(
                                providerId, updated.getDayOfWeek(), hoursId))
                                .thenReturn(false);

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(List.of(booking));

                when(providerHoursRepository.save(any(ProviderHours.class)))
                                .thenReturn(existing);

                ProviderHours result = availabilityService.updateProviderHours(hoursId, updated);

                assertNotNull(result);
                verify(providerHoursRepository).save(any(ProviderHours.class));
        }

        @Test
        void shouldRejectClosingWorkingDayWhenActiveBookingExists() {

                Integer providerId = 1;
                Integer hoursId = 10;

                LocalDate bookingDate = LocalDate.now().plusDays(7);
                int dayOfWeek = bookingDate.getDayOfWeek().getValue();

                ProviderHours existing = new ProviderHours();
                existing.setProviderId(providerId);
                existing.setDayOfWeek(dayOfWeek);
                existing.setStartTime(LocalTime.of(9, 0));
                existing.setEndTime(LocalTime.of(17, 0));
                existing.setIsClosed(false);

                ProviderHours updated = new ProviderHours();
                updated.setDayOfWeek(dayOfWeek);
                updated.setIsClosed(true);

                Booking booking = new Booking();
                booking.setProviderId(providerId);
                booking.setStatus(BookingStatus.CONFIRMED);
                booking.setScheduledStart(bookingDate.atTime(10, 0));
                booking.setScheduledEnd(bookingDate.atTime(11, 0));

                when(providerHoursRepository.findById(hoursId))
                                .thenReturn(Optional.of(existing));

                when(providerHoursRepository.existsByProviderIdAndDayOfWeekAndIdNot(
                                providerId, dayOfWeek, hoursId))
                                .thenReturn(false);

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(List.of(booking));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.updateProviderHours(hoursId, updated));

                verify(providerHoursRepository, never()).save(any());
        }

        @Test
        void shouldRejectChangingWorkingDayWhenActiveBookingExists() {

                Integer providerId = 1;
                Integer hoursId = 10;

                LocalDate bookingDate = LocalDate.now().plusDays(7);
                int existingDay = bookingDate.getDayOfWeek().getValue();
                int newDay = existingDay % 7 + 1;

                ProviderHours existing = new ProviderHours();
                existing.setProviderId(providerId);
                existing.setDayOfWeek(existingDay);
                existing.setStartTime(LocalTime.of(9, 0));
                existing.setEndTime(LocalTime.of(17, 0));
                existing.setIsClosed(false);

                ProviderHours updated = new ProviderHours();
                updated.setDayOfWeek(newDay);
                updated.setStartTime(LocalTime.of(9, 0));
                updated.setEndTime(LocalTime.of(17, 0));
                updated.setIsClosed(false);

                Booking booking = new Booking();
                booking.setProviderId(providerId);
                booking.setStatus(BookingStatus.CONFIRMED);
                booking.setScheduledStart(bookingDate.atTime(10, 0));
                booking.setScheduledEnd(bookingDate.atTime(11, 0));

                when(providerHoursRepository.findById(hoursId))
                                .thenReturn(Optional.of(existing));

                when(providerHoursRepository.existsByProviderIdAndDayOfWeekAndIdNot(
                                providerId, newDay, hoursId))
                                .thenReturn(false);

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(List.of(booking));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.updateProviderHours(hoursId, updated));

                verify(providerHoursRepository, never()).save(any());
        }

        @Test
        void shouldRejectBlockingPeriodWhenActiveBookingExists() {

                Integer providerId = 1;
                Integer availabilityId = 20;

                LocalDateTime start = LocalDateTime.now().plusDays(7)
                                .withHour(9).withMinute(0).withSecond(0).withNano(0);

                LocalDateTime end = start.plusHours(3);

                ProviderAvailability existing = new ProviderAvailability();
                existing.setProviderId(providerId);

                ProviderAvailability updated = new ProviderAvailability();
                updated.setServiceId(null);
                updated.setStartsAt(start);
                updated.setEndsAt(end);
                updated.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                Booking booking = new Booking();
                booking.setProviderId(providerId);
                booking.setServiceId(5);
                booking.setStatus(BookingStatus.CONFIRMED);
                booking.setScheduledStart(start.plusHours(1));
                booking.setScheduledEnd(start.plusHours(2));

                when(providerAvailabilityRepository.findById(availabilityId))
                                .thenReturn(Optional.of(existing));

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(List.of(booking));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.updateAvailability(
                                                availabilityId, updated));

                verify(providerAvailabilityRepository, never())
                                .save(any(ProviderAvailability.class));
        }

        @Test
        void shouldRejectCreatingBlockedAvailabilityWhenActiveBookingExists() {

                Integer providerId = 1;

                LocalDateTime start = LocalDateTime.now().plusDays(7)
                                .withHour(9).withMinute(0).withSecond(0).withNano(0);

                LocalDateTime end = start.plusHours(3);

                ProviderAvailability availability = new ProviderAvailability();
                availability.setProviderId(providerId);
                availability.setServiceId(null);
                availability.setStartsAt(start);
                availability.setEndsAt(end);
                availability.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                Booking booking = new Booking();
                booking.setProviderId(providerId);
                booking.setServiceId(5);
                booking.setStatus(BookingStatus.CONFIRMED);
                booking.setScheduledStart(start.plusHours(1));
                booking.setScheduledEnd(start.plusHours(2));

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(List.of(booking));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.saveAvailability(availability));

                verify(providerAvailabilityRepository, never())
                                .save(any(ProviderAvailability.class));
        }

        @Test
        void shouldAllowBlockingPeriodWhenNoActiveBookingConflicts() {
                Integer providerId = 1;
                Integer availabilityId = 20;

                LocalDateTime start = LocalDateTime.now()
                                .plusDays(7)
                                .withHour(9)
                                .withMinute(0)
                                .withSecond(0)
                                .withNano(0);

                LocalDateTime end = start.plusHours(2);

                ProviderAvailability existing = new ProviderAvailability();
                existing.setId(availabilityId);
                existing.setProviderId(providerId);
                existing.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                ProviderAvailability updated = new ProviderAvailability();
                updated.setProviderId(providerId);
                updated.setServiceId(null);
                updated.setStartsAt(start);
                updated.setEndsAt(end);
                updated.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                when(providerAvailabilityRepository.findById(availabilityId))
                                .thenReturn(Optional.of(existing));

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(Collections.emptyList());

                when(providerAvailabilityRepository.findByProviderId(providerId))
                                .thenReturn(List.of(existing));

                availabilityService.updateAvailability(availabilityId, updated);

                verify(providerAvailabilityRepository)
                                .save(any(ProviderAvailability.class));
        }

        @Test
        void shouldRejectDeletingWorkingHoursWhenActiveBookingExists() {

                Integer providerId = 1;
                Integer hoursId = 10;

                LocalDate bookingDate = LocalDate.now().plusDays(7);

                ProviderHours existing = new ProviderHours();
                existing.setProviderId(providerId);
                existing.setDayOfWeek(bookingDate.getDayOfWeek().getValue());
                existing.setStartTime(LocalTime.of(9, 0));
                existing.setEndTime(LocalTime.of(17, 0));
                existing.setIsClosed(false);

                Booking booking = new Booking();
                booking.setProviderId(providerId);
                booking.setStatus(BookingStatus.CONFIRMED);
                booking.setScheduledStart(bookingDate.atTime(10, 0));
                booking.setScheduledEnd(bookingDate.atTime(11, 0));

                when(providerHoursRepository.findById(hoursId))
                                .thenReturn(Optional.of(existing));

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(List.of(booking));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.deleteProviderHours(hoursId));

                verify(providerHoursRepository, never()).delete(any(ProviderHours.class));
        }

        @Test
        void shouldAllowDeletingWorkingHoursWhenNoActiveBookingsExist() {

                Integer providerId = 1;
                Integer hoursId = 10;

                ProviderHours existing = new ProviderHours();
                existing.setProviderId(providerId);
                existing.setDayOfWeek(1);
                existing.setStartTime(LocalTime.of(9, 0));
                existing.setEndTime(LocalTime.of(17, 0));
                existing.setIsClosed(false);

                when(providerHoursRepository.findById(hoursId))
                                .thenReturn(Optional.of(existing));

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.PENDING))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.CONFIRMED))
                                .thenReturn(Collections.emptyList());

                when(bookingRepository.findByProviderIdAndStatusOrderByCreatedAtDesc(
                                providerId, BookingStatus.IN_PROGRESS))
                                .thenReturn(Collections.emptyList());

                availabilityService.deleteProviderHours(hoursId);

                verify(providerHoursRepository).delete(existing);
        }

        @Test
        void shouldRejectInvalidDayOfWeek() {
                ProviderHours hours = new ProviderHours();

                hours.setProviderId(1);
                hours.setDayOfWeek(8);

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.saveProviderHours(hours));

                verify(providerHoursRepository, never()).save(any());
        }

        @Test
        void shouldReturnEmptySlotsWhenProviderIsClosed() {
                LocalDate date = LocalDate.now().plusDays(7);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setIsClosed(true);

                when(providerHoursRepository.findByProviderId(1))
                                .thenReturn(List.of(hours));

                List<LocalDateTime> result = availabilityService.getAvailableSlots(1, date);

                assertTrue(result.isEmpty());
        }

        @Test
        void shouldGenerateAvailableSlots() {
                LocalDate date = LocalDate.now().plusDays(7);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(12, 0));
                hours.setIsClosed(false);

                when(providerHoursRepository.findByProviderId(1))
                                .thenReturn(List.of(hours));

                when(providerAvailabilityRepository.findByProviderId(1))
                                .thenReturn(Collections.emptyList());

                List<LocalDateTime> result = availabilityService.getAvailableSlots(1, date);

                assertEquals(3, result.size());
                assertEquals(date.atTime(9, 0), result.get(0));
                assertEquals(date.atTime(10, 0), result.get(1));
                assertEquals(date.atTime(11, 0), result.get(2));
        }

        @Test
        void shouldExcludeBlockedSlots() {
                LocalDate date = LocalDate.now().plusDays(7);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(12, 0));
                hours.setIsClosed(false);

                ProviderAvailability blocked = new ProviderAvailability();
                blocked.setProviderId(1);
                blocked.setStartsAt(date.atTime(10, 0));
                blocked.setEndsAt(date.atTime(11, 0));
                blocked.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                when(providerHoursRepository.findByProviderId(1))
                                .thenReturn(List.of(hours));

                when(providerAvailabilityRepository.findByProviderId(1))
                                .thenReturn(List.of(blocked));

                List<LocalDateTime> result = availabilityService.getAvailableSlots(1, date);

                assertEquals(2, result.size());
                assertFalse(result.contains(date.atTime(10, 0)));
        }

        @Test
        void shouldRejectOverlappingAvailabilityWhenCreating() {
                Integer providerId = 1;

                LocalDateTime start = LocalDateTime.now()
                                .plusDays(2)
                                .withNano(0);

                LocalDateTime end = start.plusHours(2);

                ProviderAvailability availability = new ProviderAvailability();
                availability.setProviderId(providerId);
                availability.setStartsAt(start);
                availability.setEndsAt(end);
                availability.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                ProviderAvailability existing = new ProviderAvailability();
                existing.setProviderId(providerId);
                existing.setStartsAt(start.plusMinutes(30));
                existing.setEndsAt(end.plusMinutes(30));
                existing.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                when(providerAvailabilityRepository.findByProviderId(providerId))
                                .thenReturn(List.of(existing));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.saveAvailability(availability));

                verify(providerAvailabilityRepository, never())
                                .save(any(ProviderAvailability.class));
        }

        @Test
        void shouldRejectOverlappingAvailabilityWhenUpdating() {
                Integer id = 1;
                Integer providerId = 1;

                LocalDateTime start = LocalDateTime.now()
                                .plusDays(3)
                                .withNano(0);

                LocalDateTime end = start.plusHours(2);

                ProviderAvailability existing = new ProviderAvailability();
                existing.setId(id);
                existing.setProviderId(providerId);
                existing.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                ProviderAvailability conflicting = new ProviderAvailability();
                conflicting.setId(2);
                conflicting.setProviderId(providerId);
                conflicting.setStartsAt(start.plusMinutes(30));
                conflicting.setEndsAt(end.plusMinutes(30));
                conflicting.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                ProviderAvailability updated = new ProviderAvailability();
                updated.setProviderId(providerId);
                updated.setStartsAt(start);
                updated.setEndsAt(end);
                updated.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                when(providerAvailabilityRepository.findById(id))
                                .thenReturn(Optional.of(existing));

                when(providerAvailabilityRepository.findByProviderId(providerId))
                                .thenReturn(List.of(existing, conflicting));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.updateAvailability(id, updated));

                verify(providerAvailabilityRepository, never())
                                .save(any(ProviderAvailability.class));
        }

        @Test
        void shouldConfirmWithinWorkingHours() {
                LocalDate date = LocalDate.now().plusDays(2);
                LocalDateTime start = date.atTime(10, 0);
                LocalDateTime end = date.atTime(12, 0);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(17, 0));
                hours.setIsClosed(false);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));

                assertTrue(availabilityService.isWithinWorkingHours(1, start, end));
        }

        @Test
        void shouldRejectOutsideWorkingHours() {
                LocalDate date = LocalDate.now().plusDays(2);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(17, 0));
                hours.setIsClosed(false);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));

                // Starts before opening
                assertFalse(availabilityService.isWithinWorkingHours(1, date.atTime(8, 30), date.atTime(10, 0)));
                // Ends after closing
                assertFalse(availabilityService.isWithinWorkingHours(1, date.atTime(15, 0), date.atTime(17, 30)));
        }

        @Test
        void shouldRejectWorkingHoursWhenClosedOrSpanningDays() {
                LocalDate date = LocalDate.now().plusDays(2);

                ProviderHours closedHours = new ProviderHours();
                closedHours.setProviderId(1);
                closedHours.setDayOfWeek(date.getDayOfWeek().getValue());
                closedHours.setIsClosed(true);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(closedHours));

                // Closed day
                assertFalse(availabilityService.isWithinWorkingHours(1, date.atTime(10, 0), date.atTime(11, 0)));

                // Spanning midnight
                assertFalse(availabilityService.isWithinWorkingHours(1, date.atTime(23, 0),
                                date.plusDays(1).atTime(1, 0)));
        }

        @Test
        void shouldDetectBlockingAvailabilityWhenServiceIdIsNull() {
                LocalDateTime start = LocalDateTime.now().plusDays(2).withHour(10).withMinute(0);
                LocalDateTime end = start.plusHours(2);

                ProviderAvailability blocking = new ProviderAvailability();
                blocking.setProviderId(1);
                blocking.setServiceId(null); // applies to all services
                blocking.setStartsAt(start.minusMinutes(30));
                blocking.setEndsAt(start.plusMinutes(30));
                blocking.setAvailabilityStatus(AvailabilityStatus.UNAVAILABLE);

                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(List.of(blocking));

                assertTrue(availabilityService.hasBlockingAvailability(1, 10, start, end));
                assertTrue(availabilityService.hasBlockingAvailability(1, null, start, end));
        }

        @Test
        void shouldRespectServiceSpecificBlockingAvailability() {
                LocalDateTime start = LocalDateTime.now().plusDays(2).withHour(10).withMinute(0);
                LocalDateTime end = start.plusHours(2);

                ProviderAvailability blocking = new ProviderAvailability();
                blocking.setProviderId(1);
                blocking.setServiceId(5); // specific to service 5
                blocking.setStartsAt(start.minusMinutes(30));
                blocking.setEndsAt(start.plusMinutes(30));
                blocking.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(List.of(blocking));

                // Applies to service 5
                assertTrue(availabilityService.hasBlockingAvailability(1, 5, start, end));
                // Does NOT apply to service 6
                assertFalse(availabilityService.hasBlockingAvailability(1, 6, start, end));
                // Does NOT apply when serviceId is null
                assertFalse(availabilityService.hasBlockingAvailability(1, null, start, end));
        }

        @Test
        void shouldIgnoreNonBlockingOrNonOverlappingAvailability() {
                LocalDateTime start = LocalDateTime.now().plusDays(2).withHour(10).withMinute(0);
                LocalDateTime end = start.plusHours(2);

                // Available record (not blocking)
                ProviderAvailability available = new ProviderAvailability();
                available.setProviderId(1);
                available.setStartsAt(start);
                available.setEndsAt(end);
                available.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                // Blocked record but outside window (ends before start)
                ProviderAvailability nonOverlapping = new ProviderAvailability();
                nonOverlapping.setProviderId(1);
                nonOverlapping.setStartsAt(start.minusHours(3));
                nonOverlapping.setEndsAt(start);
                nonOverlapping.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                when(providerAvailabilityRepository.findByProviderId(1))
                                .thenReturn(List.of(available, nonOverlapping));

                assertFalse(availabilityService.hasBlockingAvailability(1, 1, start, end));
        }

        @Test
        void shouldGenerateSlotsFor45MinuteServiceDuration() {
                LocalDate date = LocalDate.now().plusDays(5);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(12, 0));
                hours.setIsClosed(false);

                ServiceListing service = new ServiceListing();
                service.setProviderId(1);
                service.setEstimatedDurationMinutes(45);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));
                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(Collections.emptyList());
                when(serviceRepository.findById(10)).thenReturn(Optional.of(service));
                when(serviceRepository.existsByIdAndProviderId(10, 1)).thenReturn(true);

                List<LocalDateTime> result = availabilityService.getAvailableSlots(1, 10, date);

                assertEquals(5, result.size());
                assertEquals(date.atTime(9, 0), result.get(0));
                assertEquals(date.atTime(9, 30), result.get(1));
                assertEquals(date.atTime(10, 0), result.get(2));
                assertEquals(date.atTime(10, 30), result.get(3));
                assertEquals(date.atTime(11, 0), result.get(4));
        }

        @Test
        void shouldGenerateSlotsFor90MinuteServiceDuration() {
                LocalDate date = LocalDate.now().plusDays(5);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(15, 0));
                hours.setIsClosed(false);

                ServiceListing service = new ServiceListing();
                service.setProviderId(1);
                service.setEstimatedDurationMinutes(90);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));
                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(Collections.emptyList());
                when(serviceRepository.findById(10)).thenReturn(Optional.of(service));
                when(serviceRepository.existsByIdAndProviderId(10, 1)).thenReturn(true);

                List<LocalDateTime> result = availabilityService.getAvailableSlots(1, 10, date);

                assertEquals(10, result.size());

                assertEquals(date.atTime(9, 0), result.get(0));
                assertEquals(date.atTime(9, 30), result.get(1));
                assertEquals(date.atTime(10, 0), result.get(2));
                assertEquals(date.atTime(10, 30), result.get(3));
                assertEquals(date.atTime(11, 0), result.get(4));
                assertEquals(date.atTime(11, 30), result.get(5));
                assertEquals(date.atTime(12, 0), result.get(6));
                assertEquals(date.atTime(12, 30), result.get(7));
                assertEquals(date.atTime(13, 0), result.get(8));
                assertEquals(date.atTime(13, 30), result.get(9));
        }

        @Test
        void shouldOverrideServiceDurationWithPricingOptionDuration() {
                LocalDate date = LocalDate.now().plusDays(5);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(12, 0));
                hours.setIsClosed(false);

                ServicePricing pricing = new ServicePricing();
                pricing.setId(100);
                pricing.setServiceId(10);
                pricing.setEstimatedDurationMinutes(45);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));
                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(Collections.emptyList());

                // New ownership validation
                when(serviceRepository.existsByIdAndProviderId(10, 1)).thenReturn(true);

                when(servicePricingRepository.findByIdAndServiceIdAndIsActiveTrue(100, 10))
                                .thenReturn(Optional.of(pricing));

                List<LocalDateTime> result = availabilityService.getAvailableSlots(1, 10, 100, date);

                assertEquals(5, result.size());
                assertEquals(date.atTime(9, 0), result.get(0));
                assertEquals(date.atTime(11, 0), result.get(4));
        }

        @Test
        void shouldRejectInvalidOrInactivePricingOption() {
                LocalDate date = LocalDate.now().plusDays(5);

                // Allow the service ownership check to pass
                when(serviceRepository.existsByIdAndProviderId(10, 1)).thenReturn(true);

                // Simulate an invalid or inactive pricing option
                when(servicePricingRepository.findByIdAndServiceIdAndIsActiveTrue(999, 10))
                                .thenReturn(Optional.empty());

                assertThrows(ResponseStatusException.class,
                                () -> availabilityService.getAvailableSlots(1, 10, 999, date));
        }

        @Test
        void shouldExcludeBookingConflictsForActiveStatuses() {
                LocalDate date = LocalDate.now().plusDays(5);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(12, 0));
                hours.setIsClosed(false);

                ServiceListing service = new ServiceListing();
                service.setProviderId(1);
                service.setEstimatedDurationMinutes(60);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));
                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(Collections.emptyList());
                when(serviceRepository.findById(10)).thenReturn(Optional.of(service));

                // New ownership validation
                when(serviceRepository.existsByIdAndProviderId(10, 1)).thenReturn(true);

                // Conflict at 10:00 (e.g. active PENDING/CONFIRMED/IN_PROGRESS booking)
                when(bookingRepository.hasProviderConflict(
                                eq(1),
                                any(LocalDateTime.class),
                                any(LocalDateTime.class),
                                eq(AvailabilityService.ACTIVE_BOOKING_STATUSES)))
                                .thenAnswer(invocation -> {
                                        LocalDateTime start = invocation.getArgument(1);
                                        return start.equals(date.atTime(10, 0));
                                });

                List<LocalDateTime> result = availabilityService.getAvailableSlots(1, 10, date);

                assertFalse(result.contains(date.atTime(10, 0)));
                assertTrue(result.contains(date.atTime(9, 0)));
        }

        @Test
        void shouldRespectServiceSpecificAvailabilityInSlotGeneration() {
                LocalDate date = LocalDate.now().plusDays(5);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(12, 0));
                hours.setIsClosed(false);

                // Service-specific BLOCKED period for service 5 at 09:30-10:30
                ProviderAvailability blockedFor5 = new ProviderAvailability();
                blockedFor5.setProviderId(1);
                blockedFor5.setServiceId(5);
                blockedFor5.setStartsAt(date.atTime(9, 30));
                blockedFor5.setEndsAt(date.atTime(10, 30));
                blockedFor5.setAvailabilityStatus(AvailabilityStatus.BLOCKED);

                ServiceListing service5 = new ServiceListing();
                service5.setProviderId(1);
                service5.setEstimatedDurationMinutes(60);

                ServiceListing service6 = new ServiceListing();
                service6.setProviderId(1);
                service6.setEstimatedDurationMinutes(60);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));
                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(List.of(blockedFor5));

                when(serviceRepository.findById(5)).thenReturn(Optional.of(service5));
                when(serviceRepository.findById(6)).thenReturn(Optional.of(service6));

                // New ownership validation for both services
                when(serviceRepository.existsByIdAndProviderId(5, 1)).thenReturn(true);
                when(serviceRepository.existsByIdAndProviderId(6, 1)).thenReturn(true);

                // Query for service 5: blocked slots should be excluded
                List<LocalDateTime> slotsFor5 = availabilityService.getAvailableSlots(1, 5, date);
                assertFalse(slotsFor5.contains(date.atTime(9, 30)));
                assertFalse(slotsFor5.contains(date.atTime(10, 0)));

                // Query for service 6: NOT blocked by service 5's block
                List<LocalDateTime> slotsFor6 = availabilityService.getAvailableSlots(1, 6, date);
                assertTrue(slotsFor6.contains(date.atTime(9, 30)));
                assertTrue(slotsFor6.contains(date.atTime(10, 0)));
        }

        @Test
        void shouldExcludeGlobalBlockedPeriodForAllServices() {
                LocalDate date = LocalDate.now().plusDays(5);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(12, 0));
                hours.setIsClosed(false);

                // Global UNAVAILABLE period (serviceId = null)
                ProviderAvailability globalBlock = new ProviderAvailability();
                globalBlock.setProviderId(1);
                globalBlock.setServiceId(null);
                globalBlock.setStartsAt(date.atTime(10, 0));
                globalBlock.setEndsAt(date.atTime(11, 0));
                globalBlock.setAvailabilityStatus(AvailabilityStatus.UNAVAILABLE);

                ServiceListing service = new ServiceListing();
                service.setProviderId(1);
                service.setEstimatedDurationMinutes(60);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));
                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(List.of(globalBlock));
                when(serviceRepository.findById(5)).thenReturn(Optional.of(service));

                // New ownership validation
                when(serviceRepository.existsByIdAndProviderId(5, 1)).thenReturn(true);

                List<LocalDateTime> slots = availabilityService.getAvailableSlots(1, 5, date);

                assertFalse(slots.contains(date.atTime(10, 0)));
        }

        @Test
        void shouldRestrictSlotsToCustomAvailableWindows() {
                LocalDate date = LocalDate.now().plusDays(5);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(17, 0));
                hours.setIsClosed(false);

                // AVAILABLE window only between 10:00 and 11:30
                ProviderAvailability customAvailable = new ProviderAvailability();
                customAvailable.setProviderId(1);
                customAvailable.setStartsAt(date.atTime(10, 0));
                customAvailable.setEndsAt(date.atTime(11, 30));
                customAvailable.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                ServiceListing service = new ServiceListing();
                service.setProviderId(1);
                service.setEstimatedDurationMinutes(45);

                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));
                when(providerAvailabilityRepository.findByProviderId(1)).thenReturn(List.of(customAvailable));
                when(serviceRepository.findById(5)).thenReturn(Optional.of(service));

                // New ownership validation
                when(serviceRepository.existsByIdAndProviderId(5, 1)).thenReturn(true);

                List<LocalDateTime> slots = availabilityService.getAvailableSlots(1, 5, date);

                assertEquals(2, slots.size());
                assertTrue(slots.contains(date.atTime(10, 0)));
                assertTrue(slots.contains(date.atTime(10, 30)));
        }

        @Test
        void shouldReturnEmptyListWhenClosed() {
                LocalDate date = LocalDate.now().plusDays(5);

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(1);
                hours.setDayOfWeek(date.getDayOfWeek().getValue());
                hours.setIsClosed(true);

                ServiceListing service = new ServiceListing();
                service.setProviderId(1);
                service.setEstimatedDurationMinutes(60);

                when(serviceRepository.findById(5)).thenReturn(Optional.of(service));
                when(serviceRepository.existsByIdAndProviderId(5, 1)).thenReturn(true);
                when(providerHoursRepository.findByProviderId(1)).thenReturn(List.of(hours));

                List<LocalDateTime> slots = availabilityService.getAvailableSlots(1, 5, date);

                assertTrue(slots.isEmpty());
        }

        @Test
        void shouldReturnOnlyDatesWithAvailableSlots() {

                Integer providerId = 1;

                LocalDate today = LocalDate.now();

                ProviderHours hours = new ProviderHours();
                hours.setProviderId(providerId);
                hours.setDayOfWeek(today.plusDays(1).getDayOfWeek().getValue());
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(12, 0));
                hours.setIsClosed(false);

                when(providerHoursRepository.findByProviderId(providerId))
                                .thenReturn(List.of(hours));

                when(providerAvailabilityRepository.findByProviderId(providerId))
                                .thenReturn(Collections.emptyList());

                List<LocalDate> result = availabilityService.getAvailableDates(providerId, null, null);

                assertNotNull(result);
                assertFalse(result.isEmpty());

                assertTrue(result.stream().allMatch(date -> !date.isBefore(today) &&
                                !date.isAfter(today.plusDays(29))));

                assertTrue(result.stream().allMatch(date -> date.getDayOfWeek().getValue() == hours.getDayOfWeek()));
        }

        @Test
        void shouldRejectWorkingHoursWhenStartTimeIsAfterEndTime() {
                ProviderHours hours = new ProviderHours();

                hours.setProviderId(1);
                hours.setDayOfWeek(1);
                hours.setStartTime(LocalTime.of(17, 0));
                hours.setEndTime(LocalTime.of(9, 0));
                hours.setIsClosed(false);

                when(providerHoursRepository.existsByProviderIdAndDayOfWeek(1, 1))
                                .thenReturn(false);

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.saveProviderHours(hours));

                verify(providerHoursRepository, never()).save(any());
        }

        @Test
        void shouldRejectWorkingHoursWhenStartTimeEqualsEndTime() {
                ProviderHours hours = new ProviderHours();

                hours.setProviderId(1);
                hours.setDayOfWeek(1);
                hours.setStartTime(LocalTime.of(9, 0));
                hours.setEndTime(LocalTime.of(9, 0));
                hours.setIsClosed(false);

                when(providerHoursRepository.existsByProviderIdAndDayOfWeek(1, 1))
                                .thenReturn(false);

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.saveProviderHours(hours));

                verify(providerHoursRepository, never()).save(any());
        }

        @Test
        void shouldRejectCreatingAvailabilityWithPastDate() {
                ProviderAvailability availability = new ProviderAvailability();

                availability.setProviderId(1);
                availability.setStartsAt(LocalDateTime.now().minusDays(1));
                availability.setEndsAt(LocalDateTime.now().plusHours(1));
                availability.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.saveAvailability(availability));

                verify(providerAvailabilityRepository, never())
                                .save(any(ProviderAvailability.class));
        }

        @Test
        void shouldRejectAvailabilityForServiceOwnedByAnotherProvider() {
                ProviderAvailability availability = new ProviderAvailability();

                availability.setProviderId(1);
                availability.setServiceId(10);
                availability.setStartsAt(LocalDateTime.now().plusDays(2));
                availability.setEndsAt(LocalDateTime.now().plusDays(2).plusHours(2));
                availability.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                when(serviceRepository.existsByIdAndProviderId(10, 1))
                                .thenReturn(false);

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.saveAvailability(availability));

                verify(providerAvailabilityRepository, never())
                                .save(any(ProviderAvailability.class));
        }

        @Test
        void shouldRejectAvailabilityUpdateWhenStartTimeIsAfterEndTime() {
                Integer id = 20;

                ProviderAvailability existing = new ProviderAvailability();
                existing.setId(id);
                existing.setProviderId(1);

                ProviderAvailability updated = new ProviderAvailability();
                updated.setProviderId(1);
                updated.setStartsAt(LocalDateTime.now().plusDays(2).withHour(17));
                updated.setEndsAt(LocalDateTime.now().plusDays(2).withHour(9));
                updated.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                when(providerAvailabilityRepository.findById(id))
                                .thenReturn(Optional.of(existing));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.updateAvailability(id, updated));

                verify(providerAvailabilityRepository, never())
                                .save(any(ProviderAvailability.class));
        }

        @Test
        void shouldRejectAvailabilityUpdateWhenStartDateIsInThePast() {
                Integer id = 20;

                ProviderAvailability existing = new ProviderAvailability();
                existing.setId(id);
                existing.setProviderId(1);

                ProviderAvailability updated = new ProviderAvailability();
                updated.setProviderId(1);
                updated.setStartsAt(LocalDateTime.now().minusDays(1));
                updated.setEndsAt(LocalDateTime.now().plusHours(1));
                updated.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

                when(providerAvailabilityRepository.findById(id))
                                .thenReturn(Optional.of(existing));

                assertThrows(IllegalArgumentException.class,
                                () -> availabilityService.updateAvailability(id, updated));

                verify(providerAvailabilityRepository, never())
                                .save(any(ProviderAvailability.class));
        }
}