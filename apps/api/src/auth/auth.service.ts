import {
  ForbiddenException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { ChangePasswordInput, LoginInput, MeDto, Role } from '@ccmn/shared';
import { ActivityLogService } from '../common/activity-log.service.js';
import { AppConfig } from '../config/app-config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from './auth.decorators.js';
import { hashPassword, verifyAgainstDummy, verifyPassword } from './password.js';

/** Đăng nhập sai quá số lần này thì khoá tạm */
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

/** Nội dung token phiên đăng nhập */
interface SessionPayload {
  sub: number;
  /** tokenVersion tại lúc đăng nhập */
  tv: number;
}

const INVALID_LOGIN = 'Sai tên đăng nhập hoặc mật khẩu';

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    private readonly activity: ActivityLogService,
  ) {}

  /** Lần chạy đầu: tạo tài khoản admin từ biến môi trường nếu DB chưa có admin */
  async onApplicationBootstrap(): Promise<void> {
    const adminCount = await this.prisma.user.count({ where: { role: 'ADMIN' } });
    if (adminCount > 0) return;
    if (!this.config.adminPassword) {
      this.logger.warn('Chưa có tài khoản admin. Đặt ADMIN_USERNAME và ADMIN_PASSWORD trong .env rồi chạy lại.');
      return;
    }
    await this.prisma.user.create({
      data: {
        username: this.config.adminUsername.toLowerCase(),
        passwordHash: await hashPassword(this.config.adminPassword),
        role: 'ADMIN',
        mustChangePassword: true,
      },
    });
    this.logger.log(`Đã tạo tài khoản admin "${this.config.adminUsername}". Đăng nhập lần đầu sẽ phải đổi mật khẩu.`);
  }

  /** Kiểm tra tên đăng nhập, mật khẩu; khoá tạm khi sai nhiều lần */
  async login(input: LoginInput, ip: string | null): Promise<{ token: string; me: MeDto }> {
    const user = await this.prisma.user.findUnique({
      where: { username: input.username },
      include: { ctv: true },
    });

    if (!user) {
      await verifyAgainstDummy(input.password);
      await this.activity.log({ action: 'LOGIN_FAIL', detail: { username: input.username }, ip });
      throw new UnauthorizedException(INVALID_LOGIN);
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      throw new UnauthorizedException(
        `Đăng nhập sai quá ${MAX_FAILED_LOGINS} lần. Thử lại sau ${formatTime(user.lockedUntil)}`,
      );
    }

    const ok = await verifyPassword(input.password, user.passwordHash);
    if (!ok) {
      const failed = user.failedLoginCount + 1;
      const lock = failed >= MAX_FAILED_LOGINS;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: lock ? 0 : failed,
          lockedUntil: lock ? new Date(now.getTime() + LOCK_MINUTES * 60_000) : null,
        },
      });
      await this.activity.log({ userId: user.id, action: 'LOGIN_FAIL', ip });
      throw new UnauthorizedException(INVALID_LOGIN);
    }

    if (!user.active || (user.ctv && (user.ctv.deletedAt || !user.ctv.active))) {
      throw new ForbiddenException('Tài khoản đã bị khoá. Liên hệ admin.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now },
    });
    await this.activity.log({ userId: user.id, action: 'LOGIN_OK', ip });

    const token = await this.signSession(user.id, user.tokenVersion);
    return { token, me: toMeDto({ ...user, role: user.role as Role }, user.ctv?.name ?? null) };
  }

  /** Đổi mật khẩu, vô hiệu các phiên đăng nhập khác */
  async changePassword(userId: number, input: ChangePasswordInput): Promise<{ token: string; me: MeDto }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { ctv: true } });
    if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
      throw new UnauthorizedException({
        statusCode: 401,
        message: 'Mật khẩu hiện tại không đúng',
        fieldErrors: { currentPassword: 'Mật khẩu hiện tại không đúng' },
      });
    }
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await hashPassword(input.newPassword),
        mustChangePassword: false,
        tempPasswordEnc: null,
        tokenVersion: { increment: 1 },
      },
    });
    await this.activity.log({ userId, action: 'CHANGE_PASSWORD', entity: 'User', entityId: userId });
    const token = await this.signSession(updated.id, updated.tokenVersion);
    return { token, me: toMeDto({ ...updated, role: updated.role as Role }, user.ctv?.name ?? null) };
  }

  /**
   * Xác thực token phiên: token hợp lệ, tài khoản còn hoạt động,
   * tokenVersion khớp (chưa bị đặt lại mật khẩu / khoá sau khi đăng nhập).
   */
  async verifySession(token: string): Promise<AuthUser | null> {
    let payload: SessionPayload;
    try {
      payload = await this.jwt.verifyAsync<SessionPayload>(token);
    } catch {
      return null;
    }
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub }, include: { ctv: true } });
    if (!user || !user.active || user.tokenVersion !== payload.tv) return null;
    if (user.ctv && (user.ctv.deletedAt || !user.ctv.active)) return null;
    return {
      id: user.id,
      username: user.username,
      role: user.role as Role,
      ctvId: user.ctvId,
      mustChangePassword: user.mustChangePassword,
    };
  }

  /** Thông tin người dùng đang đăng nhập */
  async me(userId: number): Promise<MeDto> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { ctv: true } });
    return toMeDto({ ...user, role: user.role as Role }, user.ctv?.name ?? null);
  }

  /** Tạo token phiên */
  private signSession(userId: number, tokenVersion: number): Promise<string> {
    const payload: SessionPayload = { sub: userId, tv: tokenVersion };
    return this.jwt.signAsync(payload, { expiresIn: `${this.config.sessionDays}d` });
  }
}

/** Định dạng giờ:phút theo giờ Việt Nam */
function formatTime(date: Date): string {
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
}

/** Chuyển bản ghi User sang MeDto */
function toMeDto(
  user: { id: number; username: string; role: Role; ctvId: number | null; mustChangePassword: boolean },
  ctvName: string | null,
): MeDto {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    ctvId: user.ctvId,
    displayName: user.role === 'ADMIN' ? 'Admin' : (ctvName ?? user.username),
    mustChangePassword: user.mustChangePassword,
  };
}
