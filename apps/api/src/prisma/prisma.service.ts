import { resolve } from 'node:path';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { AppConfig } from '../config/app-config.js';
import { PrismaClient } from '../generated/prisma/client.js';

/** Thư mục apps/api (chạy từ src/prisma hoặc dist/prisma đều lên 2 cấp) */
const API_ROOT = resolve(import.meta.dirname, '..', '..');

/** Đổi "file:./data/app.db" thành đường dẫn tuyệt đối tính từ apps/api */
export function resolveSqlitePath(url: string): string {
  const path = url.replace(/^file:/, '');
  return path === ':memory:' ? path : resolve(API_ROOT, path);
}

/**
 * Kết nối DB qua Prisma.
 * Chuyển sang MySQL: đổi provider trong schema.prisma thành "mysql",
 * thay PrismaBetterSqlite3 bằng PrismaMariaDb (@prisma/adapter-mariadb), chạy lại migrate.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: AppConfig) {
    super({
      adapter: new PrismaBetterSqlite3({ url: resolveSqlitePath(config.databaseUrl), timeout: 5000 }),
    });
  }

  /** Mở kết nối, bật WAL để đọc không bị chặn khi đang ghi */
  async onModuleInit(): Promise<void> {
    await this.$connect();
    await this.$queryRawUnsafe('PRAGMA journal_mode = WAL');
    await this.$executeRawUnsafe('PRAGMA foreign_keys = ON');
  }

  /** Đóng kết nối khi tắt app */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
