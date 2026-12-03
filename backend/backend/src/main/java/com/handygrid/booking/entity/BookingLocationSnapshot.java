package com.handygrid.booking.entity;

import com.handygrid.common.BaseEntity;
import jakarta.persistence.*;

import java.math.BigDecimal;

@Entity
@Table(name = "booking_locations")
public class BookingLocationSnapshot extends BaseEntity {
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false, unique = true)
    private Booking booking;
    @Column(name = "source_address_id", nullable = false)
    private Long sourceAddressId;
    @Column(length = 60)
    private String label;
    @Column(name = "address_line_1", nullable = false, length = 255)
    private String addressLine1;
    @Column(name = "address_line_2", length = 255)
    private String addressLine2;
    @Column(length = 120)
    private String area;
    @Column(nullable = false, length = 120)
    private String city;
    @Column(nullable = false, length = 120)
    private String region;
    @Column(name = "country_code", nullable = false, length = 2)
    private String countryCode;
    @Column(name = "postal_code", length = 20)
    private String postalCode;
    @Column(precision = 10, scale = 7)
    private BigDecimal latitude;
    @Column(precision = 10, scale = 7)
    private BigDecimal longitude;

    public Booking getBooking() {
        return booking;
    }

    public void setBooking(Booking v) {
        booking = v;
    }

    public Long getSourceAddressId() {
        return sourceAddressId;
    }

    public void setSourceAddressId(Long v) {
        sourceAddressId = v;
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

    public String getCity() {
        return city;
    }

    public void setCity(String v) {
        city = v;
    }

    public String getRegion() {
        return region;
    }

    public void setRegion(String v) {
        region = v;
    }

    public String getCountryCode() {
        return countryCode;
    }

    public void setCountryCode(String v) {
        countryCode = v;
    }

    public String getPostalCode() {
        return postalCode;
    }

    public void setPostalCode(String v) {
        postalCode = v;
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
}
