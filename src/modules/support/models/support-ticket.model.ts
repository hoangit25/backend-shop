import mongoose, { Schema, Document, Types } from 'mongoose';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'WAITING_USER'
  | 'RESOLVED'
  | 'CLOSED';

export interface ISupportAttachment {
  url: string;
  name?: string;
  mimeType?: string;
  size?: number;
}

export interface ISupportTicket extends Document {
  ticketNumber: string;
  user: Types.ObjectId;
  subject: string;
  category: Types.ObjectId;
  relatedOrder?: Types.ObjectId | null;
  description: string;
  attachments: ISupportAttachment[];
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo?: Types.ObjectId | null;
  conversation: Types.ObjectId;
  resolvedAt?: Date | null;
  closedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const attachmentSchema = new Schema<ISupportAttachment>(
  {
    url: { type: String, required: true },
    name: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    size: { type: Number, default: 0 },
  },
  { _id: false }
);

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: { type: String, required: true, unique: true, trim: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: Schema.Types.ObjectId, ref: 'HelpCategory', required: true },
    relatedOrder: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    description: { type: String, required: true, maxlength: 5000 },
    attachments: { type: [attachmentSchema], default: [] },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'WAITING_USER', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    conversation: {
      type: Schema.Types.ObjectId,
      ref: 'SupportConversation',
      required: true,
    },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

supportTicketSchema.index({ user: 1, createdAt: -1 });
supportTicketSchema.index({ status: 1, priority: 1, createdAt: -1 });
supportTicketSchema.index({ assignedTo: 1, status: 1 });
supportTicketSchema.index({ category: 1 });

export const SupportTicketModel = mongoose.model<ISupportTicket>(
  'SupportTicket',
  supportTicketSchema,
  'SupportTickets'
);

export default SupportTicketModel;
