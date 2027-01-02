package com.agrisupply.platform.service;

import java.io.IOException;
import java.io.InputStream;
import java.security.GeneralSecurityException;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.exception.ValidationFailedException;

import io.minio.GetObjectArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.StatObjectArgs;
import io.minio.StatObjectResponse;
import io.minio.errors.ErrorResponseException;
import io.minio.errors.MinioException;

/**
 * Keeps evidence files in the private MinIO bucket, outside the database (DR-G05); the database keeps their storage key.
 * Accepts PDF, JPEG and PNG, recognised by their content rather than by their name, up to the size an admin sets.
 */
@Service
public class DocumentStorage {

    public record StoredFile(String key, String fileName, String contentType, long sizeBytes) {
    }

    /** A stored file ready to send back, under the name it was uploaded with. */
    public record Download(Resource resource, String fileName, String contentType) {
    }

    private static final Map<String, String> EXTENSIONS = Map.of(
            "application/pdf", "pdf", "image/jpeg", "jpg", "image/png", "png");

    private final MinioClient minio;
    private final String bucket;
    private final PlatformRuleService rules;

    public DocumentStorage(MinioClient minio, @Value("${app.minio.bucket}") String bucket, PlatformRuleService rules) {
        this.minio = minio;
        this.bucket = bucket;
        this.rules = rules;
    }

    public StoredFile store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw invalid("Choose a file to upload");
        }
        long maxBytes = rules.value(PlatformRule.MAX_EVIDENCE_FILE_SIZE_MB).longValue() * 1024 * 1024;
        if (file.getSize() > maxBytes) {
            throw invalid("The file is larger than " + maxBytes / (1024 * 1024) + " MB");
        }
        String contentType;
        try (InputStream in = file.getInputStream()) {
            contentType = detect(in.readNBytes(8));
        } catch (IOException failure) {
            throw invalid("The file could not be read");
        }
        if (contentType == null) {
            throw invalid("Only PDF, JPG and PNG files are accepted");
        }
        YearMonth month = YearMonth.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        String key = "%d/%02d/%s.%s".formatted(month.getYear(), month.getMonthValue(), UUID.randomUUID(), EXTENSIONS.get(contentType));
        try (InputStream in = file.getInputStream()) {
            minio.putObject(PutObjectArgs.builder().bucket(bucket).object(key)
                    .stream(in, file.getSize(), -1).contentType(contentType).build());
        } catch (MinioException | IOException | GeneralSecurityException failure) {
            throw unavailable(failure);
        }
        return new StoredFile(key, fileName(file.getOriginalFilename(), EXTENSIONS.get(contentType)), contentType, file.getSize());
    }

    /** A profile photo as stored: its type, and when it last changed (so a browser asks again). */
    public record AvatarInfo(String contentType, long version) {
    }

    /** Replaces the user's profile photo (USR-01): one object per user, JPEG or PNG only. */
    public void storeAvatar(String userId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw invalid("Choose a file to upload");
        }
        long maxBytes = rules.value(PlatformRule.MAX_EVIDENCE_FILE_SIZE_MB).longValue() * 1024 * 1024;
        if (file.getSize() > maxBytes) {
            throw invalid("The file is larger than " + maxBytes / (1024 * 1024) + " MB");
        }
        String contentType;
        try (InputStream in = file.getInputStream()) {
            contentType = detect(in.readNBytes(8));
        } catch (IOException failure) {
            throw invalid("The file could not be read");
        }
        if (!"image/jpeg".equals(contentType) && !"image/png".equals(contentType)) {
            throw invalid("The profile photo must be a JPG or PNG file");
        }
        try (InputStream in = file.getInputStream()) {
            minio.putObject(PutObjectArgs.builder().bucket(bucket).object(avatarKey(userId))
                    .stream(in, file.getSize(), -1).contentType(contentType).build());
        } catch (MinioException | IOException | GeneralSecurityException failure) {
            throw unavailable(failure);
        }
    }

    /** Empty when the user has no photo. */
    public Optional<AvatarInfo> avatar(String userId) {
        try {
            StatObjectResponse stat = minio.statObject(StatObjectArgs.builder().bucket(bucket).object(avatarKey(userId)).build());
            return Optional.of(new AvatarInfo(stat.contentType(), stat.lastModified().toInstant().toEpochMilli()));
        } catch (ErrorResponseException failure) {
            if ("NoSuchKey".equals(failure.errorResponse().code())) {
                return Optional.empty();
            }
            throw unavailable(failure);
        } catch (MinioException | IOException | GeneralSecurityException failure) {
            throw unavailable(failure);
        }
    }

    public Resource loadAvatar(String userId) {
        return load(avatarKey(userId));
    }

    /** Removing a photo that is not there is not an error. */
    public void removeAvatar(String userId) {
        try {
            minio.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(avatarKey(userId)).build());
        } catch (MinioException | IOException | GeneralSecurityException failure) {
            throw unavailable(failure);
        }
    }

    private static String avatarKey(String userId) {
        return "avatars/" + userId;
    }

    /** Streams the file from MinIO; Spring closes the stream once the response is sent. */
    public Resource load(String key) {
        try {
            return new InputStreamResource(minio.getObject(GetObjectArgs.builder().bucket(bucket).object(key).build()));
        } catch (ErrorResponseException failure) {
            if ("NoSuchKey".equals(failure.errorResponse().code())) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "The file is no longer available");
            }
            throw unavailable(failure);
        } catch (MinioException | IOException | GeneralSecurityException failure) {
            throw unavailable(failure);
        }
    }

    /** Content type from the first bytes; null for anything that is not PDF, JPEG or PNG. */
    static String detect(byte[] head) {
        if (startsWith(head, 0x25, 0x50, 0x44, 0x46)) {
            return "application/pdf";
        }
        if (startsWith(head, 0xFF, 0xD8, 0xFF)) {
            return "image/jpeg";
        }
        if (startsWith(head, 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)) {
            return "image/png";
        }
        return null;
    }

    private static boolean startsWith(byte[] head, int... signature) {
        if (head.length < signature.length) {
            return false;
        }
        for (int i = 0; i < signature.length; i++) {
            if ((head[i] & 0xFF) != signature[i]) {
                return false;
            }
        }
        return true;
    }

    /** The name the user gave, without folders, limited to 255 characters. */
    private static String fileName(String original, String extension) {
        String name = original == null ? "" : Arrays.stream(original.split("[/\\\\]")).reduce((a, b) -> b).orElse("").trim();
        if (name.isEmpty()) {
            name = "document." + extension;
        }
        return name.length() <= 255 ? name : name.substring(name.length() - 255);
    }

    private static ResponseStatusException unavailable(Exception failure) {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "File storage is not available right now; try again later", failure);
    }

    private static ValidationFailedException invalid(String message) {
        return new ValidationFailedException(message, Map.of("file", message));
    }
}
