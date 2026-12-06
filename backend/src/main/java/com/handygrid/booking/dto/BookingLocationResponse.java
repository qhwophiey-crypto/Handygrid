package com.handygrid.booking.dto;

import com.handygrid.booking.entity.*;

import java.math.BigDecimal;

public record BookingLocationResponse(Long bookingId, String bookingStatus, String label, String addressLine1,
                                      String addressLine2, String area,
                                      String city, String region, String countryCode, String postalCode,
                                      BigDecimal latitude, BigDecimal longitude) {
    public static BookingLocationResponse from(Booking b, BookingLocationSnapshot l) {
        return new BookingLocationResponse(b.getId(), b.getStatus(), l.getLabel(), l.getAddressLine1(), l.getAddressLine2(), l.getArea(), l.getCity(), l.getRegion(), l.getCountryCode(), l.getPostalCode(), l.getLatitude(), l.getLongitude());
    }
}
