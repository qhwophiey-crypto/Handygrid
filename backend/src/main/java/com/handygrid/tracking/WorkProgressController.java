package com.handygrid.tracking;

import com.handygrid.common.ApiResponse;
import com.handygrid.tracking.dto.ProgressEventRequest;
import com.handygrid.tracking.dto.ProgressEventResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for submitting and viewing booking work-progress events. */
@RestController
@RequestMapping("/api/bookings/{bookingId}/progress-events")
public class WorkProgressController {

    private final WorkProgressService workProgressService;

    public WorkProgressController(WorkProgressService workProgressService) {
        this.workProgressService = workProgressService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ProgressEventResponse>> recordProgressEvent(
            Authentication authentication,
            @PathVariable Integer bookingId,
            @Valid @RequestBody ProgressEventRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Progress event recorded",
                workProgressService.recordProgressEvent(authentication, bookingId, request)));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<Page<ProgressEventResponse>>> getProgressEvents(
            Authentication authentication,
            @PathVariable Integer bookingId,
            @PageableDefault(size = 50) Pageable pageable) {
        pageable = PageRequest.of(pageable.getPageNumber(), Math.min(pageable.getPageSize(), 200));
        return ResponseEntity.ok(ApiResponse.ok("Progress events retrieved",
                workProgressService.getProgressEvents(authentication, bookingId, pageable)));
    }
}
