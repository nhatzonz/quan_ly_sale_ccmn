import { Injectable } from '@nestjs/common';

/** Đọc biến môi trường bắt buộc, thiếu thì dừng app ngay khi khởi động */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu biến môi trường ${name}. Xem apps/api/.env.example`);
  return value;
}

/** Cấu hình app đọc từ biến môi trường */
@Injectable()
export class AppConfig {
  readonly port = Number(process.env.PORT ?? 3000);
  readonly databaseUrl = required('DATABASE_URL');
  readonly jwtSecret = required('JWT_SECRET');
  readonly sessionDays = Number(process.env.SESSION_DAYS ?? 30);
  readonly cookieSecure = process.env.COOKIE_SECURE === 'true';
  readonly adminUsername = process.env.ADMIN_USERNAME ?? 'admin';
  readonly adminPassword = process.env.ADMIN_PASSWORD;

  constructor() {
    if (this.jwtSecret.length < 32) {
      throw new Error('JWT_SECRET phải dài tối thiểu 32 ký tự');
    }
  }
}
