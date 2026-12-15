package com.handygrid.payment.gateway;

/**
 * Owner: Member 8 & Member 10
 * Purpose: A failure talking to the payment provider.
 *
 * <p>Deliberately carries no request body, no headers and no key: a gateway exception frequently
 * ends up in a log or a monitoring alert, and none of those may contain a secret or a customer's
 * payload.
 */
public class GatewayException extends RuntimeException {

    public GatewayException(String message) {
        super(message);
    }

    public GatewayException(String message, Throwable cause) {
        super(message, cause);
    }
}
