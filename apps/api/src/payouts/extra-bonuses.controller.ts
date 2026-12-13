import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  type ExtraBonusCreateInput,
  extraBonusCreateSchema,
  type ExtraBonusDto,
  type ExtraBonusListQuery,
  extraBonusListQuerySchema,
  type ExtraBonusUpdateInput,
  extraBonusUpdateSchema,
  idParamSchema,
} from '@ccmn/shared';
import { type AuthUser, CurrentUser, Roles } from '../auth/auth.decorators.js';
import { ExtraBonusesService } from './extra-bonuses.service.js';

/** Thưởng ngoài cho CTV, chỉ admin */
@Roles('ADMIN')
@Controller('extra-bonuses')
export class ExtraBonusesController {
  constructor(private readonly bonuses: ExtraBonusesService) {}

  /** Danh sách theo tháng, CTV, đợt trả, đã chuyển hay chưa */
  @Get()
  list(@Query({ schema: extraBonusListQuerySchema }) q: ExtraBonusListQuery): Promise<ExtraBonusDto[]> {
    return this.bonuses.list(q);
  }

  /** Thêm khoản thưởng */
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: extraBonusCreateSchema }) body: ExtraBonusCreateInput,
  ): Promise<ExtraBonusDto> {
    return this.bonuses.create(body, user.id);
  }

  /** Sửa khoản thưởng */
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: extraBonusUpdateSchema }) body: ExtraBonusUpdateInput,
  ): Promise<ExtraBonusDto> {
    return this.bonuses.update(id, body, user.id);
  }

  /** Xoá khoản thưởng chưa chuyển */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', { schema: idParamSchema }) id: number): Promise<void> {
    return this.bonuses.remove(id, user.id);
  }
}
