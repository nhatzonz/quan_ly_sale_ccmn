import { Module } from '@nestjs/common';
import { ViewingsController } from './viewings.controller.js';
import { ViewingsService } from './viewings.service.js';

/** Khách hẹn xem phòng: sổ ghi nhớ riêng của từng tài khoản */
@Module({
  controllers: [ViewingsController],
  providers: [ViewingsService],
})
export class ViewingsModule {}
