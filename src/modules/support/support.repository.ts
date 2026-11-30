import mongoose, { Types } from 'mongoose';
import HelpCategoryModel, { IHelpCategory } from './models/help-category.model';
import SupportTicketModel, {
  ISupportTicket,
  TicketPriority,
  TicketStatus,
} from './models/support-ticket.model';
import SupportConversationModel, {
  ConversationStatus,
  ConversationType,
  ISupportConversation,
} from './models/support-conversation.model';
import ConversationMessageModel, {
  IConversationMessage,
} from './models/conversation-message.model';

export class SupportRepository {
  // ── Help Categories ──
  async countCategories(): Promise<number> {
    return HelpCategoryModel.countDocuments();
  }

  async insertManyCategories(
    docs: Array<{
      name: string;
      slug: string;
      description: string;
      icon: string;
      displayOrder: number;
      status: 'ACTIVE' | 'INACTIVE';
    }>
  ) {
    return HelpCategoryModel.insertMany(docs, { ordered: false });
  }

  async listCategories(activeOnly = true) {
    const filter: Record<string, any> = activeOnly ? { status: 'ACTIVE' } : {};
    return HelpCategoryModel.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
  }

  async createCategory(data: Partial<IHelpCategory>): Promise<IHelpCategory> {
    return HelpCategoryModel.create(data);
  }

  async findCategoryById(id: string): Promise<IHelpCategory | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return HelpCategoryModel.findById(id);
  }

  // ── Conversations ──
  async createConversation(data: Partial<ISupportConversation>): Promise<ISupportConversation> {
    return SupportConversationModel.create(data);
  }

  async findOpenLiveChatByUser(userId: string): Promise<ISupportConversation | null> {
    return SupportConversationModel.findOne({
      user: userId,
      type: 'LIVE_CHAT',
      status: { $in: ['OPEN', 'IN_PROGRESS', 'RESOLVED'] },
    }).sort({ updatedAt: -1 });
  }

  async findLatestLiveChatByUser(userId: string): Promise<ISupportConversation | null> {
    return SupportConversationModel.findOne({
      user: userId,
      type: 'LIVE_CHAT',
    })
      .populate('user', 'fullName email avatar phone')
      .populate('assignedTo', 'fullName email avatar')
      .sort({ updatedAt: -1 });
  }

  async findConversationById(id: string): Promise<ISupportConversation | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return SupportConversationModel.findById(id)
      .populate('user', 'fullName email avatar phone createdAt')
      .populate('assignedTo', 'fullName email avatar')
      .populate({
        path: 'ticket',
        populate: { path: 'category', select: 'name slug' },
      });
  }

  async listAdminConversations(params: {
    search?: string;
    status?: string;
    type?: ConversationType;
    dateFilter?: 'all' | 'today' | 'week' | 'month';
    sortOrder?: 'newest' | 'oldest';
    page?: number;
    limit?: number;
  }) {
    const {
      search,
      status,
      type,
      dateFilter = 'all',
      sortOrder = 'newest',
      page = 1,
      limit = 30,
    } = params;

    const filter: Record<string, any> = {};
    if (status && status !== 'all') {
      filter.status = status.toUpperCase();
    }
    if (type) {
      filter.type = type;
    }

    if (dateFilter && dateFilter !== 'all') {
      const now = new Date();
      const start = new Date(now);
      if (dateFilter === 'today') {
        start.setHours(0, 0, 0, 0);
      } else if (dateFilter === 'week') {
        const day = (now.getDay() + 6) % 7;
        start.setDate(start.getDate() - day);
        start.setHours(0, 0, 0, 0);
      } else if (dateFilter === 'month') {
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
      }
      filter.lastMessageAt = { $gte: start };
    }

    const skip = (page - 1) * limit;
    const sortDir = sortOrder === 'oldest' ? 1 : -1;

    let items = await SupportConversationModel.find(filter)
      .populate('user', 'fullName email avatar phone createdAt')
      .populate('assignedTo', 'fullName email avatar')
      .populate('ticket', 'ticketNumber subject status priority')
      .sort({ lastMessageAt: sortDir })
      .skip(skip)
      .limit(limit)
      .lean();

    if (search && search.trim()) {
      const kw = search.trim().toLowerCase();
      items = items.filter((conv: any) => {
        const userName = (conv.user?.fullName || '').toLowerCase();
        const userEmail = (conv.user?.email || '').toLowerCase();
        const lastMsg = (conv.lastMessage || '').toLowerCase();
        const ticketNum = (conv.ticket?.ticketNumber || '').toLowerCase();
        return (
          userName.includes(kw) ||
          userEmail.includes(kw) ||
          lastMsg.includes(kw) ||
          ticketNum.includes(kw)
        );
      });
    }

    const total = await SupportConversationModel.countDocuments(filter);

    return {
      conversations: items,
      meta: {
        totalItems: total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async deleteConversation(id: string) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    await ConversationMessageModel.deleteMany({ conversation: id });
    return SupportConversationModel.findByIdAndDelete(id);
  }

  // ── Messages (Cursor/Before pagination for 20 newest + scroll up) ──
  async findMessageByClientId(
    conversationId: string,
    clientMessageId: string
  ): Promise<IConversationMessage | null> {
    return ConversationMessageModel.findOne({
      conversation: conversationId,
      clientMessageId,
    }).populate('sender', 'fullName email avatar');
  }

  async createMessage(data: Partial<IConversationMessage>): Promise<IConversationMessage> {
    const created = await ConversationMessageModel.create(data);
    return (await ConversationMessageModel.findById(created._id).populate(
      'sender',
      'fullName email avatar'
    ))!;
  }

  async getMessages(params: {
    conversationId: string;
    includeInternalNotes: boolean;
    limit?: number;
    before?: string;
  }) {
    const { conversationId, includeInternalNotes, limit = 20, before } = params;
    const safeLimit = Math.min(Math.max(limit, 1), 50);

    const filter: Record<string, any> = { conversation: conversationId };
    if (!includeInternalNotes) {
      filter.isInternalNote = false;
    }
    if (before) {
      const beforeDate = new Date(before);
      if (!isNaN(beforeDate.getTime())) {
        filter.createdAt = { $lt: beforeDate };
      }
    }

    // Fetch newest N+1 to know if there are older messages
    const docs = await ConversationMessageModel.find(filter)
      .populate('sender', 'fullName email avatar')
      .sort({ createdAt: -1 })
      .limit(safeLimit + 1)
      .lean();

    const hasMore = docs.length > safeLimit;
    const sliced = hasMore ? docs.slice(0, safeLimit) : docs;
    // Return in chronological order (oldest -> newest) for chat UI
    const messages = sliced.reverse();

    return {
      messages,
      hasMore,
      oldestCursor: messages.length > 0 ? messages[0].createdAt : null,
    };
  }

  async markMessagesRead(conversationId: string, readerRole: 'USER' | 'ADMIN') {
    const targetSenderRole = readerRole === 'USER' ? 'ADMIN' : 'USER';
    await ConversationMessageModel.updateMany(
      {
        conversation: conversationId,
        senderRole: targetSenderRole,
        isInternalNote: false,
        isRead: false,
      },
      { $set: { isRead: true, readAt: new Date() } }
    );

    const updateField =
      readerRole === 'USER' ? { unreadByUser: 0 } : { unreadByAdmin: 0 };
    await SupportConversationModel.updateOne(
      { _id: conversationId },
      { $set: updateField }
    );
  }

  // ── Tickets ──
  async createTicket(data: Partial<ISupportTicket>): Promise<ISupportTicket> {
    return SupportTicketModel.create(data);
  }

  async findTicketById(id: string): Promise<ISupportTicket | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return SupportTicketModel.findById(id)
      .populate('user', 'fullName email avatar phone createdAt')
      .populate('category', 'name slug icon')
      .populate('relatedOrder', 'orderCode totalAmount orderStatus paymentStatus createdAt')
      .populate('assignedTo', 'fullName email avatar');
  }

  async listTickets(params: {
    userId?: string;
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
    const {
      userId,
      status,
      priority,
      categoryId,
      assignedTo,
      search,
      startDate,
      endDate,
      page = 1,
      limit = 10,
    } = params;

    const filter: Record<string, any> = {};
    if (userId) filter.user = new Types.ObjectId(userId);
    if (status && status !== 'ALL') filter.status = status;
    if (priority && priority !== 'ALL') filter.priority = priority;
    if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
      filter.category = new Types.ObjectId(categoryId);
    }
    if (assignedTo && mongoose.Types.ObjectId.isValid(assignedTo)) {
      filter.assignedTo = new Types.ObjectId(assignedTo);
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ ticketNumber: regex }, { subject: regex }];
    }
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        filter.createdAt.$gte = new Date(`${startDate}T00:00:00.000+07:00`);
      }
      if (endDate) {
        filter.createdAt.$lte = new Date(`${endDate}T23:59:59.999+07:00`);
      }
    }

    const skip = (page - 1) * limit;
    const [tickets, totalItems] = await Promise.all([
      SupportTicketModel.find(filter)
        .populate('user', 'fullName email avatar phone')
        .populate('category', 'name slug icon')
        .populate('assignedTo', 'fullName email avatar')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      SupportTicketModel.countDocuments(filter),
    ]);

    return {
      tickets,
      meta: {
        totalItems,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  async listUserTicketsSummary(userId: string) {
    return SupportTicketModel.find({ user: userId })
      .populate('category', 'name slug')
      .select('ticketNumber subject status priority createdAt updatedAt')
      .sort({ updatedAt: -1 })
      .limit(10)
      .lean();
  }

  // ── Admin Dashboard Aggregations ──
  async getDashboardStats(days = 14) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - (days - 1));
    startDate.setHours(0, 0, 0, 0);

    const [
      ticketCountsByStatus,
      activeLiveChats,
      dailyTickets,
      dailyMessages,
      recentTickets,
      avgResponseAgg,
    ] = await Promise.all([
      SupportTicketModel.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      SupportConversationModel.countDocuments({
        type: 'LIVE_CHAT',
        status: { $in: ['OPEN', 'IN_PROGRESS'] },
      }),
      SupportTicketModel.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$createdAt',
                timezone: '+07:00',
              },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      ConversationMessageModel.aggregate([
        { $match: { createdAt: { $gte: startDate }, isInternalNote: false } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$createdAt',
                timezone: '+07:00',
              },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      SupportTicketModel.find()
        .populate('user', 'fullName email avatar')
        .populate('category', 'name')
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean(),
      // Estimate average response time (minutes) between ticket creation and first admin reply
      ConversationMessageModel.aggregate([
        { $match: { senderRole: 'ADMIN', isInternalNote: false } },
        { $sort: { createdAt: 1 } },
        {
          $group: {
            _id: '$conversation',
            firstAdminReplyAt: { $first: '$createdAt' },
          },
        },
        {
          $lookup: {
            from: 'SupportConversations',
            localField: '_id',
            foreignField: '_id',
            as: 'conv',
          },
        },
        { $unwind: '$conv' },
        {
          $project: {
            diffMinutes: {
              $divide: [
                { $subtract: ['$firstAdminReplyAt', '$conv.createdAt'] },
                60000,
              ],
            },
          },
        },
        { $match: { diffMinutes: { $gte: 0 } } },
        { $group: { _id: null, avgMinutes: { $avg: '$diffMinutes' } } },
      ]),
    ]);

    const statusMap: Record<string, number> = {
      OPEN: 0,
      IN_PROGRESS: 0,
      WAITING_USER: 0,
      RESOLVED: 0,
      CLOSED: 0,
    };
    let totalTickets = 0;
    for (const row of ticketCountsByStatus) {
      statusMap[row._id] = row.count;
      totalTickets += row.count;
    }

    // Zero-fill timeline for last `days` days
    const ticketMap = new Map(dailyTickets.map((d) => [d._id, d.count]));
    const msgMap = new Map(dailyMessages.map((d) => [d._id, d.count]));
    const timeline: Array<{ date: string; tickets: number; messages: number }> = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const vnDate = new Date(d.getTime() + 7 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      timeline.push({
        date: vnDate,
        tickets: ticketMap.get(vnDate) || 0,
        messages: msgMap.get(vnDate) || 0,
      });
    }

    const avgResponseMinutes =
      avgResponseAgg.length > 0 && typeof avgResponseAgg[0].avgMinutes === 'number'
        ? Math.round(avgResponseAgg[0].avgMinutes)
        : 0;

    return {
      kpi: {
        totalTickets,
        openTickets: statusMap.OPEN,
        inProgressTickets: statusMap.IN_PROGRESS + statusMap.WAITING_USER,
        resolvedTickets: statusMap.RESOLVED + statusMap.CLOSED,
        activeLiveChats,
        avgResponseMinutes,
      },
      statusDistribution: Object.entries(statusMap).map(([status, count]) => ({
        status,
        count,
      })),
      timeline,
      recentTickets,
    };
  }
}

export const supportRepository = new SupportRepository();
