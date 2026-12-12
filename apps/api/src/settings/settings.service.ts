import { Injectable } from '@nestjs/common';
import { DEFAULT_DEDUCTION_BPS, SETTING_KEYS, type SettingsDto, type SettingsInput } from '@ccmn/shared';
import { ActivityLogService } from '../common/activity-log.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Đọc và lưu cấu hình hệ thống */
@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogService,
  ) {}

  /** Lấy toàn bộ cấu hình, thiếu thì dùng giá trị mặc định */
  async get(): Promise<SettingsDto> {
    const rows = await this.prisma.setting.findMany();
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const deduction = Number(map.get(SETTING_KEYS.defaultDeductionBps));
    return {
      defaultDeductionBps: Number.isInteger(deduction) ? deduction : DEFAULT_DEDUCTION_BPS,
    };
  }

  /** Lưu cấu hình */
  async update(input: SettingsInput, userId: number): Promise<SettingsDto> {
    const before = await this.get();
    await this.prisma.setting.upsert({
      where: { key: SETTING_KEYS.defaultDeductionBps },
      create: { key: SETTING_KEYS.defaultDeductionBps, value: String(input.defaultDeductionBps) },
      update: { value: String(input.defaultDeductionBps) },
    });
    await this.activity.log({ userId, action: 'UPDATE_SETTINGS', entity: 'Setting', detail: { before, after: input } });
    return this.get();
  }
}
