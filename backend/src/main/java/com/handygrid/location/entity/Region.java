package com.handygrid.location.entity;

import com.handygrid.common.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "regions")
public class Region extends BaseEntity {
    @Column(nullable = false, unique = true, length = 40)
    private String code;
    @Column(nullable = false, unique = true, length = 120)
    private String name;
    @Column(nullable = false)
    private boolean active = true;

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
