package com.handygrid.auth.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Owner: Member 6
 * Purpose: Request payload for POST /api/auth/register (Sign Up).
 * Supports both the frontend RegisterPage/AuthModal fields (fullName, email, role, locality)
 * and the Backend Implementation Plan fields (fullName, email, phone, password).
 */
public class RegisterRequest {

    @Schema(example = "Kofi Boateng")
    @Size(max = 200, message = "Full name must not exceed 200 characters")
    private String fullName;

    @Schema(example = "Kofi")
    @Size(max = 100, message = "First name must not exceed 100 characters")
    private String firstName;

    @Schema(example = "Boateng")
    @Size(max = 100, message = "Last name must not exceed 100 characters")
    private String lastName;

    @Schema(example = "kofi@example.com")
    @NotBlank(message = "Please enter a valid email address.")
    @Email(message = "Please enter a valid email address.")
    @Size(max = 190, message = "Email must not exceed 190 characters")
    private String email;

    @Schema(example = "0240000000")
    @JsonAlias({"phoneNumber"})
    @Size(max = 30, message = "Phone number must not exceed 30 characters")
    private String phone;

    @Schema(example = "StrongPassword123")
    @Size(min = 6, max = 100, message = "Password must be between 6 and 100 characters")
    private String password;

    @Schema(example = "customer")
    private String role;

    @Schema(example = "Windy Ridge, Takoradi")
    @Size(max = 160, message = "Locality must not exceed 160 characters")
    private String locality;

    public RegisterRequest() {
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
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

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getLocality() {
        return locality;
    }

    public void setLocality(String locality) {
        this.locality = locality;
    }
}
