import { Request, Response } from 'express';
import { ApiResponse } from '../../common/api.responsitory';
import { asyncHandler } from '../../common/asycn.handel';
import { AppError } from '../../common/appError';
import { uploadToCloudinary } from '../../middlewares/upload.middleware';
import { CLOUDINARY_FOLDERS } from '../../common/constants/cloudinary-folders.constant';
import { extractOrderIdentity } from '../order/order.controller';
import { SupportService, supportService } from './support.service';

export class SupportController {
  constructor(private service: SupportService = supportService) {}

  // ── Public: Help Categories ──
  getCategories = asyncHandler(async (_req: Request, res: Response) => {
    const categories = await this.service.getHelpCategories(true);
    return ApiResponse.success(res, categories, 'Help categories retrieved');
  });

  // ── Shared Auth: Upload Support Attachments ──
  uploadAttachments = asyncHandler(async (req: Request, res: Response) => {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      throw AppError.BadRequest('Vui lòng chọn tệp đính kèm', 'MISSING_FILES');
    }

    const uploaded = await Promise.all(
      files.map(async (file) => {
        const url = await uploadToCloudinary(file.buffer, CLOUDINARY_FOLDERS.PRODUCTS);
        return {
          url,
          name: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        };
      })
    );

    return ApiResponse.success(res, { attachments: uploaded }, 'Attachments uploaded');
  });

  // ── User Support: Tickets ──
  createTicket = asyncHandler(async (req: Request, res: Response) => {
    const userId = String((req as any).user._id);
    const ticket = await this.service.createTicket(userId, req.body);
    return ApiResponse.created(res, ticket, 'Tạo yêu cầu hỗ trợ thành công');
  });

  getMyTickets = asyncHandler(async (req: Request, res: Response) => {
    const userId = String((req as any).user._id);
    const { status, search, page, limit } = req.query as any;
    const result = await this.service.getMyTickets(userId, {
      status,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
    });
    return ApiResponse.paginated(res, result.tickets, result.meta, 'Lấy danh sách ticket thành công');
  });

  getMyTicketDetail = asyncHandler(async (req: Request, res: Response) => {
    const userId = String((req as any).user._id);
    const result = await this.service.getMyTicketDetail(userId, String(req.params.id));
    return ApiResponse.success(res, result);
  });

  sendTicketMessage = asyncHandler(async (req: Request, res: Response) => {
    const userId = String((req as any).user._id);
    const conversationId = await this.service.getTicketConversationId(
      String(req.params.id),
      userId,
      false
    );
    const message = await this.service.sendMessage({
      conversationId,
      senderId: userId,
      isAdmin: false,
      message: req.body.message,
      attachments: req.body.attachments,
      clientMessageId: req.body.clientMessageId,
      isInternalNote: false,
    });
    return ApiResponse.created(res, message, 'Gửi phản hồi thành công');
  });

  closeMyTicket = asyncHandler(async (req: Request, res: Response) => {
    const userId = String((req as any).user._id);
    const updated = await this.service.updateMyTicketStatus(userId, String(req.params.id), 'CLOSE');
    return ApiResponse.success(res, updated, 'Đã đóng yêu cầu hỗ trợ');
  });

  reopenMyTicket = asyncHandler(async (req: Request, res: Response) => {
    const userId = String((req as any).user._id);
    const updated = await this.service.updateMyTicketStatus(userId, String(req.params.id), 'REOPEN');
    return ApiResponse.success(res, updated, 'Đã mở lại yêu cầu hỗ trợ');
  });

  // ── User Live Chat ──
  createOrGetLiveChat = asyncHandler(async (req: Request, res: Response) => {
    const userId = String((req as any).user._id);
    const conv = await this.service.getOrCreateMyLiveChat(userId, req.body?.initialMessage);
    return ApiResponse.success(res, conv, 'Live chat ready');
  });

  getMyLiveChat = asyncHandler(async (req: Request, res: Response) => {
    const userId = String((req as any).user._id);
    const conv = await this.service.getMyLiveChat(userId);
    return ApiResponse.success(res, conv);
  });

  getConversationMessages = asyncHandler(async (req: Request, res: Response) => {
    const identity = extractOrderIdentity(req, res);
    const requesterId = String((req as any).user._id);
    const { limit, before } = req.query as { limit?: string; before?: string };
    const result = await this.service.getConversationMessages({
      conversationId: String(req.params.id),
      requesterId,
      isAdmin: identity.isAdmin,
      limit: limit ? Number(limit) : 20,
      before,
    });
    return ApiResponse.success(res, result);
  });

  sendConversationMessage = asyncHandler(async (req: Request, res: Response) => {
    const identity = extractOrderIdentity(req, res);
    const senderId = String((req as any).user._id);
    const message = await this.service.sendMessage({
      conversationId: String(req.params.id),
      senderId,
      isAdmin: identity.isAdmin,
      message: req.body.message,
      attachments: req.body.attachments,
      clientMessageId: req.body.clientMessageId,
      isInternalNote: req.body.isInternalNote,
    });
    return ApiResponse.created(res, message, 'Message sent');
  });

  markConversationRead = asyncHandler(async (req: Request, res: Response) => {
    const identity = extractOrderIdentity(req, res);
    const requesterId = String((req as any).user._id);
    const result = await this.service.markConversationAsRead({
      conversationId: String(req.params.id),
      requesterId,
      isAdmin: identity.isAdmin,
    });
    return ApiResponse.success(res, result, 'Conversation marked as read');
  });

  // ── Admin Support ──
  getAdminDashboard = asyncHandler(async (req: Request, res: Response) => {
    const days = req.query.days ? Number(req.query.days) : 14;
    const stats = await this.service.getAdminSupportDashboard(days);
    return ApiResponse.success(res, stats);
  });

  getAdminConversations = asyncHandler(async (req: Request, res: Response) => {
    const { search, status, type, dateFilter, sortOrder, page, limit } = req.query as any;
    const result = await this.service.getAdminConversations({
      search,
      status,
      type: type || 'LIVE_CHAT',
      dateFilter,
      sortOrder,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 30,
    });
    return ApiResponse.paginated(res, result.conversations, result.meta, 'Conversations retrieved');
  });

  getAdminConversationDetail = asyncHandler(async (req: Request, res: Response) => {
    const detail = await this.service.getAdminConversationDetail(String(req.params.id));
    return ApiResponse.success(res, detail);
  });

  updateAdminConversationStatus = asyncHandler(async (req: Request, res: Response) => {
    const updated = await this.service.updateAdminConversationStatus(
      String(req.params.id),
      req.body.status
    );
    return ApiResponse.success(res, updated, 'Conversation status updated');
  });

  deleteAdminConversation = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.service.deleteAdminConversation(String(req.params.id));
    return ApiResponse.success(res, result, 'Conversation deleted');
  });

  getAdminTickets = asyncHandler(async (req: Request, res: Response) => {
    const {
      status,
      priority,
      categoryId,
      assignedTo,
      search,
      startDate,
      endDate,
      page,
      limit,
    } = req.query as any;
    const result = await this.service.getAdminTickets({
      status,
      priority,
      categoryId,
      assignedTo,
      search,
      startDate,
      endDate,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
    });
    return ApiResponse.paginated(res, result.tickets, result.meta, 'Tickets retrieved');
  });

  getAdminTicketDetail = asyncHandler(async (req: Request, res: Response) => {
    const detail = await this.service.getAdminTicketDetail(String(req.params.id));
    return ApiResponse.success(res, detail);
  });

  updateAdminTicket = asyncHandler(async (req: Request, res: Response) => {
    const updated = await this.service.updateAdminTicket(String(req.params.id), req.body);
    return ApiResponse.success(res, updated, 'Ticket updated');
  });

  replyAdminTicket = asyncHandler(async (req: Request, res: Response) => {
    const adminId = String((req as any).user._id);
    const conversationId = await this.service.getTicketConversationId(
      String(req.params.id),
      adminId,
      true
    );
    const message = await this.service.sendMessage({
      conversationId,
      senderId: adminId,
      isAdmin: true,
      message: req.body.message,
      attachments: req.body.attachments,
      clientMessageId: req.body.clientMessageId,
      isInternalNote: req.body.isInternalNote,
    });
    return ApiResponse.created(res, message, 'Reply sent');
  });

  createHelpCategory = asyncHandler(async (req: Request, res: Response) => {
    const created = await this.service.createHelpCategory(req.body);
    return ApiResponse.created(res, created, 'Help category created');
  });
}

export const supportController = new SupportController();
