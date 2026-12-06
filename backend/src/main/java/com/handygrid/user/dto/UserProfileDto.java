package com.handygrid.user.dto;

import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Owner: Member 6
 * Purpose: User profile DTO returned in AuthResponse and /api/users/me.
 * Includes fields expected by both the React frontend (uid, displayName, fullName, email, role, locality)
 * and the Backend Implementation Plan (id, publicId, firstName, lastName, phone, roles, accountStatus).
 */
public class UserProfileDto {

    private Integer id;
    private String publicId;
    private String uid;
    private String email;
    private String phone;
    private String firstName;
    private String lastName;
    private String fullName;
    private String displayName;
    private String role;
    private List<String> roles;
    private String locality;
    private String profileImageUrl;
    private String accountStatus;
    private LocalDateTime lastLoginAt;
    private LocalDateTime createdAt;

    public UserProfileDto() {
    }

    public static UserProfileDto fromEntity(User user) {
        UserProfileDto dto = new UserProfileDto();
        dto.setId(user.getId());
        dto.setPublicId(user.getPublicId());
        dto.setUid("usr_" + user.getPublicId().replace("-", ""));
        dto.setEmail(user.getEmail());
        dto.setPhone(user.getPhoneNumber());
        dto.setFirstName(user.getFirstName());
        dto.setLastName(user.getLastName());
        String fullName = user.getFullName();
        dto.setFullName(fullName);
        dto.setDisplayName(fullName);
        dto.setRole(user.getPrimaryFrontendRole());
        dto.setRoles(user.getRoles().stream()
                .map(Role::getCode)
                .sorted()
                .collect(Collectors.toList()));
        dto.setLocality(user.getLocality() != null ? user.getLocality() : "Windy Ridge, Takoradi");
        dto.setProfileImageUrl(user.getProfileImageUrl());
        dto.setAccountStatus(user.getAccountStatus());
        dto.setLastLoginAt(user.getLastLoginAt());
        dto.setCreatedAt(user.getCreatedAt());
        return dto;
    }

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public String getPublicId() {
        return publicId;
    }

    public void setPublicId(String publicId) {
        this.publicId = publicId;
    }

    public String getUid() {
        return uid;
    }

    public void setUid(String uid) {
        this.uid = uid;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getFirstName() {
        return firstName;
    }

    public void setFirstName(String firstName) {
        this.firstName = firstName;
    }

    public String getLastName() {
        return lastName;
    }

    public void setLastName(String lastName) {
        this.lastName = lastName;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public List<String> getRoles() {
        return roles;
    }

    public void setRoles(List<String> roles) {
        this.roles = roles;
    }

    public String getLocality() {
        return locality;
    }

    public void setLocality(String locality) {
        this.locality = locality;
    }

    public String getProfileImageUrl() {
        return profileImageUrl;
    }

    public void setProfileImageUrl(String profileImageUrl) {
        this.profileImageUrl = profileImageUrl;
    }

    public String getAccountStatus() {
        return accountStatus;
    }

    public void setAccountStatus(String accountStatus) {
        this.accountStatus = accountStatus;
    }

    public LocalDateTime getLastLoginAt() {
        return lastLoginAt;
    }

    public void setLastLoginAt(LocalDateTime lastLoginAt) {
        this.lastLoginAt = lastLoginAt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
