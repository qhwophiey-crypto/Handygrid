
package com.handygrid.provider;

import com.handygrid.common.ApiResponse;
import com.handygrid.provider.dto.ProviderDocumentResponse;
import com.handygrid.provider.dto.ProviderProfileResponse;
import com.handygrid.provider.dto.UpdateProviderProfileRequest;
import com.handygrid.provider.entity.ProviderDocument;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Owner: Member 7
 * Purpose: REST endpoints for provider profile management
 * and verification document uploads and retrieval.
 */
@RestController
@RequestMapping("/api/providers")
public class ProviderController {

    private final ProviderService providerService;
    private final ProviderDocumentService documentService;

    public ProviderController(
            ProviderService providerService,
            ProviderDocumentService documentService) {

        this.providerService = providerService;
        this.documentService = documentService;
    }

    // Update provider profile
    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<ProviderProfileResponse>> updateProfile(
            @Valid @RequestBody UpdateProviderProfileRequest request,
            Authentication authentication) {

        ProviderProfileResponse profile =
                providerService.updateProfile(authentication, request);

        return ResponseEntity.ok(
                ApiResponse.ok("Provider profile updated successfully", profile));
    }

    // Get logged-in provider's profile
    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<ProviderProfileResponse>> getMyProfile(
            Authentication authentication) {

        ProviderProfileResponse profile =
                providerService.getMyProfile(authentication);

        return ResponseEntity.ok(
                ApiResponse.ok("Provider profile retrieved successfully", profile));
    }

    // Upload provider verification document
    @PostMapping(value = "/documents", consumes = "multipart/form-data")
    public ResponseEntity<ApiResponse<ProviderDocumentResponse>> uploadDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam("documentType") ProviderDocument.DocumentType documentType,
            @RequestParam(value = "documentReference", required = false)
            String documentReference,
            Authentication authentication) {

        ProviderDocument document = documentService.uploadDocument(
                authentication, file, documentType, documentReference);

        ProviderDocumentResponse response =
                new ProviderDocumentResponse(document);

        return ResponseEntity.ok(
                ApiResponse.ok("Provider document uploaded successfully", response));
    }

    // Get documents belonging to the logged-in provider
    @GetMapping("/documents")
    public ResponseEntity<ApiResponse<List<ProviderDocumentResponse>>> getMyDocuments(
            Authentication authentication) {

        List<ProviderDocumentResponse> documents =
                documentService.getMyDocuments(authentication);

        return ResponseEntity.ok(
                ApiResponse.ok("Provider documents retrieved successfully", documents));
    }
}
