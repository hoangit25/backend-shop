import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import * as jwtConfig from '../../config/jwt.config';
import UserModel from '../user/user.model';
import SupportConversationModel from './models/support-conversation.model';

let io: Server | null = null;
const onlineUserSockets = new Map<string, Set<string>>();
const onlineAdminSockets = new Set<string>();

export function isUserOnline(userId: string): boolean {
  return (onlineUserSockets.get(userId)?.size ?? 0) > 0;
}

export function isAnyAdminOnline(): boolean {
  return onlineAdminSockets.size > 0;
}

function checkIsAdminUser(user: any): boolean {
  if (!user || !Array.isArray(user.roles)) return false;
  return user.roles.some((r: any) => {
    if (!r) return false;
    if (typeof r === 'string') {
      const lower = r.toLowerCase().trim();
      return (
        lower === 'admin' ||
        lower === 'super-admin' ||
        lower === 'super admin' ||
        lower === 'quản trị viên'
      );
    }
    const slug = (r.slug || '').toString().toLowerCase().trim();
    const name = (r.name || '').toString().toLowerCase().trim();
    return (
      slug === 'admin' ||
      slug === 'super-admin' ||
      name.includes('admin') ||
      name.includes('quản trị')
    );
  });
}

export function initSupportSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Authenticate Socket connection via JWT
  io.use(async (socket: Socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');

      if (!rawToken) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwtConfig.verifyAccessToken(rawToken);
      const user = await UserModel.findOne({
        _id: decoded.id,
        deleted: false,
        isActive: true,
      })
        .populate('roles')
        .lean();

      if (!user) {
        return next(new Error('User not found or inactive'));
      }

      socket.data.userId = String(user._id);
      socket.data.isAdmin = checkIsAdminUser(user);
      socket.data.user = {
        _id: String(user._id),
        fullName: user.fullName,
        email: user.email,
        avatar: user.avatar,
      };

      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId as string;
    const isAdmin = Boolean(socket.data.isAdmin);

    socket.join(`user:${userId}`);
    if (isAdmin) {
      socket.join('admin:inbox');
      onlineAdminSockets.add(socket.id);
      io?.emit('admin_presence', { isOnline: true });
      socket.emit('online_users', {
        userIds: Array.from(onlineUserSockets.keys()),
      });
    } else {
      const sockets = onlineUserSockets.get(userId) || new Set<string>();
      const wasOffline = sockets.size === 0;
      sockets.add(socket.id);
      onlineUserSockets.set(userId, sockets);
      if (wasOffline) {
        io?.to('admin:inbox').emit('presence_update', {
          userId,
          isOnline: true,
        });
      }
      socket.emit('admin_presence', { isOnline: onlineAdminSockets.size > 0 });
    }

    socket.on('disconnect', () => {
      if (isAdmin) {
        onlineAdminSockets.delete(socket.id);
        if (onlineAdminSockets.size === 0) {
          io?.emit('admin_presence', { isOnline: false });
        }
      } else {
        const sockets = onlineUserSockets.get(userId);
        if (sockets) {
          sockets.delete(socket.id);
          if (sockets.size === 0) {
            onlineUserSockets.delete(userId);
            io?.to('admin:inbox').emit('presence_update', {
              userId,
              isOnline: false,
            });
          }
        }
      }
    });

    socket.on('join_conversation', async (conversationId: string) => {
      try {
        if (!conversationId) return;
        const conv = await SupportConversationModel.findById(conversationId)
          .select('user')
          .lean();
        if (!conv) return;

        // Authorization check: only owner or admin can join
        if (!isAdmin && String(conv.user) !== userId) {
          socket.emit('support_error', { message: 'Access denied to conversation' });
          return;
        }

        socket.join(`conversation:${conversationId}`);
        if (isAdmin) {
          socket.join(`conversation:${conversationId}:admin`);
        }
      } catch {
        // ignore invalid id
      }
    });

    socket.on('leave_conversation', (conversationId: string) => {
      if (!conversationId) return;
      socket.leave(`conversation:${conversationId}`);
      socket.leave(`conversation:${conversationId}:admin`);
    });

    socket.on(
      'typing',
      (payload: { conversationId: string; isTyping: boolean }) => {
        if (!payload?.conversationId) return;
        socket.to(`conversation:${payload.conversationId}`).emit('typing', {
          conversationId: payload.conversationId,
          userId,
          senderRole: isAdmin ? 'ADMIN' : 'USER',
          isTyping: Boolean(payload.isTyping),
        });
      }
    );
  });

  return io;
}

export function getSupportIO(): Server | null {
  return io;
}

export function emitNewMessage(
  conversationId: string,
  message: any,
  ownerUserId: string
) {
  if (!io) return;
  if (message.isInternalNote) {
    // Internal notes are strictly sent ONLY to admin rooms
    io.to(`conversation:${conversationId}:admin`).emit('new_message', {
      conversationId,
      message,
    });
    io.to('admin:inbox').emit('new_message', {
      conversationId,
      message,
    });
    return;
  }

  io.to(`conversation:${conversationId}`).emit('new_message', {
    conversationId,
    message,
  });
  io.to(`user:${ownerUserId}`).emit('new_message', {
    conversationId,
    message,
  });
  io.to('admin:inbox').emit('new_message', {
    conversationId,
    message,
  });
}

export function emitConversationUpdated(conversation: any, ownerUserId: string) {
  if (!io) return;
  io.to('admin:inbox').emit('conversation_updated', conversation);
  io.to(`user:${ownerUserId}`).emit('conversation_updated', conversation);
}

export function emitMessagesRead(
  conversationId: string,
  readerRole: 'USER' | 'ADMIN',
  ownerUserId: string
) {
  if (!io) return;
  const payload = { conversationId, readerRole, readAt: new Date().toISOString() };
  io.to(`conversation:${conversationId}`).emit('messages_read', payload);
  io.to(`user:${ownerUserId}`).emit('messages_read', payload);
  io.to('admin:inbox').emit('messages_read', payload);
}

export function emitTicketUpdated(ticket: any, ownerUserId: string) {
  if (!io) return;
  io.to('admin:inbox').emit('ticket_updated', ticket);
  io.to(`user:${ownerUserId}`).emit('ticket_updated', ticket);
}
