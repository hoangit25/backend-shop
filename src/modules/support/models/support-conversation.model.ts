import mongoose, { Schema, Document, Types } from 'mongoose';

export type ConversationType = 'LIVE_CHAT' | 'TICKET';
export type ConversationStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface ISupportConversation extends Document {
  type: ConversationType;
  user: Types.ObjectId;
  assignedTo?: Types.ObjectId | null;
  ticket?: Types.ObjectId | null;
  status: ConversationStatus;
  lastMessage: string;
  lastMessageAt: Date;
  unreadByUser: number;
  unreadByAdmin: number;
  channel: string;
  createdAt: Date;
  updatedAt: Date;
}

const supportConversationSchema = new Schema<ISupportConversation>(
  {
    type: {
      type: String,
      enum: ['LIVE_CHAT', 'TICKET'],
      default: 'LIVE_CHAT',
      required: true,
    },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ticket: { type: Schema.Types.ObjectId, ref: 'SupportTicket', default: null },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
    },
    lastMessage: { type: String, default: '' },
    lastMessageAt: { type: Date, default: Date.now },
    unreadByUser: { type: Number, default: 0, min: 0 },
    unreadByAdmin: { type: Number, default: 0, min: 0 },
    channel: { type: String, default: 'WEB' },
  },
  { timestamps: true }
);

supportConversationSchema.index({ user: 1, type: 1, status: 1 });
supportConversationSchema.index({ lastMessageAt: -1 });
supportConversationSchema.index({ status: 1, lastMessageAt: -1 });

export const SupportConversationModel = mongoose.model<ISupportConversation>(
  'SupportConversation',
  supportConversationSchema,
  'SupportConversations'
);

export default SupportConversationModel;
