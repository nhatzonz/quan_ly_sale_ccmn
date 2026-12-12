import { Module } from '@nestjs/common';
import { PortalController, ViewPolicyController } from './portal.controller.js';
import { PortalService } from './portal.service.js';
import { ViewPolicyService } from './view-policy.service.js';

/** Cổng CTV và quyền xem */
@Module({
  controllers: [PortalController, ViewPolicyController],
  providers: [PortalService, ViewPolicyService],
})
export class PortalModule {}
