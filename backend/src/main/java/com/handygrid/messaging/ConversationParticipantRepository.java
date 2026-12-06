package com.handygrid.messaging;

import com.handygrid.messaging.entity.ConversationParticipant;
import com.handygrid.messaging.entity.ConversationParticipantId;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Owner: Member 9
 * Purpose: Repository for conversation membership rows. Derived queries navigate
 * the composite embedded id (findByIdConversationIdAndIdUserId etc.).
 */
public interface ConversationParticipantRepository
        extends JpaRepository<ConversationParticipant, ConversationParticipantId> {

    List<ConversationParticipant> findByIdConversationId(Integer conversationId);

    Optional<ConversationParticipant> findByIdConversationIdAndIdUserId(Integer conversationId, Integer userId);

    List<ConversationParticipant> findByIdUserId(Integer userId);
}