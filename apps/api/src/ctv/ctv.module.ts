import { Module } from '@nestjs/common';
import { CtvController } from './ctv.controller.js';
import { CtvService } from './ctv.service.js';

/** Quản lý CTV và tài khoản CTV */
@Module({
  controllers: [CtvController],
  providers: [CtvService],
  exports: [CtvService],
})
export class CtvModule {}
