package com.handygrid.messaging.dto;

import com.handygrid.messaging.entity.Message;
import java.util.List;
import org.springframework.data.domain.Page;

/**
 * Explicit pagination wrapper for message history. Avoids serializing Spring's
 * PageImpl directly (unstable JSON shape across Spring Boot versions) and keeps
 * the frontend contract stable: oldest-first content, page metadata, hasNext for
 * infinite scroll.
 */
public class MessagePageResponse {

    private List<MessageResponse> content;
    private int page;
    private int size;
    private long totalElements;
    private int totalPages;
    private boolean hasNext;

    public static MessagePageResponse from(Page<Message> messages) {
        MessagePageResponse response = new MessagePageResponse();
        response.setContent(messages.getContent().stream().map(MessageResponse::from).toList());
        response.setPage(messages.getNumber());
        response.setSize(messages.getSize());
        response.setTotalElements(messages.getTotalElements());
        response.setTotalPages(messages.getTotalPages());
        response.setHasNext(messages.hasNext());
        return response;
    }

    public List<MessageResponse> getContent() { return content; }
    public void setContent(List<MessageResponse> content) { this.content = content; }

    public int getPage() { return page; }
    public void setPage(int page) { this.page = page; }

    public int getSize() { return size; }
    public void setSize(int size) { this.size = size; }

    public long getTotalElements() { return totalElements; }
    public void setTotalElements(long totalElements) { this.totalElements = totalElements; }

    public int getTotalPages() { return totalPages; }
    public void setTotalPages(int totalPages) { this.totalPages = totalPages; }

    public boolean isHasNext() { return hasNext; }
    public void setHasNext(boolean hasNext) { this.hasNext = hasNext; }
}