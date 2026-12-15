
package com.handygrid.provider;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.provider.dto.ProviderDocumentResponse;
import com.handygrid.provider.entity.ProviderDocument;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.provider.storage.ProviderDocumentStorageService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;

/**
 * Owner: Member 7
 * Purpose: Handles provider verification document uploads and retrieval.
 */
@Service
public class ProviderDocumentService {

    private final ProviderDocumentRepository documentRepository;
    private final ProviderRepository providerRepository;
    private final CurrentUserResolver currentUserResolver;
    private final ProviderDocumentStorageService storageService;

    public ProviderDocumentService(
            ProviderDocumentRepository documentRepository,
            ProviderRepository providerRepository,
            CurrentUserResolver currentUserResolver,
            ProviderDocumentStorageService storageService) {

        this.documentRepository = documentRepository;
        this.providerRepository = providerRepository;
        this.currentUserResolver = currentUserResolver;
        this.storageService = storageService;
    }

    // Upload provider verification document
    @Transactional
    public ProviderDocument uploadDocument(
            Authentication authentication,
            MultipartFile file,
            ProviderDocument.DocumentType documentType,
            String documentReference) {

        if (!currentUserResolver.hasRole(authentication, "PROVIDER")) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only providers can upload documents");
        }

        Integer userId = currentUserResolver.requireUserId(authentication);

        ProviderProfile profile = providerRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Provider profile not found"));

        if (documentType == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Document type is required");
        }

        try {
            String storedFileName = storageService.storeFile(file);

            ProviderDocument document = new ProviderDocument();
            document.setProviderId(profile.getId());
            document.setDocumentType(documentType);
            document.setDocumentReference(documentReference);
            document.setPrivateFileUrl(storedFileName);
            document.setOriginalFileName(file.getOriginalFilename());
            document.setMimeType(file.getContentType());

            return documentRepository.save(document);

        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (IOException e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unable to store the uploaded document");
        }
    }

    // Get documents belonging to the logged-in provider
    @Transactional(readOnly = true)
    public List<ProviderDocumentResponse> getMyDocuments(
            Authentication authentication) {

        if (!currentUserResolver.hasRole(authentication, "PROVIDER")) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only providers can view their documents");
        }

        Integer userId = currentUserResolver.requireUserId(authentication);

        ProviderProfile profile = providerRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Provider profile not found"));

        return documentRepository.findAllByProviderId(profile.getId())
                .stream()
                .map(ProviderDocumentResponse::new)
                .toList();
    }
}
