import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { ADMIN_NEW_PASSWORD, ADMIN_PASSWORD, createTestApp } from './helpers.js';

/**
 * Kiểm thử luồng đăng nhập và quản lý CTV trên DB SQLite tạm:
 * admin đăng nhập, đổi mật khẩu, tạo CTV, cấp tài khoản, CTV bị chặn vào API admin.
 */
describe('Đăng nhập và quản lý CTV (e2e)', () => {
  let app: INestApplication<App>;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ app, cleanup } = await createTestApp());
  }, 60_000);

  afterAll(async () => {
    await cleanup?.();
  });

  it('luồng admin và CTV', async () => {
    const admin = request.agent(app.getHttpServer());

    // Chưa đăng nhập
    await admin.get('/api/ctvs').expect(401);

    // Sai mật khẩu
    await admin.post('/api/auth/login').send({ username: 'admin', password: 'sai' }).expect(401);

    // Đăng nhập lần đầu: phải đổi mật khẩu trước khi dùng
    const login = await admin.post('/api/auth/login').send({ username: 'ADMIN', password: ADMIN_PASSWORD }).expect(200);
    expect(login.body).toMatchObject({ role: 'ADMIN', mustChangePassword: true });
    const blocked = await admin.get('/api/ctvs').expect(403);
    expect(blocked.body.code).toBe('MUST_CHANGE_PASSWORD');

    await admin
      .post('/api/auth/change-password')
      .send({ currentPassword: ADMIN_PASSWORD, newPassword: ADMIN_NEW_PASSWORD })
      .expect(200);

    // Dữ liệu không hợp lệ trả lỗi theo từng trường
    const invalid = await admin.post('/api/ctvs').send({ name: '', deductionBps: 20000 }).expect(400);
    expect(Object.keys(invalid.body.fieldErrors)).toEqual(expect.arrayContaining(['name', 'deductionBps']));

    // Tạo CTV
    const created = await admin.post('/api/ctvs').send({ name: 'Sinh', phone: '0900000001' }).expect(201);
    const ctvId = created.body.id as number;
    expect(created.body).toMatchObject({ name: 'Sinh', isOwner: false, active: true, account: null });

    // Trùng tên (không phân biệt dấu, hoa thường)
    await admin.post('/api/ctvs').send({ name: 'sinh' }).expect(409);

    // Sửa tên không làm mất SĐT
    const updated = await admin.patch(`/api/ctvs/${ctvId}`).send({ name: 'Sinh Nguyễn' }).expect(200);
    expect(updated.body.phone).toBe('0900000001');

    // Tìm không dấu
    const found = await admin.get('/api/ctvs?search=nguyen').expect(200);
    expect(found.body).toHaveLength(1);

    // Cấp tài khoản
    const cred = await admin.post(`/api/ctvs/${ctvId}/account`).send({ username: 'sinh' }).expect(201);
    expect(cred.body.password).toHaveLength(10);

    // Chưa đổi mật khẩu: admin xem lại được mật khẩu tạm để gửi lại CTV
    const pending = await admin.get(`/api/ctvs/${ctvId}`).expect(200);
    expect(pending.body.account).toMatchObject({ mustChangePassword: true, tempPassword: cred.body.password });

    // CTV đăng nhập, đổi mật khẩu, không gọi được API admin
    const ctv = request.agent(app.getHttpServer());
    await ctv.post('/api/auth/login').send({ username: 'sinh', password: cred.body.password }).expect(200);
    await ctv
      .post('/api/auth/change-password')
      .send({ currentPassword: cred.body.password, newPassword: 'ctv-moi-12345' })
      .expect(200);
    const me = await ctv.get('/api/auth/me').expect(200);
    expect(me.body).toMatchObject({ role: 'CTV', ctvId, displayName: 'Sinh Nguyễn', mustChangePassword: false });
    await ctv.get('/api/ctvs').expect(403);
    const activated = await admin.get(`/api/ctvs/${ctvId}`).expect(200);
    expect(activated.body.account).toMatchObject({ mustChangePassword: false, tempPassword: null });

    // Admin khoá tài khoản: phiên của CTV mất hiệu lực ngay
    await admin.patch(`/api/ctvs/${ctvId}/account`).send({ active: false }).expect(200);
    await ctv.get('/api/auth/me').expect(401);
  });
});
