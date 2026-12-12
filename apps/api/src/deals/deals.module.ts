import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module.js';
import { DealsController } from './deals.controller.js';
import { DealsService } from './deals.service.js';

/** Phòng / khách CTV đem về */
@Module({
  imports: [SettingsModule],
  controllers: [DealsController],
  providers: [DealsService],
  exports: [DealsService],
})
export class DealsModule {}
