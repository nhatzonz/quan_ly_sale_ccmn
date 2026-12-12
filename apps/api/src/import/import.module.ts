import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module.js';
import { ImportController } from './import.controller.js';
import { ImportService } from './import.service.js';

/** Nhập dữ liệu từ Excel cũ */
@Module({
  imports: [SettingsModule],
  controllers: [ImportController],
  providers: [ImportService],
})
export class ImportModule {}
