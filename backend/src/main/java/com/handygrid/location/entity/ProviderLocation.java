package com.handygrid.location.entity;

import com.handygrid.common.BaseEntity;
import com.handygrid.user.entity.User;
import jakarta.persistence.*;

import java.math.BigDecimal;

@Entity
@Table(name = "provider_locations")
public class ProviderLocation extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "provider_id", nullable = false)
    private User provider;
    @Column(nullable = false, length = 60)
    private String label;
    @Column(name = "address_line_1", nullable = false, length = 255)
    private String addressLine1;
    @Column(name = "address_line_2", length = 255)
    private String addressLine2;
    @Column(length = 120)
    private String area;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "city_id", nullable = false)
    private City city;
    @Column(name = "country_code", nullable = false, length = 2)
    private String countryCode = "GH";
    @Column(nullable = false, precision = 10, scale = 7)
    private BigDecimal latitude;
    @Column(nullable = false, precision = 10, scale = 7)
    private BigDecimal longitude;
    @Column(name = "is_primary", nullable = false)
    private boolean primary;

    public User getProvider() {
        return provider;
    }

    public void setProvider(User v) {
        provider = v;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String v) {
        label = v;
    }

    public String getAddressLine1() {
        return addressLine1;
    }

    public void setAddressLine1(String v) {
        addressLine1 = v;
    }

    public String getAddressLine2() {
        return addressLine2;
    }

    public void setAddressLine2(String v) {
        addressLine2 = v;
    }

    public String getArea() {
        return area;
    }

    public void setArea(String v) {
        area = v;
    }

    public City getCity() {
        return city;
    }

    public void setCity(City v) {
        city = v;
    }

    public String getCountryCode() {
        return countryCode;
    }

    public void setCountryCode(String v) {
        countryCode = v;
    }

    public BigDecimal getLatitude() {
        return latitude;
    }

    public void setLatitude(BigDecimal v) {
        latitude = v;
    }

    public BigDecimal getLongitude() {
        return longitude;
    }

    public void setLongitude(BigDecimal v) {
        longitude = v;
    }

    public boolean isPrimary() {
        return primary;
    }

    public void setPrimary(boolean v) {
        primary = v;
    }
}
