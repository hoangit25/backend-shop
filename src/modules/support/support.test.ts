import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import { SupportService } from './support.service';

vi.mock('./support.socket', () => ({
  emitNewMessage: vi.fn(),
  emitConversationUpdated: vi.fn(),
  emitMessagesRead: vi.fn(),
  emitTicketUpdated: vi.fn(),
}));

describe('SupportService Security & Business Logic', () => {
  const userId = new Types.ObjectId().toString();
  const otherUserId = new Types.ObjectId().toString();
  const convId = new Types.ObjectId().toString();
  const ticketId = new Types.ObjectId().toString();

  let mockRepo: any;
  let service: SupportService;

  beforeEach(() => {
    mockRepo = {
      findConversationById: vi.fn(),
      findTicketById: vi.fn(),
      getMessages: vi.fn().mockResolvedValue({ messages: [], hasMore: false }),
      markMessagesRead: vi.fn().mockResolvedValue(undefined),
      findMessageByClientId: vi.fn().mockResolvedValue(null),
      createMessage: vi.fn(),
      listAdminConversations: vi.fn().mockResolvedValue({ conversations: [], meta: {} }),
      findLatestLiveChatByUser: vi.fn().mockResolvedValue(null),
      createConversation: vi.fn(),
    };
    service = new SupportService(mockRepo);
  });

  it('blocks a user from reading another user ticket', async () => {
    mockRepo.findTicketById.mockResolvedValue({
      _id: ticketId,
      user: { _id: otherUserId },
      conversation: convId,
    });

    await expect(service.getMyTicketDetail(userId, ticketId)).rejects.toThrow(
      'Bạn không có quyền xem yêu cầu hỗ trợ này'
    );
  });

  it('excludes internal notes when fetching ticket detail for user', async () => {
    mockRepo.findTicketById.mockResolvedValue({
      _id: ticketId,
      user: { _id: userId },
      conversation: convId,
    });

    await service.getMyTicketDetail(userId, ticketId);

    expect(mockRepo.getMessages).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: convId,
        includeInternalNotes: false,
      })
    );
  });

  it('forces isInternalNote=false and senderRole=USER when non-admin sends a message', async () => {
    const saveMock = vi.fn().mockResolvedValue(undefined);
    mockRepo.findConversationById.mockResolvedValue({
      _id: convId,
      user: { _id: userId },
      status: 'OPEN',
      unreadByAdmin: 0,
      unreadByUser: 0,
      save: saveMock,
    });
    mockRepo.createMessage.mockResolvedValue({
      _id: new Types.ObjectId(),
      message: 'Hello',
      senderRole: 'USER',
      isInternalNote: false,
    });

    await service.sendMessage({
      conversationId: convId,
      senderId: userId,
      isAdmin: false,
      message: 'Hello',
      isInternalNote: true, // Attempted spoof by user
    });

    expect(mockRepo.createMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        senderRole: 'USER',
        isInternalNote: false,
      })
    );
  });

  it('deduplicates messages by clientMessageId on retry', async () => {
    const existingMsg = { _id: 'msg_1', message: 'Hi', clientMessageId: 'cid_123' };
    mockRepo.findConversationById.mockResolvedValue({
      _id: convId,
      user: { _id: userId },
    });
    mockRepo.findMessageByClientId.mockResolvedValue(existingMsg);

    const res = await service.sendMessage({
      conversationId: convId,
      senderId: userId,
      isAdmin: false,
      message: 'Hi',
      clientMessageId: 'cid_123',
    });

    expect(res).toEqual(existingMsg);
    expect(mockRepo.createMessage).not.toHaveBeenCalled();
  });

  it('defaults getAdminConversations type filter to LIVE_CHAT', async () => {
    await service.getAdminConversations({ page: 1, limit: 20 });

    expect(mockRepo.listAdminConversations).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'LIVE_CHAT',
        page: 1,
        limit: 20,
      })
    );
  });

  it('returns existing LIVE_CHAT conversation for user without creating a new one', async () => {
    const existingConv = { _id: convId, type: 'LIVE_CHAT', user: userId };
    mockRepo.findLatestLiveChatByUser.mockResolvedValue(existingConv);
    mockRepo.findConversationById.mockResolvedValue(existingConv);

    const res = await service.getOrCreateMyLiveChat(userId);

    expect(mockRepo.findLatestLiveChatByUser).toHaveBeenCalledWith(userId);
    expect(mockRepo.createConversation).not.toHaveBeenCalled();
    expect(res).toEqual(existingConv);
  });

  it('creates a new LIVE_CHAT conversation when user does not have one yet', async () => {
    const createdConv = { _id: convId, type: 'LIVE_CHAT', user: userId };
    mockRepo.findLatestLiveChatByUser.mockResolvedValue(null);
    mockRepo.createConversation.mockResolvedValue(createdConv);
    mockRepo.findConversationById.mockResolvedValue(createdConv);

    const res = await service.getOrCreateMyLiveChat(userId);

    expect(mockRepo.findLatestLiveChatByUser).toHaveBeenCalledWith(userId);
    expect(mockRepo.createConversation).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'LIVE_CHAT',
      })
    );
    expect(res).toEqual(createdConv);
  });
});
