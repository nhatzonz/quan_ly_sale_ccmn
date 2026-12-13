import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { idParamSchema, type ViewingDto, type ViewingInput, viewingSchema } from '@ccmn/shared';
import { type AuthUser, CurrentUser } from '../auth/auth.decorators.js';
import { ViewingsService } from './viewings.service.js';

/** Khách hẹn xem phòng. Admin và CTV đều dùng, mỗi người chỉ thấy phần của mình */
@Controller('viewings')
export class ViewingsController {
  constructor(private readonly viewings: ViewingsService) {}

  /** Mọi lịch hẹn của người đang đăng nhập */
  @Get()
  list(@CurrentUser() user: AuthUser): Promise<ViewingDto[]> {
    return this.viewings.list(user.id);
  }

  /** Thêm lịch hẹn */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: viewingSchema }) body: ViewingInput): Promise<ViewingDto> {
    return this.viewings.create(user.id, body);
  }

  /** Sửa tin nhắn, ghi chú */
  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: viewingSchema }) body: ViewingInput,
  ): Promise<ViewingDto> {
    return this.viewings.update(user.id, id, body);
  }

  /** Xoá hẳn */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', { schema: idParamSchema }) id: number): Promise<void> {
    return this.viewings.remove(user.id, id);
  }
}
