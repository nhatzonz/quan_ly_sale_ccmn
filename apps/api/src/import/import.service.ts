import { BadRequestException, Injectable } from '@nestjs/common';
import {
  calcCommission,
  dateOnlyToDate,
  type DealStatus,
  type ImportResultDto,
  type ImportRowDto,
  importOptionsSchema,
  normalizeSearchText,
  parseMoneyVN,
  parseRoomMessage,
  todayDateOnly,
} from '@ccmn/shared';
import type { z } from 'zod';
import { ActivityLogService } from '../common/activity-log.service.js';
import { buildDealSearchText, cleanPhone } from '../deals/deal.mapper.js';
import type { Ctv } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { type RawImportRow, readImportWorkbook } from './excel-reader.js';

export type ImportOptions = z.output<typeof importOptionsSchema>;

/** Dòng đã phân tích, sẵn sàng ghi DB */
interface PlannedRow extends ImportRowDto {
  raw: RawImportRow;
  customerPhone: string | null;
  customerPhonesExtra: string | null;
  customerName: string | null;
  roomCode: string | null;
  area: string | null;
  priceText: string | null;
  viewTimeText: string | null;
  deductionBps: number;
  ctvKey: string;
  isOwner: boolean;
  ctvTotal: number;
  profit: number;
}

/** Đổi chữ trạng thái trong Excel sang mã */
function mapStatus(text: string): DealStatus | null {
  const t = normalizeSearchText(text);
  if (!t || t.includes('chua chot')) return 'CHO_CHOT';
  if (t.includes('khong chot')) return 'KHONG_CHOT';
  if (t.includes('bo coc') || t.includes('huy')) return 'BO_COC';
  if (t.includes('da chot') || t === 'chot') return 'DA_CHOT';
  return null;
}

/** Tỷ lệ Excel (0.4 hoặc 40) -> phần vạn */
function toBps(value: number | null): number | null {
  if (value === null) return null;
  return Math.round((value <= 1 ? value * 100 : value) * 100);
}

/** Nhập dữ liệu từ file Excel "Hoa hồng phòng nhóm" cũ */
@Injectable()
export class ImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly activity: ActivityLogService,
  ) {}

  /** Xem trước (dryRun) hoặc nhập thật */
  async importExcel(buffer: Buffer, options: ImportOptions, userId: number): Promise<ImportResultDto> {
    let raws: RawImportRow[];
    try {
      raws = await readImportWorkbook(buffer);
    } catch (error) {
      throw new BadRequestException(`Không đọc được file: ${(error as Error).message}`);
    }

    const ctvs = await this.prisma.ctv.findMany({ where: { deletedAt: null } });
    const ctvByKey = new Map(ctvs.map((c) => [normalizeSearchText(c.name), c]));
    const ownerKey = options.ownerName ? normalizeSearchText(options.ownerName) : null;
    const defaultDeduction = (await this.settings.get()).defaultDeductionBps;

    const planned = raws.map((raw) => this.planRow(raw, options, ctvByKey, ownerKey, defaultDeduction));
    await this.markDuplicates(planned, ctvByKey);

    const names = [...new Map(planned.filter((p) => p.ctvName).map((p) => [p.ctvKey, p.ctvName])).values()];
    const newCtvNames = names.filter((n) => !ctvByKey.has(normalizeSearchText(n)));
    const ok = planned.filter((p) => p.status === 'ok');

    const result: ImportResultDto = {
      dryRun: options.dryRun,
      rows: planned.map(toRowDto),
      ctvNames: names,
      newCtvNames,
      okCount: ok.length,
      errorCount: planned.filter((p) => p.status === 'error').length,
      duplicateCount: planned.filter((p) => p.status === 'duplicate').length,
      imported: 0,
      payoutsCreated: 0,
    };
    if (options.dryRun || ok.length === 0) return result;

    const { imported, payoutsCreated } = await this.commit(ok, ctvByKey, ownerKey, userId);
    await this.activity.log({
      userId,
      action: 'IMPORT_EXCEL',
      detail: { imported, payoutsCreated, errors: result.errorCount, duplicates: result.duplicateCount },
    });
    return { ...result, imported, payoutsCreated };
  }

  /** Phân tích một dòng Excel */
  private planRow(
    raw: RawImportRow,
    options: ImportOptions,
    ctvByKey: Map<string, Ctv>,
    ownerKey: string | null,
    defaultDeduction: number,
  ): PlannedRow {
    const parsed = parseRoomMessage(raw.info, { referenceDate: dateOnlyToDate(options.fallbackDate) });
    const ctvKey = normalizeSearchText(raw.ctvName);
    const existing = ctvByKey.get(ctvKey);
    const isOwner = ownerKey ? ctvKey === ownerKey : (existing?.isOwner ?? false);
    const status = mapStatus(raw.status);
    const rateBps = toBps(raw.rate);
    const deductionBps = toBps(raw.deduction) ?? existing?.deductionBps ?? defaultDeduction;
    const bonus = parseMoneyVN(raw.bonus) ?? 0;
    const viewDate = parsed.viewDate ?? options.fallbackDate;
    const firstLine = raw.info.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? '';

    const errors: string[] = [];
    const warnings: string[] = [];
    if (!raw.ctvName) errors.push('Thiếu CTV');
    if (!status) errors.push(`Không hiểu trạng thái "${raw.status}"`);
    if (parsed.price === null) errors.push('Không đọc được giá phòng');
    if (status === 'DA_CHOT' && !rateBps) errors.push('Đã chốt nhưng thiếu % hoa hồng');
    if (!parsed.address) warnings.push('Không đọc được địa chỉ, lấy dòng đầu tin nhắn');
    if (!parsed.viewDate) warnings.push('Không có ngày xem, dùng ngày mặc định');

    const money =
      status && parsed.price !== null
        ? calcCommission({
            status,
            price: parsed.price,
            rateBps: rateBps ?? 0,
            deductionBps,
            bonus,
            isOwner,
          })
        : null;

    return {
      raw,
      row: raw.row,
      status: errors.length ? 'error' : 'ok',
      message: [...errors, ...warnings].join('; ') || null,
      ctvName: raw.ctvName,
      ctvKey,
      isOwner,
      dealStatus: status,
      address: parsed.address ?? (firstLine.slice(0, 200) || null),
      price: parsed.price,
      rateBps,
      viewDate,
      viewDateGuessed: !parsed.viewDate,
      received: normalizeSearchText(raw.received) === 'da nhan',
      transferred: normalizeSearchText(raw.transferred) === 'da chuyen',
      bonus,
      grossCommission: money?.grossCommission ?? 0,
      ctvCommission: money?.ctvCommission ?? 0,
      ctvTotal: money?.ctvTotal ?? 0,
      profit: money?.profit ?? 0,
      deductionBps,
      customerPhone: parsed.customerPhones[0] ?? null,
      customerPhonesExtra: parsed.customerPhones.slice(1).join(',') || null,
      customerName: parsed.customerName,
      roomCode: parsed.roomCode,
      area: parsed.area,
      priceText: parsed.priceText,
      viewTimeText: parsed.viewTimeText,
    };
  }

  /** Đánh dấu dòng đã có trong DB (cùng CTV, SĐT khách, ngày xem) để nhập lại không bị trùng */
  private async markDuplicates(rows: PlannedRow[], ctvByKey: Map<string, Ctv>): Promise<void> {
    const phones = rows.map((r) => r.customerPhone).filter((p): p is string => !!p);
    if (!phones.length) return;
    const existing = await this.prisma.deal.findMany({
      where: { deletedAt: null, customerPhone: { in: phones } },
      select: { ctvId: true, customerPhone: true, viewDate: true },
    });
    const keys = new Set(existing.map((d) => `${d.ctvId}|${d.customerPhone}|${d.viewDate.toISOString().slice(0, 10)}`));
    for (const r of rows) {
      const ctv = ctvByKey.get(r.ctvKey);
      if (r.status === 'ok' && ctv && keys.has(`${ctv.id}|${r.customerPhone}|${r.viewDate}`)) {
        r.status = 'duplicate';
        r.message = 'Đã có trong hệ thống (cùng CTV, SĐT khách, ngày xem)';
      }
    }
  }

  /** Ghi DB trong một giao dịch: tạo CTV thiếu, tạo phòng, tạo đợt thanh toán cho phòng "Đã chuyển" */
  private async commit(
    rows: PlannedRow[],
    ctvByKey: Map<string, Ctv>,
    ownerKey: string | null,
    userId: number,
  ): Promise<{ imported: number; payoutsCreated: number }> {
    return this.prisma.$transaction(
      async (tx) => {
        // Chủ nhóm: chỉ một người
        if (ownerKey) await tx.ctv.updateMany({ where: { isOwner: true }, data: { isOwner: false } });
        const ids = new Map<string, number>();
        for (const r of rows) {
          if (ids.has(r.ctvKey)) continue;
          const found = ctvByKey.get(r.ctvKey);
          const isOwner = ownerKey ? r.ctvKey === ownerKey : (found?.isOwner ?? false);
          const ctv = found
            ? await tx.ctv.update({ where: { id: found.id }, data: { isOwner } })
            : await tx.ctv.create({
                data: { name: r.ctvName, isOwner, searchText: normalizeSearchText(r.ctvName) },
              });
          ids.set(r.ctvKey, ctv.id);
        }

        const transferred = new Map<number, number[]>();
        for (const r of rows) {
          const ctvId = ids.get(r.ctvKey)!;
          const viewDate = dateOnlyToDate(r.viewDate!);
          const deal = await tx.deal.create({
            data: {
              ctvId,
              status: r.dealStatus!,
              roomCode: r.roomCode,
              address: r.address ?? '(không rõ địa chỉ)',
              area: r.area,
              price: r.price!,
              priceText: r.priceText,
              customerPhone: cleanPhone(r.customerPhone),
              customerPhonesExtra: r.customerPhonesExtra,
              customerName: r.customerName,
              viewDate,
              viewTimeText: r.viewTimeText,
              rawMessage: r.raw.info,
              rateBps: r.rateBps ?? 0,
              deductionBps: r.deductionBps,
              isOwnerSnapshot: r.isOwner,
              bonus: r.bonus,
              grossCommission: r.grossCommission,
              ctvCommission: r.ctvCommission,
              ctvTotal: r.ctvTotal,
              profit: r.profit,
              commissionReceivedAt: r.received && r.dealStatus === 'DA_CHOT' ? viewDate : null,
              note: r.raw.note || null,
              searchText: buildDealSearchText({ ...r, note: r.raw.note, ctvName: r.ctvName }),
              createdById: userId,
            },
          });
          if (r.transferred && r.dealStatus === 'DA_CHOT' && r.ctvTotal > 0) {
            transferred.set(ctvId, [...(transferred.get(ctvId) ?? []), deal.id]);
          }
        }

        // Phòng đã chuyển tiền cho CTV trong Excel: gom thành một đợt thanh toán mỗi CTV
        const paidAt = dateOnlyToDate(todayDateOnly());
        for (const [ctvId, dealIds] of transferred) {
          const amount = rows
            .filter((r) => ids.get(r.ctvKey) === ctvId && r.transferred && r.dealStatus === 'DA_CHOT')
            .reduce((s, r) => s + r.ctvTotal, 0);
          const payout = await tx.payout.create({
            data: { ctvId, paidAt, amount, note: 'Nhập từ Excel: đã chuyển trước khi dùng web', createdById: userId },
          });
          await tx.deal.updateMany({ where: { id: { in: dealIds } }, data: { payoutId: payout.id } });
        }
        return { imported: rows.length, payoutsCreated: transferred.size };
      },
      { timeout: 60_000 },
    );
  }
}

/** Bỏ các trường nội bộ trước khi trả về */
function toRowDto(p: PlannedRow): ImportRowDto {
  return {
    row: p.row,
    status: p.status,
    message: p.message,
    ctvName: p.ctvName,
    dealStatus: p.dealStatus,
    address: p.address,
    price: p.price,
    rateBps: p.rateBps,
    viewDate: p.viewDate,
    viewDateGuessed: p.viewDateGuessed,
    received: p.received,
    transferred: p.transferred,
    bonus: p.bonus,
    grossCommission: p.grossCommission,
    ctvCommission: p.ctvCommission,
  };
}
