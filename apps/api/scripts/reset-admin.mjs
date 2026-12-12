// Đặt lại mật khẩu admin khi quên. Chạy trên máy chủ:
//   npm run admin:reset -- <mật-khẩu-tạm>
// Mật khẩu tạm phải đổi ở lần đăng nhập tới. Các phiên đăng nhập cũ của admin mất hiệu lực.

import { existsSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

const apiRoot = resolve(import.meta.dirname, '..');
const envFile = join(apiRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const password = process.argv[2] ?? '';
if (password.length < 8) {
  console.error('Cách dùng: npm run admin:reset -- <mật khẩu tạm, tối thiểu 8 ký tự>');
  process.exit(1);
}

const url = process.env.DATABASE_URL ?? '';
if (!url.startsWith('file:')) {
  console.error('Script này chỉ dùng cho DB SQLite.');
  process.exit(1);
}
const rawPath = url.slice('file:'.length);
const dbPath = isAbsolute(rawPath) ? rawPath : resolve(apiRoot, rawPath);
const username = (process.env.ADMIN_USERNAME ?? 'admin').toLowerCase();

const db = new Database(dbPath, { fileMustExist: true });
try {
  const hash = bcrypt.hashSync(password, 12);
  const result = db
    .prepare(
      `UPDATE "User" SET passwordHash = ?, mustChangePassword = 1, failedLoginCount = 0, lockedUntil = NULL,
       active = 1, tokenVersion = tokenVersion + 1 WHERE username = ? AND role = 'ADMIN'`,
    )
    .run(hash, username);
  if (result.changes === 0) {
    console.error(`Không có tài khoản admin tên "${username}" (đổi ADMIN_USERNAME trong .env nếu khác).`);
    process.exit(1);
  }
  console.log(`Đã đặt lại mật khẩu cho "${username}". Đăng nhập bằng mật khẩu tạm rồi đổi ngay.`);
} finally {
  db.close();
}
