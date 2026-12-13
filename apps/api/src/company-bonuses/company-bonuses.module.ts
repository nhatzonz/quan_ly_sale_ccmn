import { Module } from '@nestjs/common';
import { CompanyBonusesController } from './company-bonuses.controller.js';
import { CompanyBonusesService } from './company-bonuses.service.js';

/** Thưởng công ty trả cho chủ nhóm */
@Module({
  controllers: [CompanyBonusesController],
  providers: [CompanyBonusesService],
})
export class CompanyBonusesModule {}
