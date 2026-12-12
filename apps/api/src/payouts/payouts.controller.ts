import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  type DealDto,
  idParamSchema,
  type OutstandingDto,
  type PayoutCreateInput,
  payoutCreateSchema,
  type PayoutDto,
  payoutListQuerySchema,
} from '@ccmn/shared';
import type { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../auth/auth.decorators.js';
import { PayoutsService } from './payouts.service.js';

@Roles('ADMIN')
@Controller('payouts')
export class PayoutsController {
  constructor(private readonly payouts: PayoutsService) {}

  /** CTV đang được nợ tiền */
  @Get('outstanding')
  outstanding(): Promise<OutstandingDto[]> {
    return this.payouts.outstanding();
  }

  /** Phòng chưa trả của một CTV */
  @Get('unpaid/:ctvId')
  unpaid(@Param('ctvId', { schema: idParamSchema }) ctvId: number): Promise<DealDto[]> {
    return this.payouts.unpaidDeals(ctvId);
  }

  /** Lịch sử thanh toán */
  @Get()
  list(@Query({ schema: payoutListQuerySchema }) q: z.output<typeof payoutListQuerySchema>): Promise<PayoutDto[]> {
    return this.payouts.list(q);
  }

  /** Phòng thuộc một đợt thanh toán */
  @Get(':id/deals')
  deals(@Param('id', { schema: idParamSchema }) id: number): Promise<DealDto[]> {
    return this.payouts.deals(id);
  }

  /** Tạo đợt thanh toán */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: payoutCreateSchema }) body: PayoutCreateInput): Promise<PayoutDto> {
    return this.payouts.create(body, user.id);
  }

  /** Huỷ đợt thanh toán */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', { schema: idParamSchema }) id: number): Promise<void> {
    return this.payouts.remove(id, user.id);
  }
}
