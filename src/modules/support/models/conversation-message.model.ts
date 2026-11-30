import mongoose, { Schema, Document, Types } from 'mongoose';
import { ISupportAttachment } from './support-ticket.model';

export type SenderRole = 'USER' | 'ADMIN';
export type MessageType = 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM' | 'INTERNAL_NOTE';

export interface IConversationMessage extends Document {
  conversation: Types.ObjectId;
  sender: Types.ObjectId;
  senderRole: SenderRole;
  message: string;
  attachments: ISupportAttachment[];
  messageType: MessageType;
  isInternalNote: boolean;
  clientMessageId?: string;
  isRead: boolean;
  readAt?: Date | null;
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

const conversationMessageSchema = new Schema<IConversationMessage>(
  {
    conversation: {
      type: Schema.Types.ObjectId,
      ref: 'SupportConversation',
      required: true,
    },
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: {
      type: String,
      enum: ['USER', 'ADMIN'],
      required: true,
    },
    message: { type: String, default: '', maxlength: 5000 },
    attachments: { type: [attachmentSchema], default: [] },
    messageType: {
      type: String,
      enum: ['TEXT', 'IMAGE', 'FILE', 'SYSTEM', 'INTERNAL_NOTE'],
      default: 'TEXT',
    },
    isInternalNote: { type: Boolean, default: false },
    clientMessageId: { type: String, default: undefined },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

conversationMessageSchema.index({ conversation: 1, createdAt: -1 });
conversationMessageSchema.index(
  { conversation: 1, clientMessageId: 1 },
  { sparse: true }
);

export const ConversationMessageModel = mongoose.model<IConversationMessage>(
  'ConversationMessage',
  conversationMessageSchema,
  'ConversationMessages'
);

export default ConversationMessageModel;
