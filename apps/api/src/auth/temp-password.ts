import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** Khoá AES-256 suy ra từ JWT_SECRET */
function keyFrom(secret: string): Buffer {
  return createHash('sha256').update(`temp-password:${secret}`).digest();
}

/** Mã hoá mật khẩu tạm để lưu DB (AES-256-GCM), dạng iv.tag.data base64url */
export function encryptTempPassword(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(secret), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

/** Giải mã mật khẩu tạm, sai khoá hoặc hỏng dữ liệu thì trả null */
export function decryptTempPassword(enc: string | null | undefined, secret: string): string | null {
  if (!enc) return null;
  try {
    const [iv, tag, data] = enc.split('.').map((s) => Buffer.from(s, 'base64url'));
    const decipher = createDecipheriv('aes-256-gcm', keyFrom(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
