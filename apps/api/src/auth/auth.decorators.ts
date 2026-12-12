import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '@ccmn/shared';

/** Người dùng đã xác thực, gắn vào request bởi AuthGuard */
export interface AuthUser {
  id: number;
  username: string;
  role: Role;
  ctvId: number | null;
  mustChangePassword: boolean;
}

export type AuthRequest = Request & { user?: AuthUser };

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
export const ALLOW_MUST_CHANGE_PASSWORD_KEY = 'allowMustChangePassword';

/** Route không cần đăng nhập */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Chỉ các vai trò này được gọi route */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Route vẫn gọi được khi người dùng chưa đổi mật khẩu tạm */
export const AllowMustChangePassword = () => SetMetadata(ALLOW_MUST_CHANGE_PASSWORD_KEY, true);

/** Lấy người dùng đang đăng nhập trong controller */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<AuthRequest>();
  return req.user!;
});

/** Lấy IP người gọi (đã tính proxy nếu cấu hình trust proxy) */
export const ClientIp = createParamDecorator((_data: unknown, ctx: ExecutionContext): string | null => {
  const req = ctx.switchToHttp().getRequest<Request>();
  return req.ip ?? null;
});
