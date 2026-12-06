package com.handygrid.location.entity;

import com.handygrid.common.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "cities")
public class City extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "region_id", nullable = false)
    private Region region;
    @Column(nullable = false, length = 60)
    private String code;
    @Column(nullable = false, length = 120)
    private String name;
    @Column(nullable = false)
    private boolean active = true;

    public Region getRegion() {
        return region;
    }

    public void setRegion(Region v) {
        region = v;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String v) {
        code = v;
    }

    public String getName() {
        return name;
    }

    public void setName(String v) {
        name = v;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean v) {
        active = v;
    }
}
