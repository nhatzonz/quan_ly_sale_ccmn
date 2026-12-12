import { Body, Controller, Get, Patch } from '@nestjs/common';
import { type SettingsDto, type SettingsInput, settingsSchema } from '@ccmn/shared';
import { type AuthUser, CurrentUser, Roles } from '../auth/auth.decorators.js';
import { SettingsService } from './settings.service.js';

@Roles('ADMIN')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  /** Xem cấu hình */
  @Get()
  get(): Promise<SettingsDto> {
    return this.settings.get();
  }

  /** Sửa cấu hình */
  @Patch()
  update(@CurrentUser() user: AuthUser, @Body({ schema: settingsSchema }) body: SettingsInput): Promise<SettingsDto> {
    return this.settings.update(body, user.id);
  }
}
