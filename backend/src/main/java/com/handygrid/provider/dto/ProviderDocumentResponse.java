
package com.handygrid.provider.dto;

import com.handygrid.provider.entity.ProviderDocument;
import java.time.LocalDateTime;

public class ProviderDocumentResponse {

    private Integer id;
    private ProviderDocument.DocumentType documentType;
    private String originalFileName;
    private String mimeType;
    private LocalDateTime uploadedAt;

    public ProviderDocumentResponse(ProviderDocument document) {
        this.id = document.getId();
        this.documentType = document.getDocumentType();
        this.originalFileName = document.getOriginalFileName();
        this.mimeType = document.getMimeType();
        this.uploadedAt = document.getUploadedAt();
    }

    public Integer getId() {
        return id;
    }

    public ProviderDocument.DocumentType getDocumentType() {
        return documentType;
    }

    public String getOriginalFileName() {
        return originalFileName;
    }

    public String getMimeType() {
        return mimeType;
    }

    public LocalDateTime getUploadedAt() {
        return uploadedAt;
    }
}
