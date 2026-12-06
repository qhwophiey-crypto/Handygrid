package com.handygrid.location.entity;

import com.handygrid.common.BaseEntity;
import com.handygrid.user.entity.User;
import jakarta.persistence.*;

@Entity
@Table(name = "service_areas")
public class ServiceArea extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "provider_id", nullable = false)
    private User provider;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "city_id", nullable = false)
    private City city;
    @Column(length = 120)
    private String area;

    public User getProvider() {
        return provider;
    }

    public void setProvider(User v) {
        provider = v;
    }

    public City getCity() {
        return city;
    }

    public void setCity(City v) {
        city = v;
    }

    public String getArea() {
        return area;
    }

    public void setArea(String v) {
        area = v;
    }
}
