import { Injectable, NotFoundException } from '@nestjs/common';
import {
  dateOnlyToDate,
  dateToDateOnly,
  type DealStatus,
  monthRange,
  type PortalDealDto,
  type PortalOverviewDto,
  type ViewPolicyDto,
} from '@ccmn/shared';
import type { Deal, Payout } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ViewPolicyService } from './view-policy.service.js';

/**
 * Dữ liệu CTV được xem. Lọc ở server theo quyền xem:
 * trường không được phép thì không có trong dữ liệu trả về.
 * Riêng form gốc của phòng luôn trả nguyên văn vì chính CTV đã gửi form đó.
 * Không bao giờ trả HH nhận về, % gốc, % trừ, lãi của chủ nhóm, ghi chú nội bộ, phòng của CTV khác.
 */
@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policies: ViewPolicyService,
  ) {}

  /** Tổng quan một tháng của CTV */
  async overview(ctvId: number, month: string): Promise<PortalOverviewDto> {
    const ctv = await this.prisma.ctv.findFirst({ where: { id: ctvId, deletedAt: null } });
    if (!ctv) throw new NotFoundException('Không tìm thấy CTV');
    const policy = await this.policies.effective(ctvId);

    const range = monthRange(month);
    const from = policy.visibleFrom ? dateOnlyToDate(policy.visibleFrom) : null;
    const deals = await this.prisma.deal.findMany({
      where: {
        ctvId,
        deletedAt: null,
        status: { in: policy.visibleStatuses },
        viewDate: { gte: from && from > range.gte ? from : range.gte, lt: range.lt },
      },
      include: { payout: { select: { paidAt: true } } },
      orderBy: [{ viewDate: 'desc' }, { id: 'desc' }],
    });

    // Thưởng ngoài đi cùng quyền xem tiền thưởng. Giới hạn "chỉ xem từ ngày" tính theo tháng thưởng
    const fromMonth = policy.visibleFrom?.slice(0, 7);
    const extraBonuses =
      policy.showBonus && (!fromMonth || month >= fromMonth)
        ? await this.prisma.extraBonus.findMany({
            where: { ctvId, month },
            include: { payout: { select: { paidAt: true } } },
            orderBy: { id: 'desc' },
          })
        : [];

    const visibleAmount = (d: Pick<Deal, 'ctvCommission' | 'ctvTotal'>) =>
      (policy.showCtvCommission ? d.ctvCommission : 0) + (policy.showBonus ? d.ctvTotal - d.ctvCommission : 0);
    const anyMoney = policy.showCtvCommission || policy.showBonus;

    const summary: PortalOverviewDto['summary'] = {
      dealCount: deals.length,
      closedCount: deals.filter((d) => d.status === 'DA_CHOT').length,
      depositLostCount: deals.filter((d) => d.status === 'BO_COC').length,
    };
    if (policy.showCtvCommission) summary.ctvCommission = sumBy(deals, (d) => d.ctvCommission);
    if (policy.showBonus) summary.bonus = sumBy(deals, (d) => d.ctvTotal - d.ctvCommission);
    if (policy.showBonus) summary.extraBonus = sumBy(extraBonuses, (b) => b.amount);
    if (anyMoney) summary.ctvTotal = sumBy(deals, visibleAmount) + sumBy(extraBonuses, (b) => b.amount);
    if (anyMoney && policy.showPaymentStatus) {
      summary.paid =
        sumBy(deals.filter((d) => d.payoutId), visibleAmount) +
        sumBy(extraBonuses.filter((b) => b.payoutId), (b) => b.amount);
      summary.unpaid =
        sumBy(deals.filter((d) => !d.payoutId), visibleAmount) +
        sumBy(extraBonuses.filter((b) => !b.payoutId), (b) => b.amount);
      // Tiền còn được nhận ở mọi tháng, cùng điều kiện xem như trên
      const owed = await this.prisma.deal.findMany({
        where: {
          ctvId,
          deletedAt: null,
          payoutId: null,
          status: { in: policy.visibleStatuses.filter((s) => s === 'DA_CHOT') },
          ...(from && { viewDate: { gte: from } }),
        },
        select: { ctvCommission: true, ctvTotal: true },
      });
      const owedBonuses = policy.showBonus
        ? await this.prisma.extraBonus.findMany({
            where: { ctvId, payoutId: null, ...(fromMonth && { month: { gte: fromMonth } }) },
            select: { amount: true },
          })
        : [];
      summary.unpaidAllTime = sumBy(owed, visibleAmount) + sumBy(owedBonuses, (b) => b.amount);
    }

    const result: PortalOverviewDto = {
      ctvName: ctv.name,
      month,
      policy: {
        showCtvCommission: policy.showCtvCommission,
        showBonus: policy.showBonus,
        showPaymentStatus: policy.showPaymentStatus,
        showPayoutHistory: policy.showPayoutHistory,
        showCtvRate: policy.showCtvRate,
      },
      summary,
      deals: deals.map((d) => toPortalDeal(d, policy)),
    };

    if (policy.showBonus) {
      result.extraBonuses = extraBonuses.map((b) => ({
        id: b.id,
        amount: b.amount,
        note: b.note,
        ...(policy.showPaymentStatus && { paid: !!b.payoutId, paidAt: b.payout ? dateToDateOnly(b.payout.paidAt) : null }),
      }));
    }

    if (policy.showPayoutHistory) {
      const payouts = await this.prisma.payout.findMany({
        where: { ctvId },
        include: { _count: { select: { deals: true, extraBonuses: true } } },
        orderBy: { paidAt: 'desc' },
        take: 20,
      });
      result.payouts = payouts.map((p: Payout & { _count: { deals: number; extraBonuses: number } }) => ({
        id: p.id,
        paidAt: dateToDateOnly(p.paidAt),
        amount: p.amount,
        dealCount: p._count.deals,
        bonusCount: p._count.extraBonuses,
        note: p.note,
      }));
    }
    return result;
  }
}

/** Cộng theo hàm lấy giá trị */
function sumBy<T>(rows: T[], fn: (r: T) => number): number {
  return rows.reduce((s, r) => s + fn(r), 0);
}

/** Chỉ giữ các trường CTV được phép xem */
export function toPortalDeal(d: Deal & { payout: { paidAt: Date } | null }, p: ViewPolicyDto): PortalDealDto {
  const out: PortalDealDto = { id: d.id, status: d.status as DealStatus, form: d.rawMessage };
  if (p.showRoomCode) out.roomCode = d.roomCode;
  if (p.showAddress) {
    out.address = d.address;
    out.area = d.area;
  }
  if (p.showPrice) out.price = d.price;
  if (p.showViewDate) {
    out.viewDate = dateToDateOnly(d.viewDate);
    out.viewTimeText = d.viewTimeText;
  }
  if (p.showCustomerName) out.customerName = d.customerName;
  if (p.showCustomerPhone) out.customerPhone = d.customerPhone;
  if (p.showCtvRate) out.ctvRateBps = d.isOwnerSnapshot ? 0 : Math.max(0, d.rateBps - d.deductionBps);
  if (p.showCtvCommission) out.ctvCommission = d.ctvCommission;
  if (p.showBonus) out.bonus = d.ctvTotal - d.ctvCommission;
  if (p.showCtvCommission || p.showBonus) {
    out.ctvTotal = (p.showCtvCommission ? d.ctvCommission : 0) + (out.bonus ?? 0);
  }
  if (p.showPaymentStatus) {
    out.paid = !!d.payoutId;
    out.paidAt = d.payout ? dateToDateOnly(d.payout.paidAt) : null;
  }
  if (p.showNote) out.note = d.note;
  return out;
}
