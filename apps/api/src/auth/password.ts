import { randomInt } from 'node:crypto';
import { compare, hash } from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

/** Bỏ các ký tự dễ nhầm (0/o, 1/l/i) để CTV gõ lại không sai */
const PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Băm mật khẩu */
export function hashPassword(plain: string): Promise<string> {
  return hash(plain, BCRYPT_ROUNDS);
}

/** So khớp mật khẩu với bản băm */
export function verifyPassword(plain: string, passwordHash: string): Promise<boolean> {
  return compare(plain, passwordHash);
}

/** Sinh mật khẩu tạm ngẫu nhiên, dễ đọc, dễ gõ */
export function generateTempPassword(length = 10): string {
  let out = '';
  for (let i = 0; i < length; i++) out += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  return out;
}

let dummyHash: Promise<string> | null = null;

/**
 * So mật khẩu với một bản băm giả khi tên đăng nhập không tồn tại,
 * để thời gian phản hồi như nhau, không dò được tên đăng nhập nào có thật.
 */
export async function verifyAgainstDummy(plain: string): Promise<void> {
  dummyHash ??= hash(generateTempPassword(), BCRYPT_ROUNDS);
  await compare(plain, await dummyHash);
}
