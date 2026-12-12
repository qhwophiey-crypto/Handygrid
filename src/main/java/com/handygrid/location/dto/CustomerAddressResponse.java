package com.handygrid.location.dto;

import com.handygrid.location.entity.CustomerAddress;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CustomerAddressResponse(Integer id, String label, String recipientName, String phoneNumber,
                                      String addressLine1, String addressLine2,
                                      String area, String city, String region, Integer cityId, Integer regionId,
                                      String countryCode, String postalCode, BigDecimal latitude, BigDecimal longitude,
                                      boolean isDefault, LocalDateTime createdAt, LocalDateTime updatedAt) {
    public static CustomerAddressResponse from(CustomerAddress a) {
        return new CustomerAddressResponse(a.getId(), a.getLabel(), a.getRecipientName(), a.getPhoneNumber(), a.getAddressLine1(), a.getAddressLine2(), a.getArea(), a.getCity(), a.getRegion(), a.getCityRecord() == null ? null : a.getCityRecord().getId(), a.getRegionRecord() == null ? null : a.getRegionRecord().getId(), a.getCountryCode(), a.getPostalCode(), a.getLatitude(), a.getLongitude(), a.isDefault(), a.getCreatedAt(), a.getUpdatedAt());
    }
}
