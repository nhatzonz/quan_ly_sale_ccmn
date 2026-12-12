import { Injectable } from '@nestjs/common';
import {
  type DashboardDto,
  dateOnlyToDate,
  dateToDateOnly,
  DEAL_STAGE_LABEL,
  DEAL_STATUS_LABEL,
  type DealListQuery,
  type DealStatus,
  formatMonthVN,
  getDealStage,
  monthRange,
  todayDateOnly,
} from '@ccmn/shared';
import ExcelJS from 'exceljs';
import { buildWhere } from '../deals/deals.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { summarizeByCtv } from './report.calc.js';

/** Số ngày sau ngày xem mà chưa thu HH thì nhắc */
const RECEIVABLE_OVERDUE_DAYS = 7;

const MONEY_FORMAT = '#,##0';

/** Báo cáo tổng hợp và xuất Excel */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Dashboard một tháng (theo ngày xem) và danh sách việc cần làm */
  async dashboard(month: string): Promise<DashboardDto> {
    const [deals, ctvs, overdue, overdueCount, missingRateCount, owed] = await Promise.all([
      this.prisma.deal.findMany({
        where: { deletedAt: null, viewDate: monthRange(month) },
        select: {
          ctvId: true,
          status: true,
          grossCommission: true,
          ctvCommission: true,
          ctvTotal: true,
          profit: true,
          commissionReceivedAt: true,
          payoutId: true,
        },
      }),
      this.prisma.ctv.findMany({ where: { deletedAt: null } }),
      this.prisma.deal.findMany({
        where: this.overdueWhere(),
        include: { ctv: { select: { name: true } } },
        orderBy: { viewDate: 'asc' },
        take: 10,
      }),
      this.prisma.deal.count({ where: this.overdueWhere() }),
      this.prisma.deal.count({ where: { deletedAt: null, status: 'DA_CHOT', rateBps: 0 } }),
      this.prisma.deal.groupBy({
        by: ['ctvId'],
        where: { deletedAt: null, status: 'DA_CHOT', payoutId: null, ctvTotal: { gt: 0 } },
        _sum: { ctvTotal: true },
      }),
    ]);

    const { rows, totals } = summarizeByCtv(
      deals.map((d) => ({ ...d, received: !!d.commissionReceivedAt, paid: !!d.payoutId })),
      ctvs.map((c) => ({ id: c.id, name: c.name, isOwner: c.isOwner, active: c.active })),
    );

    return {
      month,
      totals,
      rows,
      todo: {
        overdueReceivable: overdue.map((d) => ({
          id: d.id,
          ctvName: d.ctv.name,
          viewDate: dateToDateOnly(d.viewDate),
          address: d.address,
          grossCommission: d.grossCommission,
        })),
        overdueReceivableCount: overdueCount,
        missingRateCount,
        owedAllTime: owed.reduce((s, r) => s + (r._sum.ctvTotal ?? 0), 0),
        owedCtvCount: owed.length,
      },
    };
  }

  /** Xuất danh sách phòng ra Excel theo đúng bộ lọc đang xem */
  async exportDeals(query: DealListQuery): Promise<Buffer> {
    const deals = await this.prisma.deal.findMany({
      where: buildWhere(query),
      include: { ctv: { select: { name: true } }, payout: { select: { paidAt: true } } },
      orderBy: [{ viewDate: 'asc' }, { id: 'asc' }],
    });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Danh sách phòng', { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = [
      { header: 'Ngày xem', key: 'viewDate', width: 12 },
      { header: 'CTV', key: 'ctv', width: 14 },
      { header: 'Mã phòng', key: 'roomCode', width: 10 },
      { header: 'Địa chỉ', key: 'address', width: 45 },
      { header: 'Khu vực', key: 'area', width: 14 },
      { header: 'Giá', key: 'price', width: 13, style: { numFmt: MONEY_FORMAT } },
      { header: 'SĐT khách', key: 'phone', width: 13 },
      { header: 'Tên khách', key: 'customer', width: 14 },
      { header: 'Trạng thái', key: 'status', width: 12 },
      { header: 'Tiến độ', key: 'stage', width: 15 },
      { header: '% HH', key: 'rate', width: 8, style: { numFmt: '0.##%' } },
      { header: '% trừ', key: 'deduction', width: 8, style: { numFmt: '0.##%' } },
      { header: 'HH nhận về', key: 'gross', width: 13, style: { numFmt: MONEY_FORMAT } },
      { header: 'HH CTV', key: 'ctvCommission', width: 13, style: { numFmt: MONEY_FORMAT } },
      { header: 'Thưởng', key: 'bonus', width: 11, style: { numFmt: MONEY_FORMAT } },
      { header: 'Tổng trả CTV', key: 'ctvTotal', width: 13, style: { numFmt: MONEY_FORMAT } },
      { header: 'Lãi', key: 'profit', width: 13, style: { numFmt: MONEY_FORMAT } },
      { header: 'Ngày nhận HH', key: 'received', width: 12 },
      { header: 'Ngày trả CTV', key: 'paid', width: 12 },
      { header: 'Ghi chú', key: 'note', width: 30 },
    ];
    for (const d of deals) {
      ws.addRow({
        viewDate: formatDate(d.viewDate),
        ctv: d.ctv.name,
        roomCode: d.roomCode,
        address: d.address,
        area: d.area,
        price: d.price,
        phone: d.customerPhone,
        customer: d.customerName,
        status: DEAL_STATUS_LABEL[d.status as DealStatus] ?? d.status,
        stage: DEAL_STAGE_LABEL[getDealStage({ ...d, paid: d.payoutId !== null })],
        rate: d.rateBps / 10_000,
        deduction: d.deductionBps / 10_000,
        gross: d.grossCommission,
        ctvCommission: d.ctvCommission,
        bonus: d.ctvTotal - d.ctvCommission,
        ctvTotal: d.ctvTotal,
        profit: d.profit,
        received: d.commissionReceivedAt ? formatDate(d.commissionReceivedAt) : '',
        paid: d.payout ? formatDate(d.payout.paidAt) : '',
        note: d.note,
      });
    }
    const total = ws.addRow({
      address: `Tổng cộng ${deals.length} phòng`,
      gross: sum(deals, 'grossCommission'),
      ctvCommission: sum(deals, 'ctvCommission'),
      bonus: sum(deals, 'ctvTotal') - sum(deals, 'ctvCommission'),
      ctvTotal: sum(deals, 'ctvTotal'),
      profit: sum(deals, 'profit'),
    });
    total.font = { bold: true };
    styleHeader(ws);
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  /** Xuất bảng tổng hợp theo CTV của một tháng */
  async exportSummary(month: string): Promise<Buffer> {
    const data = await this.dashboard(month);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Tổng hợp', { views: [{ state: 'frozen', ySplit: 2 }] });
    ws.addRow([`TỔNG HỢP THEO CTV - ${formatMonthVN(month).toUpperCase()} (theo ngày xem phòng)`]).font = {
      bold: true,
      size: 13,
    };
    const headers = [
      'CTV', 'Tổng phòng', 'Đã chốt', 'Chờ chốt', 'Không chốt', 'Bỏ cọc', 'Tỷ lệ chốt', 'HH nhận về', 'HH CTV',
      'Thưởng', 'Tổng trả CTV', 'Đã trả', 'Còn nợ CTV', 'Tổng lãi', 'Lãi đã thu', 'Lãi chờ thu',
    ];
    ws.addRow(headers);
    const toRow = (name: string, r: DashboardDto['totals']) => [
      name, r.totalDeals, r.closed, r.pending, r.rejected, r.depositLost, r.closeRate, r.grossCommission,
      r.ctvCommission, r.bonus, r.ctvTotal, r.paid, r.owed, r.profit, r.profitReceived, r.profitPending,
    ];
    for (const r of data.rows) ws.addRow(toRow(r.ctvName, { ...r, holdingForCtv: 0 }));
    ws.addRow(toRow('TỔNG CỘNG', data.totals)).font = { bold: true };
    ws.getColumn(1).width = 16;
    for (let c = 2; c <= headers.length; c++) {
      ws.getColumn(c).width = c <= 6 ? 10 : 13;
      ws.getColumn(c).numFmt = c === 7 ? '0.0%' : c >= 8 ? MONEY_FORMAT : '0';
    }
    styleHeader(ws, 2);
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  /** Phòng đã chốt, chưa thu HH, ngày xem quá 7 ngày */
  private overdueWhere() {
    const limit = dateOnlyToDate(todayDateOnly());
    limit.setUTCDate(limit.getUTCDate() - RECEIVABLE_OVERDUE_DAYS);
    return {
      deletedAt: null,
      status: 'DA_CHOT',
      commissionReceivedAt: null,
      grossCommission: { gt: 0 },
      viewDate: { lt: limit },
    };
  }
}

/** Định dạng dd/MM/yyyy */
function formatDate(d: Date): string {
  return dateToDateOnly(d).split('-').reverse().join('/');
}

/** Cộng một cột số */
function sum<T>(rows: T[], key: keyof T): number {
  return rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);
}

/** Tô đậm dòng tiêu đề */
function styleHeader(ws: ExcelJS.Worksheet, rowNumber = 1): void {
  const row = ws.getRow(rowNumber);
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  row.height = 30;
  row.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF258255' } };
  });
}
