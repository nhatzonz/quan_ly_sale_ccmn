import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/auth.decorators.js';
import { PrismaService } from './prisma/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Kiểm tra app và DB còn chạy */
  @Public()
  @Get()
  async check(): Promise<{ ok: true }> {
    await this.prisma.$queryRawUnsafe('SELECT 1');
    return { ok: true };
  }
}
