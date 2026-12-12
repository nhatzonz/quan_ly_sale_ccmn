import { Module } from '@nestjs/common';
import { PayoutsController } from './payouts.controller.js';
import { PayoutsService } from './payouts.service.js';

/** Thanh toán CTV */
@Module({
  controllers: [PayoutsController],
  providers: [PayoutsService],
})
export class PayoutsModule {}
