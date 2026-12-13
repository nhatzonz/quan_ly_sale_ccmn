import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  dateOnlyToDate,
  dateToDateOnly,
  type ExtraBonusCreateInput,
  type ExtraBonusDto,
  type ExtraBonusListQuery,
  type ExtraBonusUpdateInput,
} from '@ccmn/shared';
import { ActivityLogService } from '../common/activity-log.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const INCLUDE = {
  ctv: { select: { name: true } },
  payout: { select: { paidAt: true } },
} satisfies Prisma.ExtraBonusInclude;

type BonusRow = Prisma.ExtraBonusGetPayload<{ include: typeof INCLUDE }>;

const LOCKED = 'Khoản thưởng này đã chuyển. Huỷ lần trả ở trang Trả tiền CTV rồi mới sửa được.';

/**
 * Thưởng ngoài: thưởng riêng cho CTV, không gắn với phòng.
 * "Đã chuyển" = thuộc một đợt trả tiền, giống phòng, nên lịch sử tiền và huỷ đợt trả dùng chung.
 */
@Injectable()
export class ExtraBonusesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogService,
  ) {}

  /** Danh sách, cũ nhất lên đầu */
  async list(q: ExtraBonusListQuery): Promise<ExtraBonusDto[]> {
    const rows = await this.prisma.extraBonus.findMany({
      where: {
        ctvId: q.ctvId,
        month: q.month,
        payoutId: q.payoutId ?? (q.paid === 'no' ? null : q.paid === 'yes' ? { not: null } : undefined),
      },
      include: INCLUDE,
      orderBy: [{ month: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toDto);
  }

  /** Thêm khoản thưởng. Có ngày chuyển thì ghi luôn một lần trả tiền */
  async create(input: ExtraBonusCreateInput, userId: number): Promise<ExtraBonusDto> {
    const ctv = await this.prisma.ctv.findFirst({ where: { id: input.ctvId, deletedAt: null } });
    if (!ctv) throw new NotFoundException('Không tìm thấy CTV');
    if (ctv.isOwner) throw new BadRequestException('Chủ nhóm không nhận thưởng ngoài');
    const row = await this.prisma.$transaction(async (tx) => {
      const payoutId = input.paidAt ? await this.createPayout(tx, input.ctvId, input.amount, input.paidAt, userId) : null;
      return tx.extraBonus.create({
        data: {
          ctvId: input.ctvId,
          month: input.month,
          amount: input.amount,
          note: input.note ?? null,
          payoutId,
          createdById: userId,
        },
        include: INCLUDE,
      });
    });
    await this.log(userId, 'CREATE_EXTRA_BONUS', row);
    return toDto(row);
  }

  /** Sửa khoản thưởng. Đã chuyển thì chỉ sửa được ghi chú */
  async update(id: number, input: ExtraBonusUpdateInput, userId: number): Promise<ExtraBonusDto> {
    const row = await this.prisma.$transaction(async (tx) => {
      const old = await tx.extraBonus.findUnique({ where: { id }, include: INCLUDE });
      if (!old) throw new NotFoundException('Không tìm thấy khoản thưởng');
      if (old.payoutId) {
        const samePaidAt = old.payout && dateToDateOnly(old.payout.paidAt) === input.paidAt;
        if (input.amount !== old.amount || input.month !== old.month || !samePaidAt) throw new ConflictException(LOCKED);
        return tx.extraBonus.update({ where: { id }, data: { note: input.note ?? null }, include: INCLUDE });
      }
      const payoutId = input.paidAt ? await this.createPayout(tx, old.ctvId, input.amount, input.paidAt, userId) : null;
      return tx.extraBonus.update({
        where: { id },
        data: { month: input.month, amount: input.amount, note: input.note ?? null, payoutId },
        include: INCLUDE,
      });
    });
    await this.log(userId, 'UPDATE_EXTRA_BONUS', row);
    return toDto(row);
  }

  /** Xoá khoản thưởng. Đã chuyển thì phải huỷ lần trả trước */
  async remove(id: number, userId: number): Promise<void> {
    const row = await this.prisma.extraBonus.findUnique({ where: { id }, include: INCLUDE });
    if (!row) throw new NotFoundException('Không tìm thấy khoản thưởng');
    // Điều kiện payoutId nằm trong lệnh xoá để không xoá nhầm khoản vừa được chuyển ở nơi khác
    const { count } = await this.prisma.extraBonus.deleteMany({ where: { id, payoutId: null } });
    if (count === 0) throw new ConflictException(LOCKED);
    await this.log(userId, 'DELETE_EXTRA_BONUS', row);
  }

  /** Tạo lần trả tiền chỉ gồm khoản thưởng này */
  private async createPayout(
    tx: Prisma.TransactionClient,
    ctvId: number,
    amount: number,
    paidAt: string,
    userId: number,
  ): Promise<number> {
    const payout = await tx.payout.create({
      data: { ctvId, amount, paidAt: dateOnlyToDate(paidAt), createdById: userId },
    });
    return payout.id;
  }

  /** Ghi nhật ký */
  private log(userId: number, action: string, b: BonusRow): Promise<void> {
    return this.activity.log({
      userId,
      action,
      entity: 'ExtraBonus',
      entityId: b.id,
      detail: { ctvId: b.ctvId, month: b.month, amount: b.amount, note: b.note, payoutId: b.payoutId },
    });
  }
}

/** Bản ghi -> dữ liệu trả về */
function toDto(b: BonusRow): ExtraBonusDto {
  return {
    id: b.id,
    ctvId: b.ctvId,
    ctvName: b.ctv.name,
    month: b.month,
    amount: b.amount,
    note: b.note,
    payoutId: b.payoutId,
    paidAt: b.payout ? dateToDateOnly(b.payout.paidAt) : null,
  };
}
