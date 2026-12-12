package com.handygrid.messaging;

import com.handygrid.messaging.entity.Message;
import java.time.LocalDateTime;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Owner: Member 9
 * Purpose: Repository for messages. History pages oldest-first so clients read
 * forward; unread counts exclude the reader's own messages and soft-deleted rows.
 */
public interface MessageRepository extends JpaRepository<Message, Integer> {

    Page<Message> findByConversationIdAndDeletedAtIsNullOrderBySentAtAscIdAsc(
            Integer conversationId, Pageable pageable);

    long countByConversationIdAndSentAtAfterAndSenderIdNotAndDeletedAtIsNull(
            Integer conversationId, LocalDateTime sentAtAfter, Integer senderId);

    long countByConversationIdAndSenderIdNotAndDeletedAtIsNull(Integer conversationId, Integer senderId);
}