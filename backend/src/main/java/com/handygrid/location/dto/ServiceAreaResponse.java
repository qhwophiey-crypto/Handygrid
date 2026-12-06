package com.handygrid.location.dto;

import com.handygrid.location.entity.ServiceArea;

public record ServiceAreaResponse(Long id, Long cityId, String city, Long regionId, String region, String area) {
    public static ServiceAreaResponse from(ServiceArea s) {
        var c = s.getCity();
        return new ServiceAreaResponse(s.getId(), c.getId(), c.getName(), c.getRegion().getId(), c.getRegion().getName(), s.getArea());
    }
}
