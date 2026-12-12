package com.handygrid.location.dto;

import com.handygrid.location.entity.ProviderLocation;

import java.math.BigDecimal;

public record ProviderLocationResponse(Integer id, String label, String addressLine1, String addressLine2, String area,
                                       Integer cityId, String city,
                                       Integer regionId, String region, String countryCode, BigDecimal latitude,
                                       BigDecimal longitude, boolean isPrimary) {
    public static ProviderLocationResponse from(ProviderLocation p) {
        var c = p.getCity();
        return new ProviderLocationResponse(p.getId(), p.getLabel(), p.getAddressLine1(), p.getAddressLine2(), p.getArea(), c.getId(), c.getName(), c.getRegion().getId(), c.getRegion().getName(), p.getCountryCode(), p.getLatitude(), p.getLongitude(), p.isPrimary());
    }
}
