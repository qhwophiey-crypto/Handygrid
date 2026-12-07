package com.handygrid.calling;

import com.handygrid.calling.entity.CallEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * Owner: Member 9
 * Purpose: Persistence for the call_events audit trail, chronological per call.
 */
public interface CallEventRepository extends JpaRepository<CallEvent, Integer> {

    List<CallEvent> findByCallIdOrderByCreatedAtAscIdAsc(Integer callId);
}