import { Module } from '@nestjs/common';
import { ExtraBonusesController } from './extra-bonuses.controller.js';
import { ExtraBonusesService } from './extra-bonuses.service.js';
import { PayoutsController } from './payouts.controller.js';
import { PayoutsService } from './payouts.service.js';

/** Thanh toán CTV và thưởng ngoài */
@Module({
  controllers: [PayoutsController, ExtraBonusesController],
  providers: [PayoutsService, ExtraBonusesService],
})
export class PayoutsModule {}
