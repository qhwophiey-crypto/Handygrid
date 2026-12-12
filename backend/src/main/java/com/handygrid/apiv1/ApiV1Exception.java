package com.handygrid.apiv1;

import java.util.List;
import org.springframework.http.HttpStatus;

/**
 * Adapter-layer exception carrying the exact error contract the HandyGrid
 * frontend expects: a stable machine {@code code}, a human {@code detail},
 * and optional inline {@code errors[{field,message}]} (see
 * frontend/src/utils/errors.js). Rendered by {@link ApiV1ExceptionHandler}.
 */
public class ApiV1Exception extends RuntimeException {

    public record FieldError(String field, String message) {
    }

    private final HttpStatus status;
    private final String code;
    private final List<FieldError> fieldErrors;
    private final Integer retryAfterSeconds;

    public ApiV1Exception(HttpStatus status, String code, String message) {
        this(status, code, message, List.of(), null);
    }

    public ApiV1Exception(HttpStatus status, String code, String message, List<FieldError> fieldErrors) {
        this(status, code, message, fieldErrors, null);
    }

    public ApiV1Exception(
            HttpStatus status, String code, String message, List<FieldError> fieldErrors, Integer retryAfterSeconds) {
        super(message);
        this.status = status;
        this.code = code;
        this.fieldErrors = fieldErrors == null ? List.of() : List.copyOf(fieldErrors);
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public static ApiV1Exception rateLimited(String message, int retryAfterSeconds) {
        return new ApiV1Exception(
                HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", message, List.of(), retryAfterSeconds);
    }

    public static ApiV1Exception validation(List<FieldError> errors) {
        return new ApiV1Exception(
                HttpStatus.UNPROCESSABLE_ENTITY,
                "VALIDATION_ERROR",
                "Please fix the highlighted fields.",
                errors);
    }

    public static ApiV1Exception validationField(String field, String message) {
        return validation(List.of(new FieldError(field, message)));
    }

    public static ApiV1Exception notFound(String message) {
        return new ApiV1Exception(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }

    public List<FieldError> getFieldErrors() {
        return fieldErrors;
    }

    public Integer getRetryAfterSeconds() {
        return retryAfterSeconds;
    }
}
