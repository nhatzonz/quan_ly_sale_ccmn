// Sao lưu DB SQLite khi app đang chạy (dùng backup API của SQLite, không khoá ghi).
// Chạy: npm run db:backup    (từ gốc dự án hoặc thư mục apps/api)
// Bản sao lưu nằm trong apps/api/backups, giữ 30 bản mới nhất (đổi bằng biến BACKUP_KEEP).

import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import Database from 'better-sqlite3';

const apiRoot = resolve(import.meta.dirname, '..');
const envFile = join(apiRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.env.DATABASE_URL ?? '';
if (!url.startsWith('file:')) {
  console.error('Chỉ sao lưu được DB SQLite (DATABASE_URL dạng file:...). MySQL thì dùng mysqldump.');
  process.exit(1);
}
const rawPath = url.slice('file:'.length);
const dbPath = isAbsolute(rawPath) ? rawPath : resolve(apiRoot, rawPath);
if (!existsSync(dbPath)) {
  console.error(`Không thấy file DB: ${dbPath}`);
  process.exit(1);
}

const keep = Math.max(1, Number(process.env.BACKUP_KEEP) || 30);
const dir = resolve(apiRoot, process.env.BACKUP_DIR ?? 'backups');
mkdirSync(dir, { recursive: true });

// Tên file theo giờ Việt Nam: app-2026-12-11_0830.db
const vn = new Date(Date.now() + 7 * 3600_000).toISOString();
const stamp = `${vn.slice(0, 10)}_${vn.slice(11, 13)}${vn.slice(14, 16)}`;
const target = join(dir, `app-${stamp}.db`);

const db = new Database(dbPath, { readonly: true, fileMustExist: true });
try {
  await db.backup(target);
} finally {
  db.close();
}
const sizeKb = Math.round(statSync(target).size / 1024);
console.log(`Đã sao lưu: ${target} (${sizeKb} KB)`);

// Xoá bản cũ, chỉ giữ số bản mới nhất
const old = readdirSync(dir)
  .filter((f) => /^app-\d{4}-\d{2}-\d{2}_\d{4}\.db$/.test(f))
  .sort()
  .reverse()
  .slice(keep);
for (const f of old) rmSync(join(dir, f));
if (old.length) console.log(`Đã xoá ${old.length} bản cũ, giữ ${keep} bản.`);
