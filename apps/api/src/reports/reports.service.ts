import { Injectable } from '@nestjs/common';
import {
  type DashboardDto,
  dateToDateOnly,
  DEAL_STAGE_LABEL,
  DEAL_STATUS_LABEL,
  type DealListQuery,
  type DealStatus,
  formatMonthVN,
  getDealStage,
  type MoneyHistoryDto,
  type MoneyHistoryItem,
  monthRange,
} from '@ccmn/shared';
import ExcelJS from 'exceljs';
import { buildWhere } from '../deals/deals.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { summarizeByCtv } from './report.calc.js';

const MONEY_FORMAT = '#,##0';

/** Báo cáo tổng hợp và xuất Excel */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Dashboard một tháng (theo ngày xem): tổng của tháng và số liệu từng CTV */
  async dashboard(month: string): Promise<DashboardDto> {
    const [deals, ctvs, extraBonuses, companyBonuses] = await Promise.all([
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
      // Lấy cả CTV đã xoá: có phòng trong tháng thì vẫn hiện (như CTV đã nghỉ) để tổng khớp các dòng
      this.prisma.ctv.findMany(),
      this.prisma.extraBonus.findMany({ where: { month }, select: { ctvId: true, amount: true, payoutId: true } }),
      this.prisma.companyBonus.findMany({ where: { month }, select: { amount: true, receivedAt: true } }),
    ]);

    const { rows, totals } = summarizeByCtv(
      deals.map((d) => ({ ...d, received: !!d.commissionReceivedAt, paid: !!d.payoutId })),
      ctvs.map((c) => ({ id: c.id, name: c.name, isOwner: c.isOwner, active: c.active })),
      extraBonuses.map((b) => ({ ctvId: b.ctvId, amount: b.amount, paid: !!b.payoutId })),
      companyBonuses.map((b) => ({ amount: b.amount, received: !!b.receivedAt })),
    );

    return { month, totals, rows };
  }

  /** Lịch sử tiền trong tháng: nhận HH, nhận thưởng từ công ty và trả CTV, theo ngày nhận / ngày trả */
  async moneyHistory(month: string): Promise<MoneyHistoryDto> {
    const range = monthRange(month);
    const [deals, payouts, companyBonuses] = await Promise.all([
      this.prisma.deal.findMany({
        where: { deletedAt: null, status: 'DA_CHOT', commissionReceivedAt: range, grossCommission: { gt: 0 } },
        include: { ctv: { select: { name: true } } },
        orderBy: { id: 'desc' },
      }),
      this.prisma.payout.findMany({
        where: { paidAt: range },
        include: {
          ctv: { select: { name: true } },
          deals: {
            select: { id: true, roomCode: true, address: true, ctvTotal: true },
            orderBy: [{ viewDate: 'asc' }, { id: 'asc' }],
          },
          extraBonuses: { select: { id: true, month: true, note: true, amount: true }, orderBy: { id: 'asc' } },
        },
        orderBy: { id: 'desc' },
      }),
      this.prisma.companyBonus.findMany({ where: { receivedAt: range }, orderBy: { id: 'desc' } }),
    ]);
    const items: MoneyHistoryItem[] = [
      ...payouts.map((p) => ({
        type: 'PAID' as const,
        id: p.id,
        date: dateToDateOnly(p.paidAt),
        amount: p.amount,
        ctvName: p.ctv.name,
        note: p.note,
        deals: p.deals.map((d) => ({ id: d.id, roomCode: d.roomCode, address: d.address, amount: d.ctvTotal })),
        bonuses: p.extraBonuses,
      })),
      ...companyBonuses.map((b) => ({
        type: 'COMPANY_BONUS' as const,
        id: b.id,
        date: dateToDateOnly(b.receivedAt!),
        amount: b.amount,
        ctvName: '',
        note: b.note,
        deals: [],
        bonuses: [{ id: b.id, month: b.month, note: b.note, amount: b.amount }],
      })),
      ...deals.map((d) => ({
        type: 'RECEIVED' as const,
        id: d.id,
        date: dateToDateOnly(d.commissionReceivedAt!),
        amount: d.grossCommission,
        ctvName: d.ctv.name,
        note: null,
        deals: [{ id: d.id, roomCode: d.roomCode, address: d.address, amount: d.grossCommission }],
        bonuses: [],
      })),
    ];
    return {
      month,
      received: sum(deals, 'grossCommission') + sum(companyBonuses, 'amount'),
      paid: sum(payouts, 'amount'),
      items: items.sort((a, b) => b.date.localeCompare(a.date)),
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
      { header: 'Ghi chú nội bộ', key: 'internalNote', width: 30 },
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
        internalNote: d.internalNote,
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
      'CTV', 'Tổng phòng', 'Đã chốt', 'Chờ chốt', 'Không chốt', 'Bỏ cọc', 'Tỷ lệ chốt', 'Công ty trả', 'HH CTV',
      'Thưởng phòng', 'Thưởng ngoài', 'Tổng trả CTV', 'Đã trả', 'Còn nợ CTV', 'Tổng lãi', 'Lãi đã thu', 'Lãi chờ thu',
    ];
    ws.addRow(headers);
    const toRow = (name: string, r: Omit<DashboardDto['rows'][number], 'ctvId' | 'ctvName' | 'isOwner' | 'active'>) => [
      name, r.totalDeals, r.closed, r.pending, r.rejected, r.depositLost, r.closeRate, r.grossCommission,
      r.ctvCommission, r.bonus, r.extraBonus, r.ctvTotal, r.paid, r.owed, r.profit, r.profitReceived, r.profitPending,
    ];
    for (const r of data.rows) ws.addRow(toRow(r.ctvName, r));
    const t = data.totals;
    if (t.companyBonus > 0) {
      // Không thuộc CTV nào: chỉ có tiền công ty trả và lãi
      const row = ws.addRow(['Thưởng công ty']);
      row.getCell(headers.indexOf('Công ty trả') + 1).value = t.companyBonus;
      row.getCell(headers.indexOf('Tổng lãi') + 1).value = t.companyBonus;
      row.getCell(headers.indexOf('Lãi đã thu') + 1).value = t.companyBonusReceived;
      row.getCell(headers.indexOf('Lãi chờ thu') + 1).value = t.companyBonus - t.companyBonusReceived;
    }
    ws.addRow(toRow('TỔNG CỘNG', { ...t, grossCommission: t.grossCommission + t.companyBonus })).font = { bold: true };
    ws.getColumn(1).width = 16;
    for (let c = 2; c <= headers.length; c++) {
      ws.getColumn(c).width = c <= 6 ? 10 : 13;
      ws.getColumn(c).numFmt = c === 7 ? '0.0%' : c >= 8 ? MONEY_FORMAT : '0';
    }
    styleHeader(ws, 2);
    return Buffer.from(await wb.xlsx.writeBuffer());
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
