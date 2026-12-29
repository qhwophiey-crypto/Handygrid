package com.handygrid.booking.dto;

import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingRequest;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Response body for a booking. NOTE: phone numbers are deliberately NOT exposed in
 * booking responses (product requirement); parties communicate in-platform and see
 * each other's names only. Provider identity is exposed via display/business name.
 */
public class BookingResponse {

    private Integer id;
    private String publicId;
    private String bookingReference;

    private Integer customerId;
    private String customerName;
    private Integer providerId;
    private String providerDisplayName;
    private Integer providerUserId;
    private Integer serviceId;
    private String serviceTitle;
    private Integer pricingOptionId;
    private String pricingOptionName;

    private String bookingType;
    private String status;

    private LocalDateTime scheduledStart;
    private LocalDateTime scheduledEnd;

    private String serviceAddressSnapshot;
    private String serviceArea;
    private String serviceCity;
    private BigDecimal serviceLatitude;
    private BigDecimal serviceLongitude;

    private String customerNotes;

    private BigDecimal quotedAmount;
    private BigDecimal finalAmount;
    private String currency;

    private String cancellationReason;

    private LocalDateTime acceptedAt;
    private LocalDateTime startedAt;
    private LocalDateTime completedAt;
    private LocalDateTime customerConfirmedAt;
    private LocalDateTime cancelledAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    /** Present for REQUEST bookings: the customer's message and the provider's response. */
    private BookingRequestView request;

    public static BookingResponse from(Booking booking,
                                       String customerName,
                                       String providerDisplayName,
                                       Integer providerUserId,
                                       String serviceTitle,
                                       BookingRequest bookingRequest,
                                       String pricingOptionName) {
        BookingResponse dto = new BookingResponse();
        dto.setId(booking.getId());
        dto.setPublicId(booking.getPublicId());
        dto.setBookingReference(booking.getBookingReference());
        dto.setCustomerId(booking.getCustomerId());
        dto.setCustomerName(customerName);
        dto.setProviderId(booking.getProviderId());
        dto.setProviderDisplayName(providerDisplayName);
        dto.setProviderUserId(booking.getProviderId() == null ? null : providerUserId);
        dto.setServiceId(booking.getServiceId());
        dto.setServiceTitle(serviceTitle);
        dto.setPricingOptionId(booking.getPricingOptionId());
        dto.setPricingOptionName(pricingOptionName);
        dto.setBookingType(booking.getBookingType() != null ? booking.getBookingType().name() : null);
        dto.setStatus(booking.getStatus() != null ? booking.getStatus().name() : null);
        dto.setScheduledStart(booking.getScheduledStart());
        dto.setScheduledEnd(booking.getScheduledEnd());
        dto.setServiceAddressSnapshot(booking.getServiceAddressSnapshot());
        dto.setServiceArea(booking.getServiceArea());
        dto.setServiceCity(booking.getServiceCity());
        dto.setServiceLatitude(booking.getServiceLatitude());
        dto.setServiceLongitude(booking.getServiceLongitude());
        dto.setCustomerNotes(booking.getCustomerNotes());
        dto.setQuotedAmount(booking.getQuotedAmount());
        dto.setFinalAmount(booking.getFinalAmount());
        dto.setCurrency(booking.getCurrency());
        dto.setCancellationReason(booking.getCancellationReason());
        dto.setAcceptedAt(booking.getAcceptedAt());
        dto.setStartedAt(booking.getStartedAt());
        dto.setCompletedAt(booking.getCompletedAt());
        dto.setCustomerConfirmedAt(booking.getCustomerConfirmedAt());
        dto.setCancelledAt(booking.getCancelledAt());
        dto.setCreatedAt(booking.getCreatedAt());
        dto.setUpdatedAt(booking.getUpdatedAt());
        if (bookingRequest != null) {
            BookingRequestView view = new BookingRequestView();
            view.setCustomerMessage(bookingRequest.getCustomerMessage());
            view.setProviderResponse(bookingRequest.getProviderResponse());
            view.setRespondedAt(bookingRequest.getRespondedAt());
            view.setExpiresAt(bookingRequest.getExpiresAt());
            dto.setRequest(view);
        }
        return dto;
    }

    public static class BookingRequestView {
        private String customerMessage;
        private String providerResponse;
        private LocalDateTime respondedAt;
        private LocalDateTime expiresAt;

        public String getCustomerMessage() { return customerMessage; }
        public void setCustomerMessage(String customerMessage) { this.customerMessage = customerMessage; }
        public String getProviderResponse() { return providerResponse; }
        public void setProviderResponse(String providerResponse) { this.providerResponse = providerResponse; }
        public LocalDateTime getRespondedAt() { return respondedAt; }
        public void setRespondedAt(LocalDateTime respondedAt) { this.respondedAt = respondedAt; }
        public LocalDateTime getExpiresAt() { return expiresAt; }
        public void setExpiresAt(LocalDateTime expiresAt) { this.expiresAt = expiresAt; }
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public String getPublicId() { return publicId; }
    public void setPublicId(String publicId) { this.publicId = publicId; }
    public String getBookingReference() { return bookingReference; }
    public void setBookingReference(String bookingReference) { this.bookingReference = bookingReference; }
    public Integer getCustomerId() { return customerId; }
    public void setCustomerId(Integer customerId) { this.customerId = customerId; }
    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }
    public Integer getProviderId() { return providerId; }
    public void setProviderId(Integer providerId) { this.providerId = providerId; }
    public String getProviderDisplayName() { return providerDisplayName; }
    public void setProviderDisplayName(String providerDisplayName) { this.providerDisplayName = providerDisplayName; }
    public Integer getProviderUserId() { return providerUserId; }
    public void setProviderUserId(Integer providerUserId) { this.providerUserId = providerUserId; }
    public Integer getServiceId() { return serviceId; }
    public void setServiceId(Integer serviceId) { this.serviceId = serviceId; }
    public String getServiceTitle() { return serviceTitle; }
    public void setServiceTitle(String serviceTitle) { this.serviceTitle = serviceTitle; }
    public Integer getPricingOptionId() { return pricingOptionId; }
    public void setPricingOptionId(Integer pricingOptionId) { this.pricingOptionId = pricingOptionId; }
    public String getPricingOptionName() { return pricingOptionName; }
    public void setPricingOptionName(String pricingOptionName) { this.pricingOptionName = pricingOptionName; }
    public String getBookingType() { return bookingType; }
    public void setBookingType(String bookingType) { this.bookingType = bookingType; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getScheduledStart() { return scheduledStart; }
    public void setScheduledStart(LocalDateTime scheduledStart) { this.scheduledStart = scheduledStart; }
    public LocalDateTime getScheduledEnd() { return scheduledEnd; }
    public void setScheduledEnd(LocalDateTime scheduledEnd) { this.scheduledEnd = scheduledEnd; }
    public String getServiceAddressSnapshot() { return serviceAddressSnapshot; }
    public void setServiceAddressSnapshot(String serviceAddressSnapshot) { this.serviceAddressSnapshot = serviceAddressSnapshot; }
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
    public BigDecimal getQuotedAmount() { return quotedAmount; }
    public void setQuotedAmount(BigDecimal quotedAmount) { this.quotedAmount = quotedAmount; }
    public BigDecimal getFinalAmount() { return finalAmount; }
    public void setFinalAmount(BigDecimal finalAmount) { this.finalAmount = finalAmount; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getCancellationReason() { return cancellationReason; }
    public void setCancellationReason(String cancellationReason) { this.cancellationReason = cancellationReason; }
    public LocalDateTime getAcceptedAt() { return acceptedAt; }
    public void setAcceptedAt(LocalDateTime acceptedAt) { this.acceptedAt = acceptedAt; }
    public LocalDateTime getStartedAt() { return startedAt; }
    public void setStartedAt(LocalDateTime startedAt) { this.startedAt = startedAt; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }
    public LocalDateTime getCustomerConfirmedAt() { return customerConfirmedAt; }
    public void setCustomerConfirmedAt(LocalDateTime customerConfirmedAt) { this.customerConfirmedAt = customerConfirmedAt; }
    public LocalDateTime getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(LocalDateTime cancelledAt) { this.cancelledAt = cancelledAt; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
    public BookingRequestView getRequest() { return request; }
    public void setRequest(BookingRequestView request) { this.request = request; }
}
