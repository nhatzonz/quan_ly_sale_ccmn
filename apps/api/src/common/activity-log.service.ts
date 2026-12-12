import { Global, Injectable, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface ActivityEntry {
  userId?: number | null;
  action: string;
  entity?: string;
  entityId?: number;
  detail?: unknown;
  ip?: string | null;
}

/** Ghi nhật ký hoạt động: đăng nhập, tạo/sửa dữ liệu quan trọng */
@Injectable()
export class ActivityLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ghi một dòng nhật ký. Lỗi ghi log không được làm hỏng thao tác chính */
  async log(entry: ActivityEntry): Promise<void> {
    try {
      await this.prisma.activityLog.create({
        data: {
          userId: entry.userId ?? null,
          action: entry.action,
          entity: entry.entity ?? null,
          entityId: entry.entityId ?? null,
          detail: entry.detail === undefined ? null : JSON.stringify(entry.detail),
          ip: entry.ip ?? null,
        },
      });
    } catch (error) {
      console.error('Không ghi được nhật ký', error);
    }
  }
}

/** Module nhật ký dùng chung */
@Global()
@Module({
  providers: [ActivityLogService],
  exports: [ActivityLogService],
})
export class ActivityLogModule {}
