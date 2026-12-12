import { describe, expect, it } from 'vitest';
import { decryptTempPassword, encryptTempPassword } from './temp-password.js';

const SECRET = 'x'.repeat(40);

describe('temp-password', () => {
  it('mã hoá rồi giải mã ra đúng mật khẩu', () => {
    const enc = encryptTempPassword('abc23xyz', SECRET);
    expect(enc).not.toContain('abc23xyz');
    expect(decryptTempPassword(enc, SECRET)).toBe('abc23xyz');
  });

  it('sai khoá hoặc dữ liệu hỏng thì trả null', () => {
    const enc = encryptTempPassword('abc23xyz', SECRET);
    expect(decryptTempPassword(enc, 'y'.repeat(40))).toBeNull();
    expect(decryptTempPassword('hong', SECRET)).toBeNull();
    expect(decryptTempPassword(null, SECRET)).toBeNull();
  });
});
