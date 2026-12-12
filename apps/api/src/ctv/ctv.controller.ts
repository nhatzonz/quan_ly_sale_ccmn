import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  type AccountCredentialsDto,
  type CreateAccountInput,
  createAccountSchema,
  ctvCreateSchema,
  type CtvDto,
  ctvUpdateSchema,
  idParamSchema,
  type SetAccountActiveInput,
  setAccountActiveSchema,
} from '@ccmn/shared';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../auth/auth.decorators.js';
import { type CtvCreateData, CtvService, type CtvUpdateData } from './ctv.service.js';

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  active: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

@Roles('ADMIN')
@Controller('ctvs')
export class CtvController {
  constructor(private readonly ctvs: CtvService) {}

  /** Danh sách CTV, lọc theo từ khoá và trạng thái */
  @Get()
  list(@Query({ schema: listQuerySchema }) query: z.output<typeof listQuerySchema>): Promise<CtvDto[]> {
    return this.ctvs.list(query);
  }

  /** Chi tiết CTV */
  @Get(':id')
  get(@Param('id', { schema: idParamSchema }) id: number): Promise<CtvDto> {
    return this.ctvs.get(id);
  }

  /** Thêm CTV */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: ctvCreateSchema }) body: CtvCreateData): Promise<CtvDto> {
    return this.ctvs.create(body, user.id);
  }

  /** Sửa CTV */
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: ctvUpdateSchema }) body: CtvUpdateData,
  ): Promise<CtvDto> {
    return this.ctvs.update(id, body, user.id);
  }

  /** Xoá mềm CTV */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', { schema: idParamSchema }) id: number): Promise<void> {
    return this.ctvs.remove(id, user.id);
  }

  /** Tạo tài khoản đăng nhập cho CTV */
  @Post(':id/account')
  createAccount(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: createAccountSchema }) body: CreateAccountInput,
  ): Promise<AccountCredentialsDto> {
    return this.ctvs.createAccount(id, body, user.id);
  }

  /** Đặt lại mật khẩu tạm cho CTV */
  @Post(':id/account/reset-password')
  @HttpCode(200)
  resetPassword(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
  ): Promise<AccountCredentialsDto> {
    return this.ctvs.resetPassword(id, user.id);
  }

  /** Khoá / mở khoá tài khoản CTV */
  @Patch(':id/account')
  setAccountActive(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: setAccountActiveSchema }) body: SetAccountActiveInput,
  ): Promise<CtvDto> {
    return this.ctvs.setAccountActive(id, body.active, user.id);
  }
}
