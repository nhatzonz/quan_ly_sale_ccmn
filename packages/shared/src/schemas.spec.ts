import { changePasswordSchema, createAccountSchema, ctvCreateSchema, ctvUpdateSchema, loginSchema } from './schemas.js';

describe('ctvUpdateSchema', () => {
  it('chỉ đổi tên thì không sinh thêm trường nào (không ghi đè SĐT, chủ nhóm, trạng thái)', () => {
    expect(ctvUpdateSchema.parse({ name: '  Sinh  ' })).toEqual({ name: 'Sinh' });
  });

  it('chuỗi rỗng nghĩa là xoá giá trị', () => {
    expect(ctvUpdateSchema.parse({ phone: '' })).toEqual({ phone: null });
  });
});

describe('ctvCreateSchema', () => {
  it('bắt buộc tên', () => {
    expect(ctvCreateSchema.safeParse({ name: '  ' }).success).toBe(false);
  });

  it('% trừ trong khoảng 0-100%', () => {
    expect(ctvCreateSchema.safeParse({ name: 'A', deductionBps: 1000 }).success).toBe(true);
    expect(ctvCreateSchema.safeParse({ name: 'A', deductionBps: 10001 }).success).toBe(false);
    expect(ctvCreateSchema.safeParse({ name: 'A', deductionBps: -1 }).success).toBe(false);
  });
});

describe('tài khoản', () => {
  it('tên đăng nhập chuẩn hoá chữ thường', () => {
    expect(loginSchema.parse({ username: ' Admin ', password: 'x' }).username).toBe('admin');
    expect(createAccountSchema.parse({ username: 'Sinh.ctv' }).username).toBe('sinh.ctv');
  });

  it('tên đăng nhập không được có dấu hoặc khoảng trắng', () => {
    expect(createAccountSchema.safeParse({ username: 'anh vũ' }).success).toBe(false);
  });

  it('mật khẩu mới tối thiểu 8 ký tự và khác mật khẩu cũ', () => {
    expect(changePasswordSchema.safeParse({ currentPassword: 'abc', newPassword: 'short' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: 'abcdefgh', newPassword: 'abcdefgh' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: 'abc', newPassword: 'abcdefgh' }).success).toBe(true);
  });
});
