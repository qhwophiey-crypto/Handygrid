package com.handygrid.calling;

import com.handygrid.calling.entity.CallParticipant;
import com.handygrid.calling.entity.CallParticipantId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/**
 * Owner: Member 9
 * Purpose: Persistence for call participants keyed by the composite (call_id, user_id).
 */
public interface CallParticipantRepository extends JpaRepository<CallParticipant, CallParticipantId> {

    List<CallParticipant> findByIdCallId(Integer callId);

    Optional<CallParticipant> findByIdCallIdAndIdUserId(Integer callId, Integer userId);
}