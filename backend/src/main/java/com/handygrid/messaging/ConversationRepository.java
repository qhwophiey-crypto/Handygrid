package com.handygrid.messaging;

import com.handygrid.messaging.entity.Conversation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Owner: Member 9
 * Purpose: Repository for conversations. Entities use bare FK ids (no association
 * mappings), following the Booking convention, so membership queries go through
 * ConversationParticipant via a JPQL subselect.
 */
public interface ConversationRepository extends JpaRepository<Conversation, Integer> {

    Optional<Conversation> findByBookingId(Integer bookingId);

    @Query("""
            SELECT c FROM Conversation c
            WHERE EXISTS (SELECT 1 FROM ConversationParticipant p
                          WHERE p.id.conversationId = c.id
                            AND p.id.userId = :userId)
            ORDER BY c.createdAt DESC, c.id DESC
            """)
    List<Conversation> findAllForUser(@Param("userId") Integer userId);
}