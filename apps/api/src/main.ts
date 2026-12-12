import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { createValidationPipe } from './common/validation.js';

// Đọc apps/api/.env trước khi tạo module (AppConfig đọc biến môi trường)
const envFile = resolve(import.meta.dirname, '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** Thư mục giao diện đã build (apps/web/dist) */
const WEB_DIST = resolve(import.meta.dirname, '..', '..', 'web', 'dist');

/** Header bảo mật cơ bản cho mọi phản hồi */
function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
}

/** Khởi động API; nếu đã build web thì phục vụ luôn giao diện trên cùng cổng */
async function bootstrap(): Promise<void> {
  const { AppModule } = await import('./app.module.js');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  app.use(securityHeaders);
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  // Lấy đúng IP người dùng khi chạy sau reverse proxy (Caddy/Nginx) trên cùng máy
  app.set('trust proxy', 'loopback');
  app.enableShutdownHooks();

  if (existsSync(join(WEB_DIST, 'index.html'))) {
    // File trong /assets có mã băm trong tên nên cache lâu được
    app.useStaticAssets(join(WEB_DIST, 'assets'), { prefix: '/assets', maxAge: '365d', immutable: true });
    app.useStaticAssets(WEB_DIST, { index: false, maxAge: '1h' });
    // Mọi đường dẫn không phải /api trả về index.html để React Router xử lý
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(join(WEB_DIST, 'index.html'));
    });
  }

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
