
package com.handygrid.provider.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
public class ProviderDocumentStorageService {

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024;

    private final Path storageLocation;

    public ProviderDocumentStorageService(
            @Value("${provider.storage.location}") String storageLocation) {

        this.storageLocation = Paths.get(storageLocation)
                .toAbsolutePath()
                .normalize();
    }

    public String storeFile(MultipartFile file) throws IOException {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Please select a file to upload");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "File size must not exceed 10 MB");
        }

        byte[] header = new byte[8];

        try (InputStream input = file.getInputStream()) {
            int bytesRead = input.read(header);

            if (bytesRead < 3) {
                throw new IllegalArgumentException(
                        "Invalid or unsupported file");
            }
        }

        String extension;

        // Check PDF signature
        if (header[0] == '%' && header[1] == 'P'
                && header[2] == 'D' && header[3] == 'F'
                && header[4] == '-') {

            extension = ".pdf";

            // Check JPEG signature
        } else if ((header[0] & 0xFF) == 0xFF
                && (header[1] & 0xFF) == 0xD8
                && (header[2] & 0xFF) == 0xFF) {

            extension = ".jpg";

            // Check PNG signature
        } else if ((header[0] & 0xFF) == 0x89
                && header[1] == 0x50
                && header[2] == 0x4E
                && header[3] == 0x47
                && header[4] == 0x0D
                && header[5] == 0x0A
                && header[6] == 0x1A
                && header[7] == 0x0A) {

            extension = ".png";

        } else {
            throw new IllegalArgumentException(
                    "Only valid PDF, JPEG and PNG files are allowed");
        }

        Files.createDirectories(storageLocation);

        String storedFileName = UUID.randomUUID() + extension;

        Path destination = storageLocation.resolve(storedFileName)
                .normalize();

        if (!destination.startsWith(storageLocation)) {
            throw new IOException("Invalid file location");
        }

        try (InputStream input = file.getInputStream()) {
            Files.copy(input, destination);
        }

        return storedFileName;
    }
}
