import mongoose, { Types } from 'mongoose';
import { AppError } from '../../common/appError';
import OrderModel from '../order/order.model';
import { SupportRepository, supportRepository } from './support.repository';
import { ISupportAttachment, TicketPriority, TicketStatus } from './models/support-ticket.model';
import { ConversationStatus, ConversationType } from './models/support-conversation.model';
import {
  emitConversationUpdated,
  emitMessagesRead,
  emitNewMessage,
  emitTicketUpdated,
} from './support.socket';

const DEFAULT_HELP_CATEGORIES = [
  {
    name: 'Đơn hàng & Vận chuyển',
    slug: 'don-hang-van-chuyen',
    description: 'Tra cứu đơn hàng, thay đổi địa chỉ hoặc xử lý giao hàng chậm',
    icon: 'Package',
    displayOrder: 1,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Thanh toán & Hoàn tiền',
    slug: 'thanh-toan-hoan-tien',
    description: 'Lỗi thanh toán VNPay, COD, hoàn tiền hoặc hóa đơn',
    icon: 'CreditCard',
    displayOrder: 2,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Đổi trả & Bảo hành',
    slug: 'doi-tra-bao-hanh',
    description: 'Yêu cầu đổi trả sản phẩm lỗi hoặc bảo hành chính hãng',
    icon: 'RefreshCw',
    displayOrder: 3,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Tài khoản & Bảo mật',
    slug: 'tai-khoan-bao-mat',
    description: 'Khôi phục mật khẩu, cập nhật thông tin và bảo mật tài khoản',
    icon: 'ShieldCheck',
    displayOrder: 4,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Hỗ trợ khác',
    slug: 'ho-tro-khac',
    description: 'Các câu hỏi chung và góp ý cải thiện dịch vụ',
    icon: 'HelpCircle',
    displayOrder: 5,
    status: 'ACTIVE' as const,
  },
];

function generateTicketNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TKT-${y}${m}${d}-${rand}`;
}

export class SupportService {
  constructor(private repo: SupportRepository = supportRepository) {}

  async ensureDefaultCategories() {
    const count = await this.repo.countCategories();
    if (count === 0) {
      await this.repo.insertManyCategories(DEFAULT_HELP_CATEGORIES);
    }
  }

  async getHelpCategories(activeOnly = true) {
    await this.ensureDefaultCategories();
    return this.repo.listCategories(activeOnly);
  }

  async createHelpCategory(data: {
    name: string;
    description?: string;
    icon?: string;
    displayOrder?: number;
    status?: 'ACTIVE' | 'INACTIVE';
  }) {
    const slug = data.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    return this.repo.createCategory({
      ...data,
      slug: `${slug}-${Date.now().toString().slice(-4)}`,
    });
  }

  // ── User: Create Support Ticket ──
  async createTicket(
    userId: string,
    payload: {
      subject: string;
      categoryId: string;
      relatedOrderId?: string | null;
      description: string;
      attachments?: ISupportAttachment[];
      priority?: TicketPriority;
    }
  ) {
    await this.ensureDefaultCategories();

    const category = await this.repo.findCategoryById(payload.categoryId);
    if (!category) {
      throw AppError.BadRequest('Danh mục hỗ trợ không tồn tại', 'INVALID_CATEGORY');
    }

    let relatedOrderObjectId: Types.ObjectId | null = null;
    if (payload.relatedOrderId) {
      if (!mongoose.Types.ObjectId.isValid(payload.relatedOrderId)) {
        throw AppError.BadRequest('Đơn hàng liên quan không hợp lệ', 'INVALID_ORDER');
      }
      const order = await OrderModel.findOne({
        _id: payload.relatedOrderId,
        userId,
      }).lean();
      if (!order) {
        throw AppError.Forbidden(
          'Bạn không có quyền gắn đơn hàng này vào yêu cầu hỗ trợ',
          'FORBIDDEN_ORDER'
        );
      }
      relatedOrderObjectId = new Types.ObjectId(payload.relatedOrderId);
    }

    // Create linked conversation first
    const conversation = await this.repo.createConversation({
      type: 'TICKET',
      user: new Types.ObjectId(userId),
      status: 'OPEN',
      lastMessage: payload.description.slice(0, 200),
      lastMessageAt: new Date(),
      unreadByAdmin: 1,
      unreadByUser: 0,
      channel: 'TICKET',
    });

    const ticket = await this.repo.createTicket({
      ticketNumber: generateTicketNumber(),
      user: new Types.ObjectId(userId),
      subject: payload.subject,
      category: category._id,
      relatedOrder: relatedOrderObjectId,
      description: payload.description,
      attachments: payload.attachments || [],
      priority: payload.priority || 'MEDIUM',
      status: 'OPEN',
      conversation: conversation._id,
    });

    conversation.ticket = ticket._id;
    await conversation.save();

    // Initial message in conversation
    const firstMsg = await this.repo.createMessage({
      conversation: conversation._id,
      sender: new Types.ObjectId(userId),
      senderRole: 'USER',
      message: payload.description,
      attachments: payload.attachments || [],
      messageType: payload.attachments?.length ? 'FILE' : 'TEXT',
      isInternalNote: false,
    });

    const populatedTicket = await this.repo.findTicketById(String(ticket._id));
    const populatedConv = await this.repo.findConversationById(String(conversation._id));

    emitConversationUpdated(populatedConv, userId);
    emitNewMessage(String(conversation._id), firstMsg, userId);
    emitTicketUpdated(populatedTicket, userId);

    return populatedTicket;
  }

  // ── User: My Tickets ──
  async getMyTickets(
    userId: string,
    query: {
      status?: TicketStatus | 'ALL';
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    return this.repo.listTickets({
      userId,
      status: query.status,
      search: query.search,
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }

  // ── User: Ticket Detail ──
  async getMyTicketDetail(userId: string, ticketId: string) {
    const ticket = await this.repo.findTicketById(ticketId);
    if (!ticket) {
      throw AppError.NotFound('Không tìm thấy yêu cầu hỗ trợ', 'TICKET_NOT_FOUND');
    }
    const ownerId = String((ticket.user as any)?._id || ticket.user);
    if (ownerId !== userId) {
      throw AppError.Forbidden(
        'Bạn không có quyền xem yêu cầu hỗ trợ này',
        'FORBIDDEN'
      );
    }

    const msgData = await this.repo.getMessages({
      conversationId: String(ticket.conversation),
      includeInternalNotes: false, // Never expose internal notes to user
      limit: 50,
    });

    await this.repo.markMessagesRead(String(ticket.conversation), 'USER');

    return {
      ticket,
      messages: msgData.messages,
      hasMore: msgData.hasMore,
    };
  }

  async getTicketConversationId(
    ticketId: string,
    requesterId: string,
    isAdmin: boolean
  ): Promise<string> {
    const ticket = await this.repo.findTicketById(ticketId);
    if (!ticket) {
      throw AppError.NotFound('Không tìm thấy yêu cầu hỗ trợ', 'TICKET_NOT_FOUND');
    }
    const ownerId = String((ticket.user as any)?._id || ticket.user);
    if (!isAdmin && ownerId !== requesterId) {
      throw AppError.Forbidden(
        'Bạn không có quyền thao tác yêu cầu hỗ trợ này',
        'FORBIDDEN'
      );
    }
    return String(ticket.conversation);
  }

  // ── User: Close or Reopen own ticket ──
  async updateMyTicketStatus(
    userId: string,
    ticketId: string,
    action: 'CLOSE' | 'REOPEN'
  ) {
    const ticket = await this.repo.findTicketById(ticketId);
    if (!ticket) {
      throw AppError.NotFound('Không tìm thấy yêu cầu hỗ trợ', 'TICKET_NOT_FOUND');
    }
    const ownerId = String((ticket.user as any)?._id || ticket.user);
    if (ownerId !== userId) {
      throw AppError.Forbidden('Bạn không có quyền thao tác ticket này', 'FORBIDDEN');
    }

    if (action === 'CLOSE') {
      ticket.status = 'CLOSED';
      ticket.closedAt = new Date();
    } else {
      if (ticket.status !== 'CLOSED' && ticket.status !== 'RESOLVED') {
        throw AppError.BadRequest(
          'Chỉ có thể mở lại ticket đã đóng hoặc đã giải quyết',
          'INVALID_STATUS_TRANSITION'
        );
      }
      ticket.status = 'OPEN';
      ticket.closedAt = null;
    }

    await ticket.save();

    const conv = await this.repo.findConversationById(String(ticket.conversation));
    if (conv) {
      conv.status = action === 'CLOSE' ? 'CLOSED' : 'OPEN';
      await conv.save();
      emitConversationUpdated(conv, userId);
    }

    const updated = await this.repo.findTicketById(ticketId);
    emitTicketUpdated(updated, userId);
    return updated;
  }

  // ── Live Chat: User get or create conversation ──
  async getOrCreateMyLiveChat(userId: string, initialMessage?: string) {
    let conv = await this.repo.findLatestLiveChatByUser(userId);
    let isNew = false;

    if (!conv) {
      conv = await this.repo.createConversation({
        type: 'LIVE_CHAT',
        user: new Types.ObjectId(userId),
        status: 'OPEN',
        lastMessage: initialMessage?.trim() || 'Bắt đầu cuộc trò chuyện mới',
        lastMessageAt: new Date(),
        unreadByAdmin: initialMessage?.trim() ? 1 : 0,
        unreadByUser: 0,
        channel: 'WEB',
      });
      isNew = true;
    }

    if (isNew && initialMessage && initialMessage.trim()) {
      const msg = await this.repo.createMessage({
        conversation: conv._id,
        sender: new Types.ObjectId(userId),
        senderRole: 'USER',
        message: initialMessage.trim(),
        messageType: 'TEXT',
        isInternalNote: false,
      });
      emitNewMessage(String(conv._id), msg, userId);
    }

    const populated = await this.repo.findConversationById(String(conv._id));
    if (isNew) {
      emitConversationUpdated(populated, userId);
    }
    return populated;
  }

  async getMyLiveChat(userId: string) {
    const conv = await this.repo.findLatestLiveChatByUser(userId);
    return conv;
  }

  // ── Shared: Get paginated messages (default 20 newest, scroll up with before) ──
  async getConversationMessages(params: {
    conversationId: string;
    requesterId: string;
    isAdmin: boolean;
    limit?: number;
    before?: string;
  }) {
    const conv = await this.repo.findConversationById(params.conversationId);
    if (!conv) {
      throw AppError.NotFound('Không tìm thấy cuộc trò chuyện', 'CONVERSATION_NOT_FOUND');
    }

    const ownerId = String((conv.user as any)?._id || conv.user);
    if (!params.isAdmin && ownerId !== params.requesterId) {
      throw AppError.Forbidden(
        'Bạn không có quyền truy cập cuộc trò chuyện này',
        'FORBIDDEN'
      );
    }

    const result = await this.repo.getMessages({
      conversationId: params.conversationId,
      includeInternalNotes: params.isAdmin,
      limit: params.limit || 20,
      before: params.before,
    });

    // Mark as read on initial load (when not loading older history)
    if (!params.before) {
      const readerRole = params.isAdmin ? 'ADMIN' : 'USER';
      await this.repo.markMessagesRead(params.conversationId, readerRole);
      emitMessagesRead(params.conversationId, readerRole, ownerId);
    }

    return result;
  }

  async markConversationAsRead(params: {
    conversationId: string;
    requesterId: string;
    isAdmin: boolean;
  }) {
    const conv = await this.repo.findConversationById(params.conversationId);
    if (!conv) {
      throw AppError.NotFound('Không tìm thấy cuộc trò chuyện', 'CONVERSATION_NOT_FOUND');
    }
    const ownerId = String((conv.user as any)?._id || conv.user);
    if (!params.isAdmin && ownerId !== params.requesterId) {
      throw AppError.Forbidden(
        'Bạn không có quyền truy cập cuộc trò chuyện này',
        'FORBIDDEN'
      );
    }
    const readerRole = params.isAdmin ? 'ADMIN' : 'USER';
    await this.repo.markMessagesRead(params.conversationId, readerRole);
    emitMessagesRead(params.conversationId, readerRole, ownerId);
    return { conversationId: params.conversationId, readerRole };
  }

  // ── Shared: Send Message (User or Admin) ──
  async sendMessage(params: {
    conversationId: string;
    senderId: string;
    isAdmin: boolean;
    message?: string;
    attachments?: ISupportAttachment[];
    clientMessageId?: string;
    isInternalNote?: boolean;
  }) {
    const conv = await this.repo.findConversationById(params.conversationId);
    if (!conv) {
      throw AppError.NotFound('Không tìm thấy cuộc trò chuyện', 'CONVERSATION_NOT_FOUND');
    }

    const ownerId = String((conv.user as any)?._id || conv.user);
    if (!params.isAdmin && ownerId !== params.senderId) {
      throw AppError.Forbidden(
        'Bạn không có quyền gửi tin nhắn vào cuộc trò chuyện này',
        'FORBIDDEN'
      );
    }

    const text = (params.message || '').trim();
    const attachments = params.attachments || [];
    if (!text && attachments.length === 0) {
      throw AppError.BadRequest(
        'Nội dung tin nhắn hoặc tệp đính kèm không được để trống',
        'EMPTY_MESSAGE'
      );
    }

    // Security: only Admin can create internal notes
    const isInternalNote = params.isAdmin ? Boolean(params.isInternalNote) : false;

    // Deduplicate on retry/reconnect
    if (params.clientMessageId) {
      const existing = await this.repo.findMessageByClientId(
        params.conversationId,
        params.clientMessageId
      );
      if (existing) {
        return existing;
      }
    }

    const senderRole = params.isAdmin ? 'ADMIN' : 'USER';
    const messageType = isInternalNote
      ? 'INTERNAL_NOTE'
      : attachments.length > 0
      ? 'FILE'
      : 'TEXT';

    const createdMsg = await this.repo.createMessage({
      conversation: conv._id,
      sender: new Types.ObjectId(params.senderId),
      senderRole,
      message: text,
      attachments,
      messageType,
      isInternalNote,
      clientMessageId: params.clientMessageId,
      isRead: false,
    });

    // Update conversation summary if NOT internal note
    if (!isInternalNote) {
      conv.lastMessage = text || `[${attachments.length} tệp đính kèm]`;
      conv.lastMessageAt = new Date();
      if (senderRole === 'USER') {
        conv.unreadByAdmin = (conv.unreadByAdmin || 0) + 1;
        if (conv.status === 'RESOLVED' || conv.status === 'CLOSED') {
          conv.status = 'OPEN';
        }
      } else {
        conv.unreadByUser = (conv.unreadByUser || 0) + 1;
        if (conv.status === 'OPEN') {
          conv.status = 'IN_PROGRESS';
        }
        if (!conv.assignedTo) {
          conv.assignedTo = new Types.ObjectId(params.senderId);
        }
      }
      await conv.save();

      // Sync linked ticket status if needed
      if (conv.ticket) {
        const ticketId = String((conv.ticket as any)?._id || conv.ticket);
        const ticket = await this.repo.findTicketById(ticketId);
        if (ticket) {
          if (senderRole === 'ADMIN' && ticket.status === 'OPEN') {
            ticket.status = 'IN_PROGRESS';
            await ticket.save();
          } else if (senderRole === 'USER' && ticket.status === 'WAITING_USER') {
            ticket.status = 'IN_PROGRESS';
            await ticket.save();
          }
          emitTicketUpdated(ticket, ownerId);
        }
      }

      const updatedConv = await this.repo.findConversationById(params.conversationId);
      emitConversationUpdated(updatedConv, ownerId);
    }

    emitNewMessage(params.conversationId, createdMsg, ownerId);
    return createdMsg;
  }

  // ── Admin: Conversations & Inbox ──
  async getAdminConversations(query: {
    search?: string;
    status?: string;
    type?: ConversationType;
    dateFilter?: 'all' | 'today' | 'week' | 'month';
    sortOrder?: 'newest' | 'oldest';
    page?: number;
    limit?: number;
  }) {
    return this.repo.listAdminConversations({
      ...query,
      type: query.type || 'LIVE_CHAT',
    });
  }

  async getAdminConversationDetail(conversationId: string) {
    const conv = await this.repo.findConversationById(conversationId);
    if (!conv) {
      throw AppError.NotFound('Không tìm thấy cuộc trò chuyện', 'CONVERSATION_NOT_FOUND');
    }
    const ownerId = String((conv.user as any)?._id || conv.user);
    const userTickets = await this.repo.listUserTicketsSummary(ownerId);
    return {
      conversation: conv,
      userTickets,
    };
  }

  async updateAdminConversationStatus(
    conversationId: string,
    status: ConversationStatus
  ) {
    const conv = await this.repo.findConversationById(conversationId);
    if (!conv) {
      throw AppError.NotFound('Không tìm thấy cuộc trò chuyện', 'CONVERSATION_NOT_FOUND');
    }
    conv.status = status;
    await conv.save();

    const ownerId = String((conv.user as any)?._id || conv.user);
    const updated = await this.repo.findConversationById(conversationId);
    emitConversationUpdated(updated, ownerId);
    return updated;
  }

  async deleteAdminConversation(conversationId: string) {
    const deleted = await this.repo.deleteConversation(conversationId);
    if (!deleted) {
      throw AppError.NotFound('Không tìm thấy cuộc trò chuyện', 'CONVERSATION_NOT_FOUND');
    }
    return { id: conversationId };
  }

  // ── Admin: Tickets ──
  async getAdminTickets(query: {
    status?: TicketStatus | 'ALL';
    priority?: TicketPriority | 'ALL';
    categoryId?: string;
    assignedTo?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) {
    return this.repo.listTickets(query);
  }

  async getAdminTicketDetail(ticketId: string) {
    const ticket = await this.repo.findTicketById(ticketId);
    if (!ticket) {
      throw AppError.NotFound('Không tìm thấy ticket', 'TICKET_NOT_FOUND');
    }
    const msgData = await this.repo.getMessages({
      conversationId: String(ticket.conversation),
      includeInternalNotes: true,
      limit: 50,
    });

    await this.repo.markMessagesRead(String(ticket.conversation), 'ADMIN');
    return {
      ticket,
      messages: msgData.messages,
      hasMore: msgData.hasMore,
    };
  }

  async updateAdminTicket(
    ticketId: string,
    payload: {
      status?: TicketStatus;
      priority?: TicketPriority;
      assignedTo?: string | null;
    }
  ) {
    const ticket = await this.repo.findTicketById(ticketId);
    if (!ticket) {
      throw AppError.NotFound('Không tìm thấy ticket', 'TICKET_NOT_FOUND');
    }

    if (payload.status) {
      ticket.status = payload.status;
      if (payload.status === 'RESOLVED') ticket.resolvedAt = new Date();
      if (payload.status === 'CLOSED') ticket.closedAt = new Date();
    }
    if (payload.priority) {
      ticket.priority = payload.priority;
    }
    if (payload.assignedTo !== undefined) {
      ticket.assignedTo = payload.assignedTo
        ? new Types.ObjectId(payload.assignedTo)
        : null;
    }

    await ticket.save();

    // Sync conversation status
    const conv = await this.repo.findConversationById(String(ticket.conversation));
    if (conv && payload.status) {
      if (payload.status === 'CLOSED') conv.status = 'CLOSED';
      else if (payload.status === 'RESOLVED') conv.status = 'RESOLVED';
      else if (payload.status === 'OPEN') conv.status = 'OPEN';
      else conv.status = 'IN_PROGRESS';
      if (payload.assignedTo !== undefined) {
        conv.assignedTo = ticket.assignedTo;
      }
      await conv.save();
    }

    const ownerId = String((ticket.user as any)?._id || ticket.user);
    const updated = await this.repo.findTicketById(ticketId);
    emitTicketUpdated(updated, ownerId);
    if (conv) emitConversationUpdated(conv, ownerId);
    return updated;
  }

  // ── Admin: Dashboard ──
  async getAdminSupportDashboard(days = 14) {
    return this.repo.getDashboardStats(days);
  }
}

export const supportService = new SupportService();
