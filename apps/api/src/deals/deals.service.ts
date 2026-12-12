import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type BulkResultDto,
  calcCommission,
  dateOnlyToDate,
  dateToDateOnly,
  type DealBulkInput,
  dealCreateSchema,
  type DealDto,
  type DealListQuery,
  type DealListResponse,
  type DealStage,
  type DealStatus,
  type DuplicateDealDto,
  emptyStageCounts,
  getDealStage,
  monthRange,
  normalizePhone,
  normalizeSearchText,
  todayDateOnly,
} from '@ccmn/shared';
import type { z } from 'zod';
import { ActivityLogService } from '../common/activity-log.service.js';
import { type Ctv, type Deal, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { buildDealSearchText, cleanPhone, cleanPhoneList, DEAL_INCLUDE, toDealDto } from './deal.mapper.js';

export type DealCreateData = z.output<typeof dealCreateSchema>;
export type DealUpdateData = Partial<DealCreateData>;

/** Các trường quyết định số tiền: không cho sửa khi phòng đã thanh toán cho CTV */
const MONEY_FIELDS = ['ctvId', 'status', 'price', 'rateBps', 'deductionBps', 'bonus'] as const;

type Tx = Prisma.TransactionClient;

/** Quản lý phòng / khách CTV đem về */
@Injectable()
export class DealsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly activity: ActivityLogService,
  ) {}

  /** Danh sách phòng theo bộ lọc, kèm tổng tiền của toàn bộ kết quả lọc */
  async list(query: DealListQuery): Promise<DealListResponse> {
    const where = buildWhere(query);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 200;
    const [items, total, sums, closedCount, forCounts] = await Promise.all([
      this.prisma.deal.findMany({
        where,
        include: DEAL_INCLUDE,
        orderBy: [{ viewDate: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.deal.count({ where }),
      this.prisma.deal.aggregate({
        where,
        _sum: { grossCommission: true, ctvCommission: true, bonus: true, ctvTotal: true, profit: true },
      }),
      this.prisma.deal.count({ where: { ...where, status: 'DA_CHOT' } }),
      // Đếm theo tiến độ: giữ các bộ lọc khác, bỏ bộ lọc tiến độ để hiện số trên từng tab
      this.prisma.deal.findMany({
        where: buildWhere({ ...query, stage: undefined }),
        select: { status: true, commissionReceivedAt: true, payoutId: true, ctvTotal: true },
      }),
    ]);
    const stageCounts = emptyStageCounts();
    for (const d of forCounts) {
      stageCounts[getDealStage({ ...d, paid: d.payoutId !== null })]++;
    }
    return {
      items: items.map(toDealDto),
      total,
      page,
      pageSize,
      totals: {
        count: total,
        closedCount,
        grossCommission: sums._sum.grossCommission ?? 0,
        ctvCommission: sums._sum.ctvCommission ?? 0,
        // Thưởng chỉ tính phòng đã chốt (giống hàm tính)
        bonus: (sums._sum.ctvTotal ?? 0) - (sums._sum.ctvCommission ?? 0),
        ctvTotal: sums._sum.ctvTotal ?? 0,
        profit: sums._sum.profit ?? 0,
      },
      stageCounts,
    };
  }

  /** Chi tiết phòng */
  async get(id: number): Promise<DealDto> {
    return toDealDto(await this.findOrThrow(id));
  }

  /** Tìm phòng khác có cùng SĐT khách, để cảnh báo CTV trùng khách */
  async duplicates(phone: string, excludeId?: number): Promise<DuplicateDealDto[]> {
    const p = normalizePhone(phone);
    if (!p) return [];
    const rows = await this.prisma.deal.findMany({
      where: {
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        OR: [{ customerPhone: p }, { customerPhonesExtra: { contains: p } }],
      },
      include: { ctv: { select: { name: true } } },
      orderBy: { viewDate: 'desc' },
      take: 10,
    });
    return rows.map((d) => ({
      id: d.id,
      ctvName: d.ctv.name,
      viewDate: dateToDateOnly(d.viewDate),
      status: d.status as DealStatus,
      address: d.address,
      roomCode: d.roomCode,
    }));
  }

  /** Thêm phòng: lấy % trừ theo CTV / cài đặt, tính tiền bằng hàm dùng chung */
  async create(data: DealCreateData, userId: number): Promise<DealDto> {
    const ctv = await this.findCtvOrThrow(data.ctvId);
    const deductionBps = data.deductionBps ?? (await this.defaultDeduction(ctv));
    const money = computeMoney({ ...data, deductionBps, bonus: data.bonus ?? 0 }, ctv.isOwner);
    const deal = await this.prisma.deal.create({
      data: {
        ...data,
        customerPhone: cleanPhone(data.customerPhone),
        customerPhonesExtra: cleanPhoneList(data.customerPhonesExtra),
        viewDate: dateOnlyToDate(data.viewDate),
        commissionReceivedAt: data.commissionReceivedAt ? dateOnlyToDate(data.commissionReceivedAt) : null,
        deductionBps,
        bonus: data.bonus ?? 0,
        isOwnerSnapshot: ctv.isOwner,
        ...money,
        searchText: buildDealSearchText({ ...data, ctvName: ctv.name }),
        createdById: userId,
      },
      include: DEAL_INCLUDE,
    });
    await this.activity.log({ userId, action: 'CREATE_DEAL', entity: 'Deal', entityId: deal.id, detail: money });
    return toDealDto(deal);
  }

  /** Sửa phòng: tính lại tiền; chặn đổi số tiền khi đã thanh toán cho CTV */
  async update(id: number, data: DealUpdateData, userId: number): Promise<DealDto> {
    const before = await this.findOrThrow(id);
    if (before.payoutId) {
      const changed = MONEY_FIELDS.filter((f) => data[f] !== undefined && data[f] !== before[f]);
      if (changed.length) throw paidConflict(before.payout!.paidAt);
    }

    const ctvChanged = data.ctvId !== undefined && data.ctvId !== before.ctvId;
    const ctv = await this.findCtvOrThrow(data.ctvId ?? before.ctvId);
    const deductionBps =
      data.deductionBps !== undefined && data.deductionBps !== null
        ? data.deductionBps
        : data.deductionBps === null || ctvChanged
          ? await this.defaultDeduction(ctv)
          : before.deductionBps;
    const isOwner = ctvChanged ? ctv.isOwner : before.isOwnerSnapshot;

    const merged = {
      status: (data.status ?? before.status) as DealStatus,
      price: data.price ?? before.price,
      rateBps: data.rateBps ?? before.rateBps,
      deductionBps,
      bonus: data.bonus ?? before.bonus,
    };
    const money = computeMoney(merged, isOwner);
    const { viewDate, commissionReceivedAt, ...rest } = data;

    const deal = await this.prisma.deal.update({
      where: { id },
      data: {
        ...rest,
        ...(data.customerPhone !== undefined ? { customerPhone: cleanPhone(data.customerPhone) } : {}),
        ...(data.customerPhonesExtra !== undefined
          ? { customerPhonesExtra: cleanPhoneList(data.customerPhonesExtra) }
          : {}),
        ...(viewDate !== undefined ? { viewDate: dateOnlyToDate(viewDate) } : {}),
        ...(commissionReceivedAt !== undefined
          ? { commissionReceivedAt: commissionReceivedAt ? dateOnlyToDate(commissionReceivedAt) : null }
          : {}),
        deductionBps,
        isOwnerSnapshot: isOwner,
        ...money,
        searchText: buildDealSearchText({ ...before, ...data, ctvName: ctv.name }),
      },
      include: DEAL_INCLUDE,
    });
    await this.activity.log({
      userId,
      action: 'UPDATE_DEAL',
      entity: 'Deal',
      entityId: id,
      detail: { changes: data, before: pickMoney(before), after: money },
    });
    return toDealDto(deal);
  }

  /** Xoá mềm phòng (không xoá được phòng đã thanh toán cho CTV) */
  async remove(id: number, userId: number): Promise<void> {
    const deal = await this.findOrThrow(id);
    if (deal.payoutId) throw paidConflict(deal.payout!.paidAt);
    await this.prisma.deal.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.activity.log({ userId, action: 'DELETE_DEAL', entity: 'Deal', entityId: id });
  }

  /** Thao tác hàng loạt: đánh dấu đã thu / bỏ đánh dấu / đổi trạng thái / xoá */
  async bulk(input: DealBulkInput, userId: number): Promise<BulkResultDto> {
    const deals = await this.prisma.deal.findMany({ where: { id: { in: input.ids }, deletedAt: null } });
    const skipped: BulkResultDto['skipped'] = [];
    const found = new Set(deals.map((d) => d.id));
    for (const id of input.ids) if (!found.has(id)) skipped.push({ id, reason: 'Không tìm thấy' });

    const date = dateOnlyToDate(input.date ?? todayDateOnly());
    const updated = await this.prisma.$transaction(async (tx) => {
      let count = 0;
      for (const d of deals) {
        const reason = await applyBulk(tx, d, input, date);
        if (reason) skipped.push({ id: d.id, reason });
        else count++;
      }
      return count;
    });
    await this.activity.log({
      userId,
      action: `BULK_${input.action}`,
      entity: 'Deal',
      detail: { ids: input.ids, status: input.status, updated, skipped: skipped.length },
    });
    return { updated, skipped };
  }

  /** % trừ mặc định: của CTV nếu có, không thì theo cài đặt */
  private async defaultDeduction(ctv: Ctv): Promise<number> {
    return ctv.deductionBps ?? (await this.settings.get()).defaultDeductionBps;
  }

  /** Tìm CTV chưa xoá */
  private async findCtvOrThrow(id: number): Promise<Ctv> {
    const ctv = await this.prisma.ctv.findFirst({ where: { id, deletedAt: null } });
    if (!ctv) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'CTV không tồn tại hoặc đã bị xoá',
        fieldErrors: { ctvId: 'CTV không tồn tại hoặc đã bị xoá' },
      });
    }
    return ctv;
  }

  /** Tìm phòng chưa xoá */
  private async findOrThrow(id: number) {
    const deal = await this.prisma.deal.findFirst({ where: { id, deletedAt: null }, include: DEAL_INCLUDE });
    if (!deal) throw new NotFoundException('Không tìm thấy phòng');
    return deal;
  }
}

/** Điều kiện lọc phòng */
export function buildWhere(q: DealListQuery): Prisma.DealWhereInput {
  const where: Prisma.DealWhereInput = { deletedAt: null };
  if (q.month) where.viewDate = monthRange(q.month);
  if (q.ctvId) where.ctvId = q.ctvId;
  if (q.status?.length) where.status = { in: q.status };
  if (q.received === 'yes') where.commissionReceivedAt = { not: null };
  if (q.received === 'no') where.commissionReceivedAt = null;
  if (q.paid === 'yes') where.payoutId = { not: null };
  if (q.paid === 'no') where.payoutId = null;
  if (q.stage?.length) where.OR = q.stage.map(stageWhere);
  if (q.search) {
    const words = normalizeSearchText(q.search).split(' ').filter(Boolean);
    where.AND = words.map((w) => ({ searchText: { contains: w } }));
  }
  return where;
}

/** Điều kiện lọc ứng với một tiến độ (cùng quy tắc với getDealStage) */
export function stageWhere(stage: DealStage): Prisma.DealWhereInput {
  const closed = { status: 'DA_CHOT' };
  switch (stage) {
    case 'CHO_CHOT':
    case 'KHONG_CHOT':
    case 'BO_COC':
      return { status: stage };
    case 'CHO_NHAN_HH':
      return { ...closed, commissionReceivedAt: null, payoutId: null };
    case 'UNG_TRUOC':
      return { ...closed, commissionReceivedAt: null, payoutId: { not: null } };
    case 'CHUA_TRA_CTV':
      return { ...closed, commissionReceivedAt: { not: null }, payoutId: null, ctvTotal: { gt: 0 } };
    case 'HOAN_TAT':
      return {
        ...closed,
        commissionReceivedAt: { not: null },
        OR: [{ payoutId: { not: null } }, { ctvTotal: { lte: 0 } }],
      };
  }
}

/** Tính các cột tiền lưu sẵn */
function computeMoney(
  d: { status: DealStatus | string; price: number; rateBps: number; deductionBps: number; bonus: number },
  isOwner: boolean,
) {
  const r = calcCommission({
    status: d.status as DealStatus,
    price: d.price,
    rateBps: d.rateBps,
    deductionBps: d.deductionBps,
    bonus: d.bonus,
    isOwner,
  });
  return {
    grossCommission: r.grossCommission,
    ctvCommission: r.ctvCommission,
    ctvTotal: r.ctvTotal,
    profit: r.profit,
  };
}

/** Lấy các cột tiền để ghi nhật ký */
function pickMoney(d: Deal) {
  return {
    status: d.status,
    price: d.price,
    rateBps: d.rateBps,
    deductionBps: d.deductionBps,
    bonus: d.bonus,
    ctvTotal: d.ctvTotal,
    profit: d.profit,
  };
}

/** Lỗi khi sửa phòng đã thanh toán */
function paidConflict(paidAt: Date): ConflictException {
  const d = dateToDateOnly(paidAt).split('-').reverse().join('/');
  return new ConflictException(
    `Phòng này đã thanh toán cho CTV ngày ${d}. Muốn sửa tiền, trạng thái hoặc CTV thì huỷ đợt thanh toán đó trước.`,
  );
}

/** Áp dụng thao tác hàng loạt cho một phòng. Trả về lý do nếu bỏ qua */
async function applyBulk(tx: Tx, d: Deal, input: DealBulkInput, date: Date): Promise<string | null> {
  switch (input.action) {
    case 'MARK_RECEIVED':
      if (d.status !== 'DA_CHOT') return 'Phòng chưa chốt';
      if (d.commissionReceivedAt) return 'Đã thu từ trước';
      await tx.deal.update({ where: { id: d.id }, data: { commissionReceivedAt: date } });
      return null;
    case 'UNMARK_RECEIVED':
      if (!d.commissionReceivedAt) return 'Chưa thu';
      await tx.deal.update({ where: { id: d.id }, data: { commissionReceivedAt: null } });
      return null;
    case 'SET_STATUS': {
      if (d.status === input.status) return 'Đã ở trạng thái này';
      if (d.payoutId) return 'Đã thanh toán cho CTV';
      const money = computeMoney({ ...d, status: input.status! }, d.isOwnerSnapshot);
      await tx.deal.update({ where: { id: d.id }, data: { status: input.status!, ...money } });
      return null;
    }
    case 'DELETE':
      if (d.payoutId) return 'Đã thanh toán cho CTV';
      await tx.deal.update({ where: { id: d.id }, data: { deletedAt: new Date() } });
      return null;
  }
}
