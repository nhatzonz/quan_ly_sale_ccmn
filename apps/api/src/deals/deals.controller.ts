import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  type BulkResultDto,
  type DealBulkInput,
  dealBulkSchema,
  dealCreateSchema,
  type DealDto,
  type DealListQuery,
  dealListQuerySchema,
  type DealListResponse,
  dealUpdateSchema,
  type DuplicateDealDto,
  idParamSchema,
} from '@ccmn/shared';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../auth/auth.decorators.js';
import { type DealCreateData, DealsService, type DealUpdateData } from './deals.service.js';

const duplicateQuerySchema = z.object({
  phone: z.string().trim().min(1),
  excludeId: z.coerce.number().int().positive().optional(),
});

@Roles('ADMIN')
@Controller('deals')
export class DealsController {
  constructor(private readonly deals: DealsService) {}

  /** Danh sách phòng theo bộ lọc */
  @Get()
  list(@Query({ schema: dealListQuerySchema }) query: DealListQuery): Promise<DealListResponse> {
    return this.deals.list(query);
  }

  /** Phòng khác có cùng SĐT khách */
  @Get('duplicates')
  duplicates(
    @Query({ schema: duplicateQuerySchema }) q: z.output<typeof duplicateQuerySchema>,
  ): Promise<DuplicateDealDto[]> {
    return this.deals.duplicates(q.phone, q.excludeId);
  }

  /** Chi tiết phòng */
  @Get(':id')
  get(@Param('id', { schema: idParamSchema }) id: number): Promise<DealDto> {
    return this.deals.get(id);
  }

  /** Thêm phòng */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: dealCreateSchema }) body: DealCreateData): Promise<DealDto> {
    return this.deals.create(body, user.id);
  }

  /** Thao tác hàng loạt */
  @Post('bulk')
  @HttpCode(200)
  bulk(@CurrentUser() user: AuthUser, @Body({ schema: dealBulkSchema }) body: DealBulkInput): Promise<BulkResultDto> {
    return this.deals.bulk(body, user.id);
  }

  /** Sửa phòng */
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: dealUpdateSchema }) body: DealUpdateData,
  ): Promise<DealDto> {
    return this.deals.update(id, body, user.id);
  }

  /** Xoá phòng */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', { schema: idParamSchema }) id: number): Promise<void> {
    return this.deals.remove(id, user.id);
  }
}
