package com.handygrid.auth;

import com.handygrid.auth.entity.EmailVerificationCode;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface EmailVerificationCodeRepository extends JpaRepository<EmailVerificationCode, Integer> {

    Optional<EmailVerificationCode> findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
            Integer userId, String purpose);

    List<EmailVerificationCode> findAllByUserIdAndPurposeAndConsumedAtIsNull(Integer userId, String purpose);
}
