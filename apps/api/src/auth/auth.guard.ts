import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@ccmn/shared';
import {
  ALLOW_MUST_CHANGE_PASSWORD_KEY,
  type AuthRequest,
  IS_PUBLIC_KEY,
  ROLES_KEY,
} from './auth.decorators.js';
import { AuthService } from './auth.service.js';

export const SESSION_COOKIE = 'ccmn_session';

/** Mã lỗi để giao diện chuyển sang màn hình đổi mật khẩu */
export const MUST_CHANGE_PASSWORD_CODE = 'MUST_CHANGE_PASSWORD';

/**
 * Guard toàn cục: mọi route phải đăng nhập, trừ route có @Public().
 * Kiểm tra vai trò theo @Roles() và chặn khi chưa đổi mật khẩu tạm.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  /** Xác thực phiên và phân quyền cho từng request */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = context.switchToHttp().getRequest<AuthRequest>();
    const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
    const user = token ? await this.auth.verifySession(token) : null;
    if (!user) throw new UnauthorizedException('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    req.user = user;

    const allowMustChange = this.reflector.getAllAndOverride<boolean>(ALLOW_MUST_CHANGE_PASSWORD_KEY, targets);
    if (user.mustChangePassword && !allowMustChange) {
      throw new ForbiddenException({
        statusCode: 403,
        code: MUST_CHANGE_PASSWORD_CODE,
        message: 'Bạn cần đổi mật khẩu trước khi tiếp tục',
      });
    }

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (roles && !roles.includes(user.role)) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này');
    }
    return true;
  }
}
