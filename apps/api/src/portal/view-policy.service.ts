import { Injectable, NotFoundException } from '@nestjs/common';
import {
  type CtvViewPolicyDto,
  dateOnlyToDate,
  dateToDateOnly,
  DEAL_STATUSES,
  type DealStatus,
  type ViewPolicyDto,
  type ViewPolicyInput,
} from '@ccmn/shared';
import { ActivityLogService } from '../common/activity-log.service.js';
import type { ViewPolicy } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Quyền xem của CTV: một mẫu mặc định và quyền riêng cho từng CTV (nếu có) */
@Injectable()
export class ViewPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogService,
  ) {}

  /** Quyền mặc định, chưa có thì tạo theo giá trị mặc định của schema */
  async getDefault(): Promise<ViewPolicyDto> {
    return toDto(await this.defaultRow());
  }

  /** Quyền của một CTV: riêng nếu có, không thì mặc định */
  async getForCtv(ctvId: number): Promise<CtvViewPolicyDto> {
    await this.assertCtv(ctvId);
    const own = await this.prisma.viewPolicy.findUnique({ where: { ctvId } });
    return own ? { custom: true, policy: toDto(own) } : { custom: false, policy: await this.getDefault() };
  }

  /** Quyền đang áp dụng cho CTV */
  async effective(ctvId: number): Promise<ViewPolicyDto> {
    return (await this.getForCtv(ctvId)).policy;
  }

  /** Sửa quyền mặc định */
  async setDefault(input: ViewPolicyInput, userId: number): Promise<ViewPolicyDto> {
    const row = await this.defaultRow();
    const updated = await this.prisma.viewPolicy.update({ where: { id: row.id }, data: toData(input) });
    await this.activity.log({ userId, action: 'UPDATE_VIEW_POLICY', entity: 'ViewPolicy', entityId: row.id, detail: input });
    return toDto(updated);
  }

  /** Đặt quyền riêng cho CTV */
  async setForCtv(ctvId: number, input: ViewPolicyInput, userId: number): Promise<CtvViewPolicyDto> {
    await this.assertCtv(ctvId);
    const row = await this.prisma.viewPolicy.upsert({
      where: { ctvId },
      create: { ctvId, ...toData(input) },
      update: toData(input),
    });
    await this.activity.log({ userId, action: 'UPDATE_VIEW_POLICY', entity: 'ViewPolicy', entityId: row.id, detail: { ctvId, ...input } });
    return { custom: true, policy: toDto(row) };
  }

  /** Bỏ quyền riêng, CTV quay về dùng quyền mặc định */
  async resetCtv(ctvId: number, userId: number): Promise<CtvViewPolicyDto> {
    await this.prisma.viewPolicy.deleteMany({ where: { ctvId } });
    await this.activity.log({ userId, action: 'RESET_VIEW_POLICY', entity: 'Ctv', entityId: ctvId });
    return { custom: false, policy: await this.getDefault() };
  }

  /** Bản ghi quyền mặc định (ctvId = null) */
  private async defaultRow(): Promise<ViewPolicy> {
    const row = await this.prisma.viewPolicy.findFirst({ where: { ctvId: null }, orderBy: { id: 'asc' } });
    return row ?? this.prisma.viewPolicy.create({ data: {} });
  }

  /** Kiểm tra CTV tồn tại */
  private async assertCtv(ctvId: number): Promise<void> {
    const ctv = await this.prisma.ctv.findFirst({ where: { id: ctvId, deletedAt: null }, select: { id: true } });
    if (!ctv) throw new NotFoundException('Không tìm thấy CTV');
  }
}

/** Bản ghi -> dữ liệu trả về */
function toDto(p: ViewPolicy): ViewPolicyDto {
  return {
    showRoomCode: p.showRoomCode,
    showAddress: p.showAddress,
    showPrice: p.showPrice,
    showViewDate: p.showViewDate,
    showCustomerName: p.showCustomerName,
    showCustomerPhone: p.showCustomerPhone,
    showCtvRate: p.showCtvRate,
    showCtvCommission: p.showCtvCommission,
    showBonus: p.showBonus,
    showPaymentStatus: p.showPaymentStatus,
    showPayoutHistory: p.showPayoutHistory,
    showNote: p.showNote,
    visibleStatuses: p.visibleStatuses
      .split(',')
      .filter((s): s is DealStatus => (DEAL_STATUSES as readonly string[]).includes(s)),
    visibleFrom: p.visibleFrom ? dateToDateOnly(p.visibleFrom) : null,
  };
}

/** Dữ liệu nhập -> cột DB */
function toData(input: ViewPolicyInput) {
  return {
    ...input,
    visibleStatuses: [...new Set(input.visibleStatuses)].join(','),
    visibleFrom: input.visibleFrom ? dateOnlyToDate(input.visibleFrom) : null,
  };
}
