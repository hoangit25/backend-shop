import { z } from 'zod';

const attachmentSchema = z.object({
  url: z.string().url('Attachment URL must be valid'),
  name: z.string().max(255).optional(),
  mimeType: z.string().max(100).optional(),
  size: z.number().min(0).max(10 * 1024 * 1024).optional(),
});

export const createTicketSchema = z.object({
  body: z.object({
    subject: z.string().trim().min(3, 'Tiêu đề tối thiểu 3 ký tự').max(200),
    categoryId: z.string().min(1, 'Danh mục hỗ trợ là bắt buộc'),
    relatedOrderId: z.string().optional().nullable(),
    description: z.string().trim().min(5, 'Mô tả tối thiểu 5 ký tự').max(5000),
    attachments: z.array(attachmentSchema).max(5).optional().default([]),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  }),
});

export const sendMessageSchema = z.object({
  body: z.object({
    message: z.string().trim().max(5000).optional().default(''),
    attachments: z.array(attachmentSchema).max(5).optional().default([]),
    clientMessageId: z.string().max(100).optional(),
    isInternalNote: z.boolean().optional().default(false),
  }),
});

export const createConversationSchema = z.object({
  body: z.object({
    initialMessage: z.string().trim().max(5000).optional(),
  }),
});

export const updateConversationStatusSchema = z.object({
  body: z.object({
    status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  }),
});

export const updateTicketAdminSchema = z.object({
  body: z.object({
    status: z
      .enum(['OPEN', 'IN_PROGRESS', 'WAITING_USER', 'RESOLVED', 'CLOSED'])
      .optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    assignedTo: z.string().nullable().optional(),
  }),
});

export const createHelpCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).optional().default(''),
    icon: z.string().trim().max(50).optional().default('HelpCircle'),
    displayOrder: z.number().int().min(0).optional().default(0),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional().default('ACTIVE'),
  }),
});
