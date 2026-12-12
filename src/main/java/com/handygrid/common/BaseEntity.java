package com.handygrid.common;

import jakarta.persistence.Column;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

/**
 * Owner: Member 1 (Foundation / Integration)
 * Purpose: Shared JPA mapped superclass providing common audit fields (id, createdAt, updatedAt).
 *
 * ID strategy: the HandyGrid MySQL schema uses INT UNSIGNED for primary keys
 * (docs/database/handygrid_db.sql, migrations V1-V10). INT UNSIGNED is mapped to Java
 * Integer because Hibernate reports `int unsigned` as Types#INTEGER; a Long field fails
 * schema validation with "found [int unsigned], but expecting [bigint]". Integer covers
 * positive ids up to 2,147,483,647, the practical id space for this product. Values that
 * legitimately need long (epoch millis, monetary amounts) keep their own types.
 */
@MappedSuperclass
public abstract class BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
