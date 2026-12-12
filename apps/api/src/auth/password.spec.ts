import { generateTempPassword, hashPassword, verifyPassword } from './password.js';

describe('password', () => {
  it('mật khẩu tạm 10 ký tự, không có ký tự dễ nhầm', () => {
    for (let i = 0; i < 50; i++) {
      const pw = generateTempPassword();
      expect(pw).toMatch(/^[a-hjkmnp-z2-9]{10}$/);
    }
  });

  it('băm và so khớp', async () => {
    const hashed = await hashPassword('mat-khau-1');
    expect(hashed).not.toContain('mat-khau-1');
    expect(await verifyPassword('mat-khau-1', hashed)).toBe(true);
    expect(await verifyPassword('mat-khau-2', hashed)).toBe(false);
  });
});
