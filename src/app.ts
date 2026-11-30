import 'dotenv/config';
import express, { Express, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.config';
import { requestId } from './middlewares/request-id.middleware';
import { indexRouter } from './routes/index.route';

const app: Express = express();

// Tin cậy reverse proxy (bắt buộc khi deploy trên Vercel, Render, Heroku)
// để cookie secure, req.ip và rate-limiter nhận diện đúng IP người dùng thực tế qua HTTPS
app.set('trust proxy', 1);

// 1. CORS PHẢI LÀ MIDDLEWARE ĐẦU TIÊN để xử lý Preflight (OPTIONS) và gán header cho mọi response (kể cả lỗi/rate-limit)
const allowedOrigins = [
  env.CLIENT_URL,
  env.ADMIN_URL,
  'https://frontend-shop-gamma.vercel.app',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
  'http://localhost:5000',
]
  .filter(Boolean)
  .map((url) => url.replace(/\/+$/, '').trim());

app.use(requestId);

app.use(
  cors({
    origin: (origin, callback) => {
      // Cho phép request không có Origin (Postman, curl, server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      let cleanOrigin: string;

      try {
        cleanOrigin = new URL(origin).origin;
      } catch {
        return callback(new Error(`Invalid origin: ${origin}`));
      }

      const isAllowed =
        allowedOrigins.includes(cleanOrigin) ||

        // Chỉ cho phép localhost trong môi trường development
        (process.env.NODE_ENV !== "production" &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(cleanOrigin)) ||

        // Chỉ cho phép preview domain thuộc project Vercel của bạn
        /^https:\/\/shop-[a-z0-9-]+-your-team\.vercel\.app$/i.test(
          cleanOrigin
        );

      if (isAllowed) {
        return callback(null, true);
      }

      return callback(
        new Error(`CORS blocked for origin: ${origin}`)
      );
    },

    // Cho phép gửi và nhận Cookie (Refresh Token)
    credentials: true,

    // Các HTTP methods được phép
    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    // Cho phép frontend đọc custom response header
    exposedHeaders: ["x-guest-id"],

    // Tự động phản hồi các header được yêu cầu trong preflight
    // Không khóa cứng allowedHeaders
    optionsSuccessStatus: 204,
  })
);

// Security Headers
app.use(
  helmet()
);


const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS', // Không tính OPTIONS preflight vào rate limit
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
});

app.use(limiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(morgan('dev'));

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'OK',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

indexRouter(app);

export default app;
