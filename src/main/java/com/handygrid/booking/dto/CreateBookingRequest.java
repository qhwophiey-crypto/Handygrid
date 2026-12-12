package com.handygrid.booking.dto;

import com.handygrid.booking.entity.BookingType;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Request body for POST /api/bookings.
 *
 * The client NEVER sends an amount: quoted_amount is computed server-side from the
 * service's active pricing option (or the service base price) and snapshotted on the
 * booking. The scheduled end time is derived server-side from the pricing option
 * duration (falling back to the service duration and a 60 minute default) unless the
 * client explicitly supplies scheduledEnd.
 */
public class CreateBookingRequest {

    @NotNull(message = "serviceId is required")
    private Integer serviceId;

    /** Optional pricing option; must belong to the given service and be active. */
    private Integer pricingOptionId;

    @NotNull(message = "bookingType is required (INSTANT or REQUEST)")
    private BookingType bookingType;

    @NotNull(message = "scheduledStart is required")
    @Future(message = "scheduledStart must be in the future")
    private LocalDateTime scheduledStart;

    /** Optional explicit end; validated to be after scheduledStart and within working hours. */
    private LocalDateTime scheduledEnd;

    @NotBlank(message = "serviceAddress is required")
    @Size(max = 2000, message = "serviceAddress must not exceed 2000 characters")
    private String serviceAddress;

    @Size(max = 120, message = "serviceArea must not exceed 120 characters")
    private String serviceArea;

    @Size(max = 120, message = "serviceCity must not exceed 120 characters")
    private String serviceCity;

    private BigDecimal serviceLatitude;

    private BigDecimal serviceLongitude;

    @Size(max = 2000, message = "customerNotes must not exceed 2000 characters")
    private String customerNotes;

    /** Only used for REQUEST bookings: message shown to the provider. */
    @Size(max = 2000, message = "requestMessage must not exceed 2000 characters")
    private String requestMessage;

    public Integer getServiceId() { return serviceId; }
    public void setServiceId(Integer serviceId) { this.serviceId = serviceId; }
    public Integer getPricingOptionId() { return pricingOptionId; }
    public void setPricingOptionId(Integer pricingOptionId) { this.pricingOptionId = pricingOptionId; }
    public BookingType getBookingType() { return bookingType; }
    public void setBookingType(BookingType bookingType) { this.bookingType = bookingType; }
    public LocalDateTime getScheduledStart() { return scheduledStart; }
    public void setScheduledStart(LocalDateTime scheduledStart) { this.scheduledStart = scheduledStart; }
    public LocalDateTime getScheduledEnd() { return scheduledEnd; }
    public void setScheduledEnd(LocalDateTime scheduledEnd) { this.scheduledEnd = scheduledEnd; }
    public String getServiceAddress() { return serviceAddress; }
    public void setServiceAddress(String serviceAddress) { this.serviceAddress = serviceAddress; }
    public String getServiceArea() { return serviceArea; }
    public void setServiceArea(String serviceArea) { this.serviceArea = serviceArea; }
    public String getServiceCity() { return serviceCity; }
    public void setServiceCity(String serviceCity) { this.serviceCity = serviceCity; }
    public BigDecimal getServiceLatitude() { return serviceLatitude; }
    public void setServiceLatitude(BigDecimal serviceLatitude) { this.serviceLatitude = serviceLatitude; }
    public BigDecimal getServiceLongitude() { return serviceLongitude; }
    public void setServiceLongitude(BigDecimal serviceLongitude) { this.serviceLongitude = serviceLongitude; }
    public String getCustomerNotes() { return customerNotes; }
    public void setCustomerNotes(String customerNotes) { this.customerNotes = customerNotes; }
    public String getRequestMessage() { return requestMessage; }
    public void setRequestMessage(String requestMessage) { this.requestMessage = requestMessage; }
}
