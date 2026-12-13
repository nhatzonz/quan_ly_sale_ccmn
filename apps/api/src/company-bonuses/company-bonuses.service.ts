import { Injectable, NotFoundException } from '@nestjs/common';
import { type CompanyBonusDto, type CompanyBonusInput, dateOnlyToDate, dateToDateOnly } from '@ccmn/shared';
import { ActivityLogService } from '../common/activity-log.service.js';
import type { CompanyBonus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Thưởng công ty trả cho chủ nhóm. Mỗi khoản tự ghi ngày nhận, không nằm trong đợt tiền nào
 * nên sửa, xoá lúc nào cũng được.
 */
@Injectable()
export class CompanyBonusesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogService,
  ) {}

  /** Các khoản của một tháng, cũ nhất lên đầu */
  async list(month: string): Promise<CompanyBonusDto[]> {
    const rows = await this.prisma.companyBonus.findMany({ where: { month }, orderBy: { id: 'asc' } });
    return rows.map(toDto);
  }

  /** Thêm khoản thưởng */
  async create(input: CompanyBonusInput, userId: number): Promise<CompanyBonusDto> {
    const row = await this.prisma.companyBonus.create({ data: { ...toData(input), createdById: userId } });
    await this.log(userId, 'CREATE_COMPANY_BONUS', row);
    return toDto(row);
  }

  /** Sửa khoản thưởng (ghi đủ mọi trường) */
  async update(id: number, input: CompanyBonusInput, userId: number): Promise<CompanyBonusDto> {
    await this.find(id);
    const row = await this.prisma.companyBonus.update({ where: { id }, data: toData(input) });
    await this.log(userId, 'UPDATE_COMPANY_BONUS', row);
    return toDto(row);
  }

  /** Xoá khoản thưởng. Nhật ký giữ lại nội dung đã xoá */
  async remove(id: number, userId: number): Promise<void> {
    const row = await this.find(id);
    await this.prisma.companyBonus.delete({ where: { id } });
    await this.log(userId, 'DELETE_COMPANY_BONUS', row);
  }

  /** Lấy một khoản, không có thì báo lỗi */
  private async find(id: number): Promise<CompanyBonus> {
    const row = await this.prisma.companyBonus.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Không tìm thấy khoản thưởng');
    return row;
  }

  /** Ghi nhật ký */
  private log(userId: number, action: string, b: CompanyBonus): Promise<void> {
    return this.activity.log({ userId, action, entity: 'CompanyBonus', entityId: b.id, detail: toDto(b) });
  }
}

/** Dữ liệu nhập -> cột DB */
function toData(input: CompanyBonusInput) {
  return {
    month: input.month,
    amount: input.amount,
    note: input.note ?? null,
    receivedAt: input.receivedAt ? dateOnlyToDate(input.receivedAt) : null,
  };
}

/** Bản ghi -> dữ liệu trả về */
function toDto(b: CompanyBonus): CompanyBonusDto {
  return {
    id: b.id,
    month: b.month,
    amount: b.amount,
    note: b.note,
    receivedAt: b.receivedAt ? dateToDateOnly(b.receivedAt) : null,
  };
}
