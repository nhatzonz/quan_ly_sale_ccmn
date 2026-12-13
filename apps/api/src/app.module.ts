import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { ActivityLogModule } from './common/activity-log.service.js';
import { CompanyBonusesModule } from './company-bonuses/company-bonuses.module.js';
import { CtvModule } from './ctv/ctv.module.js';
import { DealsModule } from './deals/deals.module.js';
import { HealthController } from './health.controller.js';
import { ImportModule } from './import/import.module.js';
import { PayoutsModule } from './payouts/payouts.module.js';
import { PortalModule } from './portal/portal.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { ViewingsModule } from './viewings/viewings.module.js';

@Module({
  imports: [
    // Giới hạn chung 300 request/phút mỗi IP; route đăng nhập giới hạn chặt hơn
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    PrismaModule,
    ActivityLogModule,
    AuthModule,
    SettingsModule,
    CtvModule,
    DealsModule,
    PayoutsModule,
    CompanyBonusesModule,
    ReportsModule,
    PortalModule,
    ImportModule,
    ViewingsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
