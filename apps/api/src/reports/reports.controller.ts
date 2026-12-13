import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  currentMonth,
  type DashboardDto,
  type DealListQuery,
  dealListQuerySchema,
  type MoneyHistoryDto,
  monthQuerySchema,
} from '@ccmn/shared';
import type { z } from 'zod';
import { Roles } from '../auth/auth.decorators.js';
import { ReportsService } from './reports.service.js';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Roles('ADMIN')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** Dashboard theo tháng */
  @Get('dashboard')
  dashboard(@Query({ schema: monthQuerySchema }) q: z.output<typeof monthQuerySchema>): Promise<DashboardDto> {
    return this.reports.dashboard(q.month ?? currentMonth());
  }

  /** Lịch sử nhận / trả tiền theo tháng */
  @Get('money-history')
  moneyHistory(@Query({ schema: monthQuerySchema }) q: z.output<typeof monthQuerySchema>): Promise<MoneyHistoryDto> {
    return this.reports.moneyHistory(q.month ?? currentMonth());
  }

  /** Tải file Excel danh sách phòng */
  @Get('export/deals')
  async exportDeals(@Query({ schema: dealListQuerySchema }) q: DealListQuery, @Res() res: Response): Promise<void> {
    const buffer = await this.reports.exportDeals(q);
    sendFile(res, buffer, `danh-sach-phong-${q.month ?? 'tat-ca'}.xlsx`);
  }

  /** Tải file Excel tổng hợp theo CTV */
  @Get('export/summary')
  async exportSummary(
    @Query({ schema: monthQuerySchema }) q: z.output<typeof monthQuerySchema>,
    @Res() res: Response,
  ): Promise<void> {
    const month = q.month ?? currentMonth();
    sendFile(res, await this.reports.exportSummary(month), `tong-hop-ctv-${month}.xlsx`);
  }
}

/** Gửi file tải về */
function sendFile(res: Response, buffer: Buffer, filename: string): void {
  res.setHeader('Content-Type', XLSX_TYPE);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}
