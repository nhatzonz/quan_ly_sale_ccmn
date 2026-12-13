import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import {
  type CompanyBonusDto,
  type CompanyBonusInput,
  companyBonusListQuerySchema,
  companyBonusSchema,
  idParamSchema,
} from '@ccmn/shared';
import type { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../auth/auth.decorators.js';
import { CompanyBonusesService } from './company-bonuses.service.js';

/** Thưởng công ty trả cho chủ nhóm, chỉ admin */
@Roles('ADMIN')
@Controller('company-bonuses')
export class CompanyBonusesController {
  constructor(private readonly bonuses: CompanyBonusesService) {}

  /** Các khoản của một tháng */
  @Get()
  list(
    @Query({ schema: companyBonusListQuerySchema }) q: z.output<typeof companyBonusListQuerySchema>,
  ): Promise<CompanyBonusDto[]> {
    return this.bonuses.list(q.month);
  }

  /** Thêm khoản thưởng */
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: companyBonusSchema }) body: CompanyBonusInput,
  ): Promise<CompanyBonusDto> {
    return this.bonuses.create(body, user.id);
  }

  /** Sửa khoản thưởng */
  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: companyBonusSchema }) body: CompanyBonusInput,
  ): Promise<CompanyBonusDto> {
    return this.bonuses.update(id, body, user.id);
  }

  /** Xoá khoản thưởng */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', { schema: idParamSchema }) id: number): Promise<void> {
    return this.bonuses.remove(id, user.id);
  }
}
