import { Router } from 'express';
import { verifyToken } from '../../middlewares/authentication.middelware';
import { validate } from '../../middlewares/validate.middleware';
import { upload } from '../../middlewares/upload.middleware';
import { supportController } from './support.controller';
import {
  createConversationSchema,
  createHelpCategorySchema,
  createTicketSchema,
  sendMessageSchema,
  updateConversationStatusSchema,
  updateTicketAdminSchema,
} from './support.validation';

// ── Public + User Support Routes (/api/v1/support) ──
const supportRouter = Router();

supportRouter.get('/categories', supportController.getCategories);

// Protected User routes
supportRouter.post(
  '/upload-attachments',
  verifyToken,
  upload.array('files', 5),
  supportController.uploadAttachments
);

// Tickets
supportRouter.post(
  '/tickets',
  verifyToken,
  validate(createTicketSchema),
  supportController.createTicket
);
supportRouter.get('/tickets/me', verifyToken, supportController.getMyTickets);
supportRouter.get('/tickets/:id', verifyToken, supportController.getMyTicketDetail);
supportRouter.post(
  '/tickets/:id/messages',
  verifyToken,
  validate(sendMessageSchema),
  supportController.sendTicketMessage
);
supportRouter.patch('/tickets/:id/close', verifyToken, supportController.closeMyTicket);
supportRouter.patch('/tickets/:id/reopen', verifyToken, supportController.reopenMyTicket);

// Live Chat & Shared Conversation Messages
supportRouter.post(
  '/conversations',
  verifyToken,
  validate(createConversationSchema),
  supportController.createOrGetLiveChat
);
supportRouter.get('/conversations/me', verifyToken, supportController.getMyLiveChat);
supportRouter.get(
  '/conversations/:id/messages',
  verifyToken,
  supportController.getConversationMessages
);
supportRouter.post(
  '/conversations/:id/messages',
  verifyToken,
  validate(sendMessageSchema),
  supportController.sendConversationMessage
);
supportRouter.patch(
  '/conversations/:id/read',
  verifyToken,
  supportController.markConversationRead
);

// ── Admin Support Routes (/api/v1/admin/support) ──
const adminSupportRouter = Router();

adminSupportRouter.get('/dashboard', supportController.getAdminDashboard);

adminSupportRouter.get('/conversations', supportController.getAdminConversations);
adminSupportRouter.get('/conversations/:id', supportController.getAdminConversationDetail);
adminSupportRouter.patch(
  '/conversations/:id/status',
  validate(updateConversationStatusSchema),
  supportController.updateAdminConversationStatus
);
adminSupportRouter.delete('/conversations/:id', supportController.deleteAdminConversation);

adminSupportRouter.get('/tickets', supportController.getAdminTickets);
adminSupportRouter.get('/tickets/:id', supportController.getAdminTicketDetail);
adminSupportRouter.patch(
  '/tickets/:id',
  validate(updateTicketAdminSchema),
  supportController.updateAdminTicket
);
adminSupportRouter.post(
  '/tickets/:id/reply',
  validate(sendMessageSchema),
  supportController.replyAdminTicket
);

adminSupportRouter.post(
  '/categories',
  validate(createHelpCategorySchema),
  supportController.createHelpCategory
);

export { supportRouter, adminSupportRouter };
