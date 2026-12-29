package com.handygrid.apiv1;

import com.handygrid.auth.AccountPendingException;
import com.handygrid.payment.gateway.GatewayException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Renders /api/v1 failures in the frontend's assumed error contract
 * ({code, detail, title, errors[{field,message}]}) instead of the shared
 * ApiResponse envelope used by the legacy /api/** controllers. Scoped to the
 * apiv1 package only, so existing API behaviour is unchanged.
 */
@RestControllerAdvice(basePackages = "com.handygrid.apiv1")
public class ApiV1ExceptionHandler {

    @ExceptionHandler(ApiV1Exception.class)
    public ResponseEntity<Map<String, Object>> handleApiV1(ApiV1Exception ex) {
        List<Map<String, String>> errors = new ArrayList<>();
        for (ApiV1Exception.FieldError fe : ex.getFieldErrors()) {
            errors.add(Map.of("field", fe.field(), "message", fe.message()));
        }
        ResponseEntity.BodyBuilder response = ResponseEntity.status(ex.getStatus());
        if (ex.getRetryAfterSeconds() != null) {
            response.header("Retry-After", String.valueOf(ex.getRetryAfterSeconds()));
        }
        return response.body(body(ex.getCode(), ex.getMessage(), errors));
    }

    @ExceptionHandler(AccountPendingException.class)
    public ResponseEntity<Map<String, Object>> handleAccountPending(AccountPendingException ex) {
        Map<String, Object> out = body(AccountPendingException.CODE, AccountPendingException.DETAIL, List.of());
        out.put("email", ex.getEmail());
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(out);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNoResourceFound(NoResourceFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(body("NOT_FOUND", "The requested resource was not found.", List.of()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleResponseStatus(
            ResponseStatusException ex, HttpServletRequest request) {
        HttpStatus status = HttpStatus.resolve(ex.getStatusCode().value());
        if (status == null) {
            status = HttpStatus.INTERNAL_SERVER_ERROR;
        }
        String uri = request == null ? "" : request.getRequestURI();
        String reason = ex.getReason() != null ? ex.getReason() : status.getReasonPhrase();
        return ResponseEntity.status(status)
                .body(body(codeFor(status, reason, uri), reason, List.of()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        List<Map<String, String>> errors = ex.getBindingResult().getFieldErrors().stream()
                .map(fe -> Map.of(
                        "field", fe.getField(),
                        "message", fe.getDefaultMessage() != null ? fe.getDefaultMessage() : "Invalid value."))
                .toList();
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(body("VALIDATION_ERROR", "Please fix the highlighted fields.", errors));
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<Map<String, Object>> handleUnsupportedMediaType(HttpMediaTypeNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
                .body(body("UNSUPPORTED_MEDIA_TYPE", "Send the request as JSON.", List.of()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(body("VALIDATION_ERROR", "That request could not be read. Check the form and try again.", List.of()));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, Object>> handleAccessDenied(AccessDeniedException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(body("FORBIDDEN", "You do not have permission to do that.", List.of()));
    }

    @ExceptionHandler(GatewayException.class)
    public ResponseEntity<Map<String, Object>> handleGateway(GatewayException ex) {
        String detail = ex.getMessage() != null && !ex.getMessage().isBlank()
                ? ex.getMessage()
                : "The payment gateway could not be reached. Please try again.";
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(body("PAYMENT_GATEWAY_ERROR", detail, List.of()));
    }

    private String codeFor(HttpStatus status, String reason, String uri) {
        return switch (status) {
            case UNAUTHORIZED -> uri.endsWith("/login") ? "INVALID_CREDENTIALS" : "SESSION_EXPIRED";
            case FORBIDDEN -> "FORBIDDEN";
            case NOT_FOUND -> "NOT_FOUND";
            case CONFLICT -> reason != null && reason.toLowerCase().contains("phone")
                    ? "PHONE_TAKEN"
                    : reason != null && reason.toLowerCase().contains("email")
                            ? "EMAIL_TAKEN"
                            : "CONFLICT";
            case UNPROCESSABLE_ENTITY -> "VALIDATION_ERROR";
            case TOO_MANY_REQUESTS -> "RATE_LIMITED";
            default -> "HTTP_" + status.value();
        };
    }

    private Map<String, Object> body(String code, String detail, List<Map<String, String>> errors) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("code", code);
        body.put("detail", detail);
        body.put("title", detail);
        body.put("errors", errors);
        return body;
    }
}
