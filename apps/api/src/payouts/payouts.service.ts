import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  dateOnlyToDate,
  dateToDateOnly,
  type DealDto,
  monthRange,
  type OutstandingDto,
  type PayoutCreateInput,
  type PayoutDto,
} from '@ccmn/shared';
import { ActivityLogService } from '../common/activity-log.service.js';
import { DEAL_INCLUDE, toDealDto } from '../deals/deal.mapper.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Điều kiện phòng còn nợ CTV: đã chốt, có tiền phải trả, chưa trả */
const UNPAID_WHERE = {
  deletedAt: null,
  status: 'DA_CHOT',
  payoutId: null,
  ctvTotal: { gt: 0 },
} satisfies Prisma.DealWhereInput;

/** Thanh toán hoa hồng cho CTV theo đợt */
@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogService,
  ) {}

  /** Các CTV đang được nợ tiền, nhiều nhất lên đầu */
  async outstanding(): Promise<OutstandingDto[]> {
    const deals = await this.prisma.deal.findMany({
      where: UNPAID_WHERE,
      select: { ctvId: true, ctvTotal: true, commissionReceivedAt: true },
    });
    const byCtv = new Map<number, { dealCount: number; amount: number; receivedAmount: number }>();
    for (const d of deals) {
      const row = byCtv.get(d.ctvId) ?? { dealCount: 0, amount: 0, receivedAmount: 0 };
      row.dealCount++;
      row.amount += d.ctvTotal;
      if (d.commissionReceivedAt) row.receivedAmount += d.ctvTotal;
      byCtv.set(d.ctvId, row);
    }
    const ctvs = await this.prisma.ctv.findMany({ where: { id: { in: [...byCtv.keys()] } } });
    return ctvs
      .map((c) => ({
        ctvId: c.id,
        ctvName: c.name,
        bankName: c.bankName,
        bankAccount: c.bankAccount,
        bankAccountName: c.bankAccountName,
        ...byCtv.get(c.id)!,
      }))
      .sort((a, b) => b.amount - a.amount);
  }

  /** Các phòng chưa trả của một CTV, cũ nhất lên đầu */
  async unpaidDeals(ctvId: number): Promise<DealDto[]> {
    const deals = await this.prisma.deal.findMany({
      where: { ...UNPAID_WHERE, ctvId },
      include: DEAL_INCLUDE,
      orderBy: [{ viewDate: 'asc' }, { id: 'asc' }],
    });
    return deals.map(toDealDto);
  }

  /** Lịch sử thanh toán */
  async list(query: { ctvId?: number; month?: string }): Promise<PayoutDto[]> {
    const rows = await this.prisma.payout.findMany({
      where: {
        ...(query.ctvId ? { ctvId: query.ctvId } : {}),
        ...(query.month ? { paidAt: monthRange(query.month) } : {}),
      },
      include: { ctv: { select: { name: true } }, _count: { select: { deals: true } } },
      orderBy: [{ paidAt: 'desc' }, { id: 'desc' }],
      take: 200,
    });
    return rows.map((p) => ({
      id: p.id,
      ctvId: p.ctvId,
      ctvName: p.ctv.name,
      paidAt: dateToDateOnly(p.paidAt),
      amount: p.amount,
      note: p.note,
      dealCount: p._count.deals,
      createdAt: p.createdAt.toISOString(),
    }));
  }

  /** Phòng thuộc một đợt thanh toán */
  async deals(payoutId: number): Promise<DealDto[]> {
    const deals = await this.prisma.deal.findMany({
      where: { payoutId },
      include: DEAL_INCLUDE,
      orderBy: [{ viewDate: 'asc' }, { id: 'asc' }],
    });
    return deals.map(toDealDto);
  }

  /**
   * Tạo đợt thanh toán: các phòng phải cùng CTV, đã chốt, chưa trả.
   * Số tiền = tổng (HH CTV + thưởng) của các phòng, server tự tính.
   */
  async create(input: PayoutCreateInput, userId: number): Promise<PayoutDto> {
    const ids = [...new Set(input.dealIds)];
    const payout = await this.prisma.$transaction(async (tx) => {
      const deals = await tx.deal.findMany({ where: { ...UNPAID_WHERE, id: { in: ids }, ctvId: input.ctvId } });
      if (deals.length !== ids.length) {
        throw new BadRequestException(
          'Có phòng không hợp lệ: khác CTV, chưa chốt, đã thanh toán hoặc đã xoá. Tải lại trang rồi thử lại.',
        );
      }
      const amount = deals.reduce((s, d) => s + d.ctvTotal, 0);
      const created = await tx.payout.create({
        data: {
          ctvId: input.ctvId,
          paidAt: dateOnlyToDate(input.paidAt),
          amount,
          note: input.note ?? null,
          createdById: userId,
        },
      });
      const linked = await tx.deal.updateMany({
        where: { id: { in: ids }, payoutId: null },
        data: { payoutId: created.id },
      });
      if (linked.count !== ids.length) throw new BadRequestException('Phòng vừa được thanh toán ở nơi khác, thử lại');
      return created;
    });
    await this.activity.log({
      userId,
      action: 'CREATE_PAYOUT',
      entity: 'Payout',
      entityId: payout.id,
      detail: { ctvId: input.ctvId, dealIds: ids, amount: payout.amount },
    });
    return (await this.list({ ctvId: input.ctvId })).find((p) => p.id === payout.id)!;
  }

  /** Huỷ đợt thanh toán: các phòng trở lại "chưa trả" */
  async remove(id: number, userId: number): Promise<void> {
    const payout = await this.prisma.payout.findUnique({ where: { id } });
    if (!payout) throw new NotFoundException('Không tìm thấy đợt thanh toán');
    await this.prisma.$transaction([
      this.prisma.deal.updateMany({ where: { payoutId: id }, data: { payoutId: null } }),
      this.prisma.payout.delete({ where: { id } }),
    ]);
    await this.activity.log({
      userId,
      action: 'DELETE_PAYOUT',
      entity: 'Payout',
      entityId: id,
      detail: { ctvId: payout.ctvId, amount: payout.amount, paidAt: payout.paidAt },
    });
  }
}
