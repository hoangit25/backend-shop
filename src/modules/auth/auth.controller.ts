import { Request, Response } from 'express';
import { ApiResponse } from '../../common/api.responsitory';
import { asyncHandler } from '../../common/asycn.handel';
import UserModel from '../user/user.model';
import { AuthService, authService, ClientContext } from './auth.service';
import { cartService } from '../cart/cart.service';

// Cross-site (frontend Vercel ↔ backend Vercel khác domain):
// - sameSite: 'none' + secure: true  → bắt buộc để trình duyệt gửi cookie cross-site
// - Trong development (localhost), sameSite: 'lax' là đủ vì cùng site
const isProduction = process.env.NODE_ENV === 'production';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,                                      // HTTPS bắt buộc khi sameSite=none
  sameSite: (isProduction ? 'none' : 'lax') as 'none' | 'lax',  // cross-site cần 'none'; localhost cần 'lax'
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
  ...(isProduction ? { partitioned: true } : {}),
};

const { maxAge: _maxAge, ...CLEAR_COOKIE_OPTIONS } = COOKIE_OPTIONS;

function getClientContext(req: Request): ClientContext {
  const ipAddress = (req.headers['x-forwarded-for'] as string) || req.ip || 'Unknown';
  const userAgent = (req.headers['user-agent'] as string) || 'Unknown';
  const currentToken = (req as any).token || req.headers.authorization?.split(' ')[1];
  return { ipAddress, userAgent, currentToken };
}

export class AuthController {
  constructor(private service: AuthService = authService) {}

  registerUser = asyncHandler(async (req: Request, res: Response) => {
    const context = getClientContext(req);
    const user = await this.service.register(req.body, context);
    return ApiResponse.created(res, user, 'User registered successfully');
  });

  loginUser = asyncHandler(async (req: Request, res: Response) => {
    const { email, password, guestId } = req.body;
    const context = getClientContext(req);
    const result = await this.service.login(email, password, context);

    res.cookie('refreshToken', result.refreshToken, COOKIE_OPTIONS);

    // Tự động merge giỏ hàng vãng lai vào tài khoản khi đăng nhập
    // guestId có thể do frontend gửi từ body, header x-guest-id hoặc cookie guestId
    const guestIdToMerge =
      guestId?.trim() ||
      (req.headers['x-guest-id'] as string)?.trim() ||
      (req.cookies?.guestId as string)?.trim();

    if (guestIdToMerge) {
      try {
        await cartService.mergeCart(result.user._id, guestIdToMerge);
      } catch {
        // Không để lỗi merge cart ảnh hưởng đến login
        console.warn(`[LOGIN] Failed to auto-merge guest cart (guestId: ${guestIdToMerge})`);
      }
    }

    return ApiResponse.success(
      res,
      {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      },
      'Login successful'
    );
  });

  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const user = (req as any).user;
    if (!user) {
      return ApiResponse.message(res, 'User not found', 404);
    }
    const userObj = user.toObject ? user.toObject() : { ...user };
    delete (userObj as any).password;
    return ApiResponse.success(res, userObj, 'User profile retrieved successfully');
  });

  updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user?._id;
    if (!userId) {
      return ApiResponse.message(res, 'User not authenticated', 401);
    }
    const { fullName, phone, avatar } = req.body;
    const updateData: Record<string, any> = {};
    if (fullName !== undefined) updateData.fullName = String(fullName).trim();
    if (phone !== undefined) updateData.phone = String(phone).trim();
    if (avatar !== undefined) updateData.avatar = String(avatar).trim();

    const updatedUser = await UserModel.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true }
    ).select('-password');

    return ApiResponse.success(res, updatedUser, 'Profile updated successfully');
  });

  forgotPassword = asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body;
    const context = getClientContext(req);
    const result = await this.service.forgotPassword(email, context);
    return ApiResponse.success(res, result, result.message);
  });

  verifyOtp = asyncHandler(async (req: Request, res: Response) => {
    const { email, otp } = req.body;
    const context = getClientContext(req);
    const result = await this.service.verifyOtp(email, otp, context);
    return ApiResponse.success(res, result, result.message);
  });

  resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const { email, resetToken, password } = req.body;
    const context = getClientContext(req);
    const result = await this.service.resetPassword(email, resetToken, password, context);
    return ApiResponse.success(res, result, result.message);
  });

  refreshToken = asyncHandler(async (req: Request, res: Response) => {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) {
      return ApiResponse.message(
        res,
        'Refresh token is missing. Please log in again.',
        401
      );
    }

    const context = getClientContext(req);
    const result = await this.service.verifyRefreshToken(token, context);
    res.cookie('refreshToken', result.refreshToken, COOKIE_OPTIONS);

    return ApiResponse.success(
      res,
      {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      },
      'Tokens refreshed successfully'
    );
  });


  logoutUser = asyncHandler(async (req: Request, res: Response) => {
    const logoutContext = (req as any).logoutContext || {};
    const userId = logoutContext.userId || (req as any).user?._id;
    const sessionId = logoutContext.sessionId || (req as any).sessionId;
    const jti = logoutContext.jti || (req as any).jti;
    const currentToken = logoutContext.currentAccessToken || (req as any).token || req.headers.authorization?.split(' ')[1];
    const refreshToken = logoutContext.refreshToken || req.cookies?.refreshToken || req.body?.refreshToken;

    const context = getClientContext(req);

    const result = await this.service.logout(
      {
        userId: userId ? String(userId) : undefined,
        sessionId,
        jti,
        currentToken,
        refreshToken,
      },
      context
    );

    res.clearCookie('refreshToken', CLEAR_COOKIE_OPTIONS);

    return ApiResponse.success(res, result, 'Logged out successfully');
  });

  logoutAll = asyncHandler(async (req: Request, res: Response) => {
    const logoutContext = (req as any).logoutContext || {};
    const userId = logoutContext.userId || (req as any).user?._id;
    const currentToken = logoutContext.currentAccessToken || (req as any).token || req.headers.authorization?.split(' ')[1];
    const context = getClientContext(req);

    if (!userId) {
      return ApiResponse.message(res, 'User identity could not be verified', 401);
    }

    const result = await this.service.logoutAllDevices(String(userId), currentToken, context);

    res.clearCookie('refreshToken', CLEAR_COOKIE_OPTIONS);

    return ApiResponse.success(res, result, 'Logged out from all devices successfully');
  });

  getSessions = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user?._id;
    const sessions = await this.service.getUserSessions(String(userId));
    return ApiResponse.success(res, sessions, 'Active sessions retrieved successfully');
  });

  revokeSession = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user?._id;
    const sessionId = String(req.params.sessionId);
    const context = getClientContext(req);

    const result = await this.service.revokeSession(String(userId), sessionId, context);
    return ApiResponse.success(res, result, 'Session revoked successfully');
  });

  revokeAllOtherSessions = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user?._id;
    const currentRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    const currentSessionId = (req as any).sessionId;
    const context = getClientContext(req);

    const result = await this.service.revokeAllOtherSessions(
      String(userId),
      currentRefreshToken,
      currentSessionId,
      context
    );
    return ApiResponse.success(res, result, 'Other sessions revoked successfully');
  });

  changePassword = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user?._id;
    if (!userId) {
      return ApiResponse.message(res, 'User not authenticated', 401);
    }
    const { currentPassword, newPassword } = req.body;
    const context = getClientContext(req);
    const result = await this.service.changePassword(
      String(userId),
      currentPassword,
      newPassword,
      context
    );
    return ApiResponse.success(res, result, result.message);
  });

  getAuditLogs = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user?._id;
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const logs = await this.service.getAuditLogs(String(userId), limit);
    return ApiResponse.success(res, logs, 'Security audit logs retrieved successfully');
  });
}

export const authController = new AuthController();
export const registerUser = authController.registerUser;
export const loginUser = authController.loginUser;
export const refreshToken = authController.refreshToken;
export const logoutUser = authController.logoutUser;
export const logoutAll = authController.logoutAll;
export const getSessions = authController.getSessions;
export const revokeSession = authController.revokeSession;
export const revokeAllOtherSessions = authController.revokeAllOtherSessions;
export const changePassword = authController.changePassword;
export const getAuditLogs = authController.getAuditLogs;
