import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';

export const ADMIN_PASSWORD = 'admin-tam-123';
export const ADMIN_NEW_PASSWORD = 'mat-khau-moi-1';

/** Tạo app Nest chạy trên DB SQLite tạm, đã migrate */
export async function createTestApp(): Promise<{ app: INestApplication<App>; cleanup: () => Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), 'ccmn-e2e-'));
  process.env.DATABASE_URL = `file:${join(dir, 'test.db').replace(/\\/g, '/')}`;
  process.env.JWT_SECRET = 'x'.repeat(40);
  process.env.ADMIN_USERNAME = 'admin';
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  execSync('npx prisma migrate deploy', { cwd: join(import.meta.dirname, '..'), stdio: 'ignore', env: process.env });

  const { AppModule } = await import('../src/app.module.js');
  const { createValidationPipe } = await import('../src/common/validation.js');
  const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  await app.init();

  return {
    app,
    cleanup: async () => {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Đăng nhập admin lần đầu và đổi mật khẩu, trả về agent giữ cookie */
export async function loginAdmin(app: INestApplication<App>) {
  const admin = request.agent(app.getHttpServer());
  await admin.post('/api/auth/login').send({ username: 'admin', password: ADMIN_PASSWORD }).expect(200);
  await admin
    .post('/api/auth/change-password')
    .send({ currentPassword: ADMIN_PASSWORD, newPassword: ADMIN_NEW_PASSWORD })
    .expect(200);
  return admin;
}
