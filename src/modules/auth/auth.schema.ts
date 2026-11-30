import { z } from 'zod';

export const registerBodySchema = z.object({
  email: z.string().min(1, 'Email cannot be empty').email('Invalid email format'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(20, 'Password cannot exceed 20 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,20}$/,
      'Password must contain uppercase, lowercase, number, and special character'
    ),
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
  avatar: z.string().url('Avatar must be a valid URL').optional(),
});

export const loginBodySchema = z.object({
  email: z.string().min(1, 'Email cannot be empty').email('Invalid email format'),
  password: z.string().min(1, 'Password cannot be empty'),
  guestId: z.string().optional(), // Frontend gửi guestId để backend tự merge giỏ hàng vãng lai khi đăng nhập
});

export const registerSchema = z.object({
  body: registerBodySchema,
});

export const loginSchema = z.object({
  body: loginBodySchema,
});

export type RegisterDto = z.infer<typeof registerBodySchema>;
export type LoginDto = z.infer<typeof loginBodySchema>;


export const forgotPasswordBodySchema = z.object({
  email: z.string().min(1, 'Email cannot be empty').email('Invalid email format'),
});


export const verifyOtpBodySchema = z.object({
  email: z.string().min(1, 'Email cannot be empty').email('Invalid email format'),
  otp: z.string().length(6, 'Mã OTP phải gồm 6 chữ số').regex(/^\d{6}$/, 'Mã OTP chỉ bao gồm các chữ số'),
});

export const resetPasswordBodySchema = z.object({
  email: z.string().min(1, 'Email cannot be empty').email('Invalid email format'),
  resetToken: z.string().min(1, 'Reset token is required'),

  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(20, 'Password cannot exceed 20 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,20}$/,
      'Password must contain uppercase, lowercase, number, and special character'
    ),
});

export const forgotPasswordSchema = z.object({
  body: forgotPasswordBodySchema,
});


export const verifyOtpSchema = z.object({
  body: verifyOtpBodySchema,
});


export const resetPasswordSchema = z.object({
  body: resetPasswordBodySchema,
});

export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(20, 'Password cannot exceed 20 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,20}$/,
      'Password must contain uppercase, lowercase, number, and special character'
    ),
});

export const changePasswordSchema = z.object({
  body: changePasswordBodySchema,
});

export type ForgotPasswordDto = z.infer<typeof forgotPasswordBodySchema>;
export type VerifyOtpDto = z.infer<typeof verifyOtpBodySchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordBodySchema>;
export type ChangePasswordDto = z.infer<typeof changePasswordBodySchema>;
