
package com.handygrid.provider;

import com.handygrid.provider.dto.ProviderDocumentResponse;
import com.handygrid.provider.dto.ProviderProfileResponse;
import com.handygrid.provider.dto.UpdateProviderProfileRequest;
import com.handygrid.provider.entity.ProviderDocument;

import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.*;

/**
 * Owner: Member 7
 * Purpose: Tests for provider profile management
 * and verification document endpoints.
 */
class ProviderControllerTest {

    private final ProviderService providerService =
            mock(ProviderService.class);

    private final ProviderDocumentService documentService =
            mock(ProviderDocumentService.class);

    private final ProviderController providerController =
            new ProviderController(providerService, documentService);

    // Test updating provider profile
    @Test
    void updateProfileReturnsSuccessResponse() {

        Authentication authentication = mock(Authentication.class);

        UpdateProviderProfileRequest request =
                new UpdateProviderProfileRequest();

        request.setDisplayName("Test Provider");

        ProviderProfileResponse expectedProfile =
                mock(ProviderProfileResponse.class);

        when(providerService.updateProfile(authentication, request))
                .thenReturn(expectedProfile);

        ResponseEntity<?> response =
                providerController.updateProfile(request, authentication);

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());

        verify(providerService).updateProfile(authentication, request);
    }

    // Test retrieving logged-in provider profile
    @Test
    void getMyProfileReturnsSuccessResponse() {

        Authentication authentication = mock(Authentication.class);

        ProviderProfileResponse expectedProfile =
                mock(ProviderProfileResponse.class);

        when(providerService.getMyProfile(authentication))
                .thenReturn(expectedProfile);

        ResponseEntity<?> response =
                providerController.getMyProfile(authentication);

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());

        verify(providerService).getMyProfile(authentication);
    }

    // Test uploading provider verification document
    @Test
    void uploadDocumentReturnsSuccessResponse() {

        Authentication authentication = mock(Authentication.class);
        MultipartFile file = mock(MultipartFile.class);

        ProviderDocument.DocumentType documentType =
                ProviderDocument.DocumentType.GOVERNMENT_ID;

        String documentReference = "ID123456";

        ProviderDocument expectedDocument =
                mock(ProviderDocument.class);

        when(documentService.uploadDocument(
                authentication, file, documentType, documentReference))
                .thenReturn(expectedDocument);

        ResponseEntity<?> response = providerController.uploadDocument(
                file, documentType, documentReference, authentication);

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());

        verify(documentService).uploadDocument(
                authentication, file, documentType, documentReference);
    }

    // Test retrieving logged-in provider's documents
    @Test
    void getMyDocumentsReturnsSuccessResponse() {

        Authentication authentication = mock(Authentication.class);

        List<ProviderDocumentResponse> expectedDocuments = List.of();

        when(documentService.getMyDocuments(authentication))
                .thenReturn(expectedDocuments);

        ResponseEntity<?> response =
                providerController.getMyDocuments(authentication);

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());

        verify(documentService).getMyDocuments(authentication);
    }
}
