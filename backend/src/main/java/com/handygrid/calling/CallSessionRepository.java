package com.handygrid.calling;

import com.handygrid.calling.entity.CallSession;
import com.handygrid.calling.entity.CallStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Owner: Member 9
 * Purpose: Persistence for call sessions — lookup by public id (used in URLs and WebSocket
 * topics), per-conversation live-call guards, and call history ordering.
 */
public interface CallSessionRepository extends JpaRepository<CallSession, Integer> {

    Optional<CallSession> findByPublicId(String publicId);

    /** Newest RINGING call in a conversation — used by the lazy missed-call sweep. */
    Optional<CallSession> findFirstByConversationIdAndStatusOrderByCreatedAtDescIdDesc(
            Integer conversationId, CallStatus status);

    /** Newest live (RINGING or ACCEPTED) call — startCall rejects when one still exists. */
    Optional<CallSession> findFirstByConversationIdAndStatusInOrderByCreatedAtDescIdDesc(
            Integer conversationId, Collection<CallStatus> statuses);

    /** Call history for a conversation, newest first. */
    List<CallSession> findByConversationIdOrderByCreatedAtDescIdDesc(Integer conversationId);
}