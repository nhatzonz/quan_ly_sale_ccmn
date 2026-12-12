import { Body, Controller, Delete, ForbiddenException, Get, Param, Put, Query } from '@nestjs/common';
import {
  currentMonth,
  type CtvViewPolicyDto,
  idParamSchema,
  monthQuerySchema,
  type PortalOverviewDto,
  type ViewPolicyDto,
  type ViewPolicyInput,
  viewPolicySchema,
} from '@ccmn/shared';
import type { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../auth/auth.decorators.js';
import { PortalService } from './portal.service.js';
import { ViewPolicyService } from './view-policy.service.js';

type MonthQuery = z.output<typeof monthQuerySchema>;

/** API cho CTV: chỉ xem dữ liệu của chính mình */
@Roles('CTV')
@Controller('me')
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  /** Tổng quan tháng của CTV đang đăng nhập */
  @Get('overview')
  overview(@CurrentUser() user: AuthUser, @Query({ schema: monthQuerySchema }) q: MonthQuery): Promise<PortalOverviewDto> {
    if (!user.ctvId) throw new ForbiddenException('Tài khoản chưa gắn với CTV');
    return this.portal.overview(user.ctvId, q.month ?? currentMonth());
  }
}

/** API admin: cài đặt quyền xem và xem trước như CTV */
@Roles('ADMIN')
@Controller()
export class ViewPolicyController {
  constructor(
    private readonly policies: ViewPolicyService,
    private readonly portal: PortalService,
  ) {}

  /** Quyền xem mặc định */
  @Get('view-policy/default')
  getDefault(): Promise<ViewPolicyDto> {
    return this.policies.getDefault();
  }

  /** Sửa quyền xem mặc định */
  @Put('view-policy/default')
  setDefault(@CurrentUser() user: AuthUser, @Body({ schema: viewPolicySchema }) body: ViewPolicyInput): Promise<ViewPolicyDto> {
    return this.policies.setDefault(body, user.id);
  }

  /** Quyền xem của một CTV */
  @Get('ctvs/:id/view-policy')
  getForCtv(@Param('id', { schema: idParamSchema }) id: number): Promise<CtvViewPolicyDto> {
    return this.policies.getForCtv(id);
  }

  /** Đặt quyền riêng cho CTV */
  @Put('ctvs/:id/view-policy')
  setForCtv(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: viewPolicySchema }) body: ViewPolicyInput,
  ): Promise<CtvViewPolicyDto> {
    return this.policies.setForCtv(id, body, user.id);
  }

  /** Bỏ quyền riêng, dùng lại mặc định */
  @Delete('ctvs/:id/view-policy')
  resetCtv(@CurrentUser() user: AuthUser, @Param('id', { schema: idParamSchema }) id: number): Promise<CtvViewPolicyDto> {
    return this.policies.resetCtv(id, user.id);
  }

  /** Xem trước đúng màn hình CTV đang thấy */
  @Get('ctvs/:id/portal-preview')
  preview(
    @Param('id', { schema: idParamSchema }) id: number,
    @Query({ schema: monthQuerySchema }) q: MonthQuery,
  ): Promise<PortalOverviewDto> {
    return this.portal.overview(id, q.month ?? currentMonth());
  }
}
